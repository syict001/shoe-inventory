"""在这台设备上记住登录和数据加密密码的浏览器测试。SITE=v3-tokyo 测东京版，默认 v3-next。不连接 Supabase。"""
import json, os, pathlib, sys, urllib.parse
from playwright.sync_api import sync_playwright

SITE = os.environ.get("SITE", "v3-next")
STORE = "bailing-remember" + ("-tokyo" if SITE == "v3-tokyo" else "")
here = pathlib.Path(__file__).resolve().parent
run = {"__name__": "run", "__file__": str(here / "run.py")}
exec(compile((here / "run.py").read_text().replace("v3-next", SITE), "run.py", "exec"), run)
Base, equal, until, open_app, KEY, CORS, BASE = (run[k] for k in ("Server", "equal", "until", "open_app", "KEY", "CORS", "BASE"))
USER = "11111111-1111-4111-8111-111111111111"


class Server(Base):
    """加上续期：凭证用一次就换新的，退出后作废"""

    def __init__(self):
        super().__init__()
        self.tokens, self.n, self.renewed, self.user, self.lasts = set(), 0, 0, USER, 3600

    def issue(self, route):
        self.n += 1
        token = "refresh-%d" % self.n
        self.tokens = {token}
        body = {"access_token": "t", "refresh_token": token, "expires_in": self.lasts, "user": {"id": self.user, "email": "t@example.com", "app_metadata": {}, "is_anonymous": False}}
        return route.fulfill(status=200, headers=CORS, content_type="application/json", body=json.dumps(body))

    def handle(self, route):
        url, method = route.request.url, route.request.method
        if ".supabase.co/" in url and method == "POST" and not self.offline:
            if "grant_type=refresh_token" in url:
                if json.loads(route.request.post_data)["refresh_token"] not in self.tokens:
                    return route.fulfill(status=400, headers=CORS, content_type="application/json", body='{"error_code":"refresh_token_not_found"}')
                self.renewed += 1
                return self.issue(route)
            if "grant_type=password" in url and json.loads(route.request.post_data)["password"] == self.password:
                return self.issue(route)
            if "/auth/v1/logout" in url:
                self.tokens = set()
        return super().handle(route)


def sign_in(page, login=True):
    page.fill("#loginForm [name=email]", "t@example.com")
    page.fill("#loginForm [name=password]", "login-pass-1")
    page.set_checked("#loginForm [name=remember]", login)
    page.click("#loginForm [type=submit]")
    page.wait_for_selector("#unlockForm")
    page.fill("[name=pass]", KEY)
    page.click("#unlockForm [type=submit]")
    until(page, "mode==='cloud'", "进入账本")
    page.wait_for_timeout(400)


FORM = "(()=>{const f=document.getElementById('loginForm').elements;return [f.email.value,f.password.value,f.remember.checked]})()"
FILLED = ["t@example.com", "••••••••", True]


def reopen(page):
    page.goto("about:blank")
    page.goto(BASE + SITE + "/")
    page.wait_for_selector("#loginForm")


def leave(page):
    page.click("#account")
    page.wait_for_selector("#loginForm")


def filled(page):
    until(page, "document.getElementById('loginForm')?.elements.password.value==='••••••••'", "登录页已填好")
    equal(page.evaluate(FORM), FILLED, "邮箱、密码、勾都在")


def press_login(page, label="点一下登录就进"):
    page.click("#loginForm [type=submit]")
    until(page, "mode==='cloud'", label)


def first_ledger(b, s):
    page = open_app(b, s)
    page.fill("#loginForm [name=email]", "t@example.com")
    page.fill("#loginForm [name=password]", "login-pass-1")
    page.click("#loginForm [type=submit]")
    page.wait_for_selector("#enableCloudForm, #unlockForm")
    if page.query_selector("#enableCloudForm"):
        run["test_login_and_ledger"](b, s)
    page.context.close()


STORED = """new Promise(done=>{const q=indexedDB.open('%s',1);q.onupgradeneeded=()=>q.result.createObjectStore('items');
q.onsuccess=()=>{const k=q.result.transaction('items').objectStore('items').get('key');k.onsuccess=()=>{const v=k.result;q.result.close();
done({login:JSON.parse(localStorage.getItem('%s-login'))?.token||null,key:v?[v.key.constructor.name,v.key.extractable,Object.keys(v).sort().join()]:null})}}})""" % (STORE, STORE)


