"use strict";

watchDialogEdits(); // 要排在下面这些关闭动作的前面

// 只是看看的窗口（原单、详情、收款记录等，标了 data-view-only），点其他地方就关，等于点「关闭」。
// 要填写或确认的窗口没有这个标记，免得误触丢内容。
{
  let from = null; // 手指按下的位置也要在外面，拖动选字或滚动后松手不算
  const outside = (ev) => {
    if (!dlg.querySelector("[data-view-only]")) return false;
    const box = dlg.getBoundingClientRect();
    if (ev.clientX < box.left || ev.clientX > box.right || ev.clientY < box.top || ev.clientY > box.bottom) return true;
    // 原单：单子旁边的空白也算外面，单子本身和按钮不算
    return (
      !!dlg.querySelector("#saleReceipt") && !ev.target.closest("#saleReceipt,button,a,input,select,textarea,label")
    );
  };
  dlg.addEventListener("pointerdown", (ev) => {
    from = outside(ev) ? [ev.clientX, ev.clientY] : null;
  });
  dlg.addEventListener("click", (ev) => {
    const start = from;
    from = null;
    if (!start || ev.detail > 1 || !outside(ev) || Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) > 10)
      return;
    if ([...dlg.querySelectorAll("input,textarea")].some((x) => x.type !== "hidden" && x.value)) return; // 正在填写
    dlg.querySelector('[data-action="close"]')?.click();
  });
}

dlg.addEventListener("close", () => document.documentElement.removeAttribute("data-print-pdf"));

