"use strict";

function pickingImageFile(img) {
  try {
    const prefix = "data:image/jpeg;base64,";
    if (!img.data.startsWith(prefix) || typeof File !== "function") return null;
    const raw = atob(img.data.slice(prefix.length)),
      bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new File([bytes], img.name, { type: "image/jpeg" });
  } catch (err) {
    return null;
  }
}
