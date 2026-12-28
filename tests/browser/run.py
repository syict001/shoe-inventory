"""浏览器测试：用模拟服务器跑 v3-next/，不连接 Supabase。

运行：pip install playwright && playwright install chromium && python tests/browser/run.py
"""
import json, mimetypes, os, sys, tempfile
from email.utils import formatdate
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
BASE = "https://syict001.github.io/shoe-inventory/"
KEY = "ledger-key-12345"
CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}


class Server:
    def __init__(self):
        self.head, self.rows, self.old, self.uploaded = None, {}, {}, 0
        self.offline, self.lose_reply, self.errors = None, False, []
        self.password, self.reset = "login-pass-1", None
        self.pages, self.drop_pages = 0, set()
        self.evidence = {}  # 库房发货时填的物流：销售单 → 内容
        self.photos, self.warehouse, self.published, self.loads = {}, None, None, 0

    def snapshot(self, since=0):
        rows = {t: [dict(r) for r in v.values() if r["rev"] > since] for t, v in self.rows.items()}
        return {"revision": self.head["revision"], "write_id": self.head["write_id"], "payload": {"version": 2, "since": since, "salt": self.head["salt"], "manifest": self.head["manifest"], "rows": rows}}

    def save(self, body):
        p, now = body["p_payload"], self.head["revision"] if self.head else 0
        if body["p_expected"] != now:
            return {"status": "conflict"}
        if self.head:
            self.old[now] = self.snapshot()
        self.head = {"revision": now + 1, "write_id": body["p_write_id"], "salt": p["salt"], "manifest": p["manifest"]}
        self.uploaded = sum(map(len, p["upserts"].values()))
        for t, count in p["counts"].items():
            table = self.rows.setdefault(t, {})
            for x in p["deletes"].get(t, []):
                table.pop(x, None)
            for r in p["upserts"].get(t, []):
                table[r["id"]] = {**r, "rev": now + 1}
            assert len(table) == count, t
        return {"status": "saved", "revision": now + 1}

    def handle(self, route):
        url, method = route.request.url, route.request.method
        if url.startswith(BASE):
            path = ROOT / (url[len(BASE):].split("?")[0].split("#")[0] or "index.html")
            path = path / "index.html" if path.is_dir() else path
            if not path.is_file():
                self.errors.append("缺少文件 " + str(path.relative_to(ROOT)))
                return route.fulfill(status=404)
            if method == "HEAD":  # 核对手机时间用
                return route.fulfill(status=200, headers={"Date": formatdate(usegmt=True)})
            return route.fulfill(body=path.read_bytes(), content_type=mimetypes.guess_type(path.name)[0] or "text/plain")
        if url.startswith("blob:"):
            print("说明：测试环境拦下了图片临时地址")  # 只有苹果内核会走到这里
        if ".supabase.co/" not in url or self.offline:
            return route.abort()
        reply = lambda body, status=200: route.fulfill(status=status, headers=CORS, content_type="application/json", body=json.dumps(body))
        if method == "OPTIONS":
            return reply({})
        body = json.loads(route.request.post_data or "{}")
        if "grant_type=password" in url:
            if body["password"] != self.password:
                return reply({"error_code": "invalid_credentials"}, 400)
            return reply({"access_token": "t", "refresh_token": "r", "expires_in": 3600, "user": {"id": "11111111-1111-4111-8111-111111111111", "email": "t@example.com", "app_metadata": {}, "is_anonymous": False}})
        if "/auth/v1/recover?" in url:
            self.reset = (body["email"], url)
            return reply({})
        if url.endswith("/auth/v1/user"):
            if route.request.headers.get("authorization") not in ("Bearer mail-token", "Bearer t"):
                return reply({"code": "bad_jwt", "message": "bad"}, 401)
            if method == "PUT":
                self.password = body["password"]
            return reply({"id": "11111111-1111-4111-8111-111111111111", "email": "t@example.com"})
        if url.endswith("/auth/v1/passkeys/registration/options"):
            self.passkey_asks = getattr(self, "passkey_asks", 0) + 1
            return reply({"challenge_id": "c%d" % self.passkey_asks, "options": {"challenge": "AAAA", "rp": {"id": "syict001.github.io", "name": "x"}, "user": {"id": "AAAA", "name": "t@example.com", "displayName": "t"}, "pubKeyCredParams": [{"type": "public-key", "alg": -7}]}})
        if url.endswith("inc_prod_load"):
            if not self.head:
                return reply(None)
            known = body["p_revision"] or 0
            self.loads += body["p_revision"] is None
            return reply({"same": True} if known == self.head["revision"] else self.snapshot(known))
        if url.endswith("inc_prod_load_start"):
            if not self.head:
                return reply(None)
            return reply({**{k: self.head[k] for k in ("revision", "write_id", "salt", "manifest")}, "counts": {t: len(v) for t, v in self.rows.items()}})
        if url.endswith("inc_prod_load_page"):
            self.pages += 1
            if self.pages in self.drop_pages:
                return route.abort()
            rows = sorted(self.rows.get(body["p_table"], {}).values(), key=lambda r: r["id"])
            return reply([r for r in rows if r["id"] > body["p_after"]][: body["p_limit"]])
        if url.endswith("photo_put"):
            self.photos[body["p_id"]] = body["p_body"]
            return reply(True)
        if url.endswith("photo_get"):
            return reply({x: self.photos[x] for x in body["p_ids"][:20] if x in self.photos})
        if url.endswith("photo_ids"):
            return reply(list(self.photos))
        if url.endswith("wh_prod_poll") and self.warehouse:
            return reply(self.warehouse)
        if url.endswith("wh_prod_publish") and self.warehouse:
            if self.warehouse.get("broken"):
                return reply({"code": "22023", "message": "invalid warehouse data"}, 400)
            self.published = body
            self.warehouse["ledger_rev"] = body["p_ledger"]
            return reply(self.warehouse)
        if url.endswith("wh_prod_shop_evidence"):
            value = self.evidence.get(body["p_sale"])
            return reply({"message": "x"}, 500) if value == "坏" else reply(value)
        if url.endswith("inc_prod_history"):
            return reply([{"revision": r, "saved_at": "2026-12-23T03:00:00Z"} for r in sorted(self.old, reverse=True)])
        if url.endswith("inc_prod_load_past"):
            old, at = self.old.get(body["p_revision"]), body["p_revision"]
            if not old:
                return reply(None)
            past = {t: [r for r in rows if self.rows.get(t, {}).get(r["id"], {}).get("rev") != r["rev"]] for t, rows in old["payload"]["rows"].items()}
            return reply({**old, "payload": {**old["payload"], "since": at, "rows": past}})
        if url.endswith("inc_prod_save"):
            result = self.save(body)
            if self.lose_reply:
                self.lose_reply = False
                return route.abort()
            return reply(result)
        return reply(None)


def equal(actual, expected, label):
    if actual != expected:
        raise AssertionError(f"{label}：应为 {expected!r}，实际 {actual!r}")


def until(page, script, label, seconds=15):
    for _ in range(seconds * 5):
        if page.evaluate(script):
            return
        page.wait_for_timeout(200)
    raise AssertionError("等待超时：" + label + "；页面：" + page.inner_text("body")[:200])


def open_app(browser, server):
    page = browser.new_context(viewport={"width": 390, "height": 844}, locale="zh-CN", service_workers="block", accept_downloads=True).new_page()
    page.context.route("**/*", server.handle)
    page.messages = []
    page.on("pageerror", lambda e: server.errors.append(str(e)[:200]))
    page.on("dialog", lambda d: (page.messages.append(d.message), d.accept()))
    page.expose_function("__said", lambda m: page.messages.append(m))
    page.add_init_script("document.addEventListener('bailing-message',e=>{__said(e.detail);if(!window.__keepMessages)document.getElementById('appMessage').close()})")
    page.goto(BASE + "v3-next/")
    page.wait_for_selector("#loginForm")
    return page


def login(page, password="login-pass-1"):
    page.fill("#loginForm [name=email]", "t@example.com")
    page.fill("#loginForm [name=password]", password)
    page.click("#loginForm [type=submit]")


def enter(browser, server):
    page = open_app(browser, server)
    login(page)
    page.wait_for_selector("#unlockForm")
    page.fill("[name=pass]", KEY)
    page.click("#unlockForm [type=submit]")
    until(page, "mode==='cloud'", "解锁账套")
    return page


def act(page, code):
    # 等待和操作必须在同一步里，否则会撞上每 5 秒一次的自动同步。
    idle = "while(saving||syncing||cloudBlocked)await new Promise(r=>setTimeout(r,50));"
    return page.evaluate("(async()=>{" + idle + "return await act(()=>" + code + ")})()")


BUY = "purchase(d,{supplier:'供货商',lines:[{sku:'A1',name:'靴',brand:'',color:'黑',category:'女鞋',size:'37',qty:%d,cost:50}],paid:0})"
customer = lambda name: "saveParty(d,'customers',null,{name:'" + name + "',contact:'',phone:'',address:'',delivery_address:'',notes:''},null)"
STOCK = "inventory(d).reduce((n,v)=>n+v.available,0)"


def test_login_and_ledger(b, s):
    page = open_app(b, s)
    login(page, "wrong-pass-9")
    until(page, "document.getElementById('authMsg').textContent.includes('不正确')", "密码错误提示")
    login(page)
    page.wait_for_selector("#enableCloudForm")
    page.fill("[name=key1]", KEY)
    page.fill("[name=key2]", KEY)
    page.click("#enableCloudForm [type=submit]")
    until(page, "mode==='cloud'&&dlg.open", "启用云端保存")
    equal("发到自己邮箱" in page.inner_text("dialog[open]"), True, "建好账本就给恢复码")
    page.evaluate("dlg.close()")
    equal(act(page, BUY % 10), True, "入库")
    if "供货商" in json.dumps(s.snapshot(), ensure_ascii=False):
        raise AssertionError("服务器上出现明文")
    again = enter(b, s)
    equal(again.evaluate(STOCK), 10, "重新登录后的库存")
    act(again, customer("只加一个客户"))
    equal(s.uploaded, 2, "只上传变动的记录和它那一段清单")


def test_focus_during_sync(b, s):
    a, other = enter(b, s), enter(b, s)
    a.evaluate("route('sale')")
    a.click("#app [name=party]")
    for i, ch in enumerate("ABCDEFGHIJKLMNOPQRST"):
        a.keyboard.type(ch)
        a.wait_for_timeout(300)
        if i == 3:
            act(other, customer("另一台"))
        equal(a.evaluate("document.activeElement.name"), "party", "输入焦点")
    equal(a.input_value("#app [name=party]"), "ABCDEFGHIJKLMNOPQRST", "输入内容")
    until(a, "d.customers.some(c=>c.name==='另一台')", "同步到另一台的改动")


def test_two_devices(b, s):
    a, other = enter(b, s), enter(b, s)
    for p in (a, other):
        until(p, "!saving&&!syncing", "空闲")
    other.evaluate("window.__r=act(()=>" + customer("同时B") + ");0")
    results = [a.evaluate("(async()=>await act(()=>" + customer("同时A") + "))()"), other.evaluate("window.__r")]
    equal(sorted(map(str, results)), ["False", "True"], "只有一台保存成功")
    a.wait_for_timeout(6500)
    names = "d.customers.map(c=>c.name).filter(n=>n.startsWith('同时')).join()"
    equal(a.evaluate(names), other.evaluate(names), "两台最终一致")


def test_disconnect(b, s):
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    s.lose_reply = True
    equal(act(page, customer("丢回应")), True, "服务器已保存但回应丢失")
    equal(page.evaluate("d.customers.filter(c=>c.name==='丢回应').length"), 1, "没有重复")
    until(page, "!saving&&!syncing", "空闲")
    s.offline = True
    equal(act(page, customer("断网")), False, "断网时不能显示成功")
    equal(page.evaluate("d.customers.filter(c=>c.name==='断网').length"), 0, "断网的单不残留")
    s.offline = False
    equal(act(page, customer("断网")), True, "恢复网络后能保存")


def test_month_lock(b, s):
    page = enter(b, s)
    act(page, "sale(d,{customer:'月结客户',lines:[{variant_id:d.variants[0].id,qty:1,price:100}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址'}})")
    last = page.evaluate("previousMonth(beijingDateKey(new Date()).slice(0,7))")
    page.evaluate("route('finance')")
    page.click('[data-ro-tab="monthly"]')
    equal(page.locator("#closeMonth").count(), 0, "本月没有锁定按钮")
    page.evaluate("m=>{const x=document.getElementById('monthlyStatementMonth');x.value=m;x.dispatchEvent(new Event('change'))}", last)
    until(page, "!saving&&!syncing", "空闲")
    page.click("#closeMonth")
    page.click("#monthLockForm [type=submit]")
    until(page, "closedThrough(d)==='" + last + "'&&!dlg.open", "锁定上月")
    page.wait_for_timeout(300)
    if "已锁定到 " + last not in page.inner_text("#monthLock"):
        raise AssertionError("页面没有显示锁定状态")
    code = "recordCustomerReceipt(d,d.sales.at(-1).id,{value:'10',date:'%s-15',method:'微信',token:'browser-token-00%s'})"
    equal(act(page, code % (last, "1")) is None, True, "锁定月份拒绝收款")
    if not any("已月结锁定" in m for m in page.messages):
        raise AssertionError("没有提示已锁定")
    until(page, "!saving&&!syncing", "空闲")
    page.click("#reopenMonth")
    page.fill("#monthLockForm [name=reason]", "补登记")
    page.click("#monthLockForm [type=submit]")
    until(page, "closedThrough(d)<'" + last + "'&&!dlg.open", "解锁")
    equal(act(page, code % (last, "2")), True, "解锁后可以补登记，提示：" + str(page.messages[-2:]))


def test_backup_restore(b, s):
    page = enter(b, s)
    before = page.evaluate("JSON.stringify(d)")
    until(page, "!saving&&!syncing", "空闲")
    page.evaluate("route('home')")
    with page.expect_download() as d:
        page.click('[data-action="backup"]')
    file = Path(tempfile.mkdtemp()) / "backup.json"
    d.value.save_as(file)
    act(page, BUY % 33)
    act(page, customer("备份后新增"))
    until(page, "!saving&&!syncing", "空闲")
    page.click("#testOwnerManage")
    page.click("#formalBackupCheck")
    form = "#formalBackupPrecheck "
    page.set_input_files(form + "[name=archive]", file)
    page.fill(form + "[name=password]", "wrong-key-99999")
    page.click(form + "[type=submit]")
    until(page, "document.querySelector('#formalBackupPrecheck output').textContent.includes('核对失败')", "错误密码被拒")
    equal(page.is_visible("#restoreBackup"), False, "核对失败不能恢复")
    page.set_input_files(form + "[name=archive]", file)
    page.fill(form + "[name=password]", KEY)
    page.click(form + "[type=submit]")
    page.wait_for_selector("#restoreNow", state="visible")
    page.click("#restoreNow")
    equal(page.evaluate("d.customers.some(c=>c.name==='备份后新增')"), True, "没输入“恢复”时不动账套")
    page.fill("[name=confirmRestore]", "恢复")
    until(page, "!saving&&!syncing", "空闲")
    with page.expect_download():
        page.click("#restoreNow")
    until(page, "!d.customers.some(c=>c.name==='备份后新增')&&!dlg.open", "恢复完成")
    equal(json.loads(page.evaluate("JSON.stringify(d)")), json.loads(before), "恢复后与备份时一致")
    equal(json.loads(enter(b, s).evaluate("JSON.stringify(d)")), json.loads(before), "重新登录后仍一致")


def test_history_restore(b, s):
    page = enter(b, s)
    before, version = page.evaluate("JSON.stringify(d)"), s.head["revision"]
    act(page, BUY % 21)
    act(page, customer("误录"))
    page.click("#testOwnerManage")
    page.click("#ledgerHistory")
    page.select_option("#ledgerVersion", str(version))
    page.click("#viewVersion")
    page.wait_for_selector("#restoreNow", state="visible")
    page.fill("[name=confirmRestore]", "恢复")
    until(page, "!saving&&!syncing", "空闲")
    with page.expect_download():
        page.click("#restoreNow")
    until(page, "!d.customers.some(c=>c.name==='误录')&&!dlg.open", "退回历史版本")
    equal(json.loads(enter(b, s).evaluate("JSON.stringify(d)")), json.loads(before), "与当时一致")


def test_double_click_sale(b, s):
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    before = page.evaluate("[d.sales.length,inventory(d).reduce((n,v)=>n+v.reserved,0)]")
    page.evaluate("route('sale')")
    page.evaluate("""openSaleConfirm(document.getElementById('entry'),{customer:'连点客户',lines:[{variant_id:d.variants[0].id,qty:1,price:100}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址'}},null)""")
    page.wait_for_selector("[data-sale-confirm-submit]")
    s.lose_reply = True  # 连点时又丢了服务器回应，最容易重复
    page.evaluate("(()=>{const x=document.querySelector('[data-sale-confirm-submit]');x.click();x.click();x.dispatchEvent(new MouseEvent('click',{bubbles:true}));x.onclick();})()")
    until(page, "!saving&&!syncing&&d.sales.length>" + str(before[0]), "开单保存")
    page.wait_for_timeout(6500)
    equal(page.evaluate("[d.sales.length,inventory(d).reduce((n,v)=>n+v.reserved,0)]"), [before[0] + 1, before[1] + 1], "连点只开一张单、只锁一双")
    equal(enter(b, s).evaluate("d.sales.length"), before[0] + 1, "重新登录后仍是一张")


def test_supplier_payment_void(b, s):
    page = enter(b, s)
    due = "financeBook(d).orders.find(o=>o.id===d.purchases[0].id).balance"
    before = page.evaluate(due)
    act(page, "recordFinancePayment(d,'purchase',d.purchases[0].id,'20','现金','',fdate(new Date()),'browser-pay-token-01')")
    equal(page.evaluate(due), before - 2000, "登记付款")
    page.evaluate("route('finance')")
    page.click('[data-ro-tab="payables"]')
    page.click('.finance-preview-party summary')
    until(page, "!saving&&!syncing", "空闲")
    page.click('[data-payable-history="' + page.evaluate("d.purchases[0].id") + '"]')
    page.click("[data-void-payment]")
    page.fill("#voidSupplierPaymentForm [name=reason]", "记错单")
    page.click("#voidSupplierPaymentForm [type=submit]")
    until(page, "!saving&&dlg.innerText.includes('已撤销')&&dlg.innerText.includes('记错单')", "撤销后显示记录")
    equal(page.locator("[data-void-payment]").count(), 0, "撤销后没有按钮")
    equal(enter(b, s).evaluate(due), before, "重新登录后待付已加回")


def test_void_purchase(b, s):
    page = enter(b, s)
    stock, count = page.evaluate(STOCK), page.evaluate("d.purchases.length")
    act(page, BUY.replace("A1", "Z9") % 6)
    equal(page.evaluate(STOCK), stock + 6, "录错的进货")
    wrong = page.evaluate("d.purchases.at(-1).id")
    until(page, "!saving&&!syncing", "空闲")
    page.evaluate("route('records')")
    page.evaluate("id=>showDetail('purchase',id)", wrong)
    page.click('[data-action="void-purchase:' + wrong + '"]')
    page.fill("dialog [name=reason]", "录错了")
    until(page, "!saving&&!syncing", "空闲")
    page.click("dialog form [type=submit]")
    until(page, "!saving&&dlg.innerText.includes('已作废')&&dlg.innerText.includes('录错了')", "详情显示已作废")
    equal(page.locator('[data-action^="void-purchase"]').count(), 0, "作废后没有按钮")
    again = enter(b, s)
    equal([again.evaluate(STOCK), again.evaluate("d.purchases.length")], [stock, count + 1], "重新登录后库存还原、原单还在")
    equal(again.evaluate("financeBook(d).orders.find(o=>o.id==='" + wrong + "').balance"), 0, "没有应付")
    again.evaluate("backupValidation.inspectBackupRecords(d,[],'production')")  # 备份核对规则认可作废流水


def test_password_reset(b, s):
    page = open_app(b, s)
    page.click("#forgotPassword")
    page.fill("#forgotForm [name=email]", "t@example.com")
    page.click("#forgotForm [type=submit]")
    until(page, "document.getElementById('forgotMsg').textContent.includes('重置邮件')", "已申请")
    equal(s.reset[0], "t@example.com", "申请的邮箱")
    if "v3-next" not in s.reset[1]:
        raise AssertionError("邮件没有指向 v3-next")
    page.goto("about:blank")
    page.goto(BASE + "v3-next/#error=access_denied&error_code=otp_expired")
    until(page, "document.getElementById('authMsg')?.textContent.includes('已失效')", "过期链接有提示")
    page.goto("about:blank")
    page.goto(BASE + "v3-next/#access_token=wrong&type=recovery")
    until(page, "document.getElementById('recoveryMsg')?.textContent.includes('无法验证')", "假链接被拒")
    page.goto("about:blank")
    page.goto(BASE + "v3-next/#access_token=mail-token&type=recovery")
    page.wait_for_selector("#recoveryForm", state="visible")
    equal(page.evaluate("location.hash"), "", "地址栏不留令牌")
    page.fill("[name=nextPassword]", "new-login-pass-2")
    page.fill("[name=repeatPassword]", "new-login-pass-2")
    page.click("#recoveryForm [type=submit]")
    until(page, "document.getElementById('recoveryMsg').textContent.includes('已重置')", "保存新密码")
    page = open_app(b, s)
    login(page)
    until(page, "document.getElementById('authMsg').textContent.includes('不正确')", "旧密码失效")
    login(page, "new-login-pass-2")
    page.wait_for_selector("#unlockForm")
    page.fill("[name=pass]", KEY)
    page.click("#unlockForm [type=submit]")
    until(page, "mode==='cloud'&&d.purchases.length>0", "原加密密码仍能打开账套")
    s.password = "login-pass-1"


# 把等待时间缩短到 1/20，用来测慢网和断线
SLOW = """(()=>{const s=window.setTimeout;window.setTimeout=(f,t,...a)=>s(f,t>=20000&&t<1e6?t/20:t,...a);
const f=window.fetch;window.fetch=async(u,o)=>{const r=await f(u,o);if(!String(u).endsWith('inc_prod_load')||!window.__chunks)return r;
const b=new Uint8Array(await r.arrayBuffer()),n=window.__chunks;return new Response(new ReadableStream({async start(c){for(let i=0;i<n;i++){
await new Promise((k,x)=>{s(k,window.__gap);o.signal.addEventListener('abort',()=>x(new DOMException('aborted','AbortError')))}).catch(e=>{c.error(e);throw e});
c.enqueue(b.slice(Math.floor(b.length*i/n),Math.floor(b.length*(i+1)/n)))}c.close()}}),{status:200})}})()"""


def test_slow_network(b, s):
    page = open_app(b, s)
    page.evaluate(SLOW)
    page.evaluate("window.__chunks=1;window.__gap=4000")
    login(page)
    until(page, "document.getElementById('authMsg').textContent.includes('网络太慢')", "完全没数据时用中文说明")
    page.evaluate("window.__chunks=10;window.__gap=500")  # 相当于下载 100 秒，但一直有数据
    login(page)
    page.wait_for_selector("#unlockForm")
    s.loads = 0
    page.fill("[name=pass]", "wrong-key-99999")
    page.click("#unlockForm [type=submit]")
    until(page, "document.getElementById('unlockMsg').textContent.includes('恢复码不对')", "加密密码错误")
    page.fill("[name=pass]", KEY)
    page.click("#unlockForm [type=submit]")
    until(page, "mode==='cloud'", "慢但没断的网络能打开")
    equal(s.loads, 0, "登录时下载过，解锁不再下第二遍")


def test_recover_with_changes_only(b, s):
    a, other = enter(b, s), enter(b, s)
    until(a, "!saving&&!syncing", "空闲")
    a.evaluate("window.__full=0;(()=>{const f=window.fetch;window.fetch=(u,o)=>{if(String(u).endsWith('inc_prod_load')&&JSON.parse(o.body).p_revision===null)window.__full++;return f(u,o)}})()")
    act(other, customer("别人先存"))
    equal(act(a, customer("撞上")), False, "冲突不覆盖")
    until(a, "!cloudBlocked&&!syncing&&d.customers.some(c=>c.name==='别人先存')", "自动补上别人的变动")
    s.offline = True
    equal(act(a, customer("断线中")), False, "断线不算成功")
    s.offline = False
    until(a, "!cloudBlocked&&!syncing", "恢复连接")
    equal(act(a, customer("断线中")), True, "恢复后能保存")
    equal(a.evaluate("window.__full"), 0, "恢复时不重新下载整本账")
    equal(enter(b, s).evaluate("d.customers.filter(c=>c.name==='断线中').length"), 1, "没有重复")


def test_login_expiry_keeps_draft(b, s):
    page = enter(b, s)
    page.evaluate("route('sale')")
    page.fill("#app [name=party]", "填到一半的客户")
    page.evaluate("(()=>{const r=Date.now;window.__shift=3600001;Date.now=()=>r()+window.__shift;checkLoginDeadline()})()")
    page.wait_for_timeout(300)
    equal(page.locator("#loginLock").count(), 0, "满一小时不再锁住")
    page.evaluate("lockLogin()")
    page.wait_for_selector("#loginLock")
    page.keyboard.press("Escape")
    equal(page.locator("#loginLock").is_visible(), True, "按返回键不能绕过")
    before = s.head["revision"]
    page.wait_for_timeout(5500)
    page.fill("#loginLock [name=password]", "wrong-pass-9")
    page.click("#loginLock [type=submit]")
    until(page, "document.querySelector('#loginLock [role=status]').textContent.includes('不正确')", "错误密码被拒")
    page.fill("#loginLock [name=password]", "login-pass-1")
    page.click("#loginLock [type=submit]")
    until(page, "!document.getElementById('loginLock')", "重新登录")
    equal(page.input_value("#app [name=party]"), "填到一半的客户", "草稿还在")
    until(page, "!saving&&!syncing&&!cloudBlocked", "空闲")
    equal(act(page, customer("续登后保存")), True, "续登后能保存")
    equal(s.head["revision"], before + 1, "只保存一次")
    page.evaluate("lockLogin()")
    page.wait_for_selector("#loginLock")
    page.click("#loginLock [data-lock-exit]")
    page.wait_for_selector("#loginForm")
    equal(page.evaluate("d"), None, "退出后清掉账本")


def test_trial_warns(b, s):
    empty = Server()
    page = open_app(b, empty)
    login(page)
    page.click("#continueNewShop")
    until(page, "mode==='preview'", "进入试用")
    act(page, BUY % 3)
    page.click("#testOwnerManage")
    page.click("#warehouseAccountsLine")
    equal(any("不能建库房账号" in m for m in page.messages), True, "体验里点库房账号有说明")
    page.evaluate("dlg.close()")
    page.wait_for_timeout(400)
    equal(page.evaluate("dlg.open"), False, "关掉管理后不会又弹出来")
    page.evaluate("document.getElementById('account').click()")
    until(page, "mode==='gate'", "退出试用")
    if not any("没有保存" in m for m in page.messages):
        raise AssertionError("退出试用没有提醒")
    equal(empty.head, None, "试用不写服务器")


JPEG = "(()=>{const c=document.createElement('canvas');c.width=300;c.height=200;const x=c.getContext('2d');x.fillStyle='#0a0';x.fillRect(0,0,300,200);x.fillStyle='#fff';x.fillText('photo',90,90);return c.toDataURL('image/jpeg',.55)})()"


def test_photos_stored_apart(b, s):
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    page.evaluate("window.__p=" + JPEG)
    equal(act(page, "saleWithExtras(d,{customer:'照片客户',lines:[{variant_id:d.variants[0].id,qty:1,price:100}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址'}},window.__p)"), True, "带照片开单")
    equal([len(s.photos), page.evaluate("JSON.stringify(d).includes('data:image')")], [1, False], "照片不在账本里")
    if any("data:image" in x or len(x) < 100 for x in s.photos.values()):
        raise AssertionError("照片没有加密")
    again = enter(b, s)
    again.evaluate("showRelatedDocumentRows('sale',d.sales.at(-1).id)")
    until(again, "[...dlg.querySelectorAll('img.photo')].some(x=>x.naturalWidth===300)", "另一台能看到照片")
    again.evaluate("dlg.close();route('home')")
    with again.expect_download() as got:
        again.click('[data-action="backup"]')
    file = Path(tempfile.mkdtemp()) / "photos.json"
    got.value.save_as(file)
    s.photos.clear()  # 假设云端照片丢了，从备份恢复
    until(again, "!saving&&!syncing", "空闲")
    again.click("#testOwnerManage")
    again.click("#formalBackupCheck")
    again.set_input_files("#formalBackupPrecheck [name=archive]", file)
    again.fill("#formalBackupPrecheck [name=password]", KEY)
    again.click("#formalBackupPrecheck [type=submit]")
    until(again, "document.querySelector('#formalBackupPrecheck output').textContent.includes('照片齐全')", "备份里有照片")
    again.fill("[name=confirmRestore]", "恢复")
    until(again, "!saving&&!syncing", "空闲")
    with again.expect_download():
        again.click("#restoreNow")
    until(again, "!dlg.open", "恢复完成")
    equal(len(s.photos), 1, "照片重新上传")
    last = enter(b, s)
    last.evaluate("showRelatedDocumentRows('sale',d.sales.at(-1).id)")
    until(last, "[...dlg.querySelectorAll('img.photo')].some(x=>x.naturalWidth===300)", "恢复后照片能看")


def test_warehouse_sync_status(b, s):
    s.warehouse = {"enabled": True, "ledger_rev": 0, "shipped": []}
    page = enter(b, s)
    page.evaluate("route('home')")
    until(page, "document.getElementById('warehouseSync')?.textContent.includes('已收到')", "同步成功有显示")
    s.warehouse["broken"] = True
    act(page, customer("触发同步"))
    until(page, "document.getElementById('warehouseSync')?.textContent.includes('还没收到')", "同步失败有显示")
    s.warehouse.pop("broken")
    until(page, "document.getElementById('warehouseSync')?.textContent.includes('已收到')", "自动恢复", 25)
    n = page.evaluate("""(()=>{const x=structuredClone(d),s=x.sales.at(-1),at=i=>new Date(Date.now()-i*60000).toISOString();x.sales=[];x.shipments=[];x.sale_lines=[];
for(let i=0;i<3000;i++){x.sales.push({...s,id:'S'+i,status:'已发货'});x.shipments.push({id:'H'+i,sale_id:'S'+i,shipped_at:at(i),doc_no:'FH'+i})}
const v=buildWarehouseView(x,Date.now(),['S2900']).orders;return [v.length,v.some(o=>o.id==='S0'),v.some(o=>o.id==='S2900')]})()""")
    equal(n, [501, True, True], "三千单也只传最近的和没入账的")
    s.warehouse = None


