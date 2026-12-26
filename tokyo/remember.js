"use strict";

// 只有东京版带这个文件。店主勾选后，在这台设备上记住登录和账本钥匙，下次打开直接进账本。
// 不存密码原文：登录存的是服务器发的续期凭证，退出就作废；数据密码存的是算好的钥匙，
// 浏览器只让这个网址拿它解密，不让读出内容。两样都放在 IndexedDB，点「退出」时一起清掉。
const remember = (() => {
  const NAME = "bailing-remember-tokyo",
    STAY = 20 * 24 * 3600000; // 东京版不再每小时锁住。网页一直开着不关，最多 20 天重新登录一次；再长计时器会出错
  let keeping = false, // 这次登录要不要记住
    saved = ""; // 最近存下的续期凭证
  async function run(kind, work) {
    const store = await new Promise((done, fail) => {
      const request = indexedDB.open(NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore("items");
      request.onsuccess = () => done(request.result);
      request.onerror = request.onblocked = () => fail(request.error || Error("本机存储不可用"));
    });
    try {
      return await new Promise((done, fail) => {
        const task = store.transaction("items", kind),
          request = work(task.objectStore("items"));
        task.oncomplete = () => done(request?.result ?? null);
        task.onerror = task.onabort = () => fail(task.error || Error("本机存储不可用"));
      });
    } finally {
      store.close();
    }
  }
  // 浏览器偶尔会卡住本机存储，最多等 3 秒；读不到就照常让人输密码
  const read = (name) =>
    Promise.race([
      run("readonly", (items) => items.get(name)).catch(() => null),
      new Promise((done) => setTimeout(() => done(null), 3000)),
    ]);
  const write = (name, value) =>
    run("readwrite", (items) => items.put(value, name)).then(
      () => true,
      () => false,
    );
  const drop = (name) => run("readwrite", (items) => items.delete(name)).catch(() => null);
  // 续期凭证用一次就换新的，几个标签页要排队用，不能同时换
  const inTurn = (work) => (navigator.locks ? navigator.locks.request(NAME, work) : work());
  async function store(v) {
    if (!v?.refresh_token || !v.user?.id) return;
    saved = v.refresh_token;
    await write("login", { owner: v.user.id, token: v.refresh_token });
  }
  return {
    // 登录前调用：记住，或者不再记住
    async choose(on) {
      keeping = on;
      saved = "";
      if (!on) await drop("login");
      else void navigator.storage?.persist?.().catch(() => {});
    },
    span: () => STAY,
    // 刚登录好的凭证存下来；续期时已经存过的不重复存，免得盖掉别的标签页更新的那张
    keep(session) {
      if (keeping && session.refresh_token && session.refresh_token !== saved) void store(session);
    },
    renew(session, ask) {
      if (!keeping) return ask(session.refresh_token);
      return inTurn(async () => {
        const row = await read("login"),
          v = await ask(row?.owner === session.user.id ? row.token : session.refresh_token);
        await store(v);
        return v;
      });
    },
    has: async () => !!(await read("login")),
    resume(ask) {
      return inTurn(async () => {
        const row = await read("login");
        if (!row) return null;
        try {
          const v = await ask(row.token);
          if (v?.user?.id !== row.owner) throw Object.assign(Error("登录账号已变化"), { status: 401 });
          keeping = true;
          await store(v);
          return v;
        } catch (err) {
          if (![400, 401, 403].includes(err.status)) throw err; // 断网：留着，下次再试
          await drop("login");
          throw Error("记住的登录已失效，请重新登录。");
        }
      });
    },
    async key(owner) {
      const row = await read("key");
      return row && row.owner === owner ? row : null;
    },
    saveKey: (owner, { key, salt }) => write("key", { owner, key, salt }),
    dropKey: () => drop("key"),
    // 点「退出」：两样都清掉
    forget() {
      keeping = false;
      saved = "";
      void drop("login");
      void drop("key");
    },
  };
})();

// 打开网页时：记住过登录就自动进去
async function startRemembered() {
  if (!(await remember.has())) return;
  const form = document.getElementById("loginForm"),
    msg = document.getElementById("authMsg");
  if (!form || mode !== "gate" || form.elements.email.value) return;
  const lock = (on) => form.querySelectorAll("button,input").forEach((x) => (x.disabled = on)),
    progress = (event) => showMessage(msg, downloadText(event));
  lock(true);
  showMessage(msg, "正在自动登录…", "note");
  document.addEventListener("bailing-download", progress);
  try {
    const user = await V3Cloud.rememberedSignIn();
    if (user) await completeCloudSignIn(user);
  } catch (err) {
    if (form.isConnected) showMessage(msg, err.message || "自动登录没有成功，请重新登录。");
    else authGate();
  } finally {
    document.removeEventListener("bailing-download", progress);
    if (form.isConnected) lock(false);
  }
}

// 登录以后：记住过账本钥匙就直接打开；打不开就照常让人输数据加密密码
async function openRemembered() {
  try {
    const data = await V3Cloud.unlockRemembered();
    if (!data) return false;
    startWork("cloud", data);
    return true;
  } catch (err) {
    if (err?.wrongKey) await remember.dropKey();
    return false;
  }
}

async function saveRememberedKey(on) {
  if (!on) await remember.dropKey();
  else if (!(await V3Cloud.rememberKey())) appAlert("这台设备没能记住，下次还要输入数据加密密码。");
}
