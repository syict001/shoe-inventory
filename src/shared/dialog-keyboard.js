"use strict";

// 手机键盘弹出时，把正在填的弹窗缩到键盘上方，列表照样能看、能滑、能点
function fitDialogToKeyboard() {
  const view = window.visualViewport,
    active = document.activeElement,
    kept = document.querySelector("dialog.keyboard-open[open]"), // 点选列表时输入框会先失焦，这时不能动，不然会点错行
    typing = active?.matches?.("input:not([type=range],[type=checkbox],[type=radio],[type=file]),textarea"),
    up = view && window.innerHeight - view.height > 120 && (view.scale || 1) < 1.1,
    target = up ? (typing && active.closest("dialog[open]")) || kept : null;
  for (const other of document.querySelectorAll("dialog.keyboard-open"))
    if (other !== target) other.classList.remove("keyboard-open");
  if (!target) return;
  target.style.setProperty("--keyboard-top", Math.round(view.offsetTop) + 6 + "px");
  target.style.setProperty("--keyboard-room", Math.round(view.height) - 12 + "px");
  target.classList.add("keyboard-open");
}

window.visualViewport?.addEventListener("resize", fitDialogToKeyboard);

window.visualViewport?.addEventListener("scroll", fitDialogToKeyboard);

document.addEventListener("focusin", fitDialogToKeyboard);