def test_reopen(b, s):
    """没点退出：每次打开直接进账本，两个密码都不问；存下来的东西里没有密码"""
    page = open_app(b, s)
    sign_in(page)
    stored = page.evaluate(STORED)
    equal(stored["key"], ["CryptoKey", False, "key,owner,salt"], "只存取不出内容的钥匙")
    if any(x in json.dumps(stored) for x in ("login-pass-1", KEY)):
        raise AssertionError("存了密码原文")
    for i in range(3):
        page.goto("about:blank")
        page.goto(BASE + SITE + "/")
        until(page, "typeof mode!=='undefined'&&mode==='cloud'", "第 %d 次重开直接进" % (i + 1))
    equal(run["act"](page, run["customer"]("记住后新增")), True, "进来后能保存")
    equal(page.evaluate("V3Cloud.loginDeadline()-Date.now()>864e6"), True, "不再每小时要密码")


def test_logout_keeps(b, s):
    """点退出回到登录页，还是填好的，点一下又能进；进去之前账本已经清掉"""
    page = open_app(b, s)
    sign_in(page)
    page.click("#account")
    page.wait_for_selector("#loginForm")
    filled(page)
    equal(page.evaluate("d"), None, "退出后内存里没有账本")
    for i in range(2):
        reopen(page)
        filled(page)
        page.wait_for_timeout(500)
        equal(page.evaluate("mode"), "gate", "退出过就停在登录页")
    press_login(page)
    page.goto("about:blank")
    page.goto(BASE + SITE + "/")
    until(page, "typeof mode!=='undefined'&&mode==='cloud'", "登录后又是打开直接进")


def test_cold_start(b, s):
    """关掉浏览器再开，本机数据库前两次没有回应：照样直接进，也不会又问数据密码"""
    page = open_app(b, s)
    sign_in(page)
    page.add_init_script("""(()=>{const open=IDBFactory.prototype.open;let n=0;IDBFactory.prototype.open=function(name,v){
if(name.startsWith('bailing-remember')&&n++<2)return {};return open.call(this,name,v)}})()""")
    page.goto("about:blank")
    page.goto(BASE + SITE + "/")
    until(page, "typeof mode!=='undefined'&&mode==='cloud'", "直接进，不再问数据密码")


def test_old_record(b, s):
    """今天上午版本留下的记录（在 IndexedDB、没有邮箱）能接着用"""
    page = open_app(b, s)
    sign_in(page)
    page.evaluate("""new Promise(done=>{const k='%s-login',row=JSON.parse(localStorage.getItem(k));localStorage.removeItem(k);
const q=indexedDB.open('%s',1);q.onsuccess=()=>{const t=q.result.transaction('items','readwrite');t.objectStore('items').put({owner:row.owner,token:row.token},'login');t.oncomplete=()=>{q.result.close();done()}}})""" % (STORE, STORE))
    page.goto("about:blank")
    page.goto(BASE + SITE + "/")
    until(page, "typeof mode!=='undefined'&&mode==='cloud'", "直接进")


def test_untick_forgets_login(b, s):
    """去掉勾：登录不再记住；数据密码在这台设备上仍不用再输"""
    page = open_app(b, s)
    sign_in(page)
    leave(page)
    reopen(page)
    filled(page)
    page.uncheck("#loginForm [name=remember]")
    equal(page.evaluate(FORM), ["t@example.com", "", False], "圆点清掉")
    page.wait_for_timeout(300)
    equal(page.evaluate(STORED)["login"], None, "不再存登录")
    page.fill("#loginForm [name=password]", "login-pass-1")
    press_login(page, "输登录密码后直接进")
    reopen(page)
    page.wait_for_timeout(500)
    equal(page.evaluate(FORM), ["", "", False], "下次是空的")


def test_not_ticked(b, s):
    """不勾：每次输登录密码，数据密码只输一次"""
    page = open_app(b, s)
    sign_in(page, False)
    equal(page.evaluate(STORED)["login"], None, "不勾就不存登录")
    reopen(page)
    page.fill("#loginForm [name=email]", "t@example.com")
    page.fill("#loginForm [name=password]", "login-pass-1")
    press_login(page, "数据密码不再问")


