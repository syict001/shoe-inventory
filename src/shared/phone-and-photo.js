"use strict";

async function photoData(f, side = 600, quality = 0.55, limit = 18e4) {
  check(f.size <= 12 * 1024 * 1024 && f.type.startsWith("image/"), "请选择12MB以内的图片");
  let url = URL.createObjectURL(f);
  try {
    const open = (src) =>
      new Promise((ok, no) => {
        const im = new Image();
        im.onload = () => ok(im);
        im.onerror = () => no(Error("不能读取图片，请用JPG或PNG"));
        im.src = src;
      });
    // 个别浏览器打不开临时地址，就把整张图读进来再试一次
    const im = await open(url).catch(
      () =>
        new Promise((ok, no) => {
          const reader = new FileReader();
          reader.onload = () => open(reader.result).then(ok, no);
          reader.onerror = () => no(Error("不能读取图片，请用JPG或PNG"));
          reader.readAsDataURL(f);
        }),
    );
    const draw = (longest, q) => {
      const c = document.createElement("canvas"),
        scale = Math.min(1, longest / Math.max(im.width, im.height));
      ((c.width = Math.max(1, Math.round(im.width * scale))), (c.height = Math.max(1, Math.round(im.height * scale))));
      const ctx = c.getContext("2d");
      ((ctx.fillStyle = "#fff"), ctx.fillRect(0, 0, c.width, c.height), ctx.drawImage(im, 0, 0, c.width, c.height));
      return c.toDataURL("image/jpeg", q);
    };
    let result = draw(side, quality);
    // 苹果和安卓压出来的大小不一样；太大就先降质量、再缩尺寸，直到存得下
    for (const [size, q] of [
      [1, 0.6],
      [0.8, 0.6],
      [0.65, 0.5],
      [0.5, 0.5],
    ]) {
      if (result.length < limit) break;
      result = draw(side * size, quality * q);
    }
    return (check(result.length < limit, "照片太大，请另选照片"), result);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function attachmentPhotos(data, kind, id) {
  return data.attachments.filter(
    (a) =>
      a.business_type === kind &&
      a.business_id === id &&
      (a.photo_ref || (typeof a.photo === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a.photo))),
  );
}

function attachmentPhotoTag(a, className) {
  return (
    '<img class="' +
    className +
    '" alt="' +
    (a.photo_ref ? "正在读取照片…" : "订单照片") +
    '" ' +
    (a.photo_ref ? 'data-photo-ref="' + e(a.photo_ref) + '"' : 'src="' + e(a.photo) + '"') +
    ">"
  );
}

// 弹窗里出现存在云端的照片时，再去下载
function watchCloudPhotos() {
  new MutationObserver(() => {
    for (const img of dlg.querySelectorAll("img[data-photo-ref]")) {
      const id = img.dataset.photoRef;
      delete img.dataset.photoRef;
      V3Cloud.photo(id).then(
        (src) => {
          img.src = src;
          img.alt = interfaceLanguage.translate("订单照片");
        },
        () => (img.alt = interfaceLanguage.translate("照片暂时打不开，请稍后重试")),
      );
    }
  }).observe(dlg, { childList: true, subtree: true });
}

function phoneDialHref(raw) {
  try {
    const number = checkedPhone(raw).replace(/[\s()-]/g, "");
    return number ? "tel:" + number : "";
  } catch (err) {
    return "";
  }
}

function phoneDialAnchor(href) {
  return (
    '<a data-use="common.dial" class="phone-dial-button" data-phone-dial' +
    (href ? ' href="' + e(href) + '"' : ' aria-disabled="true"') +
    ">拨号</a>"
  );
}

function phoneDialDisplay(raw) {
  const href = phoneDialHref(raw),
    value = String(raw || "");
  return value
    ? '<span class="phone-dial-display"><span>' + e(value) + "</span>" + (href ? phoneDialAnchor(href) : "") + "</span>"
    : "";
}

function phoneField(label2, value) {
  return (
    '<div class="phone-dial-field"><div class="phone-dial-input">' +
    field(
      "phone",
      label2,
      "tel",
      'data-phone-limit data-phone-original="' +
        e(value || "") +
        '" inputmode="numeric" autocomplete="tel-national" maxlength="11" placeholder="11 位手机号，不带 +86" value="' +
        e(value || "") +
        '"',
    ) +
    phoneDialAnchor(phoneDialHref(value)) +
    '</div><small class="phone-limit-note" role="status" data-phone-limit-note hidden>' +
    MOBILE_PHONE_HINT +
    "</small></div>"
  );
}

function syncPhoneDial(input) {
  const button = input.closest(".phone-dial-field")?.querySelector("[data-phone-dial]");
  if (!button) return;
  const href = phoneDialHref(input.value);
  if (href) {
    button.setAttribute("href", href);
    button.removeAttribute("aria-disabled");
  } else {
    button.removeAttribute("href");
    button.setAttribute("aria-disabled", "true");
  }
}

function rejectOverlongPhone(ev, input, inserted) {
  if (typeof inserted !== "string" || !ev.cancelable) return;
  const first = input.selectionStart ?? input.value.length,
    last = input.selectionEnd ?? first;
  const next = input.value.slice(0, first) + inserted + input.value.slice(last);
  if (phoneDigits(next) <= MOBILE_PHONE_MAX) return;
  ev.preventDefault();
  const note = input.closest(".phone-dial-field").querySelector("[data-phone-limit-note]");
  note.hidden = false;
}
