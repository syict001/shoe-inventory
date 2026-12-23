"use strict";

function renderPickingImages(text, number) {
  const bodyFont = '36px system-ui,"PingFang SC","Microsoft YaHei",sans-serif',
    sample = document.createElement("canvas").getContext("2d");
  if (!sample) throw Error("canvas unavailable");
  sample.font = bodyFont;
  const lines = String(text).split(`
`),
    heading = lines.shift() || "【仓库配货单】",
    extra = [];
  for (const line of lines) {
    let row = "";
    for (const ch of line)
      if (
        (row && sample.measureText(row + ch).width > 880 - 2 * 44 ? (extra.push(row), (row = ch)) : (row += ch),
        extra.length > 45 * 18)
      )
        throw Error("slip too long");
    if ((extra.push(row), extra.length > 45 * 18)) throw Error("slip too long");
  }
  const pages = Math.max(1, Math.ceil(extra.length / 45)),
    safeNumber =
      String(number)
        .replace(/[^A-Za-z0-9-]/g, "")
        .slice(0, 40) || "order";
  return Array.from({ length: pages }, (_, i) => {
    const rows = extra.slice(i * 45, (i + 1) * 45),
      canvas = document.createElement("canvas");
    ((canvas.width = 880), (canvas.height = 198 + Math.max(rows.length, 1) * 51));
    const g = canvas.getContext("2d");
    if (!g) throw Error("canvas unavailable");
    ((g.fillStyle = "#fff"),
      g.fillRect(0, 0, 880, canvas.height),
      (g.fillStyle = "#183b2a"),
      (g.font = 'bold 52px system-ui,"PingFang SC","Microsoft YaHei",sans-serif'),
      g.fillText(heading, 44, 76),
      (g.fillStyle = "#396b52"),
      g.fillRect(44, 106, 880 - 44 * 2, 3),
      (g.font = bodyFont),
      (g.fillStyle = "#14281f"),
      rows.forEach((line, idx) => g.fillText(line, 44, 160 + idx * 51)),
      pages > 1 && ((g.font = "29px system-ui,sans-serif"), g.fillText(i + 1 + " / " + pages, 44, canvas.height - 26)));
    const data = canvas.toDataURL("image/jpeg", 0.9);
    if (!data.startsWith("data:image/jpeg;base64,")) throw Error("canvas unavailable");
    return { data, name: "picking-" + safeNumber + (pages > 1 ? "-" + (i + 1) : "") + ".jpg" };
  });
}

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