def test_retype(b, s):
    """改密码框或换邮箱，就用新输入的，不用记住的"""
    page = open_app(b, s)
    sign_in(page)
    leave(page)
    reopen(page)
    filled(page)
    page.click("#loginForm [name=password]")
    page.keyboard.type("wrong-pass-9")
    equal(page.evaluate(FORM)[1], "wrong-pass-9", "圆点被换掉")
    page.click("#loginForm [type=submit]")
    until(page, "document.getElementById('authMsg').textContent.includes('不正确')", "输错会提示")
    reopen(page)
    filled(page)
    page.fill("#loginForm [name=email]", "other@example.com")
    equal(page.evaluate(FORM)[1], "", "换邮箱要重新输密码")


def test_offline_then_expired(b, s):
    """断网：填好的还在，网好了再点就进。服务器作废：只要重新输登录密码"""
    page = open_app(b, s)
    sign_in(page)
    page.goto("about:blank")
    page.context.route("**/*.supabase.co/**", lambda r: r.abort())
    reopen(page)
    until(page, "document.getElementById('authMsg').textContent.includes('连不上')", "断网有提示")
    equal(page.evaluate(FORM), FILLED, "断网不清掉")
    page.context.unroute("**/*.supabase.co/**")
    press_login(page, "网好了再点就进")
    s.tokens = set()
    reopen(page)
    until(page, "document.getElementById('authMsg').textContent.includes('已失效')", "作废后提示")
    equal(page.evaluate(FORM), ["t@example.com", "", True], "邮箱留着，只要重新输密码")
    page.fill("#loginForm [name=password]", "login-pass-1")
    press_login(page, "输登录密码后直接进")


def test_two_tabs(b, s):
    """两个标签页轮流续期，不会互相顶掉"""
    s.lasts = 30  # 很快到期，每次请求前都要续期
    try:
        page = open_app(b, s)
        sign_in(page)
        other = page.context.new_page()
        other.goto(BASE + SITE + "/")
        until(other, "typeof mode!=='undefined'&&mode==='cloud'", "第二个标签页直接进")
        before = s.renewed
        for i, tab in enumerate((page, other, page, other)):
            tab.evaluate("syncCloud()")
            until(tab, "!cloudBlocked&&!syncing", "同步正常")
            equal(run["act"](tab, run["customer"]("标签页%d" % i)), True, "续期后能保存")
        equal([page.evaluate("loginLocked()"), other.evaluate("loginLocked()")], [False, False], "没有被要求重新登录")
        equal(s.renewed >= before + 4, True, "真的续期过")
    finally:
        s.lasts = 3600


def test_other_account(b, s):
    """换了账号，不用上一个人的钥匙"""
    page = open_app(b, s)
    sign_in(page)
    s.user = "22222222-2222-4222-8222-222222222222"
    try:
        reopen(page)
        until(page, "document.getElementById('authMsg').textContent.includes('已失效')", "账号对不上就不进")
        page.fill("#loginForm [name=password]", "login-pass-1")
        page.click("#loginForm [type=submit]")
        page.wait_for_selector("#unlockForm")
    finally:
        s.user = USER


