"use strict";

async function openTestOrderPaperSettings(host) {
  if (!ownerMode() || !host?.isConnected) return;
  const current = () => ownerMode() && dlg.open && host?.isConnected;
  try {
    const paper = await import("./fixed-paper-settings.js?v=order3");
    if (!current()) return;
    let base = paper.paperTemplate(d.shops[0]?.test_paper_settings, "supplier_order");
    const el = (tag, text) => {
      const node = document.createElement(tag);
      if (text !== undefined) node.textContent = text;
      return node;
    };
    const title = el("h3", "订货单票面设置"),
      notice = el("p", "保存后只用于新订货单；没有设置过时用默认样式。"),
      footerLabel = el("label", "票尾说明（可换行）"),
      footer = el("textarea"),
      issuerLabel = el("label", "印章外圈店名"),
      issuer = el("input"),
      sealLabel = el("label", "印章中间文字"),
      seal = el("input"),
      sample = el("div"),
      save = el("button", "保存订货单模板"),
      status = el("p");
    save.dataset.use = "orderTicket.save";
    const legacyFooter = [SUPPLIER_ORDER_DEFAULT_FOOTER, base.receiptFooter].filter(Boolean).join("\n");
    footer.rows = 3;
    footer.maxLength = paper.paperFooterLimit("supplier_order");
    footer.value = base.footerDefined ? base.receiptFooter : legacyFooter;
    footerLabel.append(footer);
    issuer.maxLength = 18;
    issuer.value = base.sealIssuer || SEAL_ISSUER;
    issuerLabel.append(issuer);
    seal.maxLength = 12;
    seal.value = base.sealText || "订货专用章";
    sealLabel.append(seal);
    status.setAttribute("role", "status");
    title.id = "supplierOrderLayoutTitle";
    const stylesBox = el("section"),
      restore = el("button", "恢复默认样式");
    restore.type = "button";
    restore.dataset.use = "orderTicket.reset";
    restore.className = "secondary";
    const rows = [];
    const orderGroups = [
      ["票头与单号", ["shop", "title", "supplier", "number", "date", "arrival"]],
      ["收货信息", ["recipient", "phone", "address"]],
      ["商品与合计", ["model", "color", "boxes", "size", "pairs", "total", "supplier_note"]],
    ];
    function selector(label, options, value) {
      const input = el("select");
      input.setAttribute("aria-label", label);
      for (const [key, text] of options) {
        const o = el("option", String(text));
        o.value = String(key);
        input.append(o);
      }
      input.value = String(value);
      return input;
    }
    function field(label, input) {
      const w = el("label");
      w.className = "order-style-label";
      w.append(el("span", label), input);
      return w;
    }
    for (const [label, fields] of orderGroups) {
      const section = el("section"),
        heading = el("h3", label),
        card = el("div");
      section.className = "ios-settings-group";
      card.className = "ios-settings-card";
      section.append(heading, card);
      for (const key of fields) {
        const name = paper.supplierStyleFields[key],
          conf = base.styles[key] ?? {};
        const font = selector(name + " 字体", Object.entries(paper.paperFonts), conf.font ?? "original");
        const size = selector(
          name + " 字号",
          paper.paperSizes.map((n) => [n, n || "默认"]),
          conf.size ?? 0,
        );
        const align = selector(name + " 对齐", Object.entries(paper.paperAligns), conf.align ?? "original");
        const ink = selector(name + " 颜色", Object.entries(paper.paperInks), conf.ink ?? "original");
        const row = el("details"),
          summary = el("summary"),
          main = el("span", name),
          state = el("span"),
          arrow = el("span", "›"),
          controls = el("div");
        summary.dataset.use = "orderTicket.item";
        summary.className = "ios-settings-row";
        main.className = "ios-settings-label";
        state.className = "ios-settings-tail";
        arrow.className = "ios-settings-arrow";
        arrow.setAttribute("aria-hidden", "true");
        controls.className = "order-style-fields";
        const showState = () => {
          const value =
            font.value === "original" && size.value === "0" && align.value === "original" && ink.value === "original"
              ? "默认"
              : "已调整";
          if (state.dataset.settingState !== value) {
            state.dataset.settingState = value;
            state.textContent = value;
          }
        };
        showState();
        controls.addEventListener("change", showState);
        controls.append(field("字体", font), field("字号", size), field("颜色", ink), field("对齐", align));
        summary.append(main, state, arrow);
        row.append(summary, controls);
        card.append(row);
        row.addEventListener("toggle", () => {
          if (row.open) for (const other of rows) if (other.row !== row) other.row.open = false;
        });
        rows.push({ key, font, size, align, ink, row, showState });
      }
      stylesBox.append(section);
    }
    const values = () => ({
      receiptFooter: footer.value,
      sealIssuer: issuer.value,
      sealText: seal.value,
      styles: Object.fromEntries(
        rows.map(({ key, font, size, align, ink }) => [
          key,
          { font: font.value, size: Number(size.value), align: align.value, ink: ink.value },
        ]),
      ),
    });
    let saved = JSON.stringify(values());
    const editor = el("section"),
      wordGroup = el("section"),
      wordCard = el("div"),
      actions = el("div"),
      previewGroup = el("section");
    editor.className = "ios-order-editor";
    editor.setAttribute("aria-labelledby", title.id);
    wordGroup.className = "ios-settings-group";
    wordCard.className = "ios-settings-card";
    issuerLabel.className = sealLabel.className = "order-style-label";
    footerLabel.className = "order-style-note";
    wordCard.append(issuerLabel, sealLabel, footerLabel);
    wordGroup.append(el("h3", "章字与票尾"), wordCard);
    notice.className = "meta";
    actions.className = "order-style-actions";
    status.className = "order-style-status";
    save.type = "button";
    actions.append(save, restore);
    previewGroup.className = "ios-settings-group";
    sample.className = "ios-settings-card order-style-preview";
    previewGroup.append(el("h3", "样单预览"), sample);
    editor.append(title, notice, wordGroup, actions, status, stylesBox, previewGroup);
    // 改过又没保存就标出来，关闭、Esc、返回键和刷新网页都会先问（见 app/dialog-guard.js）
    const markChanged = () => editor.toggleAttribute("data-changed", JSON.stringify(values()) !== saved);
    editor.addEventListener("input", markChanged);
    editor.addEventListener("change", markChanged);
    host.replaceChildren(editor);
    let draw = 0;
    const refresh = async () => {
      const revision = ++draw,
        order = purchaseDrafts(d)[0];
      if (!order) {
        sample.textContent = "暂无订货单可预览，可先在订货页看开单预览。";
        return;
      }
      try {
        const chosen = paper.updatePaperTemplate(
          d.shops[0]?.test_paper_settings,
          "supplier_order",
          base.version,
          values(),
        );
        const version = paper.paperTemplate(chosen, "supplier_order").version;
        const pages = await renderStampedSupplierOrderPaper(
          { ...order, paper_snapshot: paper.freezePaperAppearance(chosen, "supplier_order", version) },
          true,
        );
        if (!current() || revision !== draw) return;
        sample.replaceChildren(
          ...pages.map((page, i) => {
            const img = el("img"),
              wrap = el("div");
            img.className = "picking-image";
            img.src = page.data;
            img.alt = "订货单样式预览 第" + (i + 1) + "页";
            wrap.style.position = "relative";
            img.style.display = "block";
            img.style.width = "100%";
            wrap.append(img);
            if (page.sealHit) {
              const hit = el("button");
              hit.type = "button";
              hit.dataset.use = "orderTicket.seal";
              hit.setAttribute("aria-label", "编辑预览章字");
              hit.style.cssText =
                "position:absolute;min-height:0;padding:0;background:transparent;left:" +
                page.sealHit.left * 100 +
                "%;top:" +
                page.sealHit.top * 100 +
                "%;width:" +
                page.sealHit.width * 100 +
                "%;height:" +
                page.sealHit.height * 100 +
                "%;";
              hit.onclick = () => {
                seal.focus();
                seal.select();
              };
              hit.ondblclick = hit.onclick;
              wrap.append(hit);
            }
            return wrap;
          }),
        );
      } catch (error) {
        if (current() && revision === draw) showMessage(status, error.message);
      }
    };
    footer.onchange = issuer.onchange = seal.onchange = stylesBox.onchange = () => void refresh();
    restore.onclick = () => {
      for (const r of rows) {
        r.font.value = r.align.value = r.ink.value = "original";
        r.size.value = "0";
        r.showState();
      }
      markChanged();
      showMessage(status, "已恢复默认预览，点保存才生效。");
      void refresh();
    };
    save.onclick = async () => {
      if (save.disabled || !current()) return;
      save.disabled = true;
      try {
        if (syncPending)
          try {
            await syncPending;
          } catch {}
        if (!current()) return;
        const fixed = values();
        let failure = "";
        const ok = await act(
          () => {
            const shop = d.shops[0];
            check(shop, "账套未初始化。");
            shop.test_paper_settings = paper.updatePaperTemplate(
              shop.test_paper_settings,
              "supplier_order",
              base.version,
              fixed,
            );
          },
          (message) => {
            failure = message;
          },
          () => {},
          false,
        );
        if (!ok) throw Error(failure || "订货单模板未保存。");
        saved = JSON.stringify(fixed);
        markChanged(); // 保存途中又改的，仍算没保存
        base = paper.paperTemplate(d.shops[0]?.test_paper_settings, "supplier_order");
        showMessage(status, "已保存；已签发的订货单不变。");
        void refresh();
      } catch (error) {
        if (current()) showMessage(status, error.message);
      } finally {
        save.disabled = false;
      }
    };
    void refresh();
  } catch (error) {
    if (current()) host.textContent = error.message || "订货单设置暂时无法打开。";
  }
}