(dlg.addEventListener("cancel", (ev) => {
  saving && ev.preventDefault();
}),
  document.addEventListener("click", async (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.go) {
      if (b.closest("#nav") && b.dataset.go === screen) return;
      if (b.dataset.go === "ship" && !saving) shipFilterKey = "all";
      route(b.dataset.go);
      return;
    }
    const a = b.dataset.action;
    if (!a || ["add", "remove", "add-box", "box-pick"].includes(a)) return;
    if (mode === "warehouse" && a === "wh-shipment-history") {
      if (!saving) {
        shipFilterKey = "已发货";
        route("ship");
      }
      return;
    }
    if (
      mode === "warehouse" &&
      !["close", "back", "home-stock", "ship-pending", "stock-boxes", "stock-sizes"].includes(a)
    ) {
      if (a.startsWith("wh-stock:")) warehouseStockDetail(a.slice(9));
      else if (a.startsWith("wh-pick:")) warehousePickDetail(a.slice(8));
      else if (a.startsWith("wh-ship:")) await warehouseShip(a.slice(8), b);
      return;
    }
    if (a === "back") {
      appBack();
      return;
    }
    if (a === "close") {
      if (saving) {
        appAlert("正在保存，请稍候再返回。", "note");
        return;
      }
      if (returnToManagement()) return;
      dlg.close();
      return;
    }
    if (a === "home-stock") {
      if (!saving) stockQuery = emptyStockQuery();
      route("stock");
      return;
    }
    if (a === "return-review") {
      route("return", false, "review");
      return;
    }
    if (a === "ship-pending") {
      if (!saving) shipFilterKey = "pending";
      route("ship");
      return;
    }
    if (a === "stock-boxes") {
      route("stockboxes");
      return;
    }
    if (a === "stock-sizes") {
      route("stock");
      return;
    }
    if (a === "login-password") {
      openPasswordChange();
      return;
    }
    if (a === "enable-cloud") {
      openEnableCloud();
      return;
    }
    if (a.startsWith("wh-resolve:")) {
      await resolveWarehouseProblem(a.slice(11));
      return;
    }
    if (a === "backup") {
      try {
        const { revision, rest, absent } = await downloadEncryptedBackup();
        if (rest.length) openPhotoBackup(revision, rest, absent);
        else if (absent) appAlert(backupLacksPhotos(absent), "error");
        else appAlert("已请求下载加密备份，账目和照片都在里面。请妥善保管原加密密码。", "ok");
      } catch (err) {
        appAlert(err.message);
      }
      return;
    }
    if (a === "finance") {
      route("finance");
      return;
    }
    if (a === "return-new") {
      newReturnDialog();
      return;
    }
    if (a === "visit-private") {
      V3Visit.open();
      return;
    }
    if (a === "customers" || a === "suppliers") {
      route(a);
      if (dlg.open && screen === a && !saving) dlg.close();
      return;
    }
    if (a.startsWith("records")) {
      ((filter = a.split("-")[1] || "all"), route("records"));
      return;
    }
    const [t, x, y] = a.split(":");
    if (t === "mall" || t.startsWith("mall-")) {
      mallAction(t, x, b);
      return;
    }
    if (t === "logistics") {
      openLogistics(x);
      return;
    }
    if (t === "cancel-sale") {
      cancelSaleDialog(x);
      return;
    }
    if (t === "supplier-work-draft") {
      if (saving) return;
      const draft = supplierWorkDrafts(d).find((row) => row.id === x);
      if (!draft) {
        appAlert("草稿不存在，请刷新。");
        return;
      }
      const proceed = () => {
        entry(true, null, draft);
        window.scrollTo(0, 0);
      };
      if (!offerSupplierWorkDraftBeforeLeave(proceed)) proceed();
      return;
    }
    if (t === "supplier-receiving-settings") {
      openSupplierReceivingSettings();
      return;
    }
    if (t === "saved-supplier-order") {
      openSavedSupplierOrder(x);
      return;
    }
    if (t === "delete-pending-purchase") {
      deletePendingPurchase(x);
      return;
    }
    if (t === "purchase-list") {
      if (saving || !mayLeaveDraft()) return;
      draftTouched = false;
      entry(true);
      window.scrollTo(0, 0);
      return;
    }
    if (t === "pending-purchase") {
      if (saving || !mayLeaveDraft()) return;
      const pending = purchaseDrafts(d).find((r) => r.id === x);
      if (pending) {
        draftTouched = false;
        entry(true, pending);
        window.scrollTo(0, 0);
      }
      return;
    }
    if (t === "supplier-payments") {
      showSupplierPaymentHistory(x);
      return;
    }
    if (t === "void-purchase") {
      openVoidPurchase(x);
      return;
    }
    if (t === "edit-purchase-note") {
      editPurchaseCorrection(x);
      return;
    }
    if (t === "adjust-stock-lot") {
      openStockAdjustment(x);
      return;
    }
    if (t === "shoe-category") {
      editShoeCategory(x);
      return;
    }
    if (t === "related-docs") {
      showRelatedDocumentRows(x, y);
      return;
    }
    if (t === "detail") {
      b.closest("#records") ? showRecordOverview(x, y) : showDetail(x, y);
      return;
    }
    if (t === "receipt") {
      showBusinessReceipt(x, y);
      return;
    }
    if (t === "receipt-print" || t === "receipt-pdf") {
      // 同一张单两种出法：小票黑白不带章，PDF 保留红章；样式见 13-ticket-print.css
      document.documentElement.toggleAttribute("data-print-pdf", t === "receipt-pdf");
      window.print();
      return;
    }
    if (t === "partynew") {
      partyEditor(x);
      return;
    }
    if (t === "customer-transactions") {
      openCustomerOrderHistory("", { customerId: x });
      return;
    }
    if (t === "partyview") {
      partyDetail(x, y);
      return;
    }
    if (t === "partyedit") {
      partyEditor(x, y);
      return;
    }
    if (t === "customer-state") {
      customerStateDialog(x, y);
      return;
    }
    if (t === "supplier-state") {
      supplierStateDialog(x, y);
      return;
    }
    if (t === "customer") {
      partyEditor("customers", x);
      return;
    }
    if (t === "edit-sale") {
      pendingSaleEditor(x);
      return;
    }
    if (t === "address") {
      appAlert("请在客户管理修改常用地址；已开单地址不会改变。如需更正，请取消后重新开单。", "note");
      return;
    }
    if (t === "notify") {
      if (!get(d, "sales", x).delivery_address) {
        appAlert("这张单没有收货地址。请在客户管理补好地址，再取消并重新开单。");
        return;
      }
      warehouseReminder(x);
      return;
    }
    if (t === "ship") {
      confirmShipment(x);
      return;
    }
    if (t === "return-edit") {
      newReturnDialog(x);
      return;
    }
    if (t === "return-withdraw") {
      if (
        appConfirm(
          returnActionLabel(
            "撤回这张退货单？记录会保留，释放可退数量和退款额度，不改变库存或实际退款。",
            "Withdraw this return? The record will be kept. Return quantity and planned refund allowance will be released; stock and cash will not change.",
            "この返品を取り消しますか？履歴は残ります。返品可能数と返金可能額は戻り、在庫や実際の返金は変わりません。",
          ),
        )
      )
        await act(
          () => withdrawPendingReturn(d, x),
          null,
          () => {
            if (dlg.open) showDetail("return", x);
          },
        );
      return;
    }
    if (t === "return-keep") {
      returnDifferenceDialog(x);
      return;
    }
    if (t === "return-unkeep") {
      openOpeningReason(
        "撤销退货差额",
        "撤销原因",
        (reason) => voidReturnDifference(d, x, reason),
        () => showDetail("return", x),
      );
      return;
    }
    if (t === "refund") {
      refundDialog(x);
      return;
    }
    if (
      (t === "approve" && appConfirm("确认收到鞋？会回补折价库存，不会登记退款。") && act(() => decide(d, x, !0)),
      t === "reject" && appConfirm("确认拒绝？") && act(() => decide(d, x, !1)),
      t === "wechat")
    ) {
      warehouseReminder(x);
      return;
    }
    if (t === "shipment-no-copy") {
      copyShipmentNumber(x, b);
      return;
    }
  }));

if (typeof window.__bailingSplitState === "undefined") authGate();