def test_own_password_on_a_new_ledger(b, s):
    """新建账本：框里填的就是真正用的密码；显示出来、不让手机生成；设的时候就能记住"""
    fresh = Server()
    page = open_app(b, fresh)
    page.fill("#loginForm [name=email]", "t@example.com")
    page.fill("#loginForm [name=password]", "login-pass-1")
    page.set_checked("#loginForm [name=remember]", True)
    page.click("#loginForm [type=submit]")
    page.wait_for_selector("#enableCloudForm")
    equal(page.evaluate("[...document.querySelectorAll('#enableCloudForm .data-key')].map(x=>[x.type,x.autocomplete,x.classList.contains('masked')])"), [["text", "off", False]] * 2, "手机不当成密码框，内容看得见")
    mine = "wo-zi-ji-she-de-88"
    page.type("[name=key1]", mine + " ")
    page.type("[name=key2]", mine + " ")
    equal(page.locator("#enableCloudForm input[type=checkbox]").count(), 1, "只剩「显示密码」，没有别的勾")
    page.click("#enableCloudForm [type=submit]")
    until(page, "document.querySelector('#enableCloudForm [role=status]').textContent.includes('空格')", "末尾空格有提醒")
    page.fill("[name=key1]", mine)
    page.fill("[name=key2]", mine)
    page.click("#enableCloudForm [type=submit]")
    until(page, "mode==='cloud'&&dlg.open", "建好账本，给出恢复码")
    code = page.inner_text(".recovery-code")
    equal(len(code.replace("-", "")), 56, "恢复码长度")
    mail = urllib.parse.unquote(page.evaluate("recoveryMail(document.querySelector('.recovery-code').textContent)"))
    equal([mail.startswith("mailto:t@example.com?subject="), code in mail, SITE in mail, mine in mail], [True, True, True, False], "写给自己的邮件，里面没有密码")
    if code in json.dumps(fresh.snapshot(), ensure_ascii=False) or code.replace("-", "") in json.dumps(page.evaluate(STORED)):
        raise AssertionError("恢复码不能存到服务器或本机")
    page.evaluate("dlg.close()")
    page.wait_for_timeout(400)
    page.goto("about:blank")
    page.goto(BASE + SITE + "/")
    until(page, "typeof mode!=='undefined'&&mode==='cloud'", "设过一次，重开直接进")
    # 换一台设备，手工输同一个密码
    page = open_app(b, fresh)
    page.fill("#loginForm [name=email]", "t@example.com")
    page.fill("#loginForm [name=password]", "login-pass-1")
    page.click("#loginForm [type=submit]")
    page.wait_for_selector("#unlockForm")
    equal(page.evaluate("[document.querySelector('[name=pass]').type,getComputedStyle(document.querySelector('[name=pass]')).webkitTextSecurity]"), ["text", "disc"], "遮住但不是密码框")
    page.fill("[name=pass]", "login-pass-1")
    page.click("#unlockForm [type=submit]")
    until(page, "document.getElementById('unlockMsg').textContent.includes('不对')", "填成登录密码有说明")
    page.fill("[name=pass]", mine + " ")
    page.click("#unlockForm [type=submit]")
    until(page, "mode==='cloud'", "手机多加了空格也能打开")
    # 「管理」里重新取，和刚建好时给的一样
    page.click("#testOwnerManage")
    page.click("#dataKeyRecovery")
    page.fill("#recoveryForm [name=pass]", "login-pass-1")
    page.click("#recoveryForm [type=submit]")
    until(page, "document.querySelector('#recoveryForm [role=status]').textContent.includes('不对')", "密码输错不给恢复码")
    page.fill("#recoveryForm [name=pass]", mine)
    page.click("#recoveryForm [type=submit]")
    page.wait_for_selector(".recovery-code")
    equal(page.inner_text(".recovery-code"), code, "同一串恢复码")
    # 又换一台设备，忘了密码：少抄一位不行，整封邮件贴进来可以；以后不再问，照常保存
    page = open_app(b, fresh)
    page.fill("#loginForm [name=email]", "t@example.com")
    page.fill("#loginForm [name=password]", "login-pass-1")
    page.check("#loginForm [name=remember]")
    page.click("#loginForm [type=submit]")
    page.wait_for_selector("#unlockForm")
    page.fill("[name=pass]", ("A" if code[0] != "A" else "B") + code[1:])
    page.click("#unlockForm [type=submit]")
    until(page, "document.getElementById('unlockMsg').textContent.includes('恢复码不对')", "抄错有提示")
    page.fill("[name=pass]", mail.split("&body=")[1].replace("\r\n", " "))
    page.click("#unlockForm [type=submit]")
    until(page, "mode==='cloud'", "恢复码能打开账本")
    equal(run["act"](page, run["customer"]("恢复码进来的")), True, "进来后能保存")
    page.goto("about:blank")
    page.goto(BASE + SITE + "/")
    until(page, "typeof mode!=='undefined'&&mode==='cloud'", "以后不再问")


if __name__ == "__main__":
    server, failed = Server(), 0
    with sync_playwright() as p:
        browser = getattr(p, os.environ.get("BROWSER", "chromium")).launch()
        first_ledger(browser, server)
        for name, test in [(n, f) for n, f in globals().copy().items() if n.startswith("test_") and (len(sys.argv) < 2 or n in sys.argv[1:])]:
            try:
                test(browser, server)
                print("通过", name)
            except Exception as err:
                failed += 1
                print("失败", name, str(err)[:600])
            for context in browser.contexts:
                context.close()
    if server.errors:
        failed += 1
        print("页面错误", server.errors[:5])
    sys.exit(1 if failed else 0)