def test_warehouse_supplier_setting(b, s):
    s.warehouse = {"enabled": True, "ledger_rev": 0, "shipped": []}
    page = enter(b, s)
    act(page, """(()=>{for(const [sup,sku] of [['甲厂','WM1'],['乙厂','WM2']])purchase(d,{supplier:sup,lines:[37,38].map(z=>({sku,name:'靴',brand:'',color:'黑',category:'女鞋',size:String(z),qty:4,cost:77,box_no:'5',box_title:''})),paid:0});
const v=k=>d.variants.filter(x=>d.products.find(p=>p.id===x.product_id).sku===k);
sale(d,{customer:'秘密客户',lines:[...v('WM1'),...v('WM2')].map(x=>({variant_id:x.id,qty:1,price:155})),paid:0,delivery:{recipient:'收货的',phone:'13800138000',delivery_address:'沈阳'}});notifyWarehouse(d,d.sales.at(-1).id)})()""")
    view = lambda: page.evaluate("JSON.stringify(buildWarehouseView(d))")
    off = view()
    equal(["甲厂" in off, "秘密客户" in off, "supplier" in off, "cost" in off], [False] * 4, "默认不给供货商、客户和进价")
    # 打开开关：账本保存成功，资料里才有供货商
    page.evaluate("openWarehouseAccounts()")
    box = page.locator("#warehouseSupplierSwitch")
    equal(box.is_checked(), False, "默认关")
    box.click()
    until(page, "warehouseSeesSupplier(d)&&!document.getElementById('warehouseSupplierSwitch').disabled", "开关已保存")
    equal(["甲厂" in view(), "秘密客户" in view(), "cost" in view()], [True, False, False], "打开后只多出供货商")
    page.evaluate("dlg.close()")
    until(page, "!dlg.open&&!navClosePending&&!navState?.layer", "窗口关好")
    snapshot = """()=>{const v=buildWarehouseView(d);acceptWarehouse({revision:5,stock:v.stock.map(x=>({by_supplier:[],...x,available:x.physical-x.reserved})),orders:v.orders.map(o=>({id:o.id,number:o.number,status:o.status==='shipped'?'已发货':'待发货',date:'2026-12-23',created_at:o.ordered_at,recipient:o.recipient,phone:o.phone,delivery_address:o.address,picking_note:'',items:o.items,shipment:'',shipped_at:o.shipped_at||null}))});
mode='warehouse';warehouseAuth.active=()=>true;syncWarehouse=async()=>{};document.body.dataset.warehouse='1';screen='ship';resetNavigation();render()}"""
    page.evaluate(snapshot)
    text = lambda: page.evaluate("document.getElementById('app').innerText")
    equal(["供货商：甲厂" in text(), "供货商：乙厂" in text()], [True, True], "库房按供货商配货")
    page.select_option("#shipSupplier", label="甲厂")
    equal("WM1" in text(), True, "库房可按供货商筛选")
    page.evaluate("route('stock')")
    page.click(".stock-advanced summary")
    equal(page.locator("label:has([data-stock-query=supplier])").is_visible(), True, "库存页看得到供货商筛选")
    page.locator("label:has([data-stock-query=supplier])").get_by_role("button").click()
    page.locator("#shoeSelectWheel [role=option]", has_text="甲厂").click()
    page.wait_for_timeout(400)
    if page.locator("#shoeSelectWheel[open]").count():
        page.locator("#shoeSelectWheel button", has_text="确定").click()
    page.wait_for_timeout(700)
    equal(["WM1" in text(), "WM2" in text()], [True, False], "库存按供货商筛选")
    page.evaluate("warehouseStockDetail('w-'+warehouseSnapshot.stock.findIndex(x=>x.model==='WM1'))")
    detail = page.locator("#detail").inner_text()
    equal(["第 5 箱" in detail, "供货商：甲厂" in detail, "77" in detail], [True, True, False], "详情有批次和箱号，没有进价")
    page.evaluate("dlg.close();stockQuery.supplier='';warehouseStockBoxes()")
    equal(["第 5 箱" in text(), "WM2" in text()], [True, True], "库房按箱查")
    page.close()
    # 关掉：供货商标题和筛选都没有，按箱仍可用
    page = enter(b, s)
    page.evaluate("openWarehouseAccounts()")
    equal(page.locator("#warehouseSupplierSwitch").is_checked(), True, "重新打开后设置还在")
    page.locator("#warehouseSupplierSwitch").click()
    until(page, "!warehouseSeesSupplier(d)&&!document.getElementById('warehouseSupplierSwitch').disabled", "关掉已保存")
    page.evaluate("dlg.close()")
    until(page, "!dlg.open&&!navClosePending&&!navState?.layer", "窗口关好")
    page.evaluate(snapshot)
    equal(["供货商" in page.evaluate("document.getElementById('app').innerText"), page.locator("#shipSupplier").count()], [False, 0], "关掉后发货页没有供货商")
    page.evaluate("route('stock')")
    page.evaluate("document.querySelector('.stock-advanced').open=true")
    equal(page.locator("label:has([data-stock-query=supplier])").is_visible(), False, "没授权就看不到供货商筛选")
    page.evaluate("warehouseStockBoxes()")
    shown = page.evaluate("document.getElementById('app').innerText")
    equal(["第 5 箱" in shown, "甲厂" in shown], [True, False], "关掉后按箱仍可用")
    page.close()
    s.warehouse = None


def test_purchase_supplier_contact(b, s):
    page = enter(b, s)
    act(page, """(()=>{for(const x of [{name:'资料甲厂',contact:'张姐',phone:'13800138000',address:'广州市甲路1号'},{name:'资料乙厂',contact:'李哥',phone:'',address:'温州市乙路2号'}])saveParty(d,'suppliers',null,x)})()""")
    page.evaluate("route('purchase')")
    box = page.locator("[data-purchase-supplier-contact]")
    pick = lambda name: page.evaluate("n=>{const i=document.getElementById('partyInput');i.value=n;i.dispatchEvent(new Event('input',{bubbles:true}))}", name)
    equal(box.is_visible(), False, "没选供货商时不显示")
    pick("资料甲厂")
    equal(box.inner_text().split("\n"), ["联系人：张姐", "电话：13800138000", "地址：广州市甲路1号"], "显示联系人、电话、地址")
    pick("资料乙厂")
    equal(box.inner_text().split("\n"), ["联系人：李哥", "电话：未填写", "地址：温州市乙路2号"], "换一家就跟着换，没填就直说")
    pick("新名字")
    equal(box.is_visible(), False, "新名称不显示")
    page.close()


def test_other_languages(b, s):
    page = open_app(b, s)
    loaded = "performance.getEntriesByType('resource').filter(x=>x.name.includes('translations-')).length"
    equal(page.evaluate(loaded), 0, "中文界面不下载补充译文")
    for lang, words in [("en", ["The email link is invalid.", "line 3 exceeds the pairs", "Right"]), ("ja", ["メールのリンクが無効です。", "3行目が販売できる足数", "右"])]:
        page.evaluate("l=>{const p=document.getElementById('interfaceLanguage');p.value=l;p.dispatchEvent(new Event('change',{bubbles:true}))}", lang)
        until(page, "interfaceLanguage.translate('邮件链接无效。')!=='邮件链接无效。'", "补充译文下载完")
        until(page, "!/[通免]行|免登录/.test(document.getElementById('app').innerText)", "登录页没有漏译")
        said = page.evaluate("['邮件链接无效。','第 3 行超过本单可开的数量（最多 5 双）','右'].map(x=>interfaceLanguage.translate(x))")
        equal([w in t for w, t in zip(words, said)], [True] * 3, "报错也有译文 " + str(said))
    page.close()


def test_finance_totals_first(b, s):
    page = enter(b, s)
    act(page, "(()=>{purchase(d,{supplier:'毛利厂',lines:[{sku:'ML1',name:'靴',brand:'',color:'黑',category:'女鞋',size:'37',qty:9,cost:50}],paid:0});for(let i=0;i<6;i++){sale(d,{customer:'毛利客'+i,lines:[{variant_id:d.variants.at(-1).id,qty:1,price:80}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'沈阳'}});const id=d.sales.at(-1).id;notifyWarehouse(d,id);ship(d,id)}})()")
    page.set_viewport_size({"width": 390, "height": 844})
    page.evaluate("route('finance')")
    for tab, box in [("profit", "[data-profit-totals]"), ("monthly", "[data-monthly-totals]")]:
        page.click(f'[data-ro-tab="{tab}"]')
        spot = page.locator(box).bounding_box()
        equal(spot["y"] + spot["height"] < 844, True, "合计在第一屏")
        equal(page.evaluate("q=>!!(document.querySelector(q).compareDocumentPosition(document.querySelector('.finance-adaptive-list,[data-profit-items],[data-monthly-list]'))&4)", box), True, "合计在明细前面")
        if tab == "profit":
            revenue, cost, profit = [round(float(x) * 100) for x in page.locator(box + " strong").all_inner_texts()]
            equal(profit, revenue - cost, "毛利等于销售额减成本")
            rows = page.evaluate("(()=>{const p=financePeriod(financeBook(d),fdate(new Date()),fdate(new Date()));return financeProfitTrace(d,p).reduce((n,r)=>n+r.margin,0)})()")
            equal(profit, rows, "合计等于下面每笔相加")
        page.click(f'[data-ro-tab="{tab}"]')
    page.close()


def test_profit_table(b, s):
    page = enter(b, s)
    # 37 码 2 双、38 码 1 双，进价 50 卖 80；38 码退回 1 双
    act(page, """(()=>{purchase(d,{supplier:'表格厂',lines:[37,38].map(z=>({sku:'BG1',name:'靴',brand:'',color:'黑',category:'女鞋',size:String(z),qty:9,cost:50})),paid:0});
const vs=d.variants.slice(-2);sale(d,{customer:'表格客',lines:[{variant_id:vs[0].id,qty:2,price:80},{variant_id:vs[1].id,qty:1,price:80}],paid:0,delivery:{recipient:'小李',phone:'13800138000',delivery_address:'沈阳'}});const id=d.sales.at(-1).id;notifyWarehouse(d,id);ship(d,id);
decide(d,requestReturn(d,{shipment_line_id:d.shipment_lines.at(-1).id,quantity:1,reason:'x',refund:0,resale_price:60}),true)})()""")
    page.set_viewport_size({"width": 390, "height": 844})
    page.evaluate("route('finance')")
    page.click('[data-ro-tab="profit"]')
    row = page.locator("[data-profit-items] tbody tr", has_text="BG1")
    cells = lambda r: [x.strip() for x in r.locator("td").all_inner_texts()]
    equal([row.count(), cells(row)[1:]], [1, ["2", "160", "100", "60"]], "同款同色一行，退货已扣")
    equal(["黑/37、38" in cells(row)[0], "含退货 1 双" in cells(row)[0]], [True, True], "写明尺码和退货")
    equal(row.bounding_box()["height"] < 100, True, "一行不占半屏")
    margins = lambda: [float(x) for x in page.locator("[data-profit-items] tbody td:last-child").all_inner_texts()]
    page.click('[data-profit-sort="margin"]')
    equal(margins(), sorted(margins(), reverse=True), "点列名排序")
    page.click("[data-profit-direction]")
    equal(margins(), sorted(margins()), "可以反过来排")
    row.locator("[data-profit-item]").click()
    equal([cells(r) for r in page.locator("[data-profit-sizes] tbody tr").all()], [["37", "2", "160", "100", "60"], ["38", "0", "0", "0", "0"]], "各尺码")
    equal(page.locator("[data-profit-records] tbody tr").count(), 3, "每一笔，包括退货")
    page.locator("[data-profit-records] a").first.click()
    equal(page.evaluate("dlg.open"), True, "能打开原单")
    page.evaluate("dlg.close()")
    page.wait_for_timeout(400)
    for lang in ["en", "ja", "zh"]:
        page.evaluate("l=>{const p=document.getElementById('interfaceLanguage');p.value=l;p.dispatchEvent(new Event('change',{bubbles:true}))}", lang)
        page.wait_for_timeout(500)
        equal(page.evaluate("[...document.querySelectorAll('.statement-table')].every(t=>t.getBoundingClientRect().right<=innerWidth)"), True, lang + " 表格不超出屏幕")
    page.locator("[data-profit-item]").first.click()
    equal(page.locator("[data-profit-items]").count(), 1, "返回全部商品")
    page.close()


def test_finance_by_date(b, s):
    page = enter(b, s)
    ranges = page.evaluate("financeQuickRanges('2027-03-01').map(x=>[x.key,x.from,x.to].join(' '))")
    equal(ranges, ["today 2027-03-01 2027-03-01", "yesterday 2027-02-28 2027-02-28", "before 2027-02-27 2027-02-27", "month 2027-03-01 2027-03-01", "lastMonth 2027-02-01 2027-02-28"], "跨月也算对")
    # 今天、昨天、前天各发一单，毛利分别是 10、20、30 元
    act(page, "(()=>{purchase(d,{supplier:'日期厂',lines:[{sku:'RQ1',name:'靴',brand:'',color:'黑',category:'女鞋',size:'37',qty:9,cost:50}],paid:0});for(let i=0;i<3;i++){sale(d,{customer:'日期客'+i,lines:[{variant_id:d.variants.at(-1).id,qty:1,price:60+i*10}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'沈阳'}});const id=d.sales.at(-1).id;notifyWarehouse(d,id);ship(d,id);d.shipments.at(-1).shipped_at=new Date(Date.now()-i*86400000).toISOString()}})()")
    page.evaluate("route('finance')")
    page.click('[data-ro-tab="profit"]')
    profit = lambda: float(page.locator("[data-profit-value]").inner_text())
    base = page.evaluate("fdate(new Date())")
    for key, money in [("yesterday", 20), ("before", 30)]:
        page.click(f'[data-ro-when="{key}"]')
        equal(page.get_attribute(f'[data-ro-when="{key}"]', "aria-pressed"), "true", "选中的亮着")
        equal(profit(), money, key + " 的毛利")
    day = page.evaluate("financeQuickRanges(fdate(new Date()))[2].from")
    equal(page.locator("#financePreviewFrom").count(), 0, "平时不显示起止日期")
    page.click('[data-ro-when="pick"]')
    page.fill("#financePreviewFrom", day)
    page.dispatch_event("#financePreviewFrom", "change")
    page.fill("#financePreviewTo", page.evaluate("financeQuickRanges(fdate(new Date()))[1].from"))
    page.dispatch_event("#financePreviewTo", "change")
    equal(profit(), 50, "自己选两天，合计两天")
    page.click('[data-ro-tab="flows"]')
    equal(page.input_value("#financePreviewFrom"), day, "切到收付流水，日期不变")
    a, z = [page.locator(x).bounding_box() for x in ("#financePreviewFrom", "#financePreviewTo")]
    equal([a["x"] + a["width"] <= z["x"], z["x"] + z["width"] <= 390], [True, True], "两个日期框不重叠、不出屏幕")
    page.click('[data-ro-when="today"]')
    equal(page.locator("[data-ro-day]").last.is_disabled(), True, "今天没有后一天")
    page.click('[data-ro-tab="profit"]')
    for step, money in [(0, 20), (0, 30), (1, 20)]:
        page.locator("[data-ro-day]").nth(step).click()
        equal(profit(), money, "一天一天翻")
    equal(page.get_attribute('[data-ro-when="yesterday"]', "aria-pressed"), "true", "翻到昨天，昨天也亮")
    page.locator("[data-ro-day]").last.click()
    equal(page.inner_text("[data-ro-range]"), base, "翻回今天")
    page.close()


STATEMENT = """(()=>{purchase(d,{supplier:'对账厂',lines:[37,38].map(z=>({sku:'DZ1',name:'靴',brand:'',color:'黑',category:'女鞋',size:String(z),qty:9,cost:50})),paid:0});
const vs=d.variants.slice(-2),to={recipient:'小李',phone:'13800138000',delivery_address:'沈阳'},t=fdate(new Date()),y=new Date(Date.now()-86400000).toISOString();
sale(d,{customer:'对账客',lines:vs.map(v=>({variant_id:v.id,qty:5,price:100})),paid:0,delivery:to});const id=d.sales.at(-1).id;notifyWarehouse(d,id);ship(d,id);d.sales.at(-1).created_at=y;
const l=d.shipment_lines.filter(x=>d.sale_lines.find(s=>s.id===x.sale_line_id).sale_id===id)[0];
decide(d,requestReturn(d,{shipment_line_id:l.id,quantity:2,reason:'不合脚',refund:0,resale_price:60}),true);
recordCustomerReceipt(d,id,{value:'500',date:t,method:'现金',token:crypto.randomUUID()})})()"""


def test_customer_statement(b, s):
    page = enter(b, s)
    act(page, STATEMENT)
    page.set_viewport_size({"width": 390, "height": 844})
    page.evaluate("route('finance')")
    page.click('[data-ro-tab="customers"]')
    cells = lambda q: [x.replace("\n", " ").strip() for x in page.locator(q).all_inner_texts()]
    row = "[data-statement-customers] tbody tr:has-text('对账客') td"
    equal(cells(row), ["对账客 ›", "0/0", "200/2", "500", "-700"], "今天：退 2 双、收 500")
    page.locator("[data-cs-day]").first.click()
    equal(cells(row), ["对账客 ›", "1000/10", "0/0", "0", "1000"], "前一天：销售 10 双")
    equal([page.locator(".finance-preview-tiles").count(), page.locator("[data-customer-totals]").bounding_box()["y"] < 400], [0, True], "合计在最上面")
    page.fill("#customerStatementDate", page.evaluate("fdate(new Date())"))
    page.dispatch_event("#customerStatementDate", "change")
    equal(page.locator("[data-cs-day]").last.is_disabled(), True, "日历选回今天，没有后一天")
    page.click("[data-cs-search]")
    page.fill("#customerStatementSearch", "对账客")
    equal(page.locator("[data-statement-customers] tbody tr").count(), 1, "可搜客户")
    page.click("[data-statement-customers] [data-customer-statement]")
    equal("¥300" in page.inner_text("[data-statement-head]"), True, "累计欠款")
    equal(cells("[data-statement-summary] dd"), ["1000", "0/0", "200/2", "-200/-2", "500", "0", "700", "300"], "当日小计")
    equal(cells("[data-statement-history] tbody tr:not(.statement-extra) td:not(:first-child)"), ["0/0", "200/2", "500", "300", "1000/10", "0/0", "0", "1000"], "历史每天的销售、退货、收款、结余")
    equal([x.split("\t")[1:3] for x in page.locator("[data-statement-events] tbody tr").all_inner_texts()], [["退货", "200/2"], ["收款", "500"]], "当天每一笔")
    page.locator("[data-statement-events] a").first.click()
    equal(page.evaluate("dlg.open"), True, "能打开原单")
    page.evaluate("dlg.close()")
    page.wait_for_timeout(400)
    page.click("[data-statement-share]")
    equal(page.evaluate("dlg.querySelector('img').src.length>20000"), True, "对账单图片")
    page.evaluate("dlg.close()")
    page.wait_for_timeout(400)
    page.click("[data-statement-receipt]")
    page.fill("#customerReceiptForm [name=amount]", "50")
    page.evaluate("(()=>{const m=dlg.querySelector('[name=method]');if(!m.value)m.selectedIndex=1})()")
    page.click("#customerReceiptForm [type=submit]")
    until(page, "!dlg.open&&document.querySelector('[data-statement-head]').innerText.includes('250')", "就地收款，欠款马上变")
    page.locator("[data-statement-history] [data-cs-day]").last.click()
    equal(cells("[data-statement-summary] dd")[1], "1000/10", "点历史里的某一天就看那天")
    page.close()


SHARE_KINDS = {
    "能分享": "navigator.canShare=x=>x.files.every(f=>f instanceof File&&f.size>0);navigator.share=async x=>{window.sent=x.files.map(f=>[f.name,f.type,f.size>500])}",
    "不能分享": "navigator.canShare=undefined;navigator.share=undefined",
    "微信": "navigator.canShare=()=>true;navigator.share=async()=>{throw Error('x')};Object.defineProperty(navigator,'userAgent',{get:()=>'iPhone MicroMessenger/8.0'})",
}


def test_share_images(b, s):
    """对账单、订货图片、配货单：能分享才有按钮而且真的发得出文件；不能分享和微信里只写怎么做。"""
    page = enter(b, s)
    if page.evaluate("!d.customers.some(x=>x.name==='对账客')"):
        act(page, STATEMENT)
    act(page, "d.shops[0].purchase_drafts=[]")
    act(page, """(()=>{const g=[{sku:'图1',name:'靴',color:'黑',category:'女鞋',size:'37',qty:2,cost:50,brand:''}];
        savePendingPurchase(d,null,crypto.randomUUID(),{supplier:'图厂',lines:g,paid:0,memo:'',method:'微信',delivery:{recipient:'收',phone:'13800138000',address:'地址'}},g,'',false);
        purchase(d,{supplier:'图厂',lines:g,paid:0});
        window.shareSale=sale(d,{customer:'图客',lines:[{variant_id:d.variants.at(-1).id,qty:1,price:100}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址'}})})()""")
    page.evaluate("window.shareSale=d.sales.at(-1).id")
    opens = {
        "对账单": ("(()=>{const t=fdate(new Date());customerStatementUI.id=buildCustomerStatement(d,financeBook(d),{from:'2000-01-01',to:t}).customers.find(x=>x.party==='对账客').id;shareCustomerStatement(customerStatementData(financeBook(d),t,t),t,true)})()", "[data-share-statement]", "image/png"),
        "订货图片": ("openSavedSupplierOrder(purchaseDrafts(d)[0].id)", "[data-share-order]", "image/jpeg"),
        "配货单": ("warehouseReminder(shareSale)", "#pickingShareImage", "image/jpeg"),
    }
    page.set_viewport_size({"width": 390, "height": 844})
    for kind, setup in SHARE_KINDS.items():
        page.evaluate("(()=>{for(const k of ['canShare','share'])Object.defineProperty(navigator,k,{writable:true,configurable:true,value:undefined})})()")
        page.evaluate("(()=>{" + setup + "})()")
        for name, (go, button, kind_of_file) in opens.items():
            page.evaluate("window.sent=null")
            page.evaluate(go)
            try:
                page.wait_for_selector("dialog[open] img.picking-image", timeout=8000)
            except Exception:
                raise AssertionError(f"{kind} {name} 没有打开图片：" + page.evaluate("dlg.open+' '+dlg.innerText.slice(0,300)") + str(page.messages[-3:] if hasattr(page,'messages') else ''))
            equal(page.locator(button).count(), 1 if kind == "能分享" else 0, name + "分享按钮 · " + kind)
            hint = page.locator("[data-image-send-hint]")
            if kind == "能分享":
                page.click(button)
                page.wait_for_function("sent")
                equal([x[1:] for x in page.evaluate("sent")], [[kind_of_file, True]], name + "真的交出图片")
            else:
                equal(("长按" if kind == "微信" else "保存图片") in hint.inner_text(), True, name + "写明怎么发 · " + kind)
                equal(page.locator("dialog[open] .picking-download").count(), 0 if kind == "微信" or name == "配货单" else 1, name + "保存入口 · " + kind)
            if os.environ.get("SHOTS"):
                page.screenshot(path=f"{os.environ['SHOTS']}/{list(SHARE_KINDS).index(kind)}-{list(opens).index(name)}.png")
            page.evaluate("dlg.close()")
            page.wait_for_timeout(400)
    act(page, "d.shops[0].purchase_drafts=[]")
    page.close()


def test_statement_follows_database(b, s):
    read = "(()=>{const t=fdate(new Date()),c=buildCustomerStatement(d,financeBook(d),{from:'2000-01-01',to:t}).customers.find(x=>x.party==='对账客');return [c.bought,c.back,c.paid,c.closing]})()"
    first = enter(b, s)
    before = s.head["revision"]
    act(first, STATEMENT.replace("对账厂", "联动厂").replace("DZ1", "LD1") if first.evaluate("!d.customers.some(x=>x.name==='对账客')") else "null")
    until(first, "!saving&&!syncing", "存完")
    shown = first.evaluate(read)
    equal(s.head["revision"] >= before, True, "写进了数据库")
    # 另一台设备：全新的浏览器，只能从数据库读
    second = enter(b, s)
    equal(second.evaluate(read), shown, "另一台设备看到同样的对账")
    act(second, "recordCustomerReceipt(d,d.sales.find(x=>x.customer_id===d.customers.find(c=>c.name==='对账客').id).id,{value:'100',date:fdate(new Date()),method:'现金',token:crypto.randomUUID()})")
    until(first, "(" + read + ")[3]===" + str(shown[3] - 10000), "第二台收 100，第一台自动少欠 100", 40)
    first.close()
    second.close()


def test_tap_outside_closes(b, s):
    page = enter(b, s)
    if page.evaluate("!d.returns.length"):
        act(page, STATEMENT)
    page.set_viewport_size({"width": 390, "height": 844})
    page.evaluate("route('finance')")
    last = "({sale:d.sales,return:d.returns,purchase:d.purchases,shipment:d.shipments})[k].at(-1).id"

    def tap(opener, x, y, closes, label, *arg):
        page.wait_for_timeout(350)
        page.evaluate(opener, *arg)
        page.wait_for_timeout(350)
        page.mouse.click(x, y)
        page.wait_for_timeout(200)
        equal(page.evaluate("dlg.open"), not closes, label)
        page.evaluate("dlg.open&&dlg.close()")

    for kind in ["sale", "return", "purchase", "shipment"]:
        for x, y in [(195, 835), (3, 400), (195, 3)]:
            tap("k=>showBusinessReceipt(k," + last + ")", x, y, True, kind + " 原单点外面就关", kind)
    tap("k=>showBusinessReceipt(k," + last + ")", 25, 400, True, "单子旁边的空白也关", "sale")
    tap("k=>showBusinessReceipt(k," + last + ")", 195, 440, False, "点单子本身不关", "sale")
    tap("k=>showDetail(k," + last + ")", 195, 3, True, "详情点外面就关", "return")
    tap("()=>showCustomerReceiptHistory(d.sales.at(-1).id)", 195, 835, True, "收款记录点外面就关")
    tap("()=>openCustomerReceipt(financeBook(d).orders.find(o=>o.kind==='sale'&&o.balance>0).id)", 195, 835, False, "填写收款时点外面不关")
    equal(page.evaluate("screen"), "finance", "关掉后还在原来那页")
    page.close()


def test_record_overview(b, s):
    page = enter(b, s)
    act(page, STATEMENT.replace("对账客", "详情客").replace("对账厂", "详情厂").replace("DZ1", "XQ1"))
    page.set_viewport_size({"width": 390, "height": 844})
    page.evaluate("route('records')")
    show = lambda k, x: page.evaluate("([k,x])=>showRecordOverview(k,(0,eval)(x))", [k, x])
    rows = lambda: dict(x.split("\n") for x in page.locator("#detail dl[data-record-amounts] div").all_inner_texts())
    sizes = lambda: page.inner_text("#detail .record-sizes").split()
    show("sale", "d.sales.at(-1).id")
    equal(sizes(), ["37", "×5", "38", "×5"], "尺码横排，数量是真的")
    equal(rows(), {"合计数量": "10 双", "销售金额": "¥1000", "退货冲减": "¥200", "已收金额": "¥500", "未收金额": "¥300"}, "金额加减对得上")
    show("return", "d.returns.at(-1).id")
    equal([sizes(), rows()["合计数量"]], [["37", "×2"], "2 双"], "退货写退的双数，不是原单的")
    equal(page.evaluate("dlg.innerText.includes(orderNumber(d.sales.at(-1)))&&!dlg.innerText.includes(d.sales.at(-1).id)"), True, "写原销售单号，不带内部编号")
    show("shipment", "d.shipments.at(-1).id")
    equal(rows()["合计数量"], "10 双", "发货")
    show("purchase", "d.purchases.at(-1).id")
    equal(rows(), {"合计数量": "18 双", "进货金额": "¥900", "已付金额": "¥0", "未付金额": "¥900"}, "进货")
    page.mouse.click(195, 3)
    page.wait_for_timeout(400)
    equal(page.evaluate("dlg.open"), False, "点外面就关")
    # 还没通知库房的单：四个按钮加取消，按钮真的能用
    act(page, "sale(d,{customer:'详情客',lines:[{variant_id:d.variants.at(-1).id,qty:1,price:100}],paid:0,delivery:{recipient:'小李',phone:'13800138000',delivery_address:'沈阳'}})")
    show("sale", "d.sales.at(-1).id")
    equal(page.locator("#detail .record-actions button").all_inner_texts(), ["查看原单", "关联单据", "编辑订单", "通知库房", "物流登记", "取消订单"], "按钮")
    page.click("#detail .record-actions button:has-text('通知库房')")
    until(page, "dlg.open&&!dlg.querySelector('.record-overview')", "打开通知库房")
    page.close()


def test_logistics(b, s):
    page = enter(b, s)
    act(page, STATEMENT.replace("对账客", "物流客").replace("对账厂", "物流厂").replace("DZ1", "WL1"))
    page.set_viewport_size({"width": 390, "height": 844})
    page.evaluate("route('ship')")
    owed = page.evaluate("financeBook(d).orders.at(-1).balance")
    page.click(".ship-query-tools button:has-text('物流登记')")
    equal(page.evaluate("document.activeElement.tagName"), "H2", "打开时不弹键盘和日历")
    page.click(".logistics-form [type=submit]")
    until(page, "document.querySelector('.logistics-form [role=status]').textContent.includes('关联销售单')", "必须选销售单")
    page.evaluate("(()=>{const x=document.querySelector('.logistics-form').elements.sale;x.value=d.sales.at(-1).id;x.dispatchEvent(new Event('change',{bubbles:true}))})()")
    equal(page.input_value(".logistics-form [name=phone]"), "13800138000", "收货人和电话从销售单带出")
    for name, value in {"carrier": "四海物流", "goods_no": "902-2", "to": "复州城", "pieces": "2", "collect": "17"}.items():
        page.fill(f".logistics-form [name={name}]", value)
    # 一张满是细节的大照片：压缩后要存得进数据库（每张加密后不超过 40 万字符）
    big = page.evaluate("(()=>{const c=document.createElement('canvas');c.width=3000;c.height=4000;const x=c.getContext('2d');for(let i=0;i<60000;i++){x.fillStyle='hsl('+i*7%360+' 80% 50%)';x.fillRect(Math.random()*3000,Math.random()*4000,60,40)}return c.toDataURL('image/jpeg',.9).split(',')[1]})()")
    page.set_input_files("[data-logistics-photo] >> nth=1", {"name": "a.jpg", "mimeType": "image/jpeg", "buffer": __import__("base64").b64decode(big)})
    until(page, "document.querySelectorAll('[data-logistics-photos] figure').length||!document.querySelector('.logistics-form [role=status]').hidden", "照片处理完", 40)
    equal([page.locator("[data-logistics-photos] figure").count(), page.evaluate("(x=>x.hidden?'':x.textContent)(document.querySelector('.logistics-form [role=status]'))")], [1, ""], "照片加上了")
    page.mouse.click(195, 2)
    page.wait_for_timeout(300)
    equal(page.evaluate("dlg.open"), True, "填写时点外面不关")
    page.click(".logistics-form [type=submit]")
    until(page, "!dlg.open&&!saving&&!syncing", "已保存")
    size = max(len(x) for x in s.photos.values())
    equal(size <= 400000, True, f"照片加密后 {size}")
    equal("复州城" in json.dumps(s.snapshot(), ensure_ascii=False), False, "服务器上没有明文")
    equal("四海物流 · 902-2" in page.inner_text("#shipList"), True, "发货页看得到")
    page.fill("#shipSearch", "902-2")
    page.wait_for_timeout(300)
    equal(page.locator("[data-ship-logistics]").count(), 1, "可按货号搜")
    page.close()
    # 另一次登录：从数据库读回来，照片也在
    page = enter(b, s)
    equal(page.evaluate("financeBook(d).orders.at(-1).balance"), owed, "欠款不变")
    page.evaluate("route('records');showRecordOverview('sale',d.sales.at(-1).id)")
    equal([x in page.inner_text("[data-record-logistics]") for x in ["四海物流", "2 件", "— / ¥17"]], [True] * 3, "业务详情里看得到")
    until(page, "(i=>i&&i.complete&&i.naturalWidth>400)(document.querySelector('.record-overview img'))", "照片能打开，够清楚")
    page.click("#detail .record-actions button:has-text('修改物流')")
    page.fill(".logistics-form [name=tracking_no]", "SH123")
    page.click("[data-drop-old]")
    page.click(".logistics-form [type=submit]")
    until(page, "!dlg.open&&!saving", "修改已保存")
    equal(page.evaluate("[d.sales.at(-1).logistics.tracking_no,d.attachments.filter(a=>a.business_type==='logistics').length]"), ["SH123", 0], "补单号、去照片")
    page.evaluate("backupValidation.inspectBackupRecords(d,[],'production')")
    page.close()


