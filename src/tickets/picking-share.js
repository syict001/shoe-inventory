"use strict";

function pickingImageFile(img) {
  try {
    const [, type, body] = img.data.match(/^data:(image\/(?:jpeg|png));base64,(.+)$/) || []; // 对账单是 PNG，其余单据是 JPEG
    if (!body || typeof File !== "function") return null;
    const raw = atob(body),
      bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new File([bytes], img.name, { type });
  } catch (err) {
    return null;
  }
}

function inWeChat() {
  return /MicroMessenger/i.test(navigator.userAgent);
}

/** 能不能弹出手机的分享菜单。不传文件时用一张空图试，决定要不要显示「分享图片」。微信里一律用长按。 */
function canShareImages(files) {
  try {
    const list = files || [new File([new Uint8Array(1)], "test.jpg", { type: "image/jpeg" })];
    return (
      !inWeChat() &&
      list.length > 0 &&
      list.every(Boolean) &&
      typeof navigator.share === "function" &&
      navigator.canShare({ files: list })
    );
  } catch (err) {
    return false;
  }
}

function isAppleMobile() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

/**
 * 「保存图片」：苹果手机打开系统菜单，由用户选「存储图像」存进相册；安卓和电脑直接下载。
 * 浏览器不告诉我们最后存没存进去，所以只说去哪里核对，不说已保存。
 */
function wireImageSave(link, item, status) {
  link.href = item.data;
  link.download = item.name;
  link.onclick = async (ev) => {
    if (!isAppleMobile()) {
      showMessage(status, "已交给浏览器下载。请到相册或「下载」里核对；没找到就长按图片保存。", "note");
      return;
    }
    ev.preventDefault();
    const files = [pickingImageFile(item)];
    if (!canShareImages(files)) {
      showMessage(status, "这个浏览器不能直接保存，请长按下面的图片，选「存储到照片」。", "note");
      return;
    }
    if (link.dataset.busy) return;
    link.dataset.busy = "1";
    try {
      await navigator.share({ files });
      showMessage(status, "如果刚才选了「存储图像」，请到相册核对；没看到就长按图片保存。", "note");
    } catch (err) {
      showMessage(
        status,
        err.name === "AbortError"
          ? "没有保存。要保存请再点一次，在菜单里选「存储图像」。"
          : "没能打开保存菜单，请长按下面的图片保存。",
      );
    } finally {
      delete link.dataset.busy;
    }
  };
}

/** 图片上方那一句：告诉店主这台手机上怎么发。 */
function imageSendHint(shareable) {
  return (
    '<p class="notice image-send-hint" data-image-send-hint>' +
    (shareable
      ? "核对后点「分享图片」，再选微信好友或群。"
      : inWeChat()
        ? "核对后长按下面的图片，选择发送给朋友。"
        : "核对后先保存图片，再从微信发送。") +
    "</p>"
  );
}
