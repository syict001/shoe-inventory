"""在这台设备上记住登录和数据加密密码的浏览器测试。SITE=v3-tokyo 测东京版，默认 v3-next。不连接 Supabase。"""
import json, os, pathlib, sys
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


def sign_in(page, login=True, key=True):
    page.fill("#loginForm [name=email]", "t@example.com")
    page.fill("#loginForm [name=password]", "login-pass-1")
    page.set_checked("#loginForm [name=remember]", login)
    page.click("#loginForm [type=submit]")
    page.wait_for_selector("#unlockForm")
    page.fill("[name=pass]", KEY)
    page.set_checked("#unlockForm [name=remember]", key)
    page.click("#unlockForm [type=submit]")
    until(page, "mode==='cloud'", "进入账本")
    page.wait_for_timeout(400)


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
q.onsuccess=()=>{const t=q.result.transaction('items').objectStore('items'),a=t.get('login'),k=t.get('key');k.onsuccess=()=>{const v=k.result;q.result.close();
done({login:a.result?.token||null,key:v?[v.key.constructor.name,v.key.extractable,Object.keys(v).sort().join()]:null})}}})""" % STORE


def test_reopen_goes_straight_in(b, s):
    """两个都勾：重新打开直接进账本，存下来的东西里没有密码"""
    page = open_app(b, s)
    sign_in(page)
    kept = page.evaluate(STORED)
    equal(kept["key"], ["CryptoKey", False, "key,owner,salt"], "只存取不出内容的钥匙")
    if any(x in json.dumps(kept) for x in ("login-pass-1", KEY)):
        raise AssertionError("存了密码原文")
    for i in range(3):
        page.goto("about:blank")
        page.goto(BASE + SITE + "/")
        until(page, "typeof mode!=='undefined'&&mode==='cloud'", "第 %d 次重开直接进" % (i + 1))
    equal(run["act"](page, run["customer"]("记住后新增")), True, "进来后能保存")
    equal(page.evaluate("V3Cloud.loginDeadline()-Date.now()>864e6"), True, "不再每小时要密码")


def test_logout_forgets(b, s):
    page = open_app(b, s)
    sign_in(page)
    page.click("#account")
    page.wait_for_selector("#loginForm")
    page.wait_for_timeout(400)
    equal(page.evaluate(STORED), {"login": None, "key": None}, "退出后清空")
    page.reload()
    page.wait_for_selector("#loginForm")
    page.wait_for_timeout(1000)
    equal(page.evaluate("mode"), "gate", "退出后不会自动进")


def test_not_ticked(b, s):
    page = open_app(b, s)
    sign_in(page, False, False)
    equal(page.evaluate(STORED), {"login": None, "key": None}, "不勾就什么都不存")
    equal(page.evaluate("V3Cloud.loginDeadline()-Date.now()>864e6"), True, "不勾也不再每小时锁住")
    page.reload()
    page.wait_for_selector("#loginForm")
    page.wait_for_timeout(1000)
    equal(page.evaluate("mode"), "gate", "不勾要重新登录")


def test_only_one_ticked(b, s):
    """只记登录：重开停在数据密码；只记钥匙：登录后直接进"""
    page = open_app(b, s)
    sign_in(page, True, False)
    page.reload()
    page.wait_for_selector("#unlockForm")
    page = open_app(b, s)
    sign_in(page, False, True)
    page.reload()
    page.wait_for_selector("#loginForm")
    page.fill("#loginForm [name=email]", "t@example.com")
    page.fill("#loginForm [name=password]", "login-pass-1")
    page.click("#loginForm [type=submit]")
    until(page, "mode==='cloud'", "登录后不再问数据密码")


def test_offline_then_expired(b, s):
    """断网不丢记住的登录；服务器作废了才清掉，并回到登录页"""
    page = open_app(b, s)
    sign_in(page)
    page.goto("about:blank")
    page.context.route("**/*.supabase.co/**", lambda r: r.abort())
    page.goto(BASE + SITE + "/")
    until(page, "document.getElementById('authMsg')?.textContent.includes('连不上')", "断网有提示")
    equal(page.evaluate("document.querySelector('#loginForm [type=submit]').disabled"), False, "可以手动登录")
    page.context.unroute("**/*.supabase.co/**")
    page.reload()
    until(page, "typeof mode!=='undefined'&&mode==='cloud'", "恢复后自动进")
    s.tokens = set()
    page.reload()
    until(page, "document.getElementById('authMsg')?.textContent.includes('已失效')", "作废后提示重新登录")
    equal(page.evaluate(STORED)["login"], None, "作废的不留")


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
    page.goto("about:blank")
    s.user = "22222222-2222-4222-8222-222222222222"
    page.goto(BASE + SITE + "/")
    until(page, "document.getElementById('authMsg')?.textContent.includes('已失效')", "账号对不上就不自动进")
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
    page.check("[name=kept]")
    page.check("#enableCloudForm [name=remember]")
    page.click("#enableCloudForm [type=submit]")
    until(page, "document.querySelector('#enableCloudForm [role=status]').textContent.includes('空格')", "末尾空格有提醒")
    page.fill("[name=key1]", mine)
    page.fill("[name=key2]", mine)
    page.click("#enableCloudForm [type=submit]")
    until(page, "mode==='cloud'", "建好账本")
    page.wait_for_timeout(400)
    page.reload()
    until(page, "typeof mode!=='undefined'&&mode==='cloud'", "设的时候勾了记住，重开直接进")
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