def test_logistics_checks(b, s):
    """物流登记填错：指明哪一项，内容留着，数据库没有写入；改对了才写入。"""
    page = enter(b, s)
    act(page, STATEMENT.replace("对账客", "校验客").replace("对账厂", "校验厂").replace("DZ1", "JY1"))
    page.set_viewport_size({"width": 390, "height": 844})
    until(page, "!saving&&!syncing", "空闲")
    # 开单日设成前天，才有前一天、当天、之后可选
    act(page, "(()=>{const x=d.sales.at(-1);x.created_at=new Date(Date.now()-2*864e5).toISOString()})()")
    before, opened, after, today = page.evaluate("[-3,-2,-1,0].map(n=>fdate(new Date(Date.now()+n*864e5)))")
    box = lambda name: page.locator(".logistics-form [name=%s]" % name)
    said = lambda: page.evaluate("(x=>x.hidden?'':x.textContent)(document.querySelector('.logistics-form [role=status]'))") + "".join(page.locator(".logistics-form .shoe-field-error").all_inner_texts())
    page.evaluate("openLogistics(d.sales.at(-1).id)")
    equal(box("date").get_attribute("min"), opened, "日历不能选开单日以前")
    good = {"date": opened, "carrier": "四海物流", "recipient": box("recipient").input_value(), "phone": box("phone").input_value(), "pieces": "2", "prepaid": "17", "collect": "0"}

    def refuse(name, value, *words):
        for k, v in good.items():
            box(k).fill(v)
        if value == "非数字":
            box(name).fill("")
            box(name).press_sequentially("1e")  # 数字框里打得进去，但读出来是空的
        else:
            box(name).fill(value)
        kept, revision = page.evaluate("[...document.querySelector('.logistics-form').elements].map(x=>x.value)"), s.head["revision"]
        page.click(".logistics-form [type=submit]")
        page.wait_for_timeout(250)
        for word in words:
            equal(word in said(), True, name + " " + value + " 提示写明「" + word + "」，实际：" + said())
        equal(box(name).get_attribute("aria-invalid"), "true", name + " 标出这一项")
        equal(page.evaluate("[...document.querySelector('.logistics-form').elements].map(x=>x.value)"), kept, name + " 已填的都留着")
        equal([s.head["revision"], page.evaluate("d.sales.at(-1).logistics===undefined")], [revision, True], name + " " + value + " 数据库没有写入")
        if os.environ.get("SHOTS"):
            page.screenshot(path=f"{os.environ['SHOTS']}/bad-{name}-{len(value)}.png")

    refuse("date", before, "登记日期", opened)
    refuse("date", "", "请填写登记日期")
    refuse("recipient", "别人", "收货人须与销售单一致")
    refuse("phone", "13800138009", "联系电话须与销售单一致")
    refuse("prepaid", "-1", "寄付")
    refuse("collect", "1.234", "到付")
    refuse("collect", "非数字", "到付", "请输入数字")
    refuse("prepaid", "10000000", "寄付金额不能超过")
    refuse("pieces", "0", "件数")
    refuse("collect", "5", "寄付和到付只能填一种")
    refuse("phone", "13800138009", "联系电话须与销售单一致")
    box("phone").fill(good["phone"])
    equal([said(), box("phone").get_attribute("aria-invalid")], ["", None], "改了以后旧提示收起")
    # 绕过页面直接调用保存，规则层也拦
    revision = s.head["revision"]
    equal(bool(act(page, "saveLogistics(d,d.sales.at(-1).id,{...%s,date:'%s'})" % (json.dumps(good), before))), False, "绕过页面也存不进")
    equal(s.head["revision"], revision, "没有写入")
    # 改对了：开单当天、之后、今天都能存；寄付比到付大也能存
    for n, date in enumerate((opened, after, today)):
        if n:
            page.evaluate("openLogistics(d.sales.at(-1).id)")
        for k, v in {**good, "date": date}.items():
            box(k).fill(v)
        revision = s.head["revision"]
        page.click(".logistics-form [type=submit]")
        until(page, "!dlg.open&&!saving&&!syncing", "保存成功 " + date)
        equal([s.head["revision"], page.evaluate("d.sales.at(-1).logistics.date")], [revision + 1, date], "数据库写入 " + date)
    # 窗口开着时，另一台设备取消了这张单
    act(page, "sale(d,{customer:'校验客',lines:[{variant_id:d.variants.at(-1).id,qty:1,price:100}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址1号'}})")
    until(page, "!saving&&!syncing", "空闲")
    other = enter(b, s)
    page.evaluate("openLogistics(d.sales.at(-1).id)")
    box("carrier").fill("四海物流")
    act(other, "cancelSale(d,d.sales.at(-1).id,'不要了',false,'微信',0)")
    until(other, "!saving&&!syncing&&d.sales.at(-1).status==='已取消'", "另一台已取消")
    revision = s.head["revision"]
    page.click(".logistics-form [type=submit]")
    page.wait_for_timeout(500)
    until(page, "!saving&&!syncing&&d.sales.at(-1).status==='已取消'", "读到最新原单")
    page.click(".logistics-form [type=submit]")
    until(page, "document.querySelector('.logistics-form [role=status]').textContent.includes('已取消')", "提示原单已取消")
    equal([box("carrier").input_value(), s.head["revision"], other.evaluate("d.sales.at(-1).logistics===undefined")], ["四海物流", revision, True], "内容留着，没有写入")
    page.evaluate("dlg.close()")


def test_shipment_shows_both_logistics(b, s):
    """发货详情：店主登记的和库房填的都显示；两边都没有才说未填写。"""
    page = enter(b, s)
    act(page, STATEMENT.replace("对账客", "双物流客").replace("对账厂", "双物流厂").replace("DZ1", "SWL1"))
    ids = page.evaluate("(()=>{const c=d.customers.find(c=>c.name==='双物流客').id,x=d.shipments.filter(r=>get(d,'sales',r.sale_id).customer_id===c)[0];return [x.id,x.sale_id]})()")

    def shown():
        page.evaluate("dlg.open&&dlg.close();showDetail('shipment','%s')" % ids[0])
        until(page, "!dlg.innerText.includes('正在读取物流信息')", "读完")
        text = page.inner_text("dialog[open]")
        return [x in text for x in ("店主登记的物流", "四海物流", "库房填写的物流", "顺丰", "未填写物流信息", "暂时无法读取")]

    equal(shown(), [False, False, False, False, True, False], "两边都没有")
    s.evidence[ids[1]] = {"carrier": "顺丰", "tracking_no": "SF9", "note": "", "photo": None}
    equal(shown(), [False, False, True, True, False, False], "只有库房填")
    act(page, "d.sales.find(x=>x.id==='%s').logistics={date:'2026-12-24',carrier:'四海物流',goods_no:'902-2',saved_at:stamp()}" % ids[1])
    equal(shown(), [True, True, True, True, False, False], "两边都有，都显示")
    if os.environ.get("SHOTS"):
        page.set_viewport_size({"width": 390, "height": 844})
        page.locator("[data-owner-logistics]").scroll_into_view_if_needed()
        page.evaluate("dlg.scrollTop=dlg.scrollHeight")
        page.screenshot(path=os.environ["SHOTS"] + "/wl.png")
    s.evidence[ids[1]] = None
    equal(shown(), [True, True, False, False, False, False], "只有店主登记，不再说未填写")
    s.evidence[ids[1]] = "坏"
    equal(shown(), [True, True, True, False, False, True], "读不到库房的，店主的照样显示")
    s.evidence[ids[1]] = {"carrier": "顺丰", "tracking_no": "SF9"}
    for kind, record in (("sale", ids[1]), ("shipment", ids[0])):
        page.evaluate("dlg.open&&dlg.close();showRecordOverview('%s','%s')" % (kind, record))
        until(page, "dlg.innerText.includes('顺丰')&&dlg.innerText.includes('四海物流')", "业务详情也两边都有 " + kind)
    s.evidence = {}
    page.close()


def test_account_basics(b, _):
    """改密码、通行密钥、显示密码、退出：店主自己就能办成，办不成也说得出原因。"""
    s = Server()
    page = open_app(b, s)
    page.fill("#loginForm [name=password]", "看得见")
    page.check("#loginForm [data-show-password]")
    equal(page.get_attribute("#loginForm [name=password]", "type"), "text", "能显示密码")
    page.uncheck("#loginForm [data-show-password]")
    login(page)
    page.wait_for_selector("#continueNewShop")
    page.click("#continueNewShop")
    until(page, "mode==='preview'", "进入试用")
    page.evaluate("openPasswordChange()")
    form = ".change-login-form "

    def change(old, new, again=None):
        page.fill(form + "[name=oldPassword]", old)
        page.fill(form + "[name=newPassword]", new)
        page.fill(form + "[name=confirmPassword]", again or new)
        page.click(form + "[type=submit]")
        until(page, "!saving", "办完")
        page.wait_for_timeout(200)
        return page.inner_text(".change-login-form")

    equal("至少 12 位" in page.inner_text(form), True, "要求写在框旁边")
    text = change("login-pass-1", "short1")
    equal("至少" in text and s.password == "login-pass-1", True, "太短说明原因 " + text)
    text = change("wrong-old-pass", "new-login-pass-2")
    equal("当前登录密码不正确" in text, True, "旧密码不对说清楚 " + text)
    equal(["登录密码已更改" in change("login-pass-1", "new-login-pass-2"), s.password], [True, "new-login-pass-2"], "改成功")
    page.evaluate("dlg.close()")
    page.wait_for_timeout(400)
    # 通行密钥：资料先要好，点一下马上叫手机；手机没弹成功要说怎么办，还能再试
    page.evaluate("""(()=>{window.asked=[];window.PublicKeyCredential=window.PublicKeyCredential||function(){};
        Object.defineProperty(navigator,'credentials',{configurable:true,value:{get:async()=>{},create:async()=>{asked.push(navigator.userActivation?.isActive);throw Object.assign(Error('x'),{name:'NotAllowedError'})}}});openPasskeySetup()})()""")
    until(page, "!document.getElementById('createPasskey').disabled&&!document.getElementById('passkeySetupStatus').textContent", "资料先准备好")
    equal(s.passkey_asks, 1, "打开窗口就先要资料")
    page.click("#createPasskey")
    until(page, "document.getElementById('passkeySetupStatus').textContent.includes('密码与钥匙串')", "失败说明怎么办")
    equal(page.evaluate("asked"), [True], "点一下就叫手机")
    until(page, "!document.getElementById('createPasskey').disabled", "能再试")
    page.click("#createPasskey")
    until(page, "asked.length===2", "第二次用新资料")
    equal(s.passkey_asks >= 2, True, "每次一份新资料")
    page.evaluate("dlg.close()")
    page.wait_for_timeout(400)
    boxes = [page.locator(x).bounding_box() for x in ("#testOwnerManage", "#account")]
    equal(abs(boxes[0]["y"] - boxes[1]["y"]) < 2 and 0 < boxes[1]["x"] - boxes[0]["x"] < 80, True, "退出就在管理旁边")
    page.click("#account")
    page.wait_for_selector("#loginForm")
    page.close()


def test_sale_choices(b, s):
    """收款情况不预选；个别尺码价格默认不出现，在管理里打开；进货和销售都能直接拍照。"""
    page = enter(b, s)
    page.set_viewport_size({"width": 390, "height": 844})
    act(page, "purchase(d,{supplier:'选择厂',lines:[37,38].map(z=>({sku:'XZ1',name:'靴',brand:'',color:'黑',category:'女鞋',size:String(z),qty:9,cost:50})),paid:0})")
    page.evaluate("route('sale')")
    equal([page.input_value("[name=collection_state]"), page.is_visible("[data-collection-ask]"), page.is_visible("#entry [name=paid]")], ["", True, False], "不预选，提示选一个")
    page.click("[data-entry-preview]")
    equal(["请选择收款情况" in page.inner_text("#entry"), page.evaluate("dlg.open")], [True, False], "没选不能开单")
    page.click("[data-collection-choice=none]")
    equal([page.is_visible("[data-collection-ask]"), page.is_visible("#entry [name=paid]")], [False, False], "选了就不再提示")
    page.click("[data-collection-choice=partial]")
    equal(page.is_visible("#entry [name=paid]"), True, "只收一部分要填金额")

    def size_prices():
        page.evaluate("draftTouched=false;route('home');route('sale')")
        page.evaluate("(()=>{const r=document.querySelector('#lines .formline'),st=prepareSaleSizeMatrix(r);st.values.set('37','1');paintSaleMatrixPrices(st)})()")
        return page.evaluate("document.querySelector('.sale-matrix-prices').hidden")

    equal(size_prices(), True, "默认不显示")
    page.click("#testOwnerManage")
    equal(page.locator("dialog[open] [data-action=mall],#mallOpenLine").count(), 0, "正式账套不出现客户商城")
    page.click("#sizePricesLine")
    until(page, "document.querySelector('#sizePricesLine').getAttribute('aria-checked')==='true'&&!saving", "打开并保存")
    page.evaluate("dlg.close()")
    page.wait_for_timeout(400)
    equal(size_prices(), False, "打开后显示")
    act(page, "setSizePrices(d,false)")
    equal(size_prices(), True, "关掉又不显示")
    shot = __import__("base64").b64decode(page.evaluate("(()=>{const c=document.createElement('canvas');c.width=c.height=80;c.getContext('2d').fillRect(0,0,50,50);return c.toDataURL('image/jpeg').split(',')[1]})()"))
    for where in ("sale", "purchase"):
        page.evaluate("draftTouched=false;route('home');route('%s')" % where)
        equal([page.locator(".entry-photo-button").all_inner_texts(), page.locator(".entry-photo").is_visible(), page.get_attribute("#entryCamera", "capture")], [["拍照", "相册选择"], True, "environment"], where + " 直接看得到拍照")
        page.set_input_files("#entryCamera", {"name": "cam.jpg", "mimeType": "image/jpeg", "buffer": shot})
        equal([page.inner_text("#entryPhotoStatus"), page.evaluate("document.querySelector('#entry').elements.image.files.length")], ["cam.jpg", 1], where + " 拍的照片进了这张单")
    page.evaluate("draftTouched=false")
    page.close()


def test_sale_quantity_when_stock_drops(b, s):
    """开单时库存被另一台卖掉：滚轮、录入和合计都保持原数量，提示用户自己改；超过库存不能提交。"""
    page = enter(b, s)
    act(page, "purchase(d,{supplier:'减量厂',lines:[{sku:'KC1',name:'靴',brand:'',color:'黑',category:'女鞋',size:'37',qty:12,cost:50}],paid:0})")
    kc = "d.variants.find(v=>v.product_id===d.products.find(p=>p.sku==='KC1').id)"
    left = "inventory(d).find(v=>v.id===" + kc + ".id).available"
    other = enter(b, s)
    until(other, "!!d.products.find(p=>p.sku==='KC1')", "另一台同步到商品")
    page.evaluate("route('sale')")
    page.evaluate("(()=>{const m=document.querySelector('#lines [name=sale_model]');m.value=d.products.find(p=>p.sku==='KC1').id;m.dispatchEvent(new Event('change',{bubbles:true}))})()")
    until(page, "!!document.querySelector('[data-sale-matrix-qty=\"37\"]')", "尺码出现")
    dial = page.locator("[data-sale-matrix-qty='37']")

    def turn(qty):
        dial.focus()
        page.keyboard.press("Home")
        for _ in range(qty):
            dial.focus()
            page.keyboard.press("ArrowDown")
        page.wait_for_timeout(250)

    # 滚轮停的数字、滚轮选中的数字、实际录入、提示
    see = """(()=>{const s=document.querySelector('#lines .formline')._saleMatrix,w=document.querySelector('[data-sale-matrix-qty="37"]').closest('.sale-matrix-cell').querySelector('.box-qty-wheel');
        return [+w.getAttribute('aria-valuenow'),Math.round(w.scrollTop/w.querySelector('[data-wheel-value]').offsetHeight)||0,+(s.values.get('37')||0),s.qtyError.hidden?'':s.qtyError.textContent]})()"""
    sell = "sale(d,{customer:'另一台',lines:[{variant_id:" + kc + ".id,qty:%d,price:88}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址1号'}})"

    def blocked(label):
        page.click("[data-entry-preview]")
        equal(page.evaluate("dlg.open"), False, label)

    turn(12)
    equal(page.evaluate(see), [12, 12, 12, ""], "起始一致")
    act(other, sell % 7)
    until(page, left + "===5", "同步到可售 5", 30)
    page.wait_for_timeout(300)
    equal(page.evaluate(see), [12, 12, 12, "37 码当前最多可售 5 双，已填 12 双"], "库存减到 5，数量不自动改")
    blocked("超过库存不能提交")
    for _ in range(7):
        dial.focus()
        page.keyboard.press("ArrowUp")
    page.wait_for_timeout(600)
    equal(page.evaluate(see), [5, 5, 5, ""], "拨到 5 就合格")
    dial.focus()
    page.keyboard.press("End")
    page.wait_for_timeout(600)
    equal([page.evaluate(see), dial.get_attribute("aria-valuemax")], [[5, 5, 5, ""], "5"], "合格以后不能再拨超过 5")
    act(other, "cancelSale(d,d.sales.at(-1).id,'测试恢复')")
    until(page, left + "===12", "同步回 12", 30)
    turn(12)
    act(other, sell % 7)
    until(page, left + "===5", "再减到 5", 30)
    page.wait_for_timeout(300)
    equal(page.evaluate(see)[:3], [12, 12, 12], "再次减少仍保持 12")
    page.select_option("#interfaceLanguage", "en", force=True)
    until(page, "/available now/.test(document.querySelector('#lines .formline')._saleMatrix.qtyError.textContent)", "英文提示")
    page.select_option("#interfaceLanguage", "ja", force=True)
    until(page, "/販売可能数/.test(document.querySelector('#lines .formline')._saleMatrix.qtyError.textContent)", "日文提示")
    equal(page.evaluate("[document.querySelector('#lines .formline')._saleMatrix.qtyError.textContent,interfaceLanguage.translate('37 码已售完，请移除')].filter(x=>/[码双]|请/.test(x))"), [], "日文没有漏译")
    page.select_option("#interfaceLanguage", "zh", force=True)
    act(other, sell % 5)
    until(page, left + "===0", "同步到售完", 30)
    page.wait_for_timeout(300)
    equal(page.evaluate(see), [12, 12, 12, "37 码已售完，请移除"], "售完也保留原数量")
    blocked("售完不能提交")
    turn(0)
    equal(page.evaluate(see), [0, 0, 0, ""], "拨到 0 就移除")
    page.evaluate("draftTouched=false")
    page.close()
    other.close()


def test_one_line_lists_and_party_detail(b, s):
    """客户对账一行一位、数字不拆行；客户名点开是只读详情，能逐层返回；窄屏名字从中间省略。"""
    page = enter(b, s)
    page.set_viewport_size({"width": 390, "height": 844})
    act(page, "purchase(d,{supplier:'一行厂',lines:[{sku:'YH1',name:'靴',brand:'',color:'黑',category:'女鞋',size:'37',qty:900,cost:50}],paid:0})")
    yh = "d.variants.find(v=>v.product_id===d.products.find(p=>p.sku==='YH1').id).id"
    for name, qty in (("沈阳五爱市场一楼张姐", 850), ("沈阳五爱市场一楼李姐", 3)):
        act(page, "sale(d,{customer:'%s',lines:[{variant_id:%s,qty:%d,price:268}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'一行路1号'}})" % (name, yh, qty))
    page.evaluate("route('finance')")
    page.click('[data-ro-tab="customers"]')
    names = "[...document.querySelectorAll('[data-statement-customers] tbody .statement-name')].filter(x=>x.getAttribute('aria-label').startsWith('沈阳五爱')).map(x=>x.innerText.replace(' ›','').trim())"
    heights = "[...new Set([...document.querySelectorAll('[data-statement-customers] tbody tr')].map(x=>Math.round(x.getBoundingClientRect().height)))]"
    for width in (430, 390, 320):
        page.set_viewport_size({"width": width, "height": 844})
        page.wait_for_timeout(200)
        equal(page.evaluate(heights), [43], f"{width} 每行一样高，没有换行")
        equal(page.evaluate("document.documentElement.scrollWidth"), width, f"{width} 不横向滑动")
    equal([len(set(page.evaluate(names))), all("…" in x and x.endswith("姐") for x in page.evaluate(names))], [2, True], "320 从中间省略，两位客户分得清")
    page.set_viewport_size({"width": 390, "height": 844})
    page.evaluate("route('customers')")
    before = page.evaluate("JSON.stringify(d)")
    page.locator(".party-name", has_text="张姐").click()
    text = page.inner_text("#detail")
    equal(["一行路1号" in text, page.locator("#detail :is(input,textarea,select):visible").count()], [True, 0], "详情看得到地址，没有可填的框")
    page.click("[data-party-history]")
    page.locator("[data-customer-tx-sale]").first.click()
    page.click("[data-history-back]")
    page.click("[data-party-back]")
    equal(page.locator("[data-party-detail]").count(), 1, "看完原单能逐层回到详情")
    page.click("#detail [data-action=close]")
    equal([page.evaluate("dlg.open"), page.evaluate("JSON.stringify(d)") == before], [False, True], "关闭后资料没变")
    page.close()


def test_sale_ticket_head(b, s):
    """销售单票头：自己填店名和电话、关掉印章，只影响之后开的单；以前的单照旧。"""
    page = enter(b, s)
    act(page, "purchase(d,{supplier:'票头厂',lines:[{sku:'PT1',name:'靴',brand:'',color:'黑',category:'女鞋',size:'37',qty:9,cost:50}],paid:0})")
    pt = "d.variants.find(v=>v.product_id===d.products.find(p=>p.sku==='PT1').id).id"
    act(page, "sale(d,{customer:'票头客',lines:[{variant_id:%s,qty:1,price:88}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'票头路1号'}})" % pt)
    old = page.evaluate("d.sales.at(-1).id")
    kept = page.evaluate("appCloneData(d.shops[0].test_sale_ticket_settings||null)")
    paper = "id=>{const x=document.createElement('div');x.innerHTML=salesThermalMarkup(d,get(d,'sales',id),false);return [x.textContent.includes('测试店0001档口'),x.textContent.includes('档口电话：13800138001'),!!x.querySelector('.receipt-stamp')]}"
    before = page.evaluate("id=>salesThermalMarkup(d,get(d,'sales',id),false)", old)
    page.evaluate("showTestOwnerManagement('tickets')")
    page.locator("#ticketSettingsMenu button").filter(has_text="销售单").click()
    box = "dialog.shoe-ticket-dialog[open]"
    page.fill(box + " [aria-label=票头店名]", "测试店0001档口")
    page.fill(box + " [aria-label=票头电话]", "档口电话：13800138001\n库房电话：13800138002")
    equal(page.locator(box + " [aria-label^=小票也印印章]").is_checked(), False, "小票默认不印章")
    page.locator(box + " [aria-label^=打印销售单号]").uncheck()
    look = page.inner_text(box + " #saleReceipt")
    equal(["测试店0001档口" in look, "库房电话：13800138002" in look, page.locator(box + " .receipt-stamp").is_visible()], [True, True, False], "样单马上变")
    page.locator(box).get_by_text("保存设置", exact=True).click()
    until(page, "d.shops[0].test_sale_ticket_settings?.templates?.some(t=>t.noNumber&&t.shopTitle==='测试店0001档口')&&!saving", "票头已保存")
    page.locator(box).get_by_text("关闭（返回账票管理）", exact=True).click()
    page.evaluate("dlg.close()")
    page.evaluate("route('sale')")
    page.evaluate("(()=>{const m=document.querySelector('#lines [name=sale_model]');m.value=d.products.find(p=>p.sku==='PT1').id;m.dispatchEvent(new Event('change',{bubbles:true}))})()")
    until(page, "!!document.querySelector('[data-sale-matrix-qty=\"37\"]')", "尺码出现")
    page.locator("[data-sale-matrix-qty='37']").focus()
    page.keyboard.press("ArrowDown")
    page.evaluate("""(()=>{const f=document.querySelector('#entry'),s=(k,v)=>{const e=f.elements[k];if(!e)return;e.value=v;for(const n of ['input','change'])e.dispatchEvent(new Event(n,{bubbles:true}))};
        s('party','票头客');s('recipient','收');s('phone','13800138000');s('delivery_phone','13800138000');s('delivery_address','票头路1号');f.querySelector('[name=price]').value='88';f.querySelector('[name=price]').dispatchEvent(new Event('input',{bubbles:true}));
        f.querySelector('[data-collection-choice=none]').click()})()""")
    page.click("[data-entry-preview]")
    page.wait_for_selector("[data-sale-confirm-submit]")
    equal("测试店0001档口" in page.inner_text("#detail"), True, "开单预览用新票头")
    page.click("[data-sale-confirm-submit]")
    until(page, "!saving&&d.sales.at(-1).id!=='%s'" % old, "开单保存")
    equal(page.evaluate(paper, page.evaluate("d.sales.at(-1).id")), [True, True, True], "新单：店名、电话都有，章留给 PDF")
    page.wait_for_timeout(300)
    page.evaluate("dlg.open&&dlg.close();draftTouched=false")
    page.evaluate("showTapSaleTicket(d.sales.at(-1).id)")
    number = "document.querySelector('#saleReceipt [data-ticket-number]').getClientRects().length>0"
    shown = page.evaluate(number)
    page.emulate_media(media="print")
    printed = page.evaluate("[" + number + ",document.querySelector('#saleReceipt').innerText.includes('档口电话：13800138001')]")
    page.emulate_media(media="screen")
    equal([shown, printed], [True, [False, True]], "单号屏幕上看得到，打印不印；电话照印")
    page.emulate_media(media="print")
    equal(page.evaluate("document.querySelector('#saleReceipt .receipt-stamp').getClientRects().length"), 0, "打印小票没有章")
    page.emulate_media(media="screen")
    red = """async()=>{const i=document.querySelector('.ticket-file-image');await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const g=c.getContext('2d');g.drawImage(i,0,0);
        const p=g.getImageData(0,0,c.width,c.height).data;let red=0,dark=0;for(let k=0;k<p.length;k+=4){if(p[k]>120&&p[k+1]<80&&p[k+2]<80)red++;if(p[k]<90&&p[k+1]<90&&p[k+2]<90)dark++}return [red>1500,dark>3000]}"""
    page.click("#detail [data-action=receipt-pdf]")
    page.wait_for_selector("[data-ticket-file]")
    equal(page.evaluate(red), [True, True], "PDF 有红章，也有字")
    with page.expect_download() as got:
        page.click("[data-ticket-save]")
    raw = Path(got.value.path()).read_bytes()
    equal([got.value.suggested_filename.endswith(".pdf"), raw[:5], raw.rstrip()[-5:], raw.count(b"/DCTDecode")], [True, b"%PDF-", b"%%EOF", 1], "真的是 PDF 文件")
    page.click("[data-ticket-back]")
    equal(page.locator("#saleReceipt").count(), 1, "返回还是原来那张单")
    page.evaluate("window.print=()=>{window.printed=(window.printed||0)+1};void 0")
    page.click("#detail [data-action=receipt-print]")
    page.wait_for_selector("[data-ticket-file]")
    equal([page.evaluate("printed"), page.evaluate(red)], [1, [False, True]], "打印没反应时，给出不带章的小票")
    page.click("[data-ticket-back]")
    page.evaluate("window.print=()=>{dispatchEvent(new Event('beforeprint'));window.printed++};void 0")
    page.click("#detail [data-action=receipt-print]")
    page.wait_for_timeout(1300)
    equal([page.evaluate("printed"), page.locator("[data-ticket-file]").count()], [2, 0], "能打印时不弹文件")
    equal(page.evaluate("id=>salesThermalMarkup(d,get(d,'sales',id),false)", old) == before, True, "旧单不变")
    page.evaluate("dlg.open&&dlg.close();draftTouched=false")
    act(page, "(()=>{const v=%s;if(v)d.shops[0].test_sale_ticket_settings=v;else delete d.shops[0].test_sale_ticket_settings})()" % json.dumps(kept, ensure_ascii=False))
    page.close()


