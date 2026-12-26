"""灾难恢复和多设备演练：真实网页 + 真实 Postgres（和正式区相同的建库文件），不连接 Supabase。

运行：PGHOST=… PGPORT=… PGUSER=postgres python tests/browser/drill.py
用 PGHOST 等指定一个测试用的 Postgres；会新建并删除 shoe_drill 库，不要指向正式库。
"""
import subprocess, time, uuid
from run import *

FILES = ["002_shoe_prod_incremental_save", "004_shoe_prod_warehouse", "005_shoe_prod_photos_and_history", "006_shoe_prod_picking_note",
         "007_shoe_prod_segmented_ledger", "008_shoe_prod_warehouse_lots"]
DB = "shoe_drill"
PEOPLE = {"t@example.com": "11111111-1111-4111-8111-111111111111", "other@example.com": "22222222-2222-4222-8222-222222222222"}


def sql(text, db=DB):
    r = subprocess.run(["psql", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose", "-qAt", "-d", db], input=text, text=True, capture_output=True)
    if r.returncode:
        raise RuntimeError(r.stderr)
    return r.stdout.strip()


def quote(v):
    if v is None or isinstance(v, int):
        return "null" if v is None else str(v)
    if isinstance(v, list):
        return "array[" + ",".join(map(quote, v)) + "]::text[]"
    return "'" + (v if isinstance(v, str) else json.dumps(v, ensure_ascii=False)).replace("'", "''") + "'"


def build():
    sql(f"drop database if exists {DB}", "postgres")
    sql("do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r; end if; end loop; end $$", "postgres")
    sql(f"create database {DB}", "postgres")
    sql("begin;" + (ROOT / "tests/db/stub.sql").read_text().replace("shoe_test", "shoe_prod") + ";commit;")
    for f in FILES:
        sql("begin;" + (ROOT / f"supabase/{f}.sql").read_text() + ";commit;")
    sql("".join(f"insert into auth.users(id) values('{u}');" for u in PEOPLE.values()))


class Real(Server):
    days = 0  # 假装过了几天：手机时间和服务器时间一起往后拨

    def handle(self, route):
        url = route.request.url
        if route.request.method == "HEAD" and url.startswith(BASE):
            return route.fulfill(status=200, headers={"Date": formatdate(time.time() + self.days * 86400, usegmt=True)})
        if ".supabase.co/" not in url or self.offline or route.request.method == "OPTIONS":
            return super().handle(route)
        body = json.loads(route.request.post_data or "{}")
        reply = lambda value, status=200: route.fulfill(status=status, headers=CORS, content_type="application/json", body=value)
        if "grant_type=password" in url:
            if body["password"] != self.password:
                return reply('{"error_code":"invalid_credentials"}', 400)
            return reply(json.dumps({"access_token": PEOPLE[body["email"]], "refresh_token": "r", "expires_in": 3600, "user": {"id": PEOPLE[body["email"]], "email": body["email"], "app_metadata": {}, "is_anonymous": False}}))
        name = url.split("/rpc/")[-1]
        if not name.startswith(("inventory_v3_inc_prod_", "inventory_v3_wh_prod_")):
            return reply("null")
        who = route.request.headers.get("authorization", "").removeprefix("Bearer ")
        claims = json.dumps({"sub": who, "app_metadata": {}})
        try:
            out = sql(f"begin;set local role authenticated;set local statement_timeout='8s';select set_config('request.jwt.claims','{claims}',true) \\g /dev/null\n"
                      f"select to_json(public.{name}(" + ",".join(f"{k}=>{quote(v)}" for k, v in body.items()) + "));commit;")
        except RuntimeError as err:
            code, _, message = str(err).split("ERROR:")[-1].strip().split("\n")[0].partition(": ")
            return reply(json.dumps({"code": code, "message": message}), 403 if code == "42501" else 400)
        if self.lose_reply and name.endswith("save"):
            self.lose_reply = False
            return route.abort()
        reply(out or "null")


# 一天里会发生的各种业务，随机连着做；失败的（比如超卖）应当整笔不算
DAY = """async (rounds)=>{
  let seed=%d,done=0,refused=0;const R=n=>((seed=(Math.imul(seed,1103515245)+12345)&0x7fffffff)>>8)%%n,pick=x=>x[R(x.length)],today=fdate(new Date());
  const idle=async()=>{while(saving||syncing||cloudBlocked)await new Promise(r=>setTimeout(r,20))},to={recipient:'收',phone:'13800138000',delivery_address:'测试地址1号'};
  const cash=v=>({value:String(v),date:today,method:'微信',notes:'',token:crypto.randomUUID()});
  const steps=[
    ()=>purchase(d,{supplier:'厂'+R(2),paid:R(2)*50,lines:[36,37.5,38].map(s=>({sku:'S'+R(2)+(seed&1?'a':'A'),name:'鞋',brand:'',color:'黑',category:'女鞋',size:String(s),qty:3+R(9),cost:40.5}))}),
    ()=>sale(d,{customer:'客'+R(3),lines:[{variant_id:pick(d.variants).id,qty:1+R(4),price:99.25}],paid:R(2)*20,delivery:to}),
    ()=>sale(d,{customer:'客'+R(3),lines:[{variant_id:pick(d.variants).id,qty:1+R(2),price:120}],paid:0,delivery:to}),
    ()=>{const s=pick(d.sales.filter(s=>s.status==='待发货'));s.warehouse_notified_at||notifyWarehouse(d,s.id);ship(d,s.id)},
    ()=>recordCustomerReceipt(d,pick(d.sales).id,cash(1+R(90))),
    ()=>{const l=pick(d.shipment_lines),q=1;requestReturn(d,{shipment_line_id:l.id,qty:q,reason:'尺码不合适',condition:'正品',kept:0})},
    ()=>{const r=pick(d.returns.filter(r=>returnState(r)!=='已收货'));decide(d,r.id,true)},
    ()=>{const c=pick(d.customers).id,ids=financeBook(d).orders.filter(o=>o.kind==='sale'&&o.partyId===c&&o.balance>0).map(o=>o.id),v=1+R(400);
      return recordCustomerReceiptAuto(d,ids,{...cash(v),plan:planCustomerReceipt(d,ids,v*100).rows.filter(x=>x.part).map(x=>[x.id,x.part])})},
    ()=>recordFinancePayment(d,'purchase',pick(d.purchases).id,String(1+R(80)),'现金','',today,crypto.randomUUID()),
    ()=>cancelSale(d,pick(d.sales).id,'取消'),
  ];
  for(let i=0;i<rounds;i++){await idle();const ok=await act(i<3?steps[0]:pick(steps),()=>{});ok?done++:refused++}
  await idle();return [done,refused]}"""

# 账面结果：恢复前后逐项比
FACTS = """()=>{const book=financeBook(d),t=fdate(new Date());return {
  库存:inventory(d).map(v=>[v.id,v.physical,v.reserved,v.available]).sort(),
  往来:book.orders.map(o=>[o.kind,o.id,o.balance]).sort(),
  本期:financePeriod(book,t,t),单号:[...d.purchases,...d.sales,...d.shipments,...d.returns].map(orderNumber).sort(),
  原票:[...d.purchases,...d.sales,...d.shipments,...d.returns].filter(x=>x.receipt_snapshot).length}}"""

PHOTO = lambda n: "(()=>{const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d');x.fillStyle='hsl(%d,80%%,50%%)';x.fillRect(0,0,160,160);add(d,'attachments',{business_type:'sale',business_id:d.sales[%d%%d.sales.length].id,photo:c.toDataURL('image/jpeg',.6)})})()" % (n * 40, n)
PHOTOS = "async()=>{const out={};for(const a of d.attachments)out[a.id]=await V3Cloud.photo(a.photo_ref);return out}"


def start(browser, server):
    page = open_app(browser, server)
    if server.days:
        page.clock.install(time=time.time() + server.days * 86400)
        page.reload()
        page.wait_for_selector("#loginForm")
    login(page)
    page.wait_for_selector("#enableCloudForm, #unlockForm")
    if page.locator("#unlockForm").count():
        page.fill("[name=pass]", KEY)
        page.click("#unlockForm [type=submit]")
    else:
        page.fill("[name=key1]", KEY)
        page.fill("[name=key2]", KEY)
        page.click("#enableCloudForm [type=submit]")
    until(page, "mode==='cloud'", "打开账套", 30)
    page.evaluate("dlg.open&&dlg.close()")
    until(page, "!saving&&!syncing", "空闲")
    return page


def balanced(page, label):
    equal(page.evaluate("()=>inventory(d).every(v=>v.physical>=0&&v.available>=0)&&d.sale_lines.every(l=>l.qty>0)"), True, label + "：没有负库存")
    numbers = page.evaluate(FACTS)["单号"]
    equal(len(set(numbers)), len(numbers), label + "：单号没有重复")


def drill_devices(b, s):
    """三台设备同时做业务，中间丢回应、断网"""
    pages = [start(b, s)]
    print("  准备：", pages[0].evaluate(DAY % 11, 25))
    pages += [start(b, s), start(b, s)]
    before = pages[0].evaluate("d.customers.length")
    for n, p in enumerate(pages):
        p.evaluate("""n=>{window.__job=(async()=>{const ok=[];for(let i=0;i<20;i++){const name='设备'+n+'-'+i;
          for(let k=0;k<40;k++){while(saving||syncing||cloudBlocked)await new Promise(r=>setTimeout(r,20));
            if(d.customers.some(c=>c.name===name)){ok.push(name);break}
            if(await act(()=>party(d,'customers',name),()=>{})){ok.push(name);break}}}return ok})();0}""", n)
    for _ in range(4):
        pages[0].wait_for_timeout(1500)
        s.lose_reply = True
    s.offline = True
    pages[0].wait_for_timeout(1500)
    s.offline = False
    wrote = [p.evaluate("window.__job") for p in pages]
    for p in pages:
        p.evaluate("(async()=>{while(saving||syncing)await new Promise(r=>setTimeout(r,20));await syncCloud(true)})()")
        until(p, "!syncing&&!cloudBlocked&&!saving", "同步")
    want = sorted(x for w in wrote for x in w)
    equal(len(want), 60, "60 次保存都成功")
    names = [sorted(p.evaluate("d.customers.map(c=>c.name).filter(n=>n.startsWith('设备'))")) for p in pages]
    equal(names, [want] * 3, "三台设备一致，不丢、不重复")
    equal(pages[0].evaluate("d.customers.length"), before + 60, "客户总数")
    # 最后一双，三台同时卖
    act(pages[0], "purchase(d,{supplier:'独厂',paid:0,lines:[{sku:'LAST',name:'鞋',brand:'',color:'红',category:'女鞋',size:'37',qty:1,cost:10}]})")
    for p in pages:
        until(p, "d.products.some(x=>x.sku==='LAST')", "都看到最后一双", 30)
    sell = "(async()=>{const v=()=>d.variants.find(v=>v.product_id===d.products.find(x=>x.sku==='LAST').id).id;for(let i=0;i<4;i++){while(saving||syncing||cloudBlocked)await new Promise(r=>setTimeout(r,20));if(await act(()=>sale(d,{customer:'抢单',lines:[{variant_id:v(),qty:1,price:20}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址1号'}}),()=>{}))return 1}return 0})()"
    for p in pages:
        p.evaluate("window.__sell=" + sell + ";0")
    equal(sum(p.evaluate("window.__sell") for p in pages), 1, "最后一双只卖出一次")
    balanced(start(b, s), "多设备")


def drill_restore(b, s):
    """做一批业务和照片 → 下载备份 → 数据库全部丢失 → 重建 → 从备份恢复 → 逐项核对"""
    page = start(b, s)
    print("  业务：", page.evaluate(DAY % 77, 120))
    for n in range(6):
        equal(act(page, PHOTO(n)), True, "照片")
    balanced(page, "备份前")
    facts, whole, photos = page.evaluate(FACTS), page.evaluate("JSON.stringify(d)"), page.evaluate(PHOTOS)
    page.evaluate("route('home')")
    folder = Path(tempfile.mkdtemp())
    with page.expect_download() as got:
        page.click('[data-action="backup"]')
    got.value.save_as(folder / "备份.json")
    dump = folder / "whole.dump"
    subprocess.run(["pg_dump", "-Fc", "-d", DB, "-f", str(dump)], check=True)
    page.context.close()

    def same(p, label):
        equal(p.evaluate(FACTS), facts, label + "：库存、往来、毛利、单号、原票")
        equal(p.evaluate(PHOTOS), photos, label + "：照片一张不差")
        equal(len(photos), 6, label + "：照片张数")

    begun = time.time()
    build()  # 全部丢失后重建的空库
    equal(sql("select count(*) from shoe_prod.head"), "0", "重建后是空的")
    page = start(b, s)
    equal(page.evaluate("d.sales.length"), 0, "新账套没有单据")
    page.click("#testOwnerManage")
    page.click("#formalBackupCheck")
    page.set_input_files("#formalBackupPrecheck [name=archive]", folder / "备份.json")
    page.fill("#formalBackupPrecheck [name=password]", KEY)
    page.click("#formalBackupPrecheck [type=submit]")
    until(page, "document.querySelector('#formalBackupPrecheck output').textContent.includes('照片齐全')", "备份核对通过", 60)
    page.fill("[name=confirmRestore]", "恢复")
    until(page, "!saving&&!syncing", "空闲")
    with page.expect_download():
        page.click("#restoreNow")
    until(page, "!dlg.open&&!saving&&d.sales.length>0", "恢复完成", 60)
    fresh = start(b, s)
    same(fresh, "从网页备份恢复")
    equal(json.loads(fresh.evaluate("JSON.stringify({...d,attachments:0})")), {**json.loads(whole), "attachments": 0}, "每一条记录都相同")
    print("  从空库恢复到可用：%.0f 秒" % (time.time() - begun))
    print("  恢复后继续做业务：", fresh.evaluate(DAY % 5, 15))
    balanced(fresh, "恢复后")

    sql(f"drop database {DB} with (force)", "postgres")
    sql(f"create database {DB}", "postgres")
    subprocess.run(["pg_restore", "-d", DB, str(dump)], check=True)
    same(start(b, s), "从整库备份恢复")


def drill_strangers(b, s):
    """别的账号和没登录的人，读不到也改不了"""
    owner, other = PEOPLE.values()
    tables = sql("select string_agg(c.relname,',') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='shoe_prod' and c.relkind='r'").split(",")
    before = sql("select revision from shoe_prod.head where owner_id='%s'" % owner)
    for t in tables:
        columns = sql("select count(*) from information_schema.columns where table_schema='shoe_prod' and table_name='%s' and column_name='owner_id'" % t)
        for role, who in (("authenticated", other), ("anon", "")):
            claim = f"select set_config('request.jwt.claims','{json.dumps({'sub': who, 'app_metadata': {}}) if who else ''}',true) \\g /dev/null\n"
            where = f" where owner_id='{owner}'" if columns == "1" else ""
            # ledger_tables 只是表名清单，没有客户资料，能看但不能改
            look = [] if t == "ledger_tables" else [f"select count(*) from shoe_prod.{t}{where}"]
            for action in (*look, f"with x as (delete from shoe_prod.{t}{where or ' where true'} returning 1) select count(*) from x"):
                try:
                    out = sql(f"begin;set local role {role};{claim}{action};rollback;")
                except RuntimeError as err:
                    equal("42501" in str(err), True, t + " 应当是没有权限：" + str(err)[:120])
                    out = "0"
                equal(out, "0", f"{role} 对 {t}")
    equal(sql("select revision from shoe_prod.head where owner_id='%s'" % owner), before, "账套没有变")
    open_to_all = sql("select string_agg(p.proname,',') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and has_function_privilege('anon',p.oid,'execute')")
    equal(open_to_all, "", "没登录的人不能调用任何账套功能")
    print("  核对了 %d 张表" % len(tables))


def drill_shopkeeper(b, _):
    """像店主一样只用手指点：连续营业三天，订货、入库、开单、发货、收款、退货、付款、对账"""
    build()
    s = Real()
    page = None

    def tap(where, text=None):
        page.locator(where, has_text=text).first.click() if text else page.locator(where).first.click()
        page.wait_for_timeout(250)

    def fill(prefix, **values):
        for name, value in values.items():
            page.fill(f"{prefix} [name={name}]", str(value))

    def saved(check, label):
        until(page, "!saving&&(" + check + ")", label, 20)
        page.wait_for_timeout(700)

    def leave():
        for _ in range(3):
            if page.locator("dialog[open]").count():
                page.keyboard.press("Escape")
                page.wait_for_timeout(400)

    def order(size, qty, cost):
        tap("nav button", "进货")
        tap('#entry [data-action="add"]')
        for i in range(page.locator("#lines [data-box-row]").count()):
            tap("#lines [data-box-row] [data-action=remove]")
        page.fill("#entry [name=party]", "甲厂")
        fill("#lines .formline", sku="T1", name="单鞋", color="黑", size=size, qty=qty, cost=cost)
        page.select_option("#lines .formline [name=category]", "女鞋")
        tap("[data-entry-preview]")
        tap("[data-purchase-draft-submit]")
        saved("purchaseDrafts(d).length===1", "生成订货单")
        leave()

    def arrive(paid):
        count = page.evaluate("d.purchases.length")
        tap("nav button", "进货")
        tap('[data-action^="pending-purchase:"]')
        tap("[data-purchase-payment=%s]" % ("partial" if paid else "none"))
        if paid:
            page.fill("#entry [name=paid]", str(paid))
        tap("[data-entry-preview]")
        tap("[data-purchase-confirm-submit]")
        saved("d.purchases.length===%d&&!purchaseDrafts(d).length" % (count + 1), "到货入库")
        leave()

    def sell(name, size, qty, price, collected=False):
        count = page.evaluate("d.sales.length")
        tap("nav button", "销售")
        page.click("#entry [name=party]")
        page.keyboard.type(name)
        tap("#entry summary", "收货资料")  # 新客户点一下就要展开
        fill("#entry", recipient=name, phone="13900139000", delivery_address="大连市测试路2号")
        tap("[data-sku-picker]")
        tap("#shoeSelectWheel .wheel-row", "T1")
        if page.locator("#shoeSelectWheel[open]").count():
            tap("#shoeWheelConfirm")
        tap("[data-sale-chip-group=color] button", "黑")
        wheel = page.locator(f'[data-sale-matrix-qty="{size}"]')
        wheel.focus()
        for _ in range(qty):
            page.keyboard.press("ArrowDown")
            page.wait_for_timeout(120)
        if wheel.get_attribute("aria-valuenow") != str(qty):
            raise AssertionError("双数没选上：" + str(wheel.get_attribute("aria-valuenow")))
        page.fill("#lines [name=price]", str(price))
        tap("[data-collection-choice=%s]" % ("full" if collected else "none"))
        tap("[data-entry-preview]")
        tap("[data-sale-confirm-submit]")
        saved("d.sales.length===%d" % (count + 1), "开单")
        leave()

    def deliver():
        tap("nav button", "发货")
        tap('[data-action^="notify:"]')
        page.get_by_role("button", name="仅通知库房", exact=True).click()
        saved("d.sales.at(-1).warehouse_notified_at", "通知库房")
        leave()
        tap("nav button", "发货")
        tap('[data-action^="ship:"]')
        tap("dialog[open] button", "确认发货")
        saved("d.sales.at(-1).status==='已发货'", "发货")
        leave()

    def day(n):
        nonlocal page
        s.days = n
        if page:
            page.context.close()
        page = start(b, s)
        page.set_default_timeout(8000)

    day(1)
    tap("#testOwnerManage")
    tap("dialog[open] [data-action=supplier-receiving-settings]")
    fill("dialog[open]", supplierRecipient="王老板", supplierPhone="13800138000", supplierAddress="沈阳市测试路1号")
    tap("dialog[open] [type=submit]")
    saved("dlg.innerText.includes('已保存')", "收货人")
    page.evaluate("dlg.close()")
    page.wait_for_timeout(400)
    order(37, 10, 50)
    arrive(200)
    sell("客甲", 37, 3, 99)
    deliver()

    day(2)
    tap("nav button", "对账")
    tap(".debt-party summary")
    tap("[data-record-receipt]")
    page.fill("#customerReceiptForm [name=amount]", "100")
    tap("#customerReceiptForm [type=submit]")
    saved("d.payments.some(p=>p.sale_id&&p.amount==100)", "收款")
    tap("nav button", "退货")
    tap("[data-action=return-new]")
    page.select_option("dialog[open] [name=shipment_line_id]", index=1)
    fill("dialog[open]", quantity=1, resale_price=60)
    page.fill("dialog[open] [name=reason]", "尺码不合适")
    tap("dialog[open] [type=submit]")
    saved("d.returns.length===1", "登记退货")
    leave()
    tap("nav button", "退货")
    tap('[data-action^="approve:"]')
    if page.locator("dialog[open] [type=submit]").count():
        tap("dialog[open] [type=submit]")
    saved("d.returns[0].status==='已收货'", "确认收货")
    leave()
    sell("客乙", 37, 2, 120, collected=True)
    deliver()

    day(3)
    tap("nav button", "对账")
    tap("[data-ro-tab=payables]")
    tap(".finance-preview-party summary")
    tap("[data-record-payable]")
    page.fill("#supplierPaymentForm [name=amount]", "300")
    tap("#supplierPaymentForm [type=submit]")
    saved("d.payments.filter(p=>p.purchase_id).length===2", "付款")
    order(38, 5, 60)
    arrive(0)

    # 人工算好的结果：进 10+5，卖 3+2，退 1；客甲 297−99−100=98；客乙 240 已收；甲厂 500−200−300+300=300
    result = page.evaluate("""()=>{const b=financeBook(d),of=(k,n)=>b.orders.filter(o=>o.kind===k&&o.party===n).reduce((x,o)=>x+o.balance,0);
      return [inventory(d).reduce((n,v)=>n+v.available,0),of('sale','客甲'),of('sale','客乙'),of('purchase','甲厂')]}""")
    equal(result, [11, 9800, 0, 30000], "库存、客甲欠款、客乙欠款、待付甲厂")
    days = page.evaluate("""()=>[2,1,0].map(n=>{const t=fdate(new Date(Date.now()-n*864e5)),p=financePeriod(financeBook(d),t,t);return [p.sales,p.received,p.grossProfit]})""")
    equal(days, [[29700, 0, 14700], [24000, 34000, 9100], [0, 0, 0]], "每天的销售、收款、毛利")
    for name in ("首页", "进货", "销售", "发货", "库存", "退货", "对账", "业务记录"):
        tap("nav button", name)
        equal(page.evaluate("document.documentElement.scrollWidth<=innerWidth"), True, name + "没有横向溢出")
    equal(start(b, s).evaluate(FACTS), page.evaluate(FACTS), "另一台手机看到的一样")
    equal(s.errors, [], "页面没有报错")


if __name__ == "__main__":
    server, failed = Real(), 0
    build()
    with sync_playwright() as p:
        browser = getattr(p, os.environ.get("BROWSER", "chromium")).launch()
        for drill in [f for f in (drill_devices, drill_restore, drill_strangers, drill_shopkeeper) if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]]:
            try:
                drill(browser, server)
                print("通过", drill.__doc__)
            except Exception as err:
                failed += 1
                print("失败", drill.__doc__, str(err)[:1500])
                if os.environ.get("SHOT"):
                    browser.contexts[-1].pages[-1].screenshot(path=os.environ["SHOT"])
            server.offline = server.lose_reply = False
            for context in browser.contexts:
                context.close()
    if server.errors:
        failed += 1
        print("页面错误", server.errors[:5])
    sql(f"drop database if exists {DB} with (force)", "postgres")
    sys.exit(1 if failed else 0)
