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

function appAlert(message) {
  return alert(interfaceLanguage.translate(message, !0));
}

function appConfirm(message) {
  return confirm(interfaceLanguage.translate(message, !0));
}