def test_first_sale_ticket(b, s):
    """东京版没设过销售单时，先印店名和电话、不印章和单号；店主改过就以设置为准；德国版没有初始电话。"""
    page = enter(b, s)
    first = page.evaluate("SALE_TICKET_FIRST_PHONES")
    kept = page.evaluate("appCloneData(d.shops[0].test_sale_ticket_settings||null)")
    act(page, "delete d.shops[0].test_sale_ticket_settings")
    if "tokyo" not in page.url:
        equal([first, page.evaluate("hasSharedSaleTicketSettings()")], ["", False], "德国版照旧")
    else:
        equal([page.evaluate("firstSaleTicketOwner"), page.evaluate("hasSharedSaleTicketSettings()")], [False, False], "别的账号不带店主的店名和电话")
        page.evaluate("(async()=>{V3Cloud.accountMark=async()=>SALE_TICKET_FIRST_ACCOUNT;await checkFirstSaleTicketOwner()})()")
        equal([first.count("电话："), page.evaluate("hasSharedSaleTicketSettings()"), page.evaluate("JSON.stringify(readSharedSaleTicketSettings())===JSON.stringify(readSharedSaleTicketSettings())")], [2, True, True], "东京版有初始设置")
        act(page, "purchase(d,{supplier:'初始厂',lines:[{sku:'CS1',name:'靴',brand:'',color:'黑',category:'女鞋',size:'37',qty:9,cost:50}],paid:0})")
        page.evaluate("route('sale')")
        page.evaluate("(()=>{const m=document.querySelector('#lines [name=sale_model]');m.value=d.products.find(p=>p.sku==='CS1').id;m.dispatchEvent(new Event('change',{bubbles:true}))})()")
        until(page, "!!document.querySelector('[data-sale-matrix-qty=\"37\"]')", "尺码出现")
        page.locator("[data-sale-matrix-qty='37']").focus()
        page.keyboard.press("ArrowDown")
        page.evaluate("""(()=>{const f=document.querySelector('#entry'),s=(k,v)=>{const e=f.elements[k];if(!e)return;e.value=v;for(const n of ['input','change'])e.dispatchEvent(new Event(n,{bubbles:true}))};
            s('party','初始客');s('recipient','收');s('phone','13800138000');s('delivery_phone','13800138000');s('delivery_address','初始路1号');f.querySelector('[name=price]').value='88';f.querySelector('[name=price]').dispatchEvent(new Event('input',{bubbles:true}));
            f.querySelector('[data-collection-choice=none]').click()})()""")
        count = page.evaluate("d.sales.length")
        page.click("[data-entry-preview]")
        page.wait_for_selector("[data-sale-confirm-submit]")
        page.click("[data-sale-confirm-submit]")
        until(page, "!saving&&d.sales.length===%d" % (count + 1), "开单保存")
        page.wait_for_timeout(300)
        page.evaluate("dlg.open&&dlg.close();draftTouched=false")
        page.evaluate("showTapSaleTicket(d.sales.at(-1).id)")
        page.emulate_media(media="print")
        paper = page.inner_text("#saleReceipt")
        page.emulate_media(media="screen")
        equal([first in paper, page.evaluate("SALE_TICKET_FIRST_SHOP") in paper and "档口" in paper.split("销售单")[0], "销售单号" in paper, page.evaluate("document.querySelectorAll('#saleReceipt .receipt-stamp').length")], [True, True, False, 1], "新单直接是初始票头")
        page.evaluate("dlg.close()")
        page.evaluate("showTestOwnerManagement('tickets')")
        page.locator("#ticketSettingsMenu button").filter(has_text="销售单").click()
        box = "dialog.shoe-ticket-dialog[open]"
        equal(page.input_value(box + " [aria-label=票头电话]"), first, "设置里看得到，能改")
        page.fill(box + " [aria-label=票头电话]", "档口电话：13800138009")
        page.locator(box).get_by_text("保存设置", exact=True).click()
        until(page, "d.shops[0].test_sale_ticket_settings?.templates?.[0]?.headNote==='档口电话：13800138009'&&!saving", "改了以设置为准")
        equal(page.evaluate("readSharedSaleTicketSettings().templates[0].version"), 2, "改过算新版本")
        page.locator(box).get_by_text("关闭（返回账票管理）", exact=True).click()
        page.evaluate("dlg.close()")
    act(page, "(()=>{const v=%s;if(v)d.shops[0].test_sale_ticket_settings=v;else delete d.shops[0].test_sale_ticket_settings})()" % json.dumps(kept, ensure_ascii=False))
    page.close()


def test_sale_keeps_customer_record(b, s):
    """开单选了老客户：名称电话只读，收货资料只改本单；换客户、刷新、退出不会悄悄丢掉已填的内容。"""
    page = enter(b, s)
    page.set_viewport_size({"width": 390, "height": 844})
    act(page, "purchase(d,{supplier:'档案厂',lines:[{sku:'DA1',name:'靴',brand:'',color:'黑',category:'女鞋',size:'37',qty:9,cost:50}],paid:0})")
    for name, phone, to in (("档案甲", "13800000001", "甲地"), ("档案乙", "13800000002", "乙地")):
        act(page, "saveParty(d,'customers','',{name:'%s',phone:'%s',recipient:'收%s',delivery_address:'%s'})" % (name, phone, name, to))
    records = "JSON.stringify(d.customers.filter(c=>c.name.startsWith('档案')).map(c=>[c.name,c.phone,c.recipient,c.delivery_address]))"
    before = page.evaluate(records)
    page.evaluate("route('sale')")
    party = "#entry [name=party]"
    field = lambda name: page.input_value("#entry [name=%s]" % name)

    def pick(name):
        page.click("#partyToggle")
        page.fill("dialog[open] [data-customer-key]", name)
        page.locator("dialog[open] [data-customer-choice],dialog[open] [data-customer-new]").first.click()
        page.wait_for_timeout(400)

    pick("档案甲")
    equal([field("party"), page.evaluate("document.querySelector('#partyInput').readOnly"), page.inner_text("[data-sale-customer-phone]"), page.inner_text("#partyToggle")], ["档案甲", True, "客户电话：13800000001", "换客户"], "老客户名称和电话只读")
    equal([field("recipient"), field("phone"), field("delivery_address")], ["收档案甲", "13800000001", "甲地"], "收货资料带出来")
    equal(page.inner_text("[data-sale-contact-summary]"), "甲地", "收起时看得到地址")
    equal(page.locator("#entry [name=save_default]").count(), 0, "没有会改档案的勾选")
    pick("档案乙")
    equal([field("party"), field("delivery_address"), len(page.messages)], ["档案乙", "乙地", 0], "没改过收货资料，直接换")
    page.evaluate("document.querySelector('.sale-contact-details').open=true")
    page.fill("#entry [name=recipient]", "临时收货人")
    page.fill("#entry [name=phone]", "13800000009")
    # 不同意换：什么都不动
    page.evaluate("window.__ask=appConfirm;window.appConfirm=m=>{(window.asked=window.asked||[]).push(m);return false};void 0")
    pick("档案甲")
    equal([field("party"), field("recipient"), page.evaluate("d.customers.find(c=>c.id===document.querySelector('#entry').saleCustomerSelection.id).name")], ["档案乙", "临时收货人", "档案乙"], "不同意就保持原样")
    equal(page.evaluate("asked"), ["本单已填的收货资料会换成这位客户的。确定换吗？"], "换客户前先问")
    equal([page.evaluate("(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented})()")], [True], "刷新、关闭网页会拦一下")
    page.click("#account")
    page.wait_for_timeout(300)
    equal([page.evaluate("mode"), "尚未保存" in page.evaluate("asked.at(-1)")], ["cloud", True], "退出先提醒没保存")
    page.evaluate("window.appConfirm=window.__ask")
    # 真的开一张单
    page.evaluate("(()=>{const f=document.querySelector('#entry'),c=d.customers.find(c=>c.name==='档案乙');openSaleConfirm(f,{customer:'档案乙',customerId:c.id,lines:[{variant_id:d.variants.at(-1).id,qty:1,price:100}],paid:0,collection:'none',delivery:{recipient:f.elements.recipient.value,phone:f.elements.phone.value,delivery_address:f.elements.delivery_address.value}},'')})()")
    page.wait_for_selector("[data-sale-confirm-submit]")
    equal(page.evaluate(records), before, "预览不改档案")
    page.click("[data-sale-confirm-submit]")
    until(page, "!saving&&d.sales.some(x=>x.recipient==='临时收货人')", "开单成功，用本单的收货资料")
    equal(page.evaluate(records), before, "开单不改档案")
    page.evaluate("dlg.open&&dlg.close()")
    page.wait_for_timeout(600)
    page.evaluate("route('sale')")
    # 新客户：先填收货资料再填名字，不清掉
    page.evaluate("document.querySelector('.sale-contact-details').open=true")
    page.fill("#entry [name=recipient]", "新收货人")
    page.fill(party, "全新客户")
    page.press(party, "Tab")
    equal([field("recipient"), page.is_visible("#entry [name=customer_phone]"), page.evaluate("document.querySelector('#partyInput').readOnly")], ["新收货人", True, False], "新客户才能填名称和电话")
    page.fill("#entry [name=customer_phone]", "13800000008")
    page.press("#entry [name=customer_phone]", "Tab")
    equal(field("phone"), "13800000008", "收货电话空着就跟着填")
    page.evaluate("draftTouched=false")
    page.close()
    again = enter(b, s)
    equal(again.evaluate(records), before, "重新登录，档案还是原来的")
    again.close()


def test_unsaved_dialogs(b, s):
    """要填写的窗口：填了没保存就关，先问一句；没填、已保存的不打扰。"""
    page = enter(b, s)
    act(page, STATEMENT.replace("对账客", "提醒客").replace("对账厂", "提醒厂").replace("DZ1", "TX1"))
    page.evaluate("window.asked=[];window.yes=false;window.appConfirm=m=>{asked.push(m);return window.yes};void 0")
    find = "const c=d.customers.find(x=>x.name==='提醒客'),p=d.suppliers.find(x=>x.name==='提醒厂'),q=d.purchases.find(x=>x.supplier_id===p.id),v=d.variants.find(v=>d.products.find(x=>x.id===v.product_id).sku==='TX1');"
    act(page, "(()=>{" + find + "sale(d,{customer:'提醒客',lines:[{variant_id:v.id,qty:1,price:100}],paid:0,memo:'改我'})})()")
    text = "input:not([type=file],[type=hidden],[type=date],[type=radio],[type=checkbox],[type=search])"
    forms = {
        "客户资料": ("partyEditor('customers',c.id)", "[name=phone]", "13900000000"),
        "供货商资料": ("partyEditor('suppliers',p.id)", "[name=phone]", "13900000000"),
        "改销售单": ("pendingSaleEditor(d.sales.find(x=>x.notes==='改我').id)", "[data-reopen-qty]", "2"),
        "物流": ("openLogistics(d.sales.find(x=>x.customer_id===c.id).id)", "form " + text, "顺丰"),
        "期初": ("openOpeningBooks('stock')", "[name=sku]", "QC1"),
    }
    closed = lambda: page.wait_for_timeout(350)
    for name, (go, field, value) in forms.items():
        page.evaluate("asked.length=0;yes=false;(()=>{" + find + go + "})()")
        page.keyboard.press("Escape")
        closed()
        equal(page.evaluate("[dlg.open,asked.length]"), [False, 0], name + "没填就不问")
        page.evaluate("(()=>{" + find + go + "})()")
        box = page.locator("dialog[open] " + field).first
        box.fill(value)
        for leave in ("Escape", "close", "back"):
            page.evaluate("asked.length=0")
            if leave == "Escape":
                page.keyboard.press("Escape")
            elif leave == "close":
                page.locator("dialog[open] [data-action=close]").first.click()
            else:
                page.evaluate("history.back()")
            closed()
            equal(page.evaluate("[dlg.open,asked.length]"), [True, 1], name + "填过先问 · " + leave)
            equal(box.input_value(), value, name + "不同意就留着内容 · " + leave)
        page.evaluate("asked.length=0;yes=true;void 0")
        page.locator("dialog[open] [data-action=close]").first.click()
        closed()
        equal(page.evaluate("[dlg.open,asked.length]"), [False, 1], name + "同意就关，只问一次")
    page.evaluate("asked.length=0;yes=false;(()=>{" + find + forms["改销售单"][0] + "})()")
    page.click("[data-reopen-add]")
    page.keyboard.press("Escape")
    closed()
    equal(page.evaluate("[dlg.open,asked.length]"), [True, 1], "只增减明细也要问")
    page.evaluate("dlg.close()")
    closed()
    page.evaluate("asked.length=0;openOpeningBooks('stock')")
    page.fill("dialog[open] [name=sku]", "QC9")
    page.locator("[data-opening-tab]").nth(1).click()
    equal([page.input_value("dialog[open] [name=sku]"), page.evaluate("asked.length")], ["QC9", 1], "期初换栏目先问")
    page.evaluate("dlg.close()")
    closed()
    # 期初换鞋类：两种都有的尺码留着；会清掉的先问
    page.evaluate("asked.length=0;yes=false;openOpeningBooks('stock')")
    size = lambda n: page.locator("[data-opening-size='%d']" % n)
    kind = lambda v: page.evaluate("(()=>{const x=document.querySelector('#openingForm').elements.category;x.value='%s';x.dispatchEvent(new Event('change',{bubbles:true}))})()" % v)
    category = lambda: page.evaluate("document.querySelector('#openingForm').elements.category.value")
    size(38).fill("3")
    kind("男鞋")
    equal([size(38).input_value(), category(), page.evaluate("asked.length")], ["3", "男鞋", 0], "38 码两种都有，双数留着")
    kind("女鞋")
    size(35).fill("2")
    kind("男鞋")
    equal([category(), size(35).input_value(), size(38).input_value(), page.evaluate("asked.length")], ["女鞋", "2", "3", 1], "35 码会没有，先问；不同意就不换")
    page.evaluate("yes=true;void 0")
    kind("男鞋")
    equal([category(), size(38).input_value(), size(35).count()], ["男鞋", "3", 0], "同意才换")
    page.evaluate("yes=false;dlg.close()")
    closed()
    page.evaluate("asked.length=0;(()=>{" + find + "partyEditor('customers',c.id)})()")
    page.fill("dialog[open] [name=contact]", "新联系人")
    page.click("dialog[open] [type=submit]")
    until(page, "!dlg.open&&!saving&&d.customers.find(x=>x.name==='提醒客').contact==='新联系人'", "保存后自动关")
    equal(page.evaluate("asked.length"), 0, "保存成功不问")
    page.close()


def test_unsaved_order_template(b, s):
    """订货单模板：改了票尾没保存就离开，先问一句；没改、改回原样、已保存的不打扰。"""
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    page.evaluate("window.asked=[];window.yes=false;window.appConfirm=m=>{asked.push(m);return window.yes};void 0")
    footer = page.locator(".order-style-note textarea")
    menu = "dlg.open&&!!document.querySelector('#ticketSettingsMenu')&&!document.querySelector('.ios-order-editor')"
    refresh = "(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented})()"

    def edit():
        page.evaluate("asked.length=0;yes=false;showTestOwnerManagement('tickets')")
        page.locator("#ticketSettingsMenu button", has_text="订货单").click()
        footer.wait_for()
        return footer.input_value()

    def leave(how):
        page.evaluate("asked.length=0")
        if how == "关闭":
            page.click("#ticketSettingsBack")
        elif how == "Esc":
            page.keyboard.press("Escape")
        else:
            page.evaluate("history.back()")
        page.wait_for_timeout(350)

    for how in ("关闭", "Esc"):
        edit()
        leave(how)
        equal([page.evaluate(menu), page.evaluate("asked.length")], [True, 0], "没改就不问 · " + how)
    before = edit()
    footer.fill("新票尾")
    equal(page.evaluate(refresh), True, "刷新网页会拦一下")
    for how in ("关闭", "Esc", "返回键"):
        leave(how)
        equal([page.evaluate("dlg.open"), page.evaluate("asked.length"), footer.input_value()], [True, 1, "新票尾"], "不同意就留着 · " + how)
    for _ in range(6):
        leave("Esc")
        equal([page.evaluate("dlg.open"), page.evaluate("asked.length"), footer.input_value()], [True, 1, "新票尾"], "连按 Esc 也留着")
    footer.fill(before)
    leave("关闭")
    equal([page.evaluate(menu), page.evaluate("asked.length")], [True, 0], "改回原样不问")
    for how in ("关闭", "Esc"):
        edit()
        footer.fill("不要的票尾")
        page.evaluate("yes=true;void 0")
        leave(how)
        equal([page.evaluate("!document.querySelector('dialog[open] .ios-order-editor')"), page.evaluate("asked.length")], [True, 1], "同意就关，只问一次 · " + how)  # 连按 Esc 后浏览器可能整个关掉
        equal(edit(), before, "丢弃后还是原来的票尾")
    footer.fill("新票尾")
    page.click(".order-style-actions button >> nth=0")
    until(page, "!saving&&document.querySelector('.order-style-status').textContent.includes('已保存')", "保存模板")
    leave("关闭")
    equal([page.evaluate(menu), page.evaluate("asked.length")], [True, 0], "保存后不问")
    equal(edit(), "新票尾", "重新打开是新票尾")
    page.close()


def test_unsaved_sale_template(b, s):
    """销售单模板：和订货单模板一样，改了没保存就离开先问一句"""
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    page.evaluate("window.asked=[];window.yes=false;window.appConfirm=m=>{asked.push(m);return window.yes};void 0")
    editor = "dialog.shoe-ticket-dialog[open]"
    footer = page.locator(editor + " textarea[aria-label=票尾说明]")
    outside = "dlg.open&&!document.querySelector('" + editor + "')&&document.querySelectorAll('#ticketSettingsMenu button').length>0"

    def edit():
        page.evaluate("asked.length=0;yes=false;showTestOwnerManagement('tickets')")
        page.locator("#ticketSettingsMenu button").filter(has_text="销售单").click()
        footer.wait_for()
        return footer.input_value()

    def leave(how):
        page.evaluate("asked.length=0")
        if how == "关闭":
            page.locator(editor).get_by_text("关闭（返回账票管理）", exact=True).click()
        elif how == "Esc":
            page.keyboard.press("Escape")
        else:
            page.evaluate("history.back()")
        page.wait_for_timeout(350)

    edit()
    leave("关闭")
    equal([page.evaluate(outside), page.evaluate("asked.length")], [True, 0], "没改就不问")
    before = edit()
    footer.fill("销售新票尾")
    for how in ("关闭", "返回键", "Esc", "Esc", "Esc", "Esc"):
        leave(how)
        equal([footer.count(), page.evaluate("asked.length"), footer.input_value()], [1, 1, "销售新票尾"], "不同意就留着 · " + how)
    footer.fill(before)
    size = page.locator(editor + " tbody select").nth(1)
    old = size.input_value()
    size.select_option("20")
    leave("关闭")
    equal(page.evaluate("asked.length"), 1, "改字号也问")
    size.select_option(old)
    leave("关闭")
    equal([page.evaluate(outside), page.evaluate("asked.length")], [True, 0], "改回原样不问")
    edit()
    footer.fill("不要的票尾")
    page.evaluate("yes=true;void 0")
    leave("关闭")
    equal([page.evaluate(outside), page.evaluate("asked.length")], [True, 1], "同意就关，只问一次")
    equal(edit(), before, "丢弃后还是原来的票尾")
    footer.fill("销售新票尾")
    page.locator(editor).get_by_text("保存设置", exact=True).click()
    until(page, "!saving&&!!document.querySelector('" + editor + " .shoe-action-committed')", "保存模板")
    leave("关闭")
    equal([page.evaluate(outside), page.evaluate("asked.length")], [True, 0], "保存后不问")
    equal(edit(), "销售新票尾", "重新打开是新票尾")
    page.close()


def test_small_state_fixes(b, s):
    """重复点付款方式、增减明细、换鞋类、发货状态滚轮、手输未来日期、历史订单返回、库房按箱看。"""
    page = enter(b, s)
    act(page, STATEMENT.replace("对账客", "小修客").replace("对账厂", "小修厂").replace("DZ1", "XX1"))
    page.evaluate("window.asked=[];window.appConfirm=m=>{asked.push(m);return false};void 0")
    act(page, "d.shops[0].purchase_drafts=[]")
    act(page, "(()=>{const g=[{sku:'XX1',name:'靴',color:'黑',category:'女鞋',size:'37',qty:2,cost:50,brand:''}];savePendingPurchase(d,null,crypto.randomUUID(),{supplier:'小修厂',lines:g,paid:0,memo:'',method:'微信',delivery:{recipient:'收',phone:'13800138000',address:'地址'}},g,'',false)})()")
    page.evaluate("route('purchase')")
    page.locator('[data-action^="pending-purchase:"]').click()
    part = page.locator("[data-purchase-payment=partial]")
    part.click()
    page.fill("#entry [name=paid]", "31.23")
    part.click()
    equal(page.input_value("#entry [name=paid]"), "31.23", "再点一次部分付款，金额还在")
    page.evaluate("draftTouched=false")
    page.locator("#entry [data-action=add]").click()
    page.click("[data-action=purchase-list]")
    equal([page.evaluate("asked.length"), page.locator("#entry .formline").count()], [1, 2], "加过明细，返回列表先问")
    order = page.evaluate("(()=>{const o=supplierOrderData(purchaseDrafts(d)[0]);return [o.rows[0].cost,o.rows[0].amount,o.fen]})()")
    equal(order, [5000, 10000, 10000], "订货图片有进价、小计和总额")
    equal(page.evaluate("(()=>{const p=structuredClone(purchaseDrafts(d)[0]);p.groups.push({...p.groups[0],cost:''});return supplierOrderData(p).fen})()"), None, "有一款没填进价就不写总额")
    page.evaluate("asked.length=0;draftTouched=false;route('home');route('purchase')")
    page.locator("[data-carton-gender=女鞋]").first.click()
    page.locator("#lines [data-box-size]").nth(2).focus()
    page.keyboard.press("ArrowDown")
    page.wait_for_timeout(300)
    page.locator("[data-carton-gender=男鞋]").first.click()
    equal([page.evaluate("asked.length"), page.get_attribute("[data-carton-gender=女鞋]", "aria-pressed")], [1, "true"], "换鞋类先问，不同意就不换")
    page.evaluate("draftTouched=false;route('ship')")
    page.locator(".wheel-trigger[aria-label^=状态]").click()
    page.locator("#shoeSelectWheel [role=option]", has_text="已发货").last.click()
    page.wait_for_timeout(400)
    if page.locator("#shoeSelectWheel[open]").count():
        page.locator("#shoeSelectWheel button", has_text="确定").click()
    page.wait_for_timeout(900)
    equal(page.evaluate("[document.querySelector('#shipFilter').value,shipFilterKey]"), ["已发货", "已发货"], "滚轮选的状态留住")
    page.evaluate("window.told=[];window.appAlert=m=>{told.push(m)};readOnlyFinanceState.tab='flows';readOnlyFinanceState.pick=true;route('finance')")
    page.evaluate("(()=>{const x=document.getElementById('financePreviewTo');x.value='2099-01-01';x.dispatchEvent(new Event('change'))})()")
    equal([page.evaluate("told.length"), page.evaluate("document.getElementById('financePreviewTo').value<'2098'")], [1, True], "不能选未来")
    page.evaluate("route('sale')")
    page.fill("#entry [name=party]", "小修客")
    page.press("#entry [name=party]", "Tab")
    page.click("[data-open-customer-history]")
    page.fill("[data-sale-history-search]", "XX1")
    page.locator("[data-customer-tx-sale]").first.click()
    page.click("[data-history-back]")
    equal([page.input_value("[data-sale-history-search]"), page.inner_text("dialog[open] h2")], ["XX1", "历史订单"], "返回后查询条件还在")
    page.evaluate("dlg.close();draftTouched=false")
    page.wait_for_timeout(400)
    page.evaluate("""()=>{const v=buildWarehouseView(d);acceptWarehouse({revision:5,stock:v.stock.map(x=>({by_supplier:[],...x,available:x.physical-x.reserved})),orders:[]});mode='warehouse';warehouseAuth.active=()=>true;syncWarehouse=async()=>{};screen='stock';resetNavigation();render()}""")
    page.locator("[data-action=stock-boxes]").click()
    equal(page.evaluate("screen"), "stockboxes", "库房按箱看能打开")
    page.locator("[data-action=stock-sizes]").click()
    equal(page.evaluate("screen"), "stock", "也能回来")
    page.close()


def test_original_ticket_prints(b, s):
    """有「打印」按钮的销售原单，打印时小票要在纸上，背后的页面和按钮不能印出来。"""
    page = enter(b, s)
    act(page, STATEMENT.replace("对账客", "打印客").replace("对账厂", "打印厂").replace("DZ1", "DY1"))
    sale = page.evaluate("d.sales.find(x=>x.customer_id===d.customers.find(c=>c.name==='打印客').id&&x.status!=='已取消').id")
    ways = {
        "业务记录": "showRecordOverview('sale','%s');document.querySelector('#detail [data-action^=\"detail:sale\"]').click()" % sale,
        "历史订单": "openCustomerOrderHistory('打印客');document.querySelector('[data-customer-tx-sale=\"%s\"]').click()" % sale,
        "发货一览": "document.body.insertAdjacentHTML('beforeend','<button id=tmpReceipt data-action=\"receipt:sale:%s\"></button>');tmpReceipt.click();tmpReceipt.remove()" % sale,
    }
    for name, go in ways.items():
        page.evaluate("(()=>{" + go + "})()")
        page.wait_for_selector("#detail [data-action=receipt-print]")
        page.emulate_media(media="print")
        seen = page.evaluate("""(()=>{const on=x=>!!x&&x.getClientRects().length>0,r=document.querySelector('#saleReceipt');
            return [on(r)&&r.innerText.includes('打印客')&&r.getBoundingClientRect().height>100,on(document.querySelector('[data-action=receipt-print]')),on(document.querySelector('#app'))]})()""")
        page.emulate_media(media="screen")
        equal(seen, [True, False, False], name + "打开的原单打得出来")
        page.evaluate("dlg.close()")
        page.wait_for_timeout(400)
    page.close()


def test_every_receipt_splits_print_and_pdf(b, s):
    """销售、进货、发货、退货单据都是两个按钮：打印不带章，PDF 带章。"""
    page = enter(b, s)
    act(page, STATEMENT.replace("对账客", "分开客").replace("对账厂", "分开厂").replace("DZ1", "FK1"))
    ids = page.evaluate("""()=>{const c=d.customers.find(x=>x.name==='分开客').id,s=d.sales.filter(x=>x.customer_id===c&&x.status!=='已取消').map(x=>x.id);
        return {purchase:d.purchases.find(x=>x.supplier_id===d.suppliers.find(y=>y.name==='分开厂').id&&!x.voided_at)?.id,sale:s[0],shipment:d.shipments.find(x=>s.includes(x.sale_id))?.id,return:d.returns.find(x=>s.includes(x.sale_id))?.id}}""")
    equal([k for k in ids if not ids[k]], [], "四种单据都有")
    for kind, id in ids.items():
        page.evaluate("([k,i])=>showBusinessReceipt(k,i)", [kind, id])
        buttons = page.locator("#detail .receipt-controls button").all_inner_texts()
        equal([any("打印 / 存 PDF" in x for x in buttons), page.locator("#detail [data-action=receipt-print]").count(), page.locator("#detail [data-action=receipt-pdf]").count()], [False, 1, 1], kind + " 两个按钮分开")
        stamped = page.locator("#saleReceipt .receipt-stamp").count()
        page.emulate_media(media="print")
        equal(page.locator("#saleReceipt .receipt-stamp:visible").count(), 0, kind + " 打印不带章")
        page.emulate_media(media="screen")
        page.click("#detail [data-action=receipt-pdf]")
        page.wait_for_selector("[data-ticket-file]")
        red = page.evaluate("""async()=>{const i=document.querySelector('.ticket-file-image');await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const g=c.getContext('2d');g.drawImage(i,0,0);
            const p=g.getImageData(0,0,c.width,c.height).data;let n=0;for(let k=0;k<p.length;k+=4)if(p[k]>120&&p[k+1]<80&&p[k+2]<80)n++;return n>1500}""")
        equal(red, stamped > 0, kind + " PDF 的章和屏幕上一致")
        page.click("[data-ticket-back]")
        page.evaluate("dlg.close()")
    page.close()


def test_backup_on_iphone(b, s):
    """苹果手机备份：从系统菜单保存；没保存就不说已备份，也不恢复账套。"""
    page = enter(b, s)
    page.set_viewport_size({"width": 390, "height": 844})
    act(page, customer("苹果备份前"))
    version = s.head["revision"]
    act(page, customer("苹果备份后"))
    until(page, "!saving&&!syncing", "空闲")
    page.evaluate("""()=>{const set=(k,v)=>Object.defineProperty(navigator,k,{writable:true,configurable:true,value:v});
        set('userAgent','Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile');window.sent=[];window.how='AbortError';window.downloads=0;
        const click=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download)downloads++;return click.call(this)};
        set('canShare',x=>x.files.every(f=>f instanceof File));set('share',async x=>{if(how)throw new DOMException('x',how);for(const f of x.files)sent.push([f.name,await f.text()])})}""")
    box = "[data-backup-save] "
    page.evaluate("route('home')")
    page.click('[data-action="backup"]')
    page.wait_for_selector(box + "[data-backup-share]")
    if os.environ.get("SHOTS"):
        page.screenshot(path=os.environ["SHOTS"] + "/backup.png")
    for how, word in (("AbortError", "还没有保存"), ("NotAllowedError", "没能打开保存菜单")):
        page.evaluate("x=>{how=x}", how)
        page.click(box + "[data-backup-share]")
        until(page, "document.querySelector('[data-backup-save] [role=status]').textContent.includes('%s')" % word, word)
    page.click(box + "[data-backup-skip]")
    page.wait_for_timeout(200)
    equal(any("没有备份：文件还没有保存" in x for x in page.messages), True, "没保存就说没有备份")
    equal(page.evaluate("[sent.length,downloads,document.querySelectorAll('[data-backup-save]').length]"), [0, 0, 0], "没有存出去")
    page.close()

    page = enter(b, s)
    page.evaluate("""()=>{const set=(k,v)=>Object.defineProperty(navigator,k,{writable:true,configurable:true,value:v});
        set('userAgent','Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile');window.sent=[];
        set('canShare',x=>x.files.every(f=>f instanceof File));set('share',async x=>{for(const f of x.files)sent.push([f.name,await f.text()])})}""")
    page.evaluate("openLedgerHistory()")
    page.wait_for_selector("#ledgerVersion")
    page.select_option("#ledgerVersion", str(version))
    page.click("#viewVersion")
    page.wait_for_selector("#restoreNow", state="visible")
    page.fill("[name=confirmRestore]", "恢复")
    until(page, "!saving&&!syncing", "空闲")
    page.click("#restoreNow")
    page.click(box + "[data-backup-skip]")
    until(page, "document.querySelector('#restoreBackup [role=status]').textContent.includes('还没有备份好')", "没备份就不恢复")
    equal(page.evaluate("d.customers.some(c=>c.name==='苹果备份后')"), True, "账套没动")
    page.click("#restoreNow")
    page.click(box + "[data-backup-share]")
    until(page, "!dlg.open&&!d.customers.some(c=>c.name==='苹果备份后')", "备份以后才恢复")
    name, text = page.evaluate("sent[0]")
    equal([name.startswith("bailing-v3-encrypted-"), name.endswith(".json"), isinstance(json.loads(text), dict), "苹果备份后" in text], [True, True, True, False], "交出去的是加密备份")
    page.close()


