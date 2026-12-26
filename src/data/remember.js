"use strict";

// 登录页的「记住密码」：勾上后，没点过「退出」，下次打开直接进；点过「退出」，停在填好的登录页，点「登录」就进。
// 数据加密密码每台设备只输一次，输对就记住，和有没有勾「记住密码」无关。
// 不存密码原文：登录存的是服务器发的续期凭证，密码框里显示的只是圆点；数据密码存的是算好的钥匙，
// 浏览器只让这个网址拿它解密，不让读出内容，所以放 IndexedDB。点「退出」不清，只记下退出过；去掉「记住密码」的勾，就不再记住登录。
const remember = (() => {
  const NAME = "bailing-remember",
    STAY = 20 * 24 * 3600000; // 网页一直开着不关，最多 20 天重新登录一次；再长计时器会出错
  let keeping = false, // 这次登录要不要记住
    saved = ""; // 最近存下的续期凭证
  async function once(kind, work) {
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
  // 苹果手机关掉浏览器再打开时，IndexedDB 可能一直没有回应；每次等 1.5 秒，不行就重开再试，最多 4 次
  async function run(kind, work) {
    for (let i = 0; i < 4; i++) {
      const got = await Promise.race([
        once(kind, work).then(
          (value) => ({ value }),
          () => null,
        ),
        new Promise((done) => setTimeout(() => done(null), 1500)),
      ]);
      if (got) return got;
    }
    return null;
  }
  const read = async (name) => (await run("readonly", (items) => items.get(name)))?.value ?? null;
  const write = async (name, value) => !!(await run("readwrite", (items) => items.put(value, name)));
  const drop = (name) => run("readwrite", (items) => items.delete(name));
  // 登录放 localStorage：马上读得到，关掉浏览器也不会丢
  async function readLogin() {
    try {
      const row = JSON.parse(localStorage.getItem(NAME + "-login"));
      if (row?.owner) return row;
    } catch (_) {}
    const old = await read("login"); // 12 月 26 日中午以前的版本存在 IndexedDB
    if (old) await writeLogin(old);
    return old;
  }
  async function writeLogin(row) {
    try {
      localStorage.setItem(NAME + "-login", JSON.stringify(row));
      void drop("login"); // 不等它，免得卡住登录
    } catch (_) {
      await write("login", row);
    }
  }
  async function dropLogin() {
    try {
      localStorage.removeItem(NAME + "-login");
    } catch (_) {}
    void drop("login");
  }
  // 续期凭证用一次就换新的，几个标签页要排队用，不能同时换
  const inTurn = (work) => (navigator.locks ? navigator.locks.request(NAME, work) : work());
  async function store(v, out = false) {
    if (!v?.refresh_token || !v.user?.id) return;
    saved = v.refresh_token;
    await writeLogin({ owner: v.user.id, email: v.user.email || "", token: v.refresh_token, out });
  }
  return {
    // 登录前调用：记住，或者不再记住
    async choose(on) {
      keeping = on;
      saved = "";
      if (on) void navigator.storage?.persist?.().catch(() => {});
      else await dropLogin();
    },
    on: () => keeping,
    login: readLogin,
    // 点了「退出」：下次打开停在登录页
    async leave() {
      const row = keeping && (await readLogin());
      if (row) await writeLogin({ ...row, out: true });
    },
    span: () => STAY,
    // 刚登录好的凭证存下来；续期时已经存过的不重复存，免得盖掉别的标签页更新的那张
    keep(session) {
      if (keeping && session.refresh_token && session.refresh_token !== saved) void store(session);
    },
    renew(session, ask) {
      if (!keeping) return ask(session.refresh_token);
      return inTurn(async () => {
        const row = await readLogin(),
          v = await ask(row?.owner === session.user.id ? row.token : session.refresh_token);
        await store(v, !!row?.out); // 别的标签页点过退出，续期后还算退出
        return v;
      });
    },
    resume(ask) {
      return inTurn(async () => {
        const row = await readLogin();
        if (!row?.token) return null;
        try {
          const v = await ask(row.token);
          if (v?.user?.id !== row.owner) throw Object.assign(Error("登录账号已变化"), { status: 401 });
          keeping = true;
          await store(v);
          return v;
        } catch (err) {
          if (![400, 401, 403].includes(err.status)) throw err; // 断网：留着，下次再试
          await writeLogin({ ...row, token: "" }); // 邮箱留着，只要重新输密码
          throw Object.assign(Error("记住的密码已失效，请重新输入登录密码。"), { retype: true });
        }
      });
    },
    async key(owner) {
      const row = await read("key");
      return row && row.owner === owner ? row : null;
    },
    saveKey: (owner, { key, salt }) => write("key", { owner, key, salt }),
    dropKey: () => drop("key"),
  };
})();

const REMEMBERED_DOTS = "••••••••"; // 密码框里的样子，不是真密码

let autoOpen = !location.hash; // 每次打开网页只自动进一次；从邮件链接进来的先办那件事

// 记住过密码：登录页填好邮箱和圆点；没点过「退出」就替他点「登录」
async function fillRemembered(form) {
  const auto = autoOpen;
  autoOpen = false;
  let row = await remember.login();
  if (row?.token && !row.email) {
    // 今天上午的版本没有存邮箱，补一次
    await V3Cloud.rememberedSignIn().catch(() => null);
    V3Cloud.clear();
    row = await remember.login();
  }
  if (!row || !form.isConnected || form.elements.email.value || form.elements.password.value) return;
  const { email, password, remember: box } = form.elements,
    toggle = form.querySelector("[data-show-password]")?.closest("label");
  box.checked = true;
  email.value = row.email || "";
  const ready = (on) => {
    form.dataset.remembered = on ? "1" : "";
    if (toggle) toggle.hidden = on; // 圆点没有内容可看
  };
  if (row.token && row.email) {
    password.value = REMEMBERED_DOTS;
    ready(true);
  }
  const retype = () => {
    if (!form.dataset.remembered) return;
    password.value = password.value.replaceAll("•", "");
    ready(false);
  };
  form.addEventListener("remembered-lost", retype);
  password.addEventListener("focus", () => form.dataset.remembered && password.select());
  password.addEventListener("input", retype);
  email.addEventListener("input", retype); // 换了账号就要输那个账号的密码
  box.addEventListener("change", () => {
    if (box.checked) return;
    retype();
    void remember.choose(false);
  });
  if (auto && form.dataset.remembered && !row.out) form.requestSubmit();
}

// 点「登录」：没改过就用记住的，改过就用输入的
async function signInFromForm(form) {
  const { email, password, remember: box } = form.elements;
  if (form.dataset.remembered) {
    try {
      const user = await V3Cloud.rememberedSignIn();
      if (user) return user;
      throw Object.assign(Error("请重新输入登录密码。"), { retype: true });
    } catch (err) {
      if (err.retype) form.dispatchEvent(new Event("remembered-lost"));
      throw err;
    }
  }
  await remember.choose(box.checked);
  return V3Cloud.signIn(email.value.trim(), password.value);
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

async function saveRememberedKey() {
  if (!(await V3Cloud.rememberKey())) appAlert("这台设备没能记住，下次还要输入数据加密密码。");
}
