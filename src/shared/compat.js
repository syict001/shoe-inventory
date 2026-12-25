"use strict";

function appCloneData(value) {
  return typeof window.structuredClone == "function"
    ? window.structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

function appRandomUUID() {
  if (typeof crypto.randomUUID == "function") return crypto.randomUUID();
  var b = crypto.getRandomValues(new Uint8Array(16));
  ((b[6] = (b[6] & 15) | 64), (b[8] = (b[8] & 63) | 128));
  var h = Array.from(b, function (x) {
    return ("0" + x.toString(16)).slice(-2);
  }).join("");
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-");
}

function appAbortController() {
  return typeof window.AbortController == "function"
    ? new window.AbortController()
    : { signal: void 0, abort: function () {} };
}

function appDialogCompat(id) {
  var d2 = document.getElementById(id || "detail");
  !d2 ||
    typeof d2.showModal == "function" ||
    (d2.classList.add("webview-dialog"),
    "open" in d2 ||
      Object.defineProperty(d2, "open", {
        get: function () {
          return d2.hasAttribute("open");
        },
      }),
    (d2.showModal = function () {
      d2.setAttribute("open", "");
    }),
    (d2.close = function () {
      (d2.removeAttribute("open"), d2.dispatchEvent(new Event("close")));
    }));
}

// 提示分四类：error 报错（默认）、busy 处理中、ok 完成、note 需要注意。颜色在 20-messages.css。
function messageTone(message) {
  if (/(…|\.\.\.)$/.test(message)) return "busy";
  return /^(已保存|已开通|已提交注册|已恢复|已创建|已开启|已关闭|已刷新|草稿已保存|登录密码已|密码已重置|发货已保存|发货成功|系统已通知库房|[^，。]{0,10}已复制)/.test(
    message,
  )
    ? "ok"
    : /^已选中|^请在微信群确认|请使用手机菜单复制|请用手机的复制菜单/.test(message)
      ? "note"
      : "error";
}

function showMessage(el, message, tone = "") {
  const text = String(message ?? "");
  el.hidden = !text;
  el.textContent = text && interfaceLanguage.translate(text);
  if (text) el.dataset.tone = tone || messageTone(text);
  else delete el.dataset.tone;
}

// 页面最上面的小字
function showCloudStatus(text, bad = false) {
  const el = document.getElementById("cloudStatus");
  el.textContent = text;
  if (bad) el.dataset.tone = "error";
  else delete el.dataset.tone;
}

// 页面里的提示窗，代替浏览器自带的（自带的改不了颜色）
function appAlert(message, tone = "error") {
  const text = interfaceLanguage.translate(String(message ?? ""), !0);
  let box = document.getElementById("appMessage");
  if (!box) {
    box = document.createElement("dialog");
    box.id = "appMessage";
    box.setAttribute("aria-label", interfaceLanguage.translate("提示"));
    document.body.append(box);
  }
  if (typeof box.showModal != "function") return alert(text);
  const line = document.createElement("p");
  line.dataset.tone = tone;
  line.setAttribute("role", "alert");
  line.textContent = text;
  if (box.open) box.querySelector("p:last-of-type").after(line);
  else {
    const ok = document.createElement("button");
    ok.type = "button";
    ok.dataset.use = "common.messageOk";
    ok.autofocus = true;
    ok.textContent = interfaceLanguage.translate("知道了");
    ok.onclick = () => box.close();
    box.replaceChildren(line, ok);
    box.showModal();
  }
  document.dispatchEvent(new CustomEvent("bailing-message", { detail: text }));
}

function appConfirm(message) {
  return confirm(interfaceLanguage.translate(message, !0));
}