def test_pdf_on_iphone_icon(b, s):
    """苹果手机从桌面图标打开：不调用浏览器打印；从系统菜单保存带章的 PDF；取消、失败都说清楚。"""
    page = enter(b, s)
    page.set_viewport_size({"width": 390, "height": 844})
    act(page, STATEMENT.replace("对账客", "图标客").replace("对账厂", "图标厂").replace("DZ1", "TB1"))
    page.evaluate("""()=>{const set=(k,v)=>Object.defineProperty(navigator,k,{writable:true,configurable:true,value:v});
        set('userAgent','Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile');set('standalone',true);window.printed=0;window.print=()=>{printed++};
        window.sent=[];set('canShare',x=>x.files.every(f=>f instanceof File));set('share',async x=>{for(const f of x.files)sent.push([f.name,f.type,(await f.text()).slice(0,5),f.size>5000])});
        const c=d.customers.find(x=>x.name==='图标客').id;showBusinessReceipt('sale',d.sales.find(x=>x.customer_id===c&&x.status!=='已取消').id)}""")
    page.click("#detail [data-action=receipt-pdf]")
    page.wait_for_selector("[data-ticket-file]")
    equal([page.evaluate("printed"), page.locator("[data-ticket-save]").count(), page.inner_text("[data-ticket-share]")], [0, 0, "保存或分享 PDF"], "不靠打印，只给系统菜单")
    if os.environ.get("SHOTS"):
        page.screenshot(path=os.environ["SHOTS"] + "/pdf.png")
    page.click("[data-ticket-share]")
    until(page, "sent.length===1", "打开系统菜单")
    name, kind, head, big = page.evaluate("sent[0]")
    equal([name.endswith(".pdf"), kind, head, big], [True, "application/pdf", "%PDF-", True], "交出去的是真的 PDF")
    for error, word in (("AbortError", "没有保存或发送"), ("NotAllowedError", "没能打开菜单")):
        page.evaluate("e=>{navigator.share=async()=>{throw new DOMException('x',e)}}", error)
        page.click("[data-ticket-share]")
        until(page, "document.querySelector('[data-ticket-file] [role=status]').textContent.includes('%s')" % word, word)
    page.click("[data-ticket-back]")
    equal(page.locator("#saleReceipt").count(), 1, "返回还是原来那张单")
    page.close()


def test_help_page(b, s):
    page = open_app(b, s)
    with page.context.expect_page() as got:
        page.click("#userGuide")
    guide = got.value
    guide.wait_for_selector("h1")
    equal(guide.inner_text("h1"), "使用说明", "登录页能打开使用说明")
    equal(guide.evaluate("[...document.querySelectorAll('nav a')].every(a=>document.querySelector(a.getAttribute('href')))"), True, "目录都能跳到")
    equal(guide.evaluate("document.documentElement.scrollWidth<=innerWidth"), True, "手机上不横向滚动")
    page.click("#forgotPassword")
    until(page, "document.querySelector('.shoe-page-help p')?.textContent.includes('重置邮件')", "忘记密码页的帮助")
    owner = enter(b, s)
    owner.click("#testOwnerManage")
    owner.click("#ledgerHistory")
    until(owner, "dlg.querySelector('.shoe-page-help p')?.textContent.includes('60 天')", "历史版本的帮助")


def test_opening_books(b, s):
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    stock = page.evaluate(STOCK)
    page.click("#testOwnerManage")
    if page.inner_text("#appVersion").split()[-1] not in (ROOT / "v3-next/index.html").read_text():
        raise AssertionError("管理页显示的版本和成品不一致")
    page.click("#openOpeningBooks")
    form = "#openingForm "
    page.check(form + "[name=unknown]")
    page.fill(form + "[name=sku]", "老款88")
    page.fill(form + "[name=color]", "棕")
    page.fill(form + "[name=cost]", "45")
    page.check(form + "[name=estimated]")
    page.fill('[data-opening-size="37"]', "3")
    page.fill('[data-opening-size="38"]', "2")
    page.fill(form + "[name=extraSize]", "43")
    page.fill(form + "[name=extraQty]", "1")
    until(page, "!saving&&!syncing", "空闲")
    page.click(form + "[type=submit]")
    until(page, "dlg.innerText.includes('已保存，可以接着录')", "老库存保存")
    equal(page.evaluate(STOCK), stock + 6, "库存增加")
    equal(page.is_checked(form + "[name=unknown]"), True, "接着录时保留供货商选择")
    page.click('[data-opening-tab="customer"]')
    page.fill(form + "[name=party]", "老客户张")
    page.fill(form + "[name=amount]", "260")
    until(page, "!saving&&!syncing", "空闲")
    page.click(form + "[type=submit]")
    until(page, "dlg.innerText.includes('客户欠我 ¥260.00')", "旧欠款保存")
    page.click("[data-opening-detail]")
    page.click("#openingPay")
    page.fill("#customerReceiptForm [name=amount]", "60")
    until(page, "!saving&&!syncing", "空闲")
    page.click("#customerReceiptForm [type=submit]")
    until(page, "!saving&&!dlg.open", "登记收款")
    page.evaluate("route('finance')")
    page.click('[data-ro-tab="monthly"]')
    until(page, "document.getElementById('app').innerText.includes('老客户张')", "按月对账里有旧欠款")
    for r in ["ship", "records", "stock", "home", "return", "sale", "purchase"]:
        page.evaluate("r=>route(r)", r)
    page.evaluate("route('ship')")
    equal("老客户张" in page.inner_text("#shipList"), False, "发货页不混进旧欠款")
    page.evaluate("route('records')")
    equal("期初" in page.inner_text("#records"), True, "业务记录能查到")
    page.click("#testOwnerManage")
    page.click("#openOpeningBooks")
    until(page, "!saving&&!syncing", "空闲")
    page.click("#openingLock")
    until(page, "dlg.innerText.includes('期初账已锁定')", "锁定")
    equal(page.locator("#openingForm").count(), 0, "锁定后不能再录")
    again = enter(b, s)
    equal(again.evaluate("[d.shops[0].opening_closed_at.length>0,openingSummary(d).pairs]"), [True, 6], "重新登录后一致")
    again.evaluate("backupValidation.inspectBackupRecords(d,[],'production')")


def test_return_difference(b, s):
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    act(page, """(()=>{const v=d.variants[0].id;sale(d,{customer:'退货客',lines:[{variant_id:v,qty:1,price:100}],paid:100,delivery:{recipient:'收',phone:'13800138000',delivery_address:'址'}});
        const id=d.sales.at(-1).id;notifyWarehouse(d,id);ship(d,id);window.returnSale=id})()""")
    left = "financeBook(d).orders.find(o=>o.id===returnSale).balance"
    page.evaluate("route('return')")
    page.evaluate("newReturnDialog()")
    form = "#returnForm "
    line = page.evaluate("d.shipment_lines.at(-1).id")
    page.select_option(form + "[name=shipment_line_id]", line)
    page.fill(form + "[name=quantity]", "1")
    equal(page.input_value(form + "[name=refund]"), "100", "计划退款自动算好")
    page.fill(form + "[name=refund]", "90")
    equal(page.input_value(form + "[name=kept]"), "10", "少退的自动算成差额")
    page.fill(form + "[name=kept]", "20")
    equal(page.input_value(form + "[name=refund]"), "80", "改差额，退款跟着变")
    page.fill(form + "[name=kept_reason]", "鞋底脏")
    page.fill(form + "[name=resale_price]", "60")
    page.fill(form + "[name=reason]", "不合脚")
    page.click(form + "[type=submit]")
    until(page, "!saving&&!dlg.open", "退货保存")
    act(page, "decide(d,d.returns.at(-1).id,true)")
    page.evaluate("showDetail('return',d.returns.at(-1).id)")
    page.click('#dialog [data-action^="return-keep:"], dialog [data-action^="return-keep:"]')
    page.fill("#returnDifference [name=value]", "5")
    page.fill("#returnDifference [name=reason]", "还缺鞋盒")
    until(page, "!saving&&!syncing", "空闲")
    page.click("#returnDifference [type=submit]")
    until(page, "dlg.innerText.includes('还缺鞋盒')", "收货后的差额")
    equal(page.evaluate(left), -7500, "还要退75")
    page.click('dialog [data-action^="refund:"]')
    equal(page.input_value("#refundPayment [name=value]"), "75", "待退只剩75")
    page.fill("#refundPayment [name=refund_date]", page.evaluate("fdate(new Date())"))
    until(page, "!saving&&!syncing", "空闲")
    page.click("#refundPayment [type=submit]")
    until(page, "dlg.innerText.includes('已登记退款')", "登记退款")
    equal(page.evaluate(left), 0, "结清")
    page.evaluate("dlg.close();route('finance')")
    page.click('[data-ro-tab="profit"]')
    until(page, r"document.getElementById('app').innerText.replace(/\s+/g,'').includes('退货差额（店铺收入，不计入毛利）25')", "毛利页单列退货差额")
    again = enter(b, s)
    equal(again.evaluate("financeBook(d).kept.length"), 2, "重新登录后一致")
    again.evaluate("backupValidation.inspectBackupRecords(d,[],'production')")


COUNT = "(()=>{window.__calls=[];const f=window.fetch;window.fetch=(u,o)=>{if(String(u).endsWith('inc_prod_load'))window.__calls.push(JSON.parse(o.body).p_revision);return f(u,o)}})()"


def cached(page):
    # 本机留存的密文是后台写入的，等它写完
    page.evaluate("(async()=>{for(let i=0;i<50;i++){if(await ledgerCache.read('11111111-1111-4111-8111-111111111111'))return;await new Promise(r=>setTimeout(r,100))}throw Error('没有留存')})()")


def reopen(page):
    page.evaluate("remember.dropKey()")  # 当成没输过数据密码的设备
    page.goto(BASE + "v3-next/")
    page.wait_for_selector("#loginForm")
    page.evaluate(COUNT)
    login(page)
    page.wait_for_selector("#unlockForm")


def unlock(page, key=KEY):
    page.fill("[name=pass]", key)
    page.click("#unlockForm [type=submit]")


def test_open_downloads_changes_only(b, s):
    page = enter(b, s)
    cached(page)
    text = page.evaluate("(async()=>JSON.stringify(await ledgerCache.read('11111111-1111-4111-8111-111111111111')))()")
    if KEY in text or "照片客户" in text or "customers" not in text:
        raise AssertionError("本机只能留密文")
    other = enter(b, s)
    until(other, "!saving&&!syncing", "空闲")
    act(other, customer("隔天新客户"))
    act(other, customer("马上删掉"))
    act(other, "d.customers=d.customers.filter(c=>c.name!=='马上删掉')")
    reopen(page)
    unlock(page, "wrong-key-99999")
    until(page, "document.getElementById('unlockMsg').textContent.includes('恢复码不对')", "密码输错")
    unlock(page)
    until(page, "mode==='cloud'", "只下载变动也能打开")
    equal(page.evaluate("window.__calls.includes(null)"), False, "没有整本下载")
    whole = "JSON.stringify(Object.keys(d).sort().map(k=>[k,d[k]]))"
    until(other, "!saving&&!syncing", "空闲")
    equal(page.evaluate(whole) == enter(b, s).evaluate(whole), True, "和整本下载的内容一样")
    until(page, "!saving&&!syncing", "空闲")
    equal(act(page, customer("接着用")), True, "打开后能照常保存")


def test_broken_cache_falls_back(b, s):
    page = enter(b, s)
    cached(page)
    page.evaluate("(async()=>{const o='11111111-1111-4111-8111-111111111111',r=await ledgerCache.read(o);r.payload.rows.sales.pop();await ledgerCache.write(o,r)})()")
    reopen(page)
    unlock(page)
    until(page, "mode==='cloud'", "本机资料坏了，改为整本下载")
    equal(page.evaluate("window.__calls.filter(x=>x===null).length"), 1, "整本下载一次")
    equal(page.evaluate("d.sales.length"), enter(b, s).evaluate("d.sales.length"), "一张单不少")


def test_last_pair_sold_once(b, s):
    a = enter(b, s)
    until(a, "!saving&&!syncing", "空闲")
    act(a, "purchase(d,{supplier:'供货商',lines:[{sku:'只剩一双',name:'靴',brand:'',color:'黑',category:'女鞋',size:'37',qty:1,cost:50}],paid:0})")
    other = enter(b, s)
    until(a, "!saving&&!syncing", "空闲")
    until(other, "!saving&&!syncing", "空闲")
    sell = "sale(d,{customer:'%s',lines:[{variant_id:d.variants.at(-1).id,qty:1,price:100}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址'}})"
    other.evaluate("window.__r=act(()=>" + sell % "乙" + ");0")
    first = a.evaluate("(async()=>await act(()=>" + sell % "甲" + "))()")
    equal(sorted(map(str, [first, other.evaluate("window.__r")])), ["False", "True"], "最后一双只卖出一次")
    loser = other if first is True else a
    until(loser, "!cloudBlocked&&!syncing&&inventory(d).find(v=>v.id===d.variants.at(-1).id).available===0", "另一台自动更新为没货")
    equal(bool(act(loser, sell % "再试")), False, "没货时不能再卖")
    equal(any("库存" in m or "可用" in m for m in loser.messages), True, "提示库存不足")
    equal(enter(b, s).evaluate("d.sale_lines.filter(l=>l.variant_id===d.variants.at(-1).id).length"), 1, "重新登录后也只有一张")


