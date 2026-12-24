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
