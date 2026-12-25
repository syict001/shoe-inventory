"use strict";

// 所有要填写的窗口共用一套保护：填过又没保存，点关闭、按 Esc、按返回键都先问一句。
let dialogTouched = new WeakSet();

function dialogFieldChanged(el) {
  if (el.type === "checkbox" || el.type === "radio") return el.checked !== el.defaultChecked;
  if (el.type === "file") return el.files.length > 0;
  if (el.tagName === "SELECT") {
    const first = [...el.options].findIndex((o) => o.defaultSelected);
    return el.selectedIndex !== Math.max(0, first);
  }
  return el.value !== el.defaultValue;
}

function dialogUnsaved() {
  if (!dlg.open || dlg.querySelector("[data-view-only]")) return false;
  if (dlg.querySelector("[data-changed]")) return true;
  return [...dlg.querySelectorAll("form :is(input,textarea,select),[data-wh-logistics],#whNote,#whPhoto")].some(
    (el) =>
      dialogTouched.has(el) &&
      !["search", "password", "hidden"].includes(el.type) &&
      !el.matches("[data-show-password]") &&
      !el.closest(".ios-management") && // 设置页各有自己的保存提示
      dialogFieldChanged(el),
  );
}

function mayLeaveDialog() {
  if (saving || !dialogUnsaved()) return true;
  if (!appConfirm("填写的内容还没有保存，关闭后会丢失。确定关闭吗？")) return false;
  dialogTouched = new WeakSet(); // 已经同意丢弃，后面的步骤不再重复问
  dlg.querySelector("[data-changed]")?.removeAttribute("data-changed");
  return true;
}

function watchDialogEdits() {
  const touch = (ev) => dlg.contains(ev.target) && dialogTouched.add(ev.target);
  document.addEventListener("input", touch, true);
  document.addEventListener("change", touch, true);
  const stop = (ev) => {
    ev.preventDefault();
    ev.stopImmediatePropagation();
  };
  document.addEventListener(
    "click",
    (ev) => {
      const close = ev.target.closest?.('[data-action="close"]');
      if (close && dlg.contains(close) && !close.disabled && !mayLeaveDialog()) stop(ev);
    },
    true,
  );
  let keep = false;
  document.addEventListener(
    "cancel",
    (ev) => {
      if (ev.target !== dlg || mayLeaveDialog()) return;
      keep = !ev.cancelable; // 连按 Esc 时浏览器不让拦，关掉后马上再打开，内容还在
      stop(ev);
    },
    true,
  );
  document.addEventListener(
    "close",
    (ev) => {
      if (ev.target !== dlg || !keep) return;
      keep = false;
      ev.stopImmediatePropagation(); // 没有真的关，别的收尾都不做
      if (!dlg.open) dlg.showModal();
    },
    true,
  );
}