def test_big_photo_backup(b, s):
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    act(page, BUY % 5)
    act(page, "sale(d,{customer:'照片多',lines:[{variant_id:d.variants[0].id,qty:1,price:100}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址'}})")
    before = len(s.photos)
    page.evaluate("window.__big='data:image/jpeg;base64,'+'A'.repeat(12e5)")
    act(page, "(()=>{const id=d.sales.at(-1).id;for(let i=0;i<45;i++)add(d,'attachments',{business_type:'sale',business_id:id,photo:window.__big})})()")
    equal(len(s.photos), before + 45, "45 张大照片已上传")
    folder, files = Path(tempfile.mkdtemp()), []
    page.evaluate("route('home')")
    with page.expect_download(timeout=60000) as got:
        page.click('[data-action="backup"]')
    files.append(folder / got.value.suggested_filename)
    got.value.save_as(files[-1])
    until(page, "document.getElementById('photoBackupLeft')?.textContent.includes('没下载')", "提示还有照片没下载")
    while page.is_visible("#photoBackupNext"):
        with page.expect_download(timeout=60000) as got:
            page.click("#photoBackupNext")
        files.append(folder / got.value.suggested_filename)
        got.value.save_as(files[-1])
        until(page, "!document.getElementById('photoBackupNext').disabled", "这一份下载完")
    until(page, "document.getElementById('photoBackupLeft').textContent.includes('备份完整')", "照片全部下载")
    using = page.evaluate("d.attachments.map(a=>a.photo_ref)")  # 移除过的照片还留在服务器上，不进备份
    kept = {k: v for k, v in s.photos.items() if k in using}
    equal(sum(len(json.loads(f.read_text())["photos"]) for f in files), len(kept), "所有文件加起来一张不少")
    page.evaluate("dlg.close()")

    def lose(ids):  # 云端缺了这几张时，备份最后怎么说
        gone = {k: s.photos.pop(k) for k in ids}
        page.evaluate("window.__keepMessages=false")
        with page.expect_download(timeout=60000):
            page.click('[data-action="backup"]')
        until(page, "dlg.open", "分批下载")
        while page.is_visible("#photoBackupNext"):
            with page.expect_download(timeout=60000):
                page.click("#photoBackupNext")
            until(page, "!document.getElementById('photoBackupNext').disabled", "这一份下载完")
        text = page.inner_text("#photoBackupLeft")
        page.evaluate("dlg.close()")
        s.photos.update(gone)
        return ["备份完整" in text, "备份不完整：有 %d 张" % len(gone) in text]

    order = [x for x in using if x in s.photos]
    equal(lose(order[:1]), [False, True], "第一份缺照片，最后不说备份完整")
    equal(lose([order[len(order) // 2]]), [False, True], "中间缺照片，最后不说备份完整")
    equal(lose([order[0], order[-1]]), [False, True], "前后都缺，张数合在一起")
    s.photos.clear()

    def check(chosen):
        until(page, "!saving&&!syncing", "空闲")
        if page.evaluate("dlg.open"):
            page.evaluate("dlg.close()")
        page.click("#testOwnerManage")
        page.click("#formalBackupCheck")
        page.set_input_files("#formalBackupPrecheck [name=archive]", chosen)
        page.fill("#formalBackupPrecheck [name=password]", KEY)
        page.click("#formalBackupPrecheck [type=submit]")
        until(page, "document.querySelector('#formalBackupPrecheck output').textContent.length>20", "核对完", 60)
        return page.inner_text("#formalBackupPrecheck output")

    said = check([files[0]])
    equal("张照片没找到" in said, True, "少选照片文件会提醒（" + said + "）")
    equal("请选一个账目文件" in check(files[1:]), True, "只选照片文件会提醒")
    equal("照片齐全" in check(files), True, "一起选上就齐全")
    # 恢复到一半断网：原账套不动
    revision, sales = s.head["revision"], page.evaluate("d.sales.length")
    page.fill("[name=confirmRestore]", "恢复")
    with page.expect_download(timeout=60000):
        page.click("#restoreNow")
    s.offline = True
    until(page, "!saving", "恢复失败", 60)
    equal(s.head["revision"], revision, "云端账套没有被改动")
    s.offline = False
    until(page, "!cloudBlocked&&!syncing&&!saving", "恢复连接", 30)
    equal(page.evaluate("d.sales.length"), sales, "本机仍是原来的账")
    check(files)
    page.fill("[name=confirmRestore]", "恢复")
    until(page, "!saving&&!syncing", "空闲")
    with page.expect_download(timeout=60000):
        page.click("#restoreNow")
    until(page, "!dlg.open", "恢复完成", 60)
    equal(len(s.photos), len(kept), "照片全部恢复")


def test_direct_intake(b, s):
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    page.evaluate("route('purchase')")
    equal(page.locator("[data-purchase-mode]").count(), 0, "默认关闭，只能先订货")
    page.click("#testOwnerManage")
    page.click("#directIntakeLine")
    until(page, "document.getElementById('directIntakeLine')?.getAttribute('aria-checked')==='true'&&!saving", "打开开关")
    other = enter(b, s)
    equal(other.evaluate("directIntakeAllowed(d)"), True, "另一台设备同样打开")
    act(page, "(()=>{for(let i=purchaseDrafts(d).length;i<25;i++){d.shops[0].purchase_drafts=[...purchaseDrafts(d),{id:'full'+i,doc_no:'CG-'+i,created_at:stamp(),updated_at:'x',supplier:'占位',supplier_id:null,groups:[],paid:0}]}})()")
    page.evaluate("dlg.close();route('purchase')")
    stock, bought = page.evaluate(STOCK), page.evaluate("d.purchases.length")
    page.click('#entry [data-action="add"]')
    page.evaluate("document.querySelector('#entry [data-box-row]')?.remove()")
    page.fill("#entry [name=party]", "直接供货商")
    row = "#lines .formline "
    for name, value in (("sku", "直入1"), ("name", "单鞋"), ("color", "红"), ("size", "38"), ("qty", "5"), ("cost", "100")):
        page.fill(row + "[name=" + name + "]", value)
    page.select_option(row + "[name=category]", "女鞋")
    equal(page.is_visible("[data-purchase-payment=partial]"), False, "订货时不填付款")
    page.click('[data-purchase-mode-choice="direct"]')
    equal([page.input_value(row + "[name=qty]"), page.is_visible("[data-entry-work-save]"), page.is_visible("[data-supplier-order-fields]")], ["5", False, False], "切换不清空，订货专用的收起来")
    page.click("[data-purchase-payment=partial]")
    page.fill("#entry [name=paid]", "30")
    page.click("#entry [data-entry-preview]")
    page.wait_for_selector("[data-purchase-confirm-submit]")
    equal(page.locator("[data-purchase-draft-submit]").count(), 0, "没有待入库按钮")
    s.lose_reply = True
    page.evaluate("(()=>{const x=document.querySelector('[data-purchase-confirm-submit]');x.click();x.click()})()")
    until(page, "!saving&&!dlg.open&&d.purchases.length>" + str(bought), "直接入库")
    page.wait_for_timeout(1000)
    equal(page.evaluate("[d.purchases.length,purchaseDrafts(d).length,d.payments.filter(p=>p.purchase_id===d.purchases.at(-1).id).map(p=>p.amount).join()]"), [bought + 1, 25, "30"], "只入一次、只付一次，不占待入库名额")
    equal(page.evaluate(STOCK), stock + 5, "库存加 5 双")
    equal(page.evaluate("financeBook(d).orders.find(o=>o.id===d.purchases.at(-1).id).balance"), 47000, "还欠 470")
    page.evaluate("showDetail('purchase',d.purchases.at(-1).id)")
    equal("直接入库，没有订货单" in page.inner_text("dialog[open]"), True, "详情写明来源")
    page.evaluate("dlg.close()")
    until(other, "!syncing&&d.purchases.length===" + str(bought + 1), "另一台先看到这张单", 30)
    equal(act(other, "setDirectIntake(d,false)"), True, "另一台关掉开关")
    until(page, "!directIntakeAllowed(d)", "另一台关掉后同步")
    equal(bool(act(page, "savePendingPurchase(d,null,crypto.randomUUID(),{supplier:'直接供货商',lines:[],paid:0},[], '',true)")), False, "关掉后不能再直接入库")
    equal(page.evaluate("d.purchases.length"), bought + 1, "以前直接入库的单还在")
    act(page, "d.shops[0].purchase_drafts=[]")


def test_purchase_keeps_order_contact(b, s):
    page = enter(b, s)
    act(page, """(()=>{const id=crypto.randomUUID(),g=[{sku:'订货1',name:'靴',color:'黑',category:'女鞋',size:'37',qty:2,cost:50,brand:''}],x={supplier:'订货商',lines:g,paid:0,memo:'',method:'微信',delivery:{recipient:'李收货',phone:'13900001111',address:'沈阳某街 1 号'}};
        savePendingPurchase(d,null,id,x,g,'',false);savePendingPurchase(d,purchaseDrafts(d).find(p=>p.id===id),id,x,g,'',true)})()""")
    page.evaluate("showDetail('purchase',d.purchases.at(-1).id)")
    text = page.inner_text("dialog[open]")
    for want in ("李收货", "13900001111", "沈阳某街 1 号", "CG-"):
        equal(want in text, True, "进货详情有原订货资料 " + want)
    act(page, BUY % 1)
    page.evaluate("dlg.close();showDetail('purchase',d.purchases.at(-1).id)")
    equal("未记录" in page.inner_text("dialog[open]"), True, "没有的不乱补")


def test_pending_purchase_opens_in_view(b, s):
    """待入库有好几张时，点「到货入库」要直接看到这张单的表单，不是留在列表上像没反应。"""
    page = enter(b, s)
    act(page, "d.shops[0].purchase_drafts=[]")
    act(page, """(()=>{for(const n of ['一厂','二厂','三厂','四厂','五厂']){const g=[{sku:'待入'+n,name:'靴',color:'黑',category:'女鞋',size:'37',qty:2,cost:50,brand:''}];
        savePendingPurchase(d,null,crypto.randomUUID(),{supplier:n,lines:g,paid:0,memo:'',method:'微信',delivery:{recipient:'收',phone:'13800138000',address:'地址'}},g,'',false)}})()""")
    page.evaluate("route('purchase')")
    cards = page.locator(".pending-purchase-card")
    equal(cards.count(), 5, "五张都在列表")
    card = cards.filter(has_text="三厂")
    card.locator('[data-action^="pending-purchase:"]').click()
    equal(cards.count(), 0, "办这一张时列表收起")
    equal([page.input_value("#entry [name=party]"), page.input_value("#entry [name=sku]")], ["三厂", "待入三厂"], "打开的是点的那张")
    top = page.evaluate("document.querySelector('#entry').getBoundingClientRect().top")
    equal(0 < top < 400, True, "表单就在眼前 " + str(top))
    page.click("[data-action=purchase-list]")
    equal([cards.count(), page.input_value("#entry [name=party]")], [5, ""], "能退回列表")
    act(page, "(()=>{const p=purchaseDrafts(d).find(p=>p.supplier==='三厂');savePendingPurchase(d,p,p.id,{...p,lines:p.groups},p.groups,'',true)})()")
    page.evaluate("route('home');route('purchase')")
    equal([cards.count(), cards.filter(has_text="三厂").count()], [4, 0], "入库后这张从列表消失")
    act(page, "d.shops[0].purchase_drafts=[]")


def test_picking_note(b, s):
    page = enter(b, s)
    act(page, BUY % 5)
    page.evaluate("route('sale')")
    page.evaluate("document.querySelector('.sale-entry-extras').open=true")
    equal(page.input_value("#entry [name=pickingNote]"), "", "默认空")
    page.fill("#entry [name=pickingNote]", "先发红盒")
    equal(page.input_value("#entry [name=memo]"), "", "不混进普通备注")
    sell = "saleWithExtras(d,{customer:'备注客',lines:[{variant_id:d.variants[0].id,qty:1,price:100}],paid:0,memo:'内部备注',pickingNote:%s,delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址'}},'')"
    page.evaluate("draftTouched=false")
    page.evaluate("openSaleConfirm(document.getElementById('entry'),{customer:'备注客',lines:[{variant_id:d.variants[0].id,qty:1,price:100}],paid:0,memo:'内部备注',pickingNote:document.querySelector('#entry [name=pickingNote]').value,delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址'}},null)")
    equal("先发红盒" in page.inner_text("dialog[open]"), True, "开单预览里有")
    until(page, "!saving&&!syncing", "空闲")
    page.click("[data-sale-confirm-submit]")
    until(page, "!saving&&d.sales.at(-1).picking_note==='先发红盒'", "保存")
    page.evaluate("dlg.open&&dlg.close();route('ship')")
    until(page, "document.getElementById('shipList').innerText.includes('配货备注：先发红盒')", "发货页显示")
    page.evaluate("pendingSaleEditor(d.sales.at(-1).id)")
    page.fill("#pendingSaleEdit [name=pickingNote]", "改发蓝盒")
    until(page, "!saving&&!syncing", "空闲")
    page.click("#pendingSaleEdit [type=submit]")
    until(page, "!saving&&d.sales.at(-1).picking_note==='改发蓝盒'", "改单能改")
    ok = page.evaluate("(()=>{const id=d.sales.at(-1).id,t=warehousePickingPaperText(warehousePickingPaperData(d,id));notifyWarehouse(d,id);const v=JSON.stringify(buildWarehouseView(d).orders.find(o=>o.id===id));return [t.includes('配货备注：改发蓝盒'),v.includes('改发蓝盒'),v.includes('内部备注')]})()")
    equal(ok, [True, True, False], "配货单和库房都有，普通备注不给库房")
    act(page, sell % "''")
    equal(page.evaluate("'picking_note' in d.sales.at(-1)"), False, "没填就不存")
    equal(bool(act(page, sell % "'长'.repeat(201)")), False, "太长不能保存")


def test_price_history(b, s):
    page = enter(b, s)
    act(page, BUY % 9)
    page.evaluate("window.__sell=(id,p)=>sale(d,{customer:'同名客',customerId:id,lines:[{variant_id:d.variants[0].id,qty:1,price:p}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址'}});0")
    act(page, "(()=>{for(let i=0;i<2;i++)add(d,'customers',{name:'同名客',contact:'',phone:'',address:'',delivery_address:'',notes:''});const [a,c]=d.customers.slice(-2).map(x=>x.id);__sell(a,81);__sell(a,82);__sell(c,55);__sell(a,99);cancelSale(d,d.sales.at(-1).id,'x',false,'微信',0)})()")
    page.evaluate("route('sale')")
    page.fill("#entry [name=party]", "同名客")
    page.evaluate("(()=>{const o=document.querySelector('[name=sale_model]');o.value=d.variants[0].product_id;o.dispatchEvent(new Event('change',{bubbles:true}))})()")
    until(page, "!document.querySelector('[data-matrix-history-customer-hint]').hidden", "同名没选定时不显示价格")
    equal(page.evaluate("document.querySelector('[data-matrix-price-history]').textContent"), "", "不会看成别人的")
    page.evaluate("(()=>{const f=document.getElementById('entry');f.saleCustomerSelection={name:'同名客',id:d.customers.at(-2).id};f.refreshDraftStock()})()")
    text = page.evaluate("document.querySelector('[data-matrix-price-history] ul').textContent")
    equal([text.index("82.00") < text.index("81.00"), "55.00" in text, "99.00" in text], [True, False, False], "只列这个客户的历次价格，新的在前，取消的不算")


def test_sale_lists_all_customers(b, s):
    """选客户不搜索也能翻到全部正常客户；刚新增、没开过单的直接能选；停用的不出现，同名的按编号区分。"""
    page = enter(b, s)
    page.set_viewport_size({"width": 390, "height": 844})
    act(page, BUY % 40)
    act(page, "(()=>{for(let i=10;i<70;i++)saveParty(d,'customers','',{name:'全列客'+i,phone:'138000001'+i});for(let i=10;i<22;i++)sale(d,{customer:'全列客'+i,lines:[{variant_id:d.variants[0].id,qty:1,price:80}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址'}});customerStateChange(d,d.customers.find(c=>c.name==='全列客69').id,'disable');for(const to of ['东街','西街'])add(d,'customers',{name:'全列同名',contact:'',phone:'',address:'',recipient:'收'+to,delivery_address:to,notes:''})})()")
    choice = "dialog[open] [data-customer-choice]"
    ids = lambda: page.evaluate("[...document.querySelectorAll('dialog[open] [data-customer-choice]')].map(x=>x.dataset.customerChoice)")

    def open_all():
        page.click("#partyToggle")
        page.wait_for_selector(choice)
        equal(page.input_value("dialog[open] [data-customer-key]"), "", "没有搜索条件")
        first = len(ids())
        while page.locator("dialog[open] [data-customer-more]").count():
            page.click("dialog[open] [data-customer-more]")
        return first

    page.evaluate("draftTouched=false;route('sale')")
    active = page.evaluate("d.customers.filter(c=>!c.inactive_at).length")
    equal(open_all(), 25, "先显示 25 位，不是 8 位")
    seen = ids()
    equal([len(seen), len(set(seen))], [active, active], "能翻到全部正常客户，不重复")
    equal(page.inner_text("[data-customer-summary]"), "共 %d 位客户，最近开单的在前" % active, "写明总数")
    order = page.evaluate("ids=>{const at=new Map();for(const s of d.sales)if(s.status!=='已取消')at.set(s.customer_id,Math.max(at.get(s.customer_id)||0,Date.parse(s.created_at)));const t=ids.map(x=>at.get(x)||0),n=t.indexOf(0),names=ids.slice(n).map(x=>d.customers.find(c=>c.id===x).name);return [n>=12,t.every((x,i)=>!i||t[i-1]>=x),names.every((x,i)=>!i||names[i-1].localeCompare(x,'zh-CN')<=0)]}", seen)
    equal(order, [True, True, True], "开过单的按时间在前，其余按名称")
    equal(page.locator(choice, has_text="全列客69").count(), 0, "停用的不出现")
    # 同名的看得出是两位，选哪位就带哪位的资料
    same = page.evaluate("d.customers.filter(c=>c.name==='全列同名').map(c=>[c.id,c.delivery_address])")
    page.evaluate("dlg.close()")
    for cid, to in same:
        open_all()
        equal(cid in page.inner_text("dialog[open] [data-customer-choice='%s']" % cid), True, "同名写明编号")
        page.click("dialog[open] [data-customer-choice='%s']" % cid)
        equal([page.evaluate("document.querySelector('#entry').saleCustomerSelection.id"), page.input_value("#entry [name=delivery_address]")], [cid, to], "同名按编号带资料")
    # 在客户管理新增，不刷新、不搜索，直接进销售就能选
    page.evaluate("draftTouched=false;route('home');partyEditor('customers')")
    page.fill("#partyForm [name=name]", "李有才")
    page.fill("#partyForm [name=phone]", "13900000077")
    page.click("#partyForm [type=submit]")
    until(page, "!saving&&d.customers.some(c=>c.name==='李有才')", "新增成功")
    page.evaluate("document.querySelectorAll('dialog[open]').forEach(x=>x.close());draftTouched=false;route('sale')")
    open_all()
    page.locator(choice, has_text="李有才").click()
    equal([page.input_value("#entry [name=party]"), page.inner_text("[data-sale-customer-phone]"), page.evaluate("document.querySelector('#entry').saleCustomerSelection.id===d.customers.find(c=>c.name==='李有才').id")], ["李有才", "客户电话：13900000077", True], "新客户选中并带出资料")
    # 搜索照旧
    page.click("#partyToggle")
    page.fill("dialog[open] [data-customer-key]", "0077")
    equal([page.locator(choice).count(), page.inner_text("[data-customer-summary]")], [1, "找到 1 位客户"], "手机尾号照样能搜")
    page.evaluate("dlg.close();draftTouched=false")


def test_record_status_follows_type(b, s):
    """业务记录：状态只列这种业务会有的；切换类型后，不适用的状态回到全部，适用的保留。"""
    page = enter(b, s)
    act(page, BUY % 30)
    act(page, """(()=>{const mk=()=>sale(d,{customer:'联动客',lines:[{variant_id:d.variants[0].id,qty:1,price:80}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址'}});
        mk();let id=mk();notifyWarehouse(d,id);id=mk();notifyWarehouse(d,id);ship(d,id);cancelSale(d,mk(),'x',false,'微信',0)})()""")
    page.evaluate("filter='all';route('records')")
    names = lambda: page.locator("#recordStatus option").all_inner_texts()
    total = lambda: int(page.inner_text(".record-count span").split()[1])
    want = {
        "purchase": ["已入库", "已作废", "期初"],
        "sale": ["待通知库房", "待发货", "已发货", "已取消", "期初", "已作废"],
        "shipment": ["已发货"],
        "return": ["待收货审核", "已收货", "已拒绝", "已撤回"],
    }
    everything = names()
    equal(set(sum(want.values(), [])) <= set(everything), True, "全部业务能选所有状态")
    equal(len(everything), len(set(everything)), "不重复")
    for kind, statuses in want.items():
        page.select_option("#recordType", kind)
        equal(names(), ["全部", *statuses], kind + " 只列自己的状态")
        rows = total()
        parts = 0
        for x in statuses:
            page.select_option("#recordStatus", x)
            parts += total()
        equal(parts, rows, kind + " 各状态加起来等于全部，没有漏掉的单")
        page.select_option("#recordStatus", "all")
    page.select_option("#recordType", "sale")
    page.select_option("#recordStatus", "待发货")
    equal(total() > 0, True, "销售待发货查得到")
    page.select_option("#recordType", "purchase")
    equal([page.input_value("#recordStatus"), total() > 0], ["all", True], "采购没有待发货，回到全部并列出采购单")
    page.select_option("#recordType", "sale")
    page.select_option("#recordStatus", "已发货")
    page.select_option("#recordType", "shipment")
    equal([page.input_value("#recordStatus"), total() > 0], ["已发货", True], "两边都有的状态保留")
    page.select_option("#recordType", "all")
    equal([page.input_value("#recordStatus"), names()], ["已发货", everything], "回到全部，状态恢复完整")
    # 从别处带着类型进来，也只列这种业务的状态
    page.evaluate("filter='return';route('records')")
    equal([page.input_value("#recordType"), names()], ["return", ["全部", *want["return"]]], "直接进退货记录")
    page.set_viewport_size({"width": 390, "height": 844})
    if os.environ.get("SHOTS"):
        page.select_option("#recordType", "sale")
        page.screenshot(path=os.environ["SHOTS"] + "/records.png")
    page.evaluate("filter='all'")


def test_linked_fields_do_not_carry_over(b, s):
    """换了客户、销售单、退货明细、历史版本以后，前一个的资料不能留下，也不能存进去。"""
    page = enter(b, s)
    to = "delivery:{recipient:'收甲',phone:'13800138000',delivery_address:'甲地址'}"
    act(page, "purchase(d,{supplier:'串厂',lines:[['CL1',50],['CL2',50]].map(([k,c])=>({sku:k,name:'靴',brand:'',color:'黑',category:'女鞋',size:'37',qty:20,cost:c})),paid:0})")
    act(page, """(()=>{saveParty(d,'customers','',{name:'串甲',phone:'13800138000',recipient:'收甲',delivery_address:'甲地址'});saveParty(d,'customers','',{name:'串乙',phone:'13900139000',recipient:'收乙',delivery_address:'乙地址'});
        d.customers.at(-1).phone='024-12345678';window.sold=[];for(const n of ['串甲','串乙'])sold.push(sale(d,{customer:n,lines:[{variant_id:d.variants.at(-1).id,qty:1,price:80}],paid:0,%s}))})()""" % to)
    page.evaluate("window.sold=d.sales.slice(-2).map(x=>x.id);window.asked=[];window.yes=true;window.__ask=appConfirm;window.appConfirm=m=>{asked.push(m);return window.yes};0")

    # 一、改销售单时换客户
    until(page, "!saving&&!syncing", "空闲")
    page.evaluate("pendingSaleEditor(sold[0])")
    f = "#pendingSaleEdit [name=%s]"
    contact = lambda: [page.input_value(f % n) for n in ("recipient", "phone", "delivery_address")]
    page.select_option(f % "customer_id", label="串乙")
    equal([contact(), page.evaluate("asked.length")], [["收乙", "024-12345678", "乙地址"], 0], "换客户就换收货资料")
    page.select_option(f % "customer_id", label="串甲")
    equal(contact(), ["收甲", "13800138000", "甲地址"], "换回来恢复原单的")
    page.fill(f % "recipient", "临时收货")
    page.evaluate("yes=false")
    page.select_option(f % "customer_id", label="串乙")
    equal([contact()[0], page.evaluate("get(d,'customers',document.querySelector('#pendingSaleEdit').elements.customer_id.value).name"), page.evaluate("asked.length")], ["临时收货", "串甲", 1], "自己改过先问；不同意就不换")
    page.evaluate("yes=true")
    page.select_option(f % "customer_id", label="串乙")
    until(page, "!saving&&!syncing", "空闲")
    page.click("#pendingSaleEdit [type=submit]")
    until(page, "!saving&&get(d,'customers',get(d,'sales',sold[0]).customer_id).name==='串乙'", "保存换客户")
    equal(page.evaluate("(x=>[x.recipient,x.phone,x.delivery_address])(get(d,'sales',sold[0]))"), ["收乙", "024-12345678", "乙地址"], "存的是新客户的")
    page.evaluate("dlg.open&&dlg.close()")

    # 二、物流登记快速换单：先选的那张晚读回来，也不能盖掉后选的
    until(page, "!saving&&!syncing", "空闲")
    page.evaluate("window.__was=[warehouseDesk.enabled,requestOwnerShipmentLogistics];warehouseDesk.enabled=true;window.wait=[];requestOwnerShipmentLogistics=()=>new Promise(r=>wait.push(r));openLogistics();0")
    choose = lambda i: page.evaluate("i=>{const x=document.querySelector('.logistics-form').elements.sale;x.value=i<0?'':sold[i];x.dispatchEvent(new Event('change',{bubbles:true}))}", i)
    shown = lambda: [page.input_value(".logistics-form [name=%s]" % n) for n in ("carrier", "tracking_no")]
    choose(0)
    choose(1)
    page.evaluate("(()=>{const r={[sold[0]]:{carrier:'甲的公司',tracking_no:'A-1'},[sold[1]]:{carrier:'乙的公司',tracking_no:'B-2'}};window.reply=r;wait[1](r);setTimeout(()=>wait[0](r),50)})()")
    page.wait_for_timeout(250)
    equal(shown(), ["乙的公司", "B-2"], "只用当前这张单的")
    choose(0)
    equal(shown()[1], "", "换单时上一张带出来的单号先清掉")
    page.evaluate("wait[2]({})")
    page.wait_for_timeout(100)
    equal(shown()[1], "", "这张没有单号就空着")
    page.evaluate("[warehouseDesk.enabled,requestOwnerShipmentLogistics]=__was;dlg.close()")

    # 三、退货换原发货明细
    act(page, "(()=>{for(const [n,p,i] of [['退串甲',100,-2],['退串乙',300,-1]]){const id=sale(d,{customer:n,lines:[{variant_id:d.variants.at(i).id,qty:3,price:p}],paid:3*p,collection:'full',%s});notifyWarehouse(d,id);ship(d,id)}})()" % to)
    page.evaluate("newReturnDialog()")
    r = "#returnForm [name=%s]"
    lines = page.evaluate("d.shipment_lines.slice(-2).map(x=>x.id)")
    page.fill(r % "quantity", "1")
    page.select_option(r % "shipment_line_id", lines[0])
    equal([page.input_value(r % "quantity"), page.input_value(r % "refund")], ["1", "100"], "先填双数再选明细，不清")
    for k, v in {"kept": "10", "kept_reason": "甲商量的", "resale_price": "60", "reason": "不合脚"}.items():
        page.fill(r % k, v)
    page.select_option(r % "shipment_line_id", lines[1])
    equal([page.input_value(r % k) for k in ("quantity", "refund", "kept", "kept_reason", "resale_price", "reason")], ["", "0", "", "", "", ""], "换明细后全部重填")
    count = page.evaluate("d.returns.length")
    page.click("#returnForm [type=submit]")
    page.wait_for_timeout(300)
    equal(page.evaluate("d.returns.length"), count, "没重填不能保存")
    page.fill(r % "quantity", "1")
    equal(page.input_value(r % "refund"), "300", "按新明细算退款")
    page.evaluate("dlg.close();window.appConfirm=window.__ask;0")

    # 四、确认恢复 A 版以后又换成 B 版
    act(page, customer("版本一"))
    first = s.head["revision"]
    act(page, customer("版本二"))
    second = s.head["revision"]
    act(page, customer("版本三"))
    until(page, "!saving&&!syncing", "空闲")
    page.evaluate("window.__backup=V3Cloud.encryptedBackup;window.go=null;V3Cloud.encryptedBackup=async()=>{await new Promise(r=>go=r);return __backup()};openLedgerHistory();0")
    page.wait_for_selector("#ledgerVersion")

    def confirm(version):
        page.select_option("#ledgerVersion", str(version))
        page.click("#viewVersion")
        page.wait_for_selector("#restoreNow", state="visible")
        until(page, "!saving&&!syncing", "空闲")

    names = "d.customers.map(c=>c.name).filter(n=>n.startsWith('版本')).join()"
    confirm(first)
    page.fill("[name=confirmRestore]", "恢复")
    page.click("#restoreNow")
    until(page, "!!go", "正在下载现在的账套")
    confirm(second)
    equal(page.input_value("[name=confirmRestore]"), "", "换一版要重新确认")
    page.evaluate("go()")
    until(page, "document.querySelector('#restoreBackup [role=status]').textContent.includes('没有恢复')", "说明没有恢复")
    equal(page.evaluate(names), "版本一,版本二,版本三", "账套没动")
    page.evaluate("V3Cloud.encryptedBackup=__backup;0")
    confirm(first)
    page.fill("[name=confirmRestore]", "恢复")
    page.click("#restoreNow")
    until(page, "!dlg.open&&!saving&&" + names + "==='版本一'", "确认哪一版就恢复哪一版")


def test_linked_screens(b, s):
    """各画面之间对得上：缺地址能直接补、改单后物流跟着改、按箱两边一致、尺码跟着鞋类、张数和状态写清楚、日期不乱填。"""
    page = enter(b, s)
    to = "delivery:{recipient:'收甲',phone:'13800138000',delivery_address:%s}"
    idle = lambda: until(page, "!saving&&!syncing", "空闲")
    act(page, "purchase(d,{supplier:'联厂',paid:0,lines:[['女鞋','36',2],['女鞋','37',4],['女鞋','38',4]].map(([c,z,q])=>({sku:'LK1',name:'靴',brand:'',color:'黑',category:c,size:z,qty:q,cost:50,box_no:1,box_title:'10双'}))})")
    act(page, "purchase(d,{supplier:'联厂',paid:0,lines:[{sku:'LK2',name:'靴',brand:'',color:'黑',category:'男鞋',size:'43',qty:9,cost:50}]})")
    man = "d.variants.find(v=>v.size==='43'&&get(d,'products',v.product_id).sku==='LK2').id"
    # 缺地址：点「通知库房」直接打开编辑，补好就能通知；已登记的物流跟着改
    act(page, "sale(d,{customer:'联客',lines:[{variant_id:%s,qty:1,price:80}],paid:0,%s})" % (man, to % "''"))
    act(page, "saveLogistics(d,d.sales.at(-1).id,{date:fdate(new Date()),carrier:'四海',recipient:'收甲',phone:'13800138000'})")
    idle()
    page.evaluate("route('ship')")
    page.locator("#shipList button", has_text="通知库房").first.click()
    page.wait_for_selector("#pendingSaleEdit")
    equal(["没有收货地址" in page.inner_text("[data-address-needed]"), len([x for x in page.messages if "重新开单" in x])], [True, 0], "直接补地址，不叫人取消重开")
    page.fill("#pendingSaleEdit [name=delivery_address]", "补的地址")
    page.fill("#pendingSaleEdit [name=recipient]", "改后收货人")
    page.fill("#pendingSaleEdit [name=phone]", "13900139000")
    idle()
    page.click("#pendingSaleEdit [type=submit]")
    until(page, "!saving&&d.sales.at(-1).delivery_address==='补的地址'", "地址补上")
    equal(page.evaluate("(x=>[x.recipient,x.phone,x.carrier])(d.sales.at(-1).logistics)"), ["改后收货人", "13900139000", "四海"], "物流里的收货人跟着改")
    page.evaluate("dlg.open&&dlg.close()")
    # 按箱：筛尺码时两边都按整箱
    page.evaluate("(()=>{stockQuery=emptyStockQuery();stockQuery.size='37';stockQuery.boxTerm='LK1';stockBoxes()})()")
    equal("实物10 可用10双" in page.inner_text("#boxList"), True, "店主看整箱")
    # 库存：换鞋类后不适用的尺码回到全部，适用的保留
    page.evaluate("stockQuery=emptyStockQuery();stockDetailsOpen=true;route('stock')")
    q = "[data-stock-query=%s]"
    page.select_option(q % "category", "女鞋")
    page.select_option(q % "color", "黑")
    page.select_option(q % "size", "36")
    page.select_option(q % "category", "男鞋")
    equal([page.input_value(q % "size"), page.input_value(q % "color"), "36码" in page.locator(q % "size").inner_text(), "LK2" in page.inner_text("#stocklist")], ["", "黑", False, True], "尺码回到全部，颜色保留")
    # 欠款：取消的单不算已结清
    act(page, "(()=>{const v=%s;sale(d,{customer:'张数客',lines:[{variant_id:v,qty:1,price:80}],paid:80,collection:'full',%s});sale(d,{customer:'张数客',lines:[{variant_id:v,qty:1,price:90}],paid:0,%s});cancelSale(d,d.sales.at(-1).id,'x',false,'微信',0)})()" % (man, to % "'地址'", to % "'地址'"))
    idle()
    page.evaluate("readOnlyFinanceState.tab='receivables';route('finance')")
    page.click("[data-debt-filter=all]")
    page.fill("#financePreviewSearch", "张数客")
    equal("1 张已结清 · 1 张已取消" in page.locator(".debt-party", has_text="张数客").inner_text(), True, "取消另算")
    # 业务记录：收到鞋但没退完钱的写明
    act(page, "(()=>{for(let i=0;i<2;i++){const id=sale(d,{customer:'待退客',lines:[{variant_id:%s,qty:1,price:80}],paid:80,collection:'full',%s});notifyWarehouse(d,id);ship(d,id);decide(d,requestReturn(d,{shipment_line_id:d.shipment_lines.at(-1).id,quantity:1,reason:'x',refund:80,resale_price:60}),true)}recordConfirmedReturnRefund(d,d.returns.at(-1).id,{value:'80',method:'微信',notes:'',date:fdate(new Date()),token:crypto.randomUUID()})})()" % (man, to % "'地址'"))
    page.evaluate("filter='return';route('records')")
    page.fill("#recordSearch", "待退客")
    equal(sorted(page.locator("#records .record-status").all_inner_texts()), ["已收货", "已收货 · 待退款"], "待退款和退完分得清")
    page.evaluate("filter='all'")
    # 对账：看以前的某一天时，顶部写明是到今天为止
    act(page, STATEMENT.replace("对账客", "截至客").replace("对账厂", "截至厂").replace("DZ1", "JZ1"))
    page.evaluate("route('finance')")
    page.click('[data-ro-tab="customers"]')
    page.locator("[data-customer-statement]", has_text="截至客").first.click()
    equal("到今天为止" in page.inner_text("[data-statement-head]"), False, "今天不用写")
    page.locator("[data-statement-history] [data-cs-day]").last.click()
    equal("到今天为止 · 累计欠款" in page.inner_text("[data-statement-head]"), True, "以前的日期写明")
    # 供货商改名：待入库单写现在的名字；希望到货日期不能早于订货日
    order = "(()=>{const g=[{sku:'GM1',name:'靴',color:'黑',category:'女鞋',size:'37',qty:2,cost:50,brand:''}];savePendingPurchase(d,null,crypto.randomUUID(),{supplier:'改名前',lines:g,paid:0,memo:'',method:'微信',arrival:%s,delivery:{recipient:'收',phone:'13800138000',address:'地址'}},g,'',false)})()"
    act(page, "saveParty(d,'suppliers','',{name:'改名前'})")
    revision = s.head["revision"]
    equal([bool(act(page, order % "'2020-01-01'")), s.head["revision"], "希望到货日期不能早于订货日" in page.messages[-1]], [False, revision, True], "早于订货日不能存")
    equal([bool(act(page, order % "'2099-01-01'")), bool(act(page, order % "''"))], [True, True], "以后的日期、不填都能存")
    act(page, "saveParty(d,'suppliers',d.suppliers.at(-1).id,{name:'改名后'})")
    page.evaluate("route('purchase')")
    equal("改名后（订货时叫 改名前）" in page.inner_text("#app"), True, "写现在的名字")
    act(page, "d.shops[0].purchase_drafts=[]")
    # 取消订单：退款日期不能早于收款日期
    act(page, "sale(d,{customer:'退日客',lines:[{variant_id:%s,qty:1,price:80}],paid:80,collection:'full',%s})" % (man, to % "'地址'"))
    cancel = "cancelSaleWithConfirmedRefundDate(d,d.sales.at(-1).id,'x',true,'微信',80,%s)"
    equal([bool(act(page, cancel % "'2020-01-01'")), page.evaluate("d.sales.at(-1).status")], [False, "待发货"], "早于收款日不能存")
    equal(bool(act(page, cancel % "fdate(new Date())")), True, "当天能存")
    # 恢复前还有照片没备份：先问，不同意就不恢复
    version = s.head["revision"]
    act(page, customer("恢复后没有"))
    idle()
    page.evaluate("window.__b=V3Cloud.encryptedBackup;V3Cloud.encryptedBackup=async()=>({...(await __b()),rest:['p1','p2'],absent:0});window.__ask=appConfirm;window.asked=[];window.yes=false;window.appConfirm=m=>{asked.push(m);return yes};openLedgerHistory();0")
    page.wait_for_selector("#ledgerVersion")
    page.select_option("#ledgerVersion", str(version))
    page.click("#viewVersion")
    page.wait_for_selector("#restoreNow", state="visible")
    page.fill("[name=confirmRestore]", "恢复")
    idle()
    page.click("#restoreNow")
    until(page, "document.querySelector('#restoreBackup [role=status]').textContent.includes('没有恢复')", "不同意就不恢复")
    equal(["还有 2 张照片" in page.evaluate("asked[0]"), page.evaluate("d.customers.some(c=>c.name==='恢复后没有')")], [True, True], "写明张数，账套没动")
    page.evaluate("yes=true;0")
    idle()
    page.click("#restoreNow")
    until(page, "!d.customers.some(c=>c.name==='恢复后没有')&&!dlg.open", "同意后恢复")
    page.evaluate("V3Cloud.encryptedBackup=__b;window.appConfirm=__ask;0")
    # 库房看到的整箱双数和店主一致（最后做，页面会变成库房画面）
    act(page, "setWarehouseSeesSupplier(d,true)")
    page.evaluate("(()=>{const v=buildWarehouseView(d);acceptWarehouse({revision:5,stock:v.stock.map(x=>({by_supplier:[],...x,available:x.physical-x.reserved})),orders:[]});mode='warehouse';stockQuery=emptyStockQuery();stockQuery.size='37';stockQuery.boxTerm='LK1';warehouseStockBoxes()})()")
    text = page.inner_text("#boxList")
    equal(["共 1 箱" in text, "实物10 可用10双" in text, "36 码×2" in text], [True, True, True], "库房也看整箱")
    page.close()
    enter(b, s).close()


def test_logistics_switch_draft(b, s):
    """填了 A 单再换 B 单：先问；不换就原样留着；换了就全部清掉重新带 B 的；A 没处理完的照片不混进 B。"""
    page = enter(b, s)
    act(page, BUY % 9)
    act(page, "(()=>{for(const [n,r,p] of [['换单甲','收甲','13800138000'],['换单乙','收乙','13900139000']])sale(d,{customer:n,lines:[{variant_id:d.variants[0].id,qty:1,price:80}],paid:0,delivery:{recipient:r,phone:p,delivery_address:'地址'}})})()")
    until(page, "!saving&&!syncing", "空闲")
    page.evaluate("""(()=>{window.pair=d.sales.slice(-2).map(x=>x.id);window.__was=[warehouseDesk.enabled,requestOwnerShipmentLogistics,photoData,appConfirm];
        warehouseDesk.enabled=true;requestOwnerShipmentLogistics=async()=>({[pair[0]]:{carrier:'甲公司',tracking_no:'A-1'},[pair[1]]:{carrier:'乙公司',tracking_no:'B-2'}});
        window.held=[];window.hold=false;window.photo=n=>'data:image/jpeg;base64,'+btoa(n.repeat(300));photoData=f=>hold?new Promise(r=>held.push(()=>r(photo('L')))):Promise.resolve(photo('A'));
        window.asked=[];window.yes=false;window.appConfirm=m=>{asked.push(m);return yes};openLogistics()})()""")
    form = ".logistics-form "
    names = ("recipient", "phone", "carrier", "tracking_no", "goods_no", "to", "pieces", "prepaid", "collect", "note", "goods")
    values = lambda: [page.input_value(form + "[name=%s]" % n) for n in names]
    figures = lambda: page.locator("[data-logistics-photos] figure").count()
    chosen = lambda: page.evaluate("pair.indexOf(document.querySelector('.logistics-form').elements.sale.value)")

    def choose(i):
        page.evaluate("i=>{const x=document.querySelector('.logistics-form').elements.sale;x.value=pair[i];x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}))}", i)
        page.wait_for_timeout(150)

    def add_photo():
        page.set_input_files("[data-logistics-photo] >> nth=1", {"name": "a.jpg", "mimeType": "image/jpeg", "buffer": b"x"})
        page.wait_for_timeout(150)

    fresh = [["收甲", "13800138000", "甲公司", "A-1"] + [""] * 6 + ["鞋"], ["收乙", "13900139000", "乙公司", "B-2"] + [""] * 6 + ["鞋"]]
    choose(0)
    choose(1)
    equal([values(), page.evaluate("asked.length")], [fresh[1], 0], "没手填过就不问，直接换")
    choose(0)
    for k, v in {"goods_no": "甲货号", "to": "甲到站", "pieces": "2", "collect": "17", "note": "甲备注"}.items():
        page.fill(form + "[name=%s]" % k, v)
    add_photo()
    kept = values()
    # 不同意：留在 A，什么都不变
    choose(1)
    equal([chosen(), values(), figures(), page.evaluate("asked")], [0, kept, 1, ["换销售单会清空这张单已填的资料和照片。确定换吗？"]], "不换就原样留着")
    page.wait_for_timeout(300)
    equal("换单甲" in page.locator(form + ".logistics-sale").inner_text(), True, "显示的也还是 A")
    # 同意：A 的全清，重新带 B 的
    page.evaluate("yes=true;0")
    choose(1)
    equal([chosen(), values(), figures()], [1, fresh[1], 0], "换了就全部重新带")
    # A 的照片还在处理时换单：也要问；换过去以后才处理完，不能混进 B
    choose(0)
    page.evaluate("hold=true;asked.length=0;0")
    add_photo()
    page.click(form + "[type=submit]")
    until(page, "document.querySelector('.logistics-form [role=status]').textContent.includes('照片还在处理')", "照片没处理完先不存")
    choose(1)
    equal([page.evaluate("asked.length"), chosen()], [1, 1], "照片在处理也算填过")
    page.evaluate("held.forEach(f=>f());hold=false")
    page.wait_for_timeout(200)
    equal(figures(), 0, "A 的照片没混进 B")
    add_photo()
    equal(figures(), 1, "B 自己的照片照常加")
    until(page, "!saving&&!syncing", "空闲")
    page.click(form + "[type=submit]")
    until(page, "!dlg.open&&!saving", "B 保存")
    equal(page.evaluate("[!!get(d,'sales',pair[0]).logistics,get(d,'sales',pair[1]).logistics.tracking_no,d.attachments.filter(a=>a.business_type==='logistics'&&pair.includes(a.business_id)).map(a=>pair.indexOf(a.business_id)).join()]"), [False, "B-2", "1"], "只存了 B，照片也只在 B")
    page.evaluate("[warehouseDesk.enabled,requestOwnerShipmentLogistics,photoData,appConfirm]=__was;0")
    page.close()


def test_logistics_old_sale(b, s):
    """超过 200 张单：指定的旧单显示正确；从顶部进时说明更早的怎么找。"""
    page = enter(b, s)
    act(page, BUY % 400)
    act(page, "(()=>{for(let i=0;i<205;i++){sale(d,{customer:'旧单'+i,lines:[{variant_id:d.variants[0].id,qty:1,price:80}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址'}});d.sales.at(-1).created_at=new Date(Date.now()-(205-i)*6e4).toISOString()}})()")
    until(page, "!saving&&!syncing", "空闲")
    first = page.evaluate("d.sales.find(x=>get(d,'customers',x.customer_id).name==='旧单0').id")
    page.evaluate("x=>openLogistics(x)", first)
    picked = "(x=>x.options[x.selectedIndex].textContent)(document.querySelector('.logistics-form').elements.sale)"
    equal(["旧单0 ·" in page.evaluate(picked), page.locator("[data-logistics-older]").count()], [True, 0], "指定的旧单显示正确")
    page.evaluate("dlg.close()")
    page.wait_for_timeout(400)
    page.evaluate("openLogistics()")
    equal([page.evaluate("document.querySelector('.logistics-form').elements.sale.options.length"), page.is_visible("[data-logistics-older]")], [201, True], "说明只列最近 200 张")
    page.evaluate("dlg.close()")


def test_save_image(b, s):
    """保存图片：苹果手机打开系统菜单，安卓和电脑下载；取消、失败、不支持都说清楚，不说已保存；多页每页都能存。"""
    page = enter(b, s)
    if page.evaluate("!d.customers.some(x=>x.name==='对账客')"):
        act(page, STATEMENT)
    act(page, "(()=>{d.shops[0].purchase_drafts=[];const g=[];for(let i=0;i<30;i++)g.push({sku:'存'+i,name:'靴',color:'黑',category:'女鞋',size:'37',qty:2,cost:50,brand:''});savePendingPurchase(d,null,crypto.randomUUID(),{supplier:'图厂',lines:g,paid:0,memo:'',method:'微信',delivery:{recipient:'收',phone:'13800138000',address:'地址'}},g,'',false)})()")
    opens = {
        "订货图": "openSavedSupplierOrder(purchaseDrafts(d)[0].id)",
        "对账单": "(()=>{const t=fdate(new Date());customerStatementUI.id=buildCustomerStatement(d,financeBook(d),{from:'2000-01-01',to:t}).customers.find(x=>x.party==='对账客').id;shareCustomerStatement(customerStatementData(financeBook(d),t,t),t,true)})()",
    }
    page.evaluate("(()=>{for(const k of ['canShare','share','userAgent'])Object.defineProperty(navigator,k,{writable:true,configurable:true,value:k==='userAgent'?navigator.userAgent:undefined})})()")
    said = lambda: " ".join(x for x in page.locator("dialog[open] [role=status]").all_inner_texts() if x)
    for name, go in opens.items():
        page.evaluate("navigator.userAgent='Mozilla/5.0 (Linux; Android 14) Chrome/130';0")
        page.evaluate(go)
        page.wait_for_selector("dialog[open] img.picking-image")
        links, images = page.locator("dialog[open] .picking-download"), page.locator("dialog[open] img.picking-image")
        equal([links.count(), links.count() > 1], [images.count(), name == "订货图"], name + " 每页都有保存")
        for i in range(links.count()):
            with page.expect_download() as got:
                links.nth(i).click()
            raw = __import__("base64").b64decode(images.nth(i).get_attribute("src").split(",")[1])
            equal(Path(got.value.path()).read_bytes() == raw, True, name + " 第 %d 页下载的和看到的一样" % (i + 1))
        equal(["核对" in said(), "已保存" in said()], [True, False], name + " 安卓有提示，不说已保存")
        page.evaluate("navigator.userAgent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1';window.sent=[];navigator.canShare=x=>x.files.every(f=>f instanceof File&&f.size>500);navigator.share=async x=>{sent.push(x.files.map(f=>f.name))};0")
        last = links.count() - 1
        links.nth(last).click()
        until(page, "sent.length===1", name + " 苹果打开系统菜单")
        equal([len(page.evaluate("sent[0]")), "相册核对" in said()], [1, True], name + " 只存点的那一页")
        for error, word in (("AbortError", "没有保存"), ("NotAllowedError", "没能打开保存菜单")):
            page.evaluate("e=>{navigator.share=async()=>{throw new DOMException('x',e)}}", error)
            links.nth(last).click()
            until(page, "[...document.querySelectorAll('dialog[open] [role=status]')].some(x=>x.textContent.includes('%s'))" % word, name + " " + word)
        page.evaluate("navigator.canShare=undefined;navigator.share=undefined;0")
        links.nth(last).click()
        until(page, "[...document.querySelectorAll('dialog[open] [role=status]')].some(x=>x.textContent.includes('长按下面的图片'))", name + " 不支持时教长按")
        page.evaluate("dlg.close()")
        page.wait_for_timeout(400)
    act(page, "d.shops[0].purchase_drafts=[]")
    page.close()


def test_purchase_detail_rows(b, s):
    """进货单详情：订货单号独占一行，收货人和电话同一行，地址另起一行。"""
    page = enter(b, s)
    page.set_viewport_size({"width": 390, "height": 844})
    act(page, "(()=>{const g=[{sku:'PX1',name:'靴',color:'黑',category:'女鞋',size:'37',qty:2,cost:42,brand:''}],x={supplier:'排版厂',lines:g,paid:0,memo:'',method:'微信',delivery:{recipient:'李',phone:'13800138000',address:'盘锦市'}};const id=crypto.randomUUID();savePendingPurchase(d,null,id,x,g,'',false);const c=purchaseDrafts(d).find(p=>p.id===id);savePendingPurchase(d,c,id,{supplier:c.supplier,lines:c.groups,paid:0,memo:'',method:'微信'},c.groups,'',true)})()")
    page.evaluate("showDetail('purchase',d.purchases.at(-1).id)")
    page.wait_for_selector("#detail .purchase-detail-meta")
    mid = page.evaluate("Object.fromEntries([...document.querySelectorAll('#detail .purchase-detail-meta div')].filter(x=>x.querySelector('dt')).map(x=>{const r=x.querySelector('dt').getBoundingClientRect();return [x.querySelector('dt').textContent,r.top+r.height/2]}))")
    equal(abs(mid["收货人"] - mid["电话"]) < 3, True, "收货人和电话对齐在一行")
    equal(mid["订货单号"] + 10 < mid["收货人"] and mid["电话"] + 10 < mid["收货地址"], True, "单号、收货人、地址分行")
    if os.environ.get("SHOTS"):
        page.screenshot(path=os.environ["SHOTS"] + "/purchase.png")
    page.close()


def test_delivery_method(b, s):
    """交货方式：发货资料不全醒目提醒但能开单；自提三项可空，能一路走到发货。"""
    page = enter(b, s)
    page.set_viewport_size({"width": 390, "height": 844})
    act(page, "purchase(d,{supplier:'交货厂',lines:[{sku:'JH1',name:'靴',brand:'',color:'黑',category:'女鞋',size:'37',qty:9,cost:50}],paid:0})")
    shot = lambda n: os.environ.get("SHOTS") and page.screenshot(path=os.environ["SHOTS"] + "/dm-" + n + ".png")

    def fill(customer, pickup):
        page.evaluate("draftTouched=false;route('sale')")
        page.evaluate("(()=>{const m=document.querySelector('#lines [name=sale_model]');m.value=d.products.find(p=>p.sku==='JH1').id;m.dispatchEvent(new Event('change',{bubbles:true}))})()")
        until(page, "!!document.querySelector('[data-sale-matrix-qty=\"37\"]')", "尺码出现")
        page.locator("[data-sale-matrix-qty='37']").focus()
        page.keyboard.press("ArrowDown")
        equal(page.locator("#entry [name=delivery_method]:checked").input_value(), "发货", "默认发货")
        page.evaluate("(()=>{const f=document.querySelector('#entry'),s=(k,v)=>{const e=f.elements[k];e.value=v;for(const n of ['input','change'])e.dispatchEvent(new Event(n,{bubbles:true}))};s('party','%s');f.querySelector('[name=price]').value='88';f.querySelector('[name=price]').dispatchEvent(new Event('input',{bubbles:true}));f.querySelector('[data-collection-choice=none]').click()})()" % customer)
        if pickup:
            page.locator("#entry .sale-delivery-method label", has_text="自提").click()

    summary = "[data-sale-contact-summary]"
    fill("发货缺资料客", False)
    equal([page.inner_text(summary), page.get_attribute(summary, "data-missing")], ["还缺：收货人、电话、收货地址", ""], "表单上写明缺什么")
    shot("form")
    page.click("[data-entry-preview]")
    page.wait_for_selector("[data-sale-confirm-submit]")
    text = page.inner_text("[data-delivery-missing]")
    equal([x in text for x in ("收货资料不完整", "收货人、电话、收货地址", "可以先开单")], [True] * 3, "预览醒目提醒")
    shot("preview")
    count = page.evaluate("d.sales.length")
    page.click("[data-sale-confirm-submit]")
    until(page, "!saving&&d.sales.length===%d" % (count + 1), "资料不全也能开单")
    page.wait_for_timeout(600)
    page.evaluate("dlg.open&&dlg.close();draftTouched=false;route('ship')")
    equal("收货资料还缺：收货人、电话、收货地址" in page.inner_text("#shipList"), True, "发货页写明缺什么")
    shot("ship")

    fill("自提客", True)
    equal([page.inner_text(summary), page.get_attribute(summary, "data-missing"), page.locator("#entry [name=delivery_address]").evaluate("x=>x.closest('label').hidden")], ["客户自提，可不填", None, True], "自提不催")
    page.click("[data-entry-preview]")
    page.wait_for_selector("[data-sale-confirm-submit]")
    equal([page.locator("[data-delivery-missing]").count(), "客户自提" in page.inner_text("#detail")], [0, True], "自提预览不提醒")
    page.click("[data-sale-confirm-submit]")
    until(page, "!saving&&d.sales.length===%d" % (count + 2), "自提开单")
    page.wait_for_timeout(600)
    sale = page.evaluate("d.sales.at(-1).id")
    equal(page.evaluate("(x=>[x.delivery_method,x.recipient,x.phone,x.delivery_address])(d.sales.at(-1))"), ["自提", "", "", ""], "三项都可空")
    page.evaluate("dlg.open&&dlg.close();draftTouched=false")
    # 改单：换成发货露出地址框，再换回来
    page.evaluate("id=>pendingSaleEditor(id)", sale)
    hidden = lambda: page.locator("#pendingSaleEdit [name=delivery_address]").evaluate("x=>x.closest('label').hidden")
    equal([page.input_value("#pendingSaleEdit [name=delivery_method]"), hidden()], ["自提", True], "编辑时带出自提")
    page.select_option("#pendingSaleEdit [name=delivery_method]", "发货")
    equal(hidden(), False, "改发货就要地址")
    page.evaluate("dlg.close()")
    page.wait_for_timeout(400)
    # 点「通知库房」不拦，配货单写客户自提
    page.evaluate("id=>{route('ship');warehouseReminder(id)}", sale)
    until(page, "dlg.open", "打开通知库房")
    equal("客户自提" in page.evaluate("id=>JSON.stringify(warehousePickingTicket(d,id))", sale) if page.evaluate("typeof warehousePickingTicket==='function'") else True, True, "配货单写客户自提")
    page.evaluate("dlg.close()")
    act(page, "notifyWarehouse(d,'%s')" % sale)
    equal(bool(act(page, "ship(d,'%s')" % sale)), True, "自提能发货")
    page.close()


def test_change_colors(b, s):
    def pick(page, theme):
        page.click("#testOwnerManage")
        page.click("[data-appearance-settings]")
        box = page.locator("[data-ui-preference-theme=" + theme + "]").bounding_box()
        equal(box["y"] + box["height"] < 844, True, "颜色不用往下翻就看得到")
        page.click("[data-ui-preference-theme=" + theme + "]")
        equal(page.evaluate("document.documentElement.dataset.uiTheme"), theme, "点了马上换")
        page.click("[data-language-back]")
        equal(page.is_visible("#openUserGuide"), True, "返回管理")
        page.evaluate("dlg.close()")

    page = enter(b, s)
    look = "[...document.querySelectorAll('header,#app button:not(.secondary)')].map(x=>getComputedStyle(x).backgroundColor)[0]+getComputedStyle(document.body).backgroundColor+getComputedStyle(document.querySelector('#nav .active')).color"
    seen = set()
    for theme in ("gray-white", "green", "blue", "minimal-white", "dark"):
        pick(page, theme)
        seen.add(page.evaluate(look))
    equal(len(seen), 5, "五种颜色各不相同")
    equal(enter(b, s).evaluate("document.documentElement.dataset.uiTheme"), "gray-white", "只改这台手机")
    page.goto(BASE + "v3-next/")
    page.wait_for_selector("#loginForm")
    login(page)
    until(page, "mode==='cloud'", "数据密码不再问")
    equal(page.evaluate("document.documentElement.dataset.uiTheme"), "dark", "重新登录后还在")
    guest = open_app(b, s)
    guest.evaluate("startWork('demo',blankData());startPersonalAppearance(null)")
    pick(guest, "blue")


def test_management_returns(b, s):
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    home = "!!document.querySelector('dialog[open] #openUserGuide')"
    for line in ("[data-action=supplier-receiving-settings]", "#openOpeningBooks", "#warehouseAccountsLine", "#ledgerHistory", "#formalBackupCheck"):
        for leave in ("button", "escape", "back"):
            if not page.evaluate(home):
                page.click("#testOwnerManage")
            page.locator("dialog[open] " + line).scroll_into_view_if_needed()
            top = page.evaluate("dlg.scrollTop")
            page.click("dialog[open] " + line)
            until(page, "!" + home, "打开 " + line)
            page.wait_for_timeout(200)
            if leave == "button":
                page.locator('dialog[open] [data-action="close"]').first.click()
            elif leave == "escape":
                page.keyboard.press("Escape")
            else:
                page.go_back()
            until(page, home, line + " 用 " + leave + " 关掉后回到管理")
            equal(abs(page.evaluate("dlg.scrollTop") - top) < 3, True, "停在原来的位置")
    page.locator("dialog[open]").get_by_text("关闭", exact=True).first.click()
    until(page, "!dlg.open", "管理能关掉")
    page.wait_for_timeout(400)
    equal(page.evaluate("[dlg.open,screen]"), [False, "home"], "不会又弹出来")
    page.evaluate("openOpeningBooks()")
    page.locator('dialog[open] [data-action="close"]').first.click()
    until(page, "!dlg.open", "不是从管理打开的，直接关掉")


KEYBOARD = """(()=>{const v=new EventTarget();Object.assign(v,{height:innerHeight,width:innerWidth,offsetTop:0,offsetLeft:0,scale:1});
Object.defineProperty(window,'visualViewport',{value:v,configurable:true});window.__keyboard=on=>{v.height=on?innerHeight-336:innerHeight;v.dispatchEvent(new Event('resize'))}})()"""


def test_pickers_and_keyboard(b, s):
    page = b.new_context(viewport={"width": 390, "height": 844}, locale="zh-CN", service_workers="block").new_page()
    page.context.route("**/*", s.handle)
    page.add_init_script(KEYBOARD)  # 电脑上没有手机键盘，用缩小可视区域来模拟
    page.on("pageerror", lambda e: s.errors.append(str(e)[:200]))
    page.goto(BASE + "v3-next/")
    page.wait_for_selector("#loginForm")
    login(page)
    page.wait_for_selector("#unlockForm")
    unlock(page)
    until(page, "mode==='cloud'", "进入")
    act(page, "(()=>{for(let i=10;i<50;i++){saveParty(d,'customers',null,{name:'键盘客'+i,contact:'',phone:'',address:'',delivery_address:'',notes:''},null);saveParty(d,'suppliers',null,{name:'键盘供'+i,contact:'',phone:'',address:'',notes:''},null)}})()")
    act(page, BUY % 1)
    typing = "['INPUT','TEXTAREA'].includes(document.activeElement.tagName)"
    room = 844 - 336
    for screen, button in (("sale", "#partyToggle"), ("sale", "[data-sku-picker]"), ("sale", "button[aria-label^=供货商]"), ("purchase", "[data-purchase-supplier-other]")):
        page.evaluate("s=>{draftTouched=false;route(s)}", screen)
        target = page.locator("#entry " + button)
        name = screen + " " + button
        target.first.click()
        page.wait_for_selector("dialog[open]")
        page.wait_for_timeout(400)
        equal(page.evaluate(typing), False, name + " 打开列表时不弹键盘")
        box = page.locator("dialog[open] input[type=search]")
        if box.count() and box.first.is_visible():
            box.first.click()
            equal(page.evaluate(typing), True, name + " 点了搜索框才能输入")
            page.evaluate("__keyboard(true)")
            page.wait_for_timeout(100)
            frame = page.locator("dialog[open]").bounding_box()
            equal(frame["y"] >= 0 and frame["y"] + frame["height"] <= room, True, name + " 弹窗整个在键盘上方")
            if button == "#partyToggle" and screen == "sale":
                page.keyboard.type("键盘客")
                until(page, "document.querySelectorAll('[data-customer-choice]').length>=25", "搜出很多客户")
                page.evaluate("dlg.scrollTop=600")
                equal(page.evaluate("dlg.scrollTop") > 300, True, "列表能滑动")
                pick = page.evaluate("room=>{const x=[...document.querySelectorAll('[data-customer-choice]')].find(x=>{const r=x.getBoundingClientRect();return r.top>120&&r.bottom<room});return x&&x.querySelector('strong').innerText}", room)
                page.locator("dialog[open] [data-customer-choice]", has_text=pick).first.click()
                equal(page.input_value("#entry [name=party]"), pick, "键盘开着也能选中")
            else:
                ok = page.locator("#shoeWheelConfirm").bounding_box()
                equal(ok["y"] + ok["height"] <= room, True, name + " 确定按钮没被挡住")
        page.evaluate("document.querySelectorAll('dialog[open]').forEach(x=>x.close());__keyboard(false)")
        page.wait_for_timeout(200)
        equal(page.locator("dialog.keyboard-open").count(), 0, name + " 键盘收起后恢复")


def test_large_ledger_opens_in_pages(b, s):
    big = Server()
    page = open_app(b, big)
    login(page)
    page.wait_for_selector("#newShopForm, form [name=key1]")
    page.fill("[name=key1]", KEY)
    page.fill("[name=key2]", KEY)
    page.locator("form:has([name=key1]) [type=submit]").click()
    until(page, "mode==='cloud'&&!saving&&!syncing", "新账套")
    page.evaluate("dlg.close()")
    act(page, "(()=>{for(let i=0;i<6000;i++)add(d,'customers',{name:'大账'+i,contact:'',phone:'',address:'',delivery_address:'',notes:''})})()")
    act(page, customer("最后一位"))
    equal(big.uploaded <= 3, True, "六千条的账套，加一位客户只传几条")
    big.pages, big.drop_pages = 0, {2}
    other = open_app(b, big)
    other.evaluate("window.__p=[];document.addEventListener('bailing-download',e=>__p.push(e.detail.percent))")
    login(other)
    other.wait_for_selector("#unlockForm")
    equal([big.pages >= 4, other.evaluate("__p.at(-1)>=90")], [True, True], "分页下载，断一页自动重取，显示百分比")
    unlock(other)
    until(other, "mode==='cloud'", "大账套能打开", 40)
    equal(other.evaluate("d.customers.length"), 6001, "一条不少")
    until(other, "!saving&&!syncing", "空闲")
    equal(act(other, customer("另一台加的")), True, "打开后能保存")
    until(page, "d.customers.some(c=>c.name==='另一台加的')", "第一台同步到", 30)
    s.errors += big.errors


def test_old_page_reopens_itself(b, s):
    html = (ROOT / "v3-next/index.html").read_text()
    loader = next((ROOT / "v3-next").glob("loader-*.js"))
    url = BASE + "v3-next/"

    def visit(broken, always=False):
        """broken：旧页面要找的、已被新版换掉的文件。"""
        page = b.new_context(viewport={"width": 390, "height": 844}).new_page()
        opened = []
        page.route("**/*", s.handle)

        def entry(route):
            opened.append(route.request.url)
            old = always or len(opened) == 1
            route.fulfill(content_type="text/html", body=html.replace(loader.name, "loader-0000.js") if old and broken == "loader" else html)
        page.route(lambda u: u.split("?")[0] == url, entry)
        page.route("**/loader-0000.js", lambda r: r.fulfill(status=404))
        if broken == "file":
            page.route("**/v3-next/pages-1-*.js", lambda r: r.fulfill(status=404) if always or len(opened) == 1 else r.fallback())
        page.goto(url + "#keep=1")
        return page, opened

    for broken in ("loader", "file"):
        page, opened = visit(broken)
        page.wait_for_selector("#loginForm", timeout=20000)
        until(page, "window.__bailingSplitState==='ready'", broken + " 缺失时自动重开后能用")
        equal([len(opened), "__shoe_update=" in opened[1], page.url.endswith("#keep=1")], [2, True, True], "只重开一次，地址后面的内容不丢")
        page, opened = visit(broken, always=True)
        page.get_by_text("系统文件没有完整加载").first.wait_for(timeout=20000)
        page.wait_for_timeout(1500)
        equal(len(opened), 2, "不会反复重开")


def test_new_version_and_desktop_icon(b, s):
    page = open_app(b, s)
    page.wait_for_selector("form")
    equal(page.locator("#installShoeApp").is_visible(), True, "登录页有添加桌面图标")
    info = page.evaluate("(async()=>{const m=await (await fetch(document.querySelector('link[rel=manifest]').href)).json();const sizes=[];for(const i of m.icons){const im=new Image();im.src=new URL(i.src,location.href);await im.decode();sizes.push(im.naturalWidth+'x'+im.naturalHeight===i.sizes)}return [m.display,m.start_url,sizes.every(Boolean)]})()")
    equal(info, ["standalone", "./", True], "桌面应用资料和图标齐全")
    page.click("#installShoeApp")
    equal(len(page.messages), 1, "点了有说明")
    login(page)
    until(page, "document.body.dataset.uiShellPage!=='auth'||!!document.querySelector('#unlockForm,[name=key1]')", "登录后")
    # 换成另一个版本的入口页，回到页面时应自动换新或提示
    fresh = (ROOT / "v3-next/index.html").read_text().replace("sha256-", "sha256-A", 1)
    page.route("**/index.html?__shoe_probe=*", lambda r: r.fulfill(content_type="text/html", body=fresh))
    page.evaluate("(()=>{const n=Date.now;Date.now=()=>n()+120000;dispatchEvent(new Event('focus'))})()")
    until(page, "!!document.querySelector('.shoe-release-notice:not([hidden])')||location.search.includes('__shoe_update')||performance.getEntriesByType('navigation')[0].name.includes('__shoe_update')", "发现新版")


class Mall(Server):
    """免登录体验 + 客户商城的简单替身，只为走通页面；占用、超时、抢单等规则由 tests/db/mall.mjs 在真数据库里检查。"""

    def __init__(self):
        super().__init__()
        self.book, self.items, self.orders, self.stock = None, [], [], []

    def rpc(self, name, b):
        if name == "guest_read":
            return self.book
        if name == "guest_write":
            if b["p_expected"] != self.book["revision"]:
                return {"status": "conflict"}
            self.book = {"revision": b["p_expected"] + 1, "write_id": b["p_write_id"], "payload": b["p_payload"]}
            return {"status": "saved", "revision": self.book["revision"]}
        if name == "mall_admin_read":
            return {"revision": 0, "items": [{k: v for k, v in i.items() if k != "photo"} for i in self.items], "orders": self.orders}
        if name == "mall_admin_item":
            i = b["p_item"]
            self.items = [{**i, "id": "11111111-1111-4111-8111-111111111111", "photo_version": 1 if i.get("photo") else 0}]
            return {"status": "saved"}
        if name == "mall_admin_publish":
            self.stock = b["p_stock"]
            for x in b["p_progress"]:
                next(o for o in self.orders if o["id"] == x["id"])["progress"] = x["progress"]
            return {"status": "saved"}
        if name == "mall_list":
            return [{**{k: i[k] for k in ("id", "brand", "sku", "name", "color", "category", "price_fen", "orderable")}, "photo": i["photo_version"], "sizes": [{"size": x["size"], "level": "ok"} if x["qty"] > 3 else {"size": x["size"], "level": "few", "left": x["qty"]} for x in self.stock]} for i in self.items if i["listed"]]
        if name in ("mall_photo", "mall_admin_photo"):
            return self.items[0].get("photo")
        if name == "mall_place":
            if not any(o["write_id"] == b["p_write_id"] for o in self.orders):
                o, i = b["p_order"], self.items[0]
                lines = [{**x, "sku": i["sku"], "brand": i["brand"], "name": i["name"], "color": i["color"], "variant_id": next(y["variant_id"] for y in self.stock if y["size"] == x["size"])} for x in o["lines"]]
                self.orders.append({**o, "lines": lines, "id": "o%d" % len(self.orders), "no": "KD-%03d" % (len(self.orders) + 1), "write_id": b["p_write_id"], "token": b["p_token"], "status": "pending", "reason": "", "progress": {}, "total_fen": sum(x["qty"] * x["price_fen"] for x in lines), "created_at": "2026-12-24T01:00:00Z", "expires_at": "2099-01-01T00:00:00Z"})
            return {"status": "saved", "no": self.orders[-1]["no"]}
        if name == "mall_mine":
            return [o for o in self.orders if o["token"] == b["p_token"]]
        order = next(o for o in self.orders if o["id"] == b["p_order"])
        order["status"] = {"mall_admin_claim": "accepting", "mall_admin_finish": "accepted", "mall_admin_reject": "rejected", "mall_cancel": "cancelled"}[name]
        order["reason"] = b.get("p_reason", "")
        return {"status": order["status"]}

    def handle(self, route):
        name = route.request.url.split("/rpc/inventory_v3_")[-1]
        if self.offline or not name.startswith(("mall_", "guest_read", "guest_write")):
            return super().handle(route)
        if route.request.method == "OPTIONS":
            return route.fulfill(status=200, headers=CORS)
        reply = self.rpc(name, json.loads(route.request.post_data or "{}"))
        if self.lose_reply and name == "mall_place":
            self.lose_reply = False
            return route.abort()
        route.fulfill(status=200, headers=CORS, content_type="application/json", body=json.dumps(reply))


def test_customer_shop(b, s):
    shop = Mall()
    owner = open_app(b, shop)
    shop.book = {"revision": 1, "write_id": None, "payload": owner.evaluate("(()=>{const x=empty();x.shops.push({id:SHOP,name:'测试',environment:'demo'});purchase(x,{supplier:'厂',lines:[36,37].map((n,i)=>({sku:'A1',name:'短靴',brand:'百玲',color:'黑色',category:'女鞋',size:String(n),qty:i?8:2,cost:50})),paid:0});return x})()")}
    owner.click("#guestEntry")
    until(owner, "mallDesk.loaded", "读到商城", 20)
    equal(owner.locator(".mall-home").count(), 0, "默认关闭，首页不显示")

    def mall_switch(on):
        owner.evaluate("route('home')")
        owner.click("#testOwnerManage")
        equal(owner.locator("dialog[open] [data-action=mall]").count(), 0 if on else 1, "管理里的入口跟着开关")
        owner.click("#mallOpenLine")
        until(owner, "!saving&&document.querySelector('#mallOpenLine').getAttribute('aria-checked')==='%s'" % ("true" if on else "false"), "开关已保存")
        owner.evaluate("dlg.close()")
        owner.wait_for_timeout(400)

    mall_switch(True)
    owner.click(".mall-home", timeout=20000)
    owner.click('[data-action="mall-tab:items"]')
    owner.locator(".mall-item-row", has_text="A1").click()
    owner.fill(".mall-form [name=price]", "128")
    owner.set_input_files(".mall-form [name=photo]", ROOT / "src/assets/shoe-icon-192.png")
    owner.wait_for_selector(".mall-photo img")
    owner.click(".mall-form [type=submit]")
    until(owner, "!dlg.open&&mallDesk.items.length===1", "设为展示商品")
    equal([sorted(x) for x in shop.stock], [["item", "qty", "size", "variant_id"]] * 2, "只发出尺码和可订双数")

    def customer():
        page = b.new_context(viewport={"width": 390, "height": 844}, locale="zh-CN").new_page()
        page.route("**/*", shop.handle)
        page.on("pageerror", lambda e: shop.errors.append(str(e)[:200]))
        page.goto(BASE + "v3-next/shop.html")
        page.wait_for_selector(".card")
        return page

    page = customer()
    page.wait_for_selector(".card img")
    page.click(".card")
    for _ in range(3):
        page.click(".size[data-size='36'] [data-step='1']")
    equal(page.input_value(".size[data-size='36'] input"), "2", "不能超过剩余双数")
    page.fill(".size[data-size='37'] input", "3")
    page.click("[data-checkout]")
    page.fill("[name=customer]", "测试客户")
    page.fill("[name=phone]", "123")
    page.click("form [type=submit]")
    page.locator("form [role=status]", has_text="11 位手机号").wait_for()
    for name, value in {"phone": "13800000000", "recipient": "收货人", "address": "沈阳市测试路 1 号"}.items():
        page.fill(f"[name={name}]", value)
    shop.lose_reply = True
    page.click("form [type=submit]")
    page.locator("form [role=status]", has_text="重试不会重复下单").wait_for()
    page.click("form [type=submit]")
    page.click("[data-mine]")
    page.locator(".order", has_text="待接单").wait_for()
    equal(len(shop.orders), 1, "断网重试只有一张单")
    other = customer()
    other.click("#mine")
    other.get_by_text("还没有订单").wait_for()

    until(owner, "mallPending()===1", "店主看到新订单", 40)
    owner.click('[data-action="mall-tab:orders"]')
    owner.click("[data-action^='mall-accept']")
    owner.click(".mall-form [type=submit]")
    owner.locator("#detail", has_text="已生成销售单").wait_for()
    equal(owner.evaluate("[d.sales.length,d.sales[0].status,!!d.sales[0].warehouse_notified_at,inventory(d).reduce((n,v)=>n+v.available,0)]"), [1, "待发货", True, 5], "销售单、待发货任务和库存都在账本里")
    equal([shop.orders[0]["status"], shop.orders[0]["progress"]["stage"], sorted(x["qty"] for x in shop.stock)], ["accepted", "待发货", [0, 5]], "客户那边同步更新")
    page.click("#box [data-close]")
    page.click("#mine")
    page.locator(".order", has_text="未付款").wait_for()
    page.click("#box [data-close]")
    page.click(".card")
    page.click(".size[data-size='37'] [data-step='1']")
    page.click("[data-checkout]")
    equal(page.input_value("[name=address]"), "沈阳市测试路 1 号", "第二次自动带出收货资料")
    # 关掉：客户那边没有可订的鞋；没处理的客户订单还看得到，处理完才收起
    shop.orders.append({**shop.orders[0], "id": "22222222-2222-4222-8222-222222222222", "status": "pending"})
    owner.evaluate("dlg.open&&dlg.close();mallDesk.readAt=0;route('home')")
    until(owner, "mallPending()===1", "又来一单", 40)
    mall_switch(False)
    until(owner, "mallDesk.sentOpen===false", "已通知客户页面", 20)
    equal(shop.stock, [], "关了客户下不了新单")
    equal(owner.locator(".mall-home").count(), 1, "还有没处理的订单，入口保留")
    shop.orders[-1]["status"] = "rejected"
    owner.evaluate("mallDesk.readAt=0;route('home')")
    until(owner, "!document.querySelector('.mall-home')", "处理完就收起", 40)
    owner.evaluate("route('mall')")
    equal("客户商城已关闭" in owner.inner_text("#app"), True, "打开旧页面也说明已关闭")
    mall_switch(True)
    until(owner, "mallDesk.sentOpen===true", "重新开放", 20)
    equal(len(shop.stock), 2, "再打开，可订双数回来")
    s.errors += shop.errors


def test_message_colors(b, s):
    page = open_app(b, s)
    tone = lambda sel: page.evaluate("s=>{const x=document.querySelector(s),c=getComputedStyle(x);return [x.dataset.tone,c.color,c.backgroundColor]}", sel)
    red = ["error", "rgb(163, 32, 26)", "rgb(253, 236, 234)"]
    login(page, "wrong-pass-9")
    until(page, "document.getElementById('authMsg').textContent.includes('不正确')", "密码错误")
    equal(tone("#authMsg"), red, "登录报错是红色")
    page = enter(b, s)
    page.evaluate("window.__keepMessages=true")
    until(page, "!saving&&!syncing", "空闲")
    act(page, "check(false,'测试报错')")
    page.wait_for_selector("#appMessage[open]")
    equal(tone("#appMessage p"), red, "弹出的报错是红色")
    page.click("#appMessage button")
    equal(page.evaluate("document.getElementById('appMessage').open"), False, "点知道了关闭")
    page.evaluate("(()=>{for(const [i,m] of ['已取消的订单不能登记物流','这张待入库单已保存，请返回重新打开。','正在保存…','已保存','微信号已复制'].entries()){const x=document.createElement('p');x.id='tone'+i;document.querySelector('#app').append(x);showMessage(x,m)}})()")
    equal([tone("#tone%d" % i)[0] for i in range(5)], ["error", "error", "busy", "ok", "ok"], "类别分得对")
    s.offline = True
    until(page, "document.getElementById('cloudStatus').dataset.tone==='error'", "断网时顶部变红", 20)
    s.offline = False
    until(page, "!document.getElementById('cloudStatus').dataset.tone", "恢复后变回来", 20)
    page.evaluate("route('records')")
    page.wait_for_selector("tr[data-doc]")
    kinds = page.evaluate("[...new Set([...document.querySelectorAll('tr[data-doc]')].map(x=>x.dataset.doc+':'+x.querySelector('.doc-type').textContent))]")
    if not set(kinds) <= {"purchase:进货", "sale:销售", "shipment:发货", "return:退货", "opening:期初"} or len(kinds) < 1:
        raise AssertionError(kinds)


def test_dates_shown(b, s):
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    equal(act(page, """(()=>{purchase(d,{supplier:'日期厂',lines:[{sku:'D1',name:'靴',brand:'',color:'黑',category:'女鞋',size:'37',qty:4,cost:50}],paid:0});sale(d,{customer:'日期客',lines:[{variant_id:d.variants.at(-1).id,qty:1,price:90}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'测试地址1号'}});
    const id=crypto.randomUUID(),g=[{sku:'D2',name:'靴',color:'黑',category:'女鞋',size:'37',qty:2,cost:50,brand:''}];savePendingPurchase(d,null,id,{supplier:'日期厂',lines:g,paid:0,memo:'',method:'微信',arrival:'2026-12-30',delivery:{recipient:'收',phone:'13800138000',address:'测试地址1号'}},g,'',false,{environment:'formal'})})()"""), True, "准备单据")
    today = page.evaluate("fdate(new Date())")
    page.evaluate("route('home')")
    equal("开单 " + today[5:] in page.inner_text(".home-order-row"), True, "首页待发货有开单日期")
    page.evaluate("route('purchase')")
    text = page.locator("[data-pending-dates]", has_text="2026-12-30").first.inner_text()
    equal([today in text, "希望到货" in text], [True, True], "待入库有订货日期和希望到货")
    page.evaluate("route('finance')")
    page.click('[data-ro-tab="payables"]')
    page.locator(".finance-preview-party", has_text="日期厂").locator("summary").click()
    equal(page.locator(".finance-preview-party", has_text="日期厂").locator("[data-order-date]").first.inner_text(), "进货 " + today, "应付明细有进货日期")


class UsageServer:
    """假的统计服务器：认批号，同一批只算一次"""
    def __init__(self):
        self.on, self.epoch, self.batches, self.totals, self.calls, self.fail, self.lose = True, "0.0", set(), {}, [], False, False

    def handle(self, route):
        if route.request.method == "OPTIONS":
            return route.fulfill(status=200, headers=CORS)
        name, body = route.request.url.split("inventory_v3_usage_")[-1], json.loads(route.request.post_data or "{}")
        self.calls.append((name, body, route.request.headers.get("authorization")))
        if self.fail:
            return route.fulfill(status=500, headers=CORS, body="x")
        answer = {"on": self.on, "epoch": self.epoch}
        if name == "add":
            answer["status"] = "ok" if self.on and body["p_epoch"] == self.epoch else "off"
            if answer["status"] == "ok" and body["p_batch"] not in self.batches:
                self.batches.add(body["p_batch"])
                for _, button, clicks, done, _ in body["p_rows"]:
                    old = self.totals.get(button, (0, 0))
                    self.totals[button] = (old[0] + clicks, old[1] + done)
            if self.lose:
                self.lose = False
                return route.abort()
        if name == "read":
            u1, w1 = "u1", "w1"
            at = "2026-12-25T03:20:00Z"
            answer = {"status": "ok", "on": self.on, "switches": [["2026-12-24T01:00:00Z", True]], "users": [{"who": u1, "role": "owner", "name": "ab***", "main": True, "since": "2026-12-18", "boss": None}, {"who": "aaaa1", "role": "owner", "name": "ab***", "main": False, "since": "2026-12-20", "boss": None}, {"who": "bbbb2", "role": "owner", "name": "ab***", "main": False, "since": "2026-12-22", "boss": None}, {"who": w1, "role": "warehouse", "name": "ck9", "main": False, "boss": "店主"}, {"who": "demo", "role": "demo", "name": None, "boss": None}],
                      "rows": [] if body["p_from"] == body["p_to"] != None else [[u1, "sale.confirm", 86, 71, at], [u1, "nav.sale", 40, 0, at], ["demo", "nav.sale", 6, 0, at], ["aaaa1", "home.stock", 2, 0, at], ["bbbb2", "home.stock", 1, 0, at], [w1, "warehouse.ship", 3, 0, at], [u1, "没登记.x", 9, 0, at]]}
        if name in ("switch", "clear"):
            answer = {"status": "ok", "deleted": 3}
            if name == "switch":
                self.on = body["p_on"]
        route.fulfill(status=200, headers=CORS, content_type="application/json", body=json.dumps(answer))


def test_usage_counts(b, s):
    """按钮次数：真人点才算，先记本机再批量传，断网补传不重复，点击和成功分开"""
    page, u = enter(b, s), UsageServer()
    page.route("**/rpc/inventory_v3_usage_*", u.handle)
    until(page, "!saving&&!syncing", "空闲")
    page.click('#nav [data-go="sale"]')
    page.evaluate("usage.flush()")
    equal([u.calls, page.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('bailing-usage')).length")], [[], 0], "自动化测试不计数")
    page.evaluate("Object.defineProperty(navigator,'webdriver',{get:()=>false,configurable:true})")
    flush = lambda: page.evaluate("(async()=>{while(saving||syncing)await new Promise(r=>setTimeout(r,50));await usage.flush()})()")
    flush()
    equal([u.calls[0][0], u.calls[0][2]], ["status", "Bearer t"], "先问开关")
    asked = len(u.calls)
    page.click('#nav [data-go="stock"]')
    page.click('#nav [data-go="sale"]')
    page.evaluate("document.querySelector('#nav [data-go=\"stock\"]').click()")
    equal(len(u.calls), asked, "每次点击不单独请求")
    # 点保存两次，成功一次
    page.evaluate("partyEditor('customers')")
    page.click("#partyForm [type=submit]")
    page.fill("#partyForm [name=name]", "统计客户")
    page.fill("#partyForm [name=phone]", "13900000001")
    page.click("#partyForm [type=submit]")
    until(page, "!dlg.open&&!saving&&d.customers.some(x=>x.name==='统计客户')", "客户保存成功")
    act(page, customer("程序存的客户"))
    u.lose = True  # 服务器收到了，但回复丢了
    flush()
    equal([u.totals.get("nav.stock"), u.totals.get("nav.sale"), u.totals.get("parties.save")], [(1, 0), (1, 0), (2, 1)], "点击和成功分开，程序代点和程序保存不算")
    sent = [c[1]["p_batch"] for c in u.calls if c[0] == "add"]
    flush()
    again = [c[1]["p_batch"] for c in u.calls if c[0] == "add"]
    equal([again.count(sent[0]), u.totals["parties.save"]], [2, (2, 1)], "重传用同一个批号，不重复算")
    if "统计客户" in json.dumps([c[1] for c in u.calls], ensure_ascii=False) or "13900000001" in json.dumps([c[1] for c in u.calls]):
        raise AssertionError("统计里出现业务内容")
    # 统计服务器坏了，业务照常，之后补上
    u.fail = True
    page.click('#nav [data-go="stock"]')
    flush()
    equal(act(page, customer("服务器坏时存的客户")), True, "统计不通时照常保存")
    u.fail = False
    page.evaluate("(()=>{const x=document.getElementById('interfaceLanguage');x.value='en';x.dispatchEvent(new Event('change',{bubbles:true}))})()")
    page.click('#nav [data-go="stock"]')
    flush()
    equal(u.totals["nav.stock"], (3, 0), "补传，换语言后仍是同一个按钮")
    # 体验环境不统计
    page.evaluate("window.__mode=mode;mode='demo';void 0")
    page.click('#nav [data-go="sale"]')
    page.click('#nav [data-go="stock"]')
    page.evaluate("mode=__mode;void 0")
    flush()
    equal([u.totals["nav.stock"], u.totals["nav.sale"], any(c[1].get("p_env") == "demo" for c in u.calls)], [(3, 0), (1, 0), False], "体验环境的点击不算")
    # 关掉后不再记
    u.on = False
    page.click('#nav [data-go="sale"]')
    flush()
    before = page.evaluate("JSON.stringify(localStorage)")
    page.click('#nav [data-go="stock"]')
    equal([u.totals["nav.sale"], page.evaluate("JSON.stringify(localStorage)")], [(1, 0), before], "关闭后不再计数")
    page.close()


def test_every_button_registered(b, s):
    """打开各个画面，页面上的按钮都有编号，编号都在清单里"""
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    look = """(()=>{const known=new Set((USAGE_LIST+USAGE_RETIRED).trim().split('\\n').map(x=>x.split('|')[0]));
        return [...document.querySelectorAll('button,summary,[data-use]')].filter(x=>!known.has(x.dataset.use)&&!x.matches('.wheel-trigger,.shoe-wheel *,#shoeSelectWheel *')).map(x=>x.outerHTML.slice(0,140))})()"""
    for go in ("home", "purchase", "sale", "ship", "stock", "stockboxes", "return", "finance", "customers", "suppliers", "records"):
        page.evaluate("route('%s')" % go)
        page.wait_for_timeout(150)
        equal(page.evaluate(look), [], go + " 的按钮")
    for tab in ("receivables", "payables", "refunds", "flows", "profit", "customers", "monthly"):
        page.evaluate("route('finance')")
        page.locator('[data-ro-tab="%s"]' % tab).first.click()
        page.wait_for_timeout(100)
        equal(page.evaluate(look), [], "对账 " + tab)
    for go in ("showTestOwnerManagement()", "showTestOwnerManagement('tickets')", "openOpeningBooks()", "openWarehouseAccounts()", "partyEditor('customers')", "showDetail('sale',d.sales.at(-1).id)", "showDetail('purchase',d.purchases.at(-1).id)"):
        page.evaluate("dlg.open&&dlg.close();try{" + go + "}catch(e){if(!/undefined/.test(e.message))throw e};void 0")
        page.wait_for_timeout(200)
        equal(page.evaluate(look), [], go)
    for name in ("订货单", "销售单"):
        page.evaluate("showTestOwnerManagement('tickets')")
        page.locator("#ticketSettingsMenu button").filter(has_text=name).first.click()
        page.wait_for_timeout(900)
        equal(page.evaluate(look), [], name + "模板")
    page.close()


def test_usage_page(b, s):
    page, u = enter(b, s), UsageServer()
    page.route("**/rpc/inventory_v3_usage_*", u.handle)
    until(page, "!saving&&!syncing", "空闲")
    page.click("#testOwnerManage")
    page.wait_for_timeout(300)
    equal(page.locator("#openUsage").count(), 0, "店主看不到入口")
    page.evaluate("dlg.close();V3Cloud.isVisitDeveloper=async()=>true;void 0")
    page.wait_for_timeout(300)
    page.click("#testOwnerManage")
    page.click("#openUsage")
    page.wait_for_selector(".usage-table")
    rows = lambda: [r.replace("\n", " ").replace("\t", " ") for r in page.locator(".usage-table tbody tr").all_inner_texts()]
    choose = lambda sel, v: page.evaluate("([s,v])=>{const x=document.querySelector(s);x.value=v;x.dispatchEvent(new Event('change',{bubbles:true}))}", [sel, v])
    first = rows()
    equal([first[0].split()[:3], "86" in first[0], "店主：86 次" in first[0], "12-25 11:20" in first[0]], [["1", "销售开单", "›"], True, True, True], "先按画面汇总，写明是谁")
    equal([first[1].split()[1], "店主：40 次" in first[1], "体验环境" in page.inner_text("#usageBody")], ["导航栏", True, False], "体验环境不显示")
    equal([len(first), "没点过" in first[-1]], [page.evaluate("Object.keys(USAGE_SCREENS).length"), True], "没用过的画面也列出来")
    if os.environ.get("SHOT"):
        page.screenshot(path=os.environ["SHOT"].replace(".png", "-1.png"))
    page.locator("[data-usage-open]").first.click()
    inside = rows()
    equal([inside[0].split()[:2], "店主：86 次，成功 71" in inside[0], "没点过" in inside[-1]], [["1", "确认开单"], True, True], "点画面看里面的按钮和每个人的次数")
    page.click("[data-usage-back]")
    equal(rows(), first, "返回画面汇总")
    choose("[data-usage-screen]", "*")
    equal([len(rows()) > 400, rows()[1].split()[1:3], "没登记" in " ".join(rows())], [True, ["销售", "导航栏"], False], "全部按钮")
    equal([n in " ".join(rows()) for n in ("其他用户 ab***（2026-12-20 注册 · aaaa）：2 次", "其他用户 ab***（2026-12-22 注册 · bbbb）：1 次")], [True, True], "名称相同的用户能分清")
    choose("[data-usage-who]", "w1")
    equal([rows()[0].split()[1:3], "库房 ck9（店主）：3 次" in rows()[0]], [["确认发货", "库房"], True], "只看一个库房账号")
    choose("[data-usage-who]", "")
    page.click('[data-usage-group="seldom"]')
    equal(sorted(r.split()[1] for r in rows()), ["库存查询", "确认发货"], "少用")
    page.click('[data-usage-group=""]')
    overflow = page.evaluate("[dlg.scrollWidth-dlg.clientWidth,document.querySelector('.usage-table').getBoundingClientRect().right<=dlg.getBoundingClientRect().right]")
    equal(overflow, [0, True], "手机上不用横着滑")
    if os.environ.get("SHOT"):
        page.screenshot(path=os.environ["SHOT"])
    page.click('[data-usage-unit="day"]')
    until(page, "document.querySelector('.usage-table tbody td:nth-child(3)').textContent==='0'", "按日读取")
    equal(u.calls[-1][1]["p_from"], u.calls[-1][1]["p_to"], "只读那一天")
    page.click('[data-usage-unit="all"]')
    until(page, "document.querySelector('.usage-table tbody td:nth-child(3)').textContent==='86'", "全部时间")
    equal([u.calls[-1][1]["p_from"], u.calls[-1][1]["p_to"]], [None, None], "全部时间不限日期")
    page.click("#usageSwitch")
    until(page, "document.querySelector('[data-usage-status]').textContent==='统计已关闭'", "开关")
    equal([u.on, page.get_attribute("#usageSwitch", "aria-checked")], [False, "false"], "开关状态")
    choose("[data-usage-who]", "u1")
    page.click("[data-usage-clear]")
    until(page, "document.querySelector('[data-usage-status]').textContent.startsWith('已清理「店主」')", "清理一个用户")
    equal([c[1] for c in u.calls if c[0] == "clear"], [{"p_who": "u1"}], "只清理选中的用户")
    page.locator('dialog[open] [data-action="close"]').first.click()
    until(page, "!!document.querySelector('dialog[open] #openUserGuide')", "关掉后回到管理")
    page.close()


def test_clear_visits(b, s):
    rows = [{"opened_at": "2026-12-23T03:00:00Z", "nickname": "店主"}] * 3
    calls = []

    def visits(route):
        name = route.request.url.split("visit_")[-1]
        if route.request.method == "OPTIONS":
            return route.fulfill(status=200, headers=CORS)
        calls.append(name)
        body = {"status": "ok", "deleted": len(rows)} if name == "clear" else {"status": "ok", "times": list(rows)}
        if name == "clear":
            rows.clear()
        route.fulfill(status=200, headers=CORS, content_type="application/json", body=json.dumps(body))
    page = enter(b, s)
    page.route("**/rpc/inventory_v3_visit_*", visits)
    page.evaluate("V3Visit.open()")
    page.click("[data-visit-refresh]")
    until(page, "document.querySelector('[data-visit-status]')?.textContent.startsWith('已刷新')", "刷新后有提示")
    page.click("[data-visit-clear]")
    until(page, "document.querySelector('[data-visit-status]')?.textContent==='已删除 3 条记录'", "删除后显示条数")
    equal([calls.count("clear"), page.locator("[data-visit-clear]").count(), "暂无访问记录" in page.inner_text("#detail")], [1, 0, True], "只删一次，列表变空")


def test_edge_cases(b, shared):
    s = Server()  # 单独的账套：别的测试锁过月份，2020 年的收款会被拦下
    s.errors = shared.errors
    test_login_and_ledger(b, s)
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    # 手机时间：差几分钟只提醒，差一天以上不让保存，调好后恢复
    page.evaluate("(()=>{const r=Date.now.bind(Date);window.__off=600000;Date.now=()=>r()+window.__off;return checkClock()})()")
    until(page, "document.getElementById('clockWarning').textContent.includes('快 10 分钟')||document.getElementById('clockWarning').textContent.includes('快 9 分钟')", "快十分钟有提醒")
    equal(act(page, customer("快十分钟")), True, "差几分钟还能保存")
    page.evaluate("noteServerTime(Date.now()+3*864e5+1000)")
    before = s.head["revision"]
    equal(act(page, customer("慢三天")), None, "差三天不保存")
    equal([s.head["revision"], "慢 3 天" in page.messages[-1]], [before, True], "没有写入，有说明")
    page.evaluate("window.__off=0;checkClock()")
    until(page, "document.getElementById('clockWarning').hidden", "调好后提醒消失")
    # 售价 0 和过早的收款日期都要确认
    equal(page.evaluate("[confirmZeroPrice([{price:0,qty:2},{price:5,qty:1}],'price','售价'),confirmZeroPrice([{price:5,qty:1}],'price','售价')]"), [True, True], "零价确认")
    equal(any("有 2 双售价是 0 元" in m for m in page.messages), True, "零价提示双数")
    sale = "sale(d,{customer:'早收客',lines:[{variant_id:d.variants[0].id,qty:1,price:1234567.89}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'测试地址1号'}})"
    equal(act(page, "purchase(d,{supplier:'边界厂',lines:[{sku:'EDGE',name:'靴',brand:'',color:'黑',category:'女鞋',size:'37.5',qty:4,cost:50}],paid:0});" .rstrip(";") + "," + sale.replace("variants[0]", "variants.at(-1)")), True, "开单")
    page.evaluate("openCustomerReceipt(d.sales.at(-1).id)")
    page.fill("#customerReceiptForm [name=amount]", "1")
    page.fill("#customerReceiptForm [name=date]", "2020-01-01")
    page.evaluate("window.__ask=window.confirm;window.confirm=m=>{__said(m);return false};void 0")
    page.click("#customerReceiptForm [type=submit]")
    page.wait_for_timeout(500)
    equal([page.evaluate("dlg.open"), "早于单据日期" in page.messages[-1], page.evaluate("d.payments.filter(p=>p.sale_id===d.sales.at(-1).id).length")], [True, True, 0], "点取消就不登记")
    page.evaluate("window.confirm=window.__ask")
    page.click("#customerReceiptForm [type=submit]")
    until(page, "!dlg.open", "点确定照常登记")
    # 七位数金额不撑出卡片
    page.evaluate("route('finance')")
    page.click("[data-ro-tab=monthly]")
    for width in (390, 360, 320):
        page.set_viewport_size({"width": width, "height": 800})
        page.wait_for_timeout(150)
        equal(page.evaluate("[...document.querySelectorAll('[data-monthly-totals] .tile,.finance-preview-tiles button')].filter(x=>x.scrollWidth>x.clientWidth+1||x.getBoundingClientRect().right>innerWidth).length"), 0, "金额在卡片内 %d" % width)
    page.screenshot(path="/tmp/e_big.png")
    # 用着时登录失效：盖住页面、保留输入、重新登录后能存
    page.set_viewport_size({"width": 390, "height": 844})
    page.evaluate("route('sale')")
    page.fill("#app [name=party]", "登录失效时在填")
    lost = [True]
    page.route("**/rest/v1/rpc/inventory_v3_inc_prod_*", lambda r: r.fulfill(status=401, headers=CORS, content_type="application/json", body='{"code":"PGRST301","message":"JWT expired"}') if lost[0] and r.request.method != "OPTIONS" else r.fallback())
    page.wait_for_selector("#loginLock", timeout=20000)
    equal(["需要重新登录" in page.inner_text("#loginLock"), "JWT" in page.inner_text("body")], [True, False], "提示重新登录")
    lost[0] = False
    page.fill("#loginLock [name=password]", "login-pass-1")
    page.click("#loginLock [type=submit]")
    until(page, "!document.getElementById('loginLock')", "重新登录")
    equal(page.input_value("#app [name=party]"), "登录失效时在填", "输入还在")
    until(page, "!saving&&!syncing&&!cloudBlocked", "恢复")
    equal(act(page, customer("重新登录后")), True, "能保存")


def test_alternate_rows(b, s):
    """一览里相邻两行底色不同，文字都看得清"""
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    act(page, "[0,1,2].map(i=>purchase(d,{supplier:'隔行厂'+i,paid:0,lines:[{sku:'ROW'+i,name:'鞋',brand:'',color:'黑',category:'女鞋',size:'37',qty:3,cost:9}]}),0).length")
    act(page, "[0,1,2].map(i=>sale(d,{customer:'隔行客'+i,lines:[{variant_id:d.variants.at(-1-i).id,qty:1,price:20}],paid:0,delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址1号'}})).length")
    for theme in ("light", "dark"):
        page.evaluate("t=>document.documentElement.dataset.uiTheme=t", theme)
        for go, rows in (("home", ".home-order-list>.home-order-row"), ("ship", ".warehouse-picking-list>article"), ("records", "tbody>tr"), ("finance", ".debt-party")):
            page.evaluate("r=>route(r)", go)
            page.wait_for_timeout(300)
            colors = page.evaluate("q=>[...document.querySelectorAll('#app '+q)].slice(0,3).map(x=>getComputedStyle(x).backgroundColor)", rows)
            equal([len(colors) > 1, colors[0] != colors[1]], [True, True], theme + " " + go)
        page.screenshot(path="/tmp/rows_%s.png" % theme)
        page.evaluate("route('ship')")
        page.screenshot(path="/tmp/rows2_%s.png" % theme)
        page.evaluate("route('records')")
        page.screenshot(path="/tmp/rows3_%s.png" % theme)


def test_debts_by_party(b, s):
    """客户欠款、待付货款按家汇总：合计对得上，点开看单，登记到选中的那张单"""
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    to = "delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址1号'}"
    act(page, "[1,2].map(()=>purchase(d,{supplier:'汇总厂',paid:0,lines:[{sku:'HZ',name:'鞋',brand:'',color:'黑',category:'女鞋',size:'37',qty:9,cost:12345.67}]})).length")
    act(page, "[480,600,200].map((price,i)=>sale(d,{customer:'汇总客',lines:[{variant_id:d.variants.find(v=>v.product_id===d.products.find(p=>p.sku==='HZ').id).id,qty:1,price}],paid:[200,400,0][i],%s})).length" % to)
    act(page, "sale(d,{customer:'结清客',lines:[{variant_id:d.variants.find(v=>v.product_id===d.products.find(p=>p.sku==='HZ').id).id,qty:1,price:50}],paid:50,%s})" % to)
    page.evaluate("route('finance')")
    for tab, kind in (("receivables", "sale"), ("payables", "purchase")):
        page.click(f'[data-ro-tab="{tab}"]')
        listed = page.evaluate("k=>{const v=readFinanceBalances(d,financeBook(d),returnRefundInfo);return [debtGroups(k,v,financeBook(d)).reduce((n,g)=>n+g.debt,0),v[k==='sale'?'receivables':'payables'].reduce((n,g)=>n+g.amount,0)]}", kind)
        equal(listed[0], listed[1], "各家相加等于上面的合计 " + tab)
    page.click('[data-ro-tab="receivables"]')
    page.fill("#financePreviewSearch", "结清客")
    equal(page.locator(".debt-party").count(), 0, "默认只看未收齐")
    page.click('[data-debt-filter="all"]')
    equal(page.locator(".debt-party").count(), 1, "点全部能找到已结清的")
    page.click('[data-debt-filter="open"]')
    page.fill("#financePreviewSearch", page.evaluate("orderNumber(d.sales.at(-2))"))
    card = page.locator(".debt-party", has_text="汇总客")
    equal(["3 张未结单" in card.inner_text(), "680.00" in card.inner_text()], [True, True], "按单号也能找到这一家")
    card.locator("summary").click()
    equal(card.locator("[data-debt-totals] b").all_inner_texts(), ["1280.00", "600.00", "680.00"], "应收、已收、未收")
    equal(card.locator(".debt-order").count(), 3, "三张单")
    for width in (390, 320):
        page.set_viewport_size({"width": width, "height": 844})
        page.wait_for_timeout(150)
        equal(page.evaluate("document.documentElement.scrollWidth<=innerWidth&&![...document.querySelectorAll('.debt-party *')].some(x=>x.getBoundingClientRect().right>x.closest('.debt-party').getBoundingClientRect().right)"), True, "不撑出卡片 %d" % width)
    page.set_viewport_size({"width": 390, "height": 844})
    page.click("[data-record-receipt]")
    equal([page.locator("[name=debtOrder] option").count(), page.input_value("[name=debtOrder]")], [4, "auto"], "默认自动分，也能选某一张")
    page.fill("#customerReceiptForm [name=amount]", "150")
    second = page.evaluate("d.sales.at(-3).id")
    page.evaluate("id=>{const x=dlg.querySelector('[name=debtOrder]');x.value=id;x.dispatchEvent(new Event('change',{bubbles:true}))}", second)
    equal([page.input_value("[name=debtOrder]"), page.input_value("#customerReceiptForm [name=amount]")], [second, "150"], "换一张单，金额还在")
    page.click("#customerReceiptForm [type=submit]")
    until(page, "!dlg.open&&!saving", "登记收款")
    equal(page.evaluate("d.payments.at(-1).sale_id"), second, "记在选中的单上")
    until(page, "document.querySelector('.debt-party[open]')?.innerText.includes('530.00')", "还开着，欠款变成 530")
    # 再收 400：从最早的单开始分，保存前看得到分法
    left = page.evaluate("()=>d.sales.slice(-4,-1).map(s=>financeBook(d).orders.find(o=>o.id===s.id).balance)")
    equal(left, [28000, 5000, 20000], "三张单还欠")
    page.click("[data-record-receipt]")
    page.fill("#customerReceiptForm [name=amount]", "999")
    equal("超过当前共欠的 530.00" in page.inner_text("[data-receipt-plan]"), True, "填多了马上提示")
    page.fill("#customerReceiptForm [name=amount]", "400")
    equal([t.split() for t in page.locator(".receipt-part").all_inner_texts()], [[page.evaluate("n=>orderNumber(d.sales.at(n))", n), v, *w] for n, v, w in ((-4, "280.00", ["结清"]), (-3, "50.00", ["结清"]), (-2, "70.00", ["还欠", "130.00"]))], "分法")
    equal("登记后共欠 130.00" in page.inner_text("[data-receipt-plan]"), True, "登记后共欠")
    page.screenshot(path="/tmp/split.png")
    count = page.evaluate("d.payments.length")
    page.click("#customerReceiptForm [type=submit]")
    until(page, "!dlg.open&&!saving", "登记收款")
    equal(page.evaluate("()=>[d.payments.length,...d.sales.slice(-4,-1).map(s=>financeBook(d).orders.find(o=>o.id===s.id).balance)]"), [count + 3, 0, 0, 13000], "三张单各记一笔")
    page.click("[data-receipt-history]")
    equal("客户一次付了 400.00 元，自动分到 3 张单" in page.inner_text("dialog[open]"), True, "收款记录写明是一笔钱")
    equal("收款记录" in page.inner_text("#dialog, dialog[open]"), True, "能看收款记录")
    page.evaluate("dlg.close()")
    page.click('[data-ro-tab="payables"]')
    page.fill("#financePreviewSearch", "汇总厂")
    page.click(".debt-party summary")
    page.click("[data-record-payable]")
    equal(page.locator("[name=debtOrder] option").count(), 2, "付款也先选单")
    page.fill("#supplierPaymentForm [name=amount]", "100")
    page.click("#supplierPaymentForm [type=submit]")
    until(page, "!dlg.open&&!saving&&d.payments.at(-1).purchase_id", "登记付款")
    page.fill("#financePreviewSearch", "")


def test_monthly_cards(b, s):
    """按月对账：一家一张卡，点开看本月各项和每一笔"""
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    to = "delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址1号'}"
    act(page, "purchase(d,{supplier:'月卡厂',paid:0,lines:[{sku:'YK',name:'鞋',brand:'',color:'黑',category:'女鞋',size:'37',qty:9,cost:50}]})")
    act(page, "[80,120].map((price,i)=>sale(d,{customer:'月卡客',lines:[{variant_id:d.variants.at(-1).id,qty:1,price}],paid:0,%s})).length" % to)
    act(page, "recordCustomerReceipt(d,d.sales.at(-1).id,{value:'30',date:fdate(new Date()),method:'微信',notes:'',token:crypto.randomUUID()})")
    act(page, "recordFinancePayment(d,'purchase',d.purchases.at(-1).id,'100','现金','',fdate(new Date()),crypto.randomUUID())")
    page.evaluate("route('finance')")
    page.click('[data-ro-tab="monthly"]')
    for side, name, closing, events in (("customer", "月卡客", 17000, 3), ("supplier", "月卡厂", 35000, 2)):
        page.click(f'[data-monthly-side="{side}"]')
        page.evaluate("()=>{const x=document.querySelector('[data-debt-sort]');x.value='party';x.dispatchEvent(new Event('change',{bubbles:true}))}")
        while not page.locator(".debt-party", has_text=name).count():
            page.click("[data-debt-next]")
        card = page.locator(".debt-party", has_text=name)
        card.locator("summary").click()
        card = page.locator(".debt-party[open]", has_text=name)
        row = page.evaluate("([side,name])=>{const r=readCurrentMonthlyStatement(financeBook(d),fdate(new Date())).sides[side].rows.find(x=>x.party===name);return [r.closing,r.events.length,r.opening+r.events.reduce((n,x)=>n+x.movement,0)]}", [side, name])
        equal(row, [closing, events, closing], "月初加每一笔等于余额 " + name)
        equal([card.locator(".month-event").count(), card.locator("[data-debt-totals] b").last.inner_text()], [events, "%.2f" % (closing / 100)], "画面和账一致 " + name)
        for width in (390, 320):
            page.set_viewport_size({"width": width, "height": 844})
            page.wait_for_timeout(150)
            equal(page.evaluate("document.documentElement.scrollWidth<=innerWidth&&![...document.querySelectorAll('.debt-party *')].some(x=>x.getBoundingClientRect().right>x.closest('.debt-party').getBoundingClientRect().right)"), True, "不撑出卡片 %d" % width)
        page.set_viewport_size({"width": 390, "height": 844})
        card.locator("[data-ro-doc]").first.click()
        until(page, "dlg.open", "能打开原单")
        page.evaluate("dlg.close()")


def test_statement_with_opening(b, s):
    """当天录入期初 100 再销售 240：客户对账、按月对账、客户欠款都是 340；要退钱时不写负的欠款"""
    page = enter(b, s)
    until(page, "!saving&&!syncing", "空闲")
    to = "delivery:{recipient:'收',phone:'13800138000',delivery_address:'地址1号'}"
    act(page, "purchase(d,{supplier:'期初厂',paid:0,lines:[{sku:'QC',name:'鞋',brand:'',color:'黑',category:'女鞋',size:'37',qty:9,cost:50}]})")
    act(page, "(()=>{unlockOpeningForTest=d.shops[0].opening_closed_at;d.shops[0].opening_closed_at='';addOpeningDebt(d,'customer',{party:'期初客',amount:'100'});d.shops[0].opening_closed_at=unlockOpeningForTest})()".replace("unlockOpeningForTest", "window.__lock"))
    act(page, "sale(d,{customer:'期初客',lines:[{variant_id:d.variants.at(-1).id,qty:2,price:120}],paid:0,%s})" % to)
    page.evaluate("route('finance')")
    page.click('[data-ro-tab="customers"]')
    page.locator("[data-customer-statement]", has_text="期初客").click()
    text = page.inner_text("[data-statement-summary]").replace("\n", " ")
    for part in ("之前欠款（含期初） 100", "今日销售 240/2", "新增欠款 240", "今日结余欠款 340"):
        equal(part in text, True, part + "：" + text)
    equal("340" in page.inner_text("[data-statement-head]"), True, "累计欠款")
    page.evaluate("()=>{const x=customerStatementSummary;window.__neg=x({opening:-5000,sales:0,bought:0,returned:0,back:0,voided:0,cancelled:0,paid:0,refunds:0,closing:-6175,began:0,dropped:0},true).map(r=>r[0]+' '+r[1])}")
    equal(page.evaluate("[__neg[0],__neg.at(-2),__neg.at(-1)]"), ["昨日应退 50", "欠款减少 11.75", "今日结余应退 61.75"], "应退不写成负的欠款")
    equal(page.evaluate("readCurrentMonthlyStatement(financeBook(d),fdate(new Date())).sides.customer.rows.find(x=>x.party==='期初客').closing"), 34000, "按月对账一致")


if __name__ == "__main__":
    server, failed = Server(), 0
    with sync_playwright() as p:
        browser = getattr(p, os.environ.get("BROWSER", "chromium")).launch()
        for name, test in [(n, f) for n, f in globals().copy().items() if n.startswith("test_") and (len(sys.argv) < 2 or n in sys.argv[1:] or n == "test_login_and_ledger")]:
            try:
                test(browser, server)
                print("通过", name)
            except Exception as err:
                failed += 1
                print("失败", name, str(err)[:600])
            server.offline = server.lose_reply = False
            for context in browser.contexts:
                context.close()
    if server.errors:
        failed += 1
        print("页面错误", server.errors[:5])
    sys.exit(1 if failed else 0)
