"use strict";

// 店主端：把要发的单同步给库房，并把库房已发货的单记入正式账。
async function warehouseDeskTick() {
  if (mode !== "cloud" || saving || syncing || cloudBlocked || warehouseDesk.busy || document.hidden || loginLocked())
    return;
  const version = V3Cloud.ledgerVersion();
  if (version === warehouseDesk.version && Date.now() - warehouseDesk.checkedAt < 15000) return;
  warehouseDesk.busy = true;
  try {
    let state = await V3Cloud.warehouse("poll", {});
    if (mode !== "cloud") return;
    warehouseDesk.enabled = state.enabled;
    // 只有开了库房账号才会同步；同步的内容不加密
    if (state.enabled && state.ledger_rev < version && !saving && V3Cloud.ledgerVersion() === version) {
      const view = buildWarehouseView(
        d,
        Date.now(),
        state.shipped.map((x) => x.sale_id),
      );
      state = await V3Cloud.warehouse("publish", { p_ledger: version, p_orders: view.orders, p_stock: view.stock });
      if (mode !== "cloud") return;
    }
    warehouseDesk.version = version;
    warehouseDesk.checkedAt = Date.now();
    if (state.enabled && state.ledger_rev >= version) warehouseDesk.syncedAt = Date.now();
    setWarehouseError("");
    await bookWarehouseShipments(state.shipped);
  } catch (err) {
    warehouseDesk.checkedAt = Date.now(); // 下次自动重试，不打断店主操作
    if (mode === "cloud" && warehouseDesk.enabled) setWarehouseError(err?.message || "连接异常");
  } finally {
    warehouseDesk.busy = false;
  }
}

function setWarehouseError(message) {
  warehouseDesk.error = message;
  paintWarehouseSync();
}

// 首页和发货页上的一行状态：库房有没有收到最新的单
function warehouseSyncLine() {
  return mode === "cloud" ? '<p class="meta" id="warehouseSync" role="status" hidden></p>' : "";
}

function paintWarehouseSync() {
  const line = document.getElementById("warehouseSync");
  if (!line) return;
  line.hidden = !warehouseDesk.enabled;
  const time = warehouseDesk.syncedAt ? beijingClock(warehouseDesk.syncedAt).toISOString().slice(11, 16) : "",
    text = warehouseDesk.error
      ? interfaceLanguage.translate("库房还没收到最新的单，正在自动重试。") +
        " " +
        interfaceLanguage.translate(warehouseDesk.error)
      : time
        ? interfaceLanguage.translate("库房已收到最新的单") + " · " + time
        : interfaceLanguage.translate("正在同步给库房…");
  if (line.textContent !== text) line.textContent = text;
  line.classList.toggle("notice", !!warehouseDesk.error);
}

async function bookWarehouseShipments(shipped) {
  const problems = [];
  let booked = 0;
  for (const row of shipped) {
    const sale = d.sales.find((s) => s.id === row.sale_id);
    if (sale?.status === "已发货") continue;
    if (!sale || sale.status !== "待发货") {
      problems.push({ id: row.sale_id, number: row.number, reason: "账里已取消，但库房已经发货" });
      continue;
    }
    if (isEditing() || saving || syncing || mode !== "cloud") {
      warehouseDesk.version = 0; // 店主正在填单，稍后再入账
      break;
    }
    let reason = "";
    usage.forget(); // 自动入账，不算在哪个按钮头上
    const done = await act(
      () => ship(d, row.sale_id, row.shipped_at),
      (message) => (reason = message),
      () => {},
      false,
    );
    if (done) booked++;
    else if (done === undefined && reason) problems.push({ id: row.sale_id, number: row.number, reason, keep: true });
    else break;
  }
  if (mode !== "cloud") return;
  const changed = JSON.stringify(problems) !== JSON.stringify(warehouseDesk.problems);
  warehouseDesk.problems = problems;
  if (booked) {
    warehouseDesk.version = 0;
    showCloudStatus("库房已发货 " + booked + " 单，已入账");
  }
  if ((booked || changed) && !isEditing()) refreshView();
}

function warehouseProblemNotice() {
  if (mode !== "cloud" || !warehouseDesk.problems.length) return "";
  return (
    '<div class="notice" id="warehouseProblems" role="alert"><b>库房发货需要核对</b>' +
    warehouseDesk.problems
      .map(
        (p) =>
          "<p>" +
          e(p.number + "：" + p.reason) +
          (p.keep ? "" : " " + btn("home.warehouseResolved", "已核对", "wh-resolve:" + p.id, "secondary")) +
          "</p>",
      )
      .join("") +
    "</div>"
  );
}

async function resolveWarehouseProblem(id) {
  if (!appConfirm("请先联系库房确认货物已追回或另行处理。确定已经核对？")) return;
  try {
    await V3Cloud.warehouse("resolve", { p_sale: id });
    usage.done(usage.claim());
    warehouseDesk.problems = warehouseDesk.problems.filter((p) => p.id !== id);
    refreshView();
  } catch (err) {
    appAlert(err.message || "暂时无法保存，请重试。");
  }
}

function openWarehouseAccounts() {
  if (mode !== "cloud" || saving) return;
  dlg.innerHTML =
    '<div class="row"><h2>库房账号</h2>' +
    btn("warehouseAccounts.close", "关闭", "close") +
    '</div><p class="notice">开通后，待发货单的收货人、电话、地址，还有库存双数、入库批次和箱号会<b>不加密</b>保存在服务器，供库房查看。价格、客户名不会给库房。停用全部库房账号后，待发货资料会从服务器删除。</p><label style="display:flex;align-items:center;gap:8px;min-height:44px"><input data-use="warehouseAccounts.supplierSwitch" type="checkbox" id="warehouseSupplierSwitch" style="width:20px;min-height:20px;flex:none;margin:0"' +
    (warehouseSeesSupplier(d) ? " checked" : "") +
    '>库房能看到供货商</label><p class="meta" id="warehouseSupplierNote">打开后，库房可以按供货商配货、筛选和查库存，供货商名称会不加密保存。关掉后，已经给出去的也会清掉。</p><div id="warehouseAccounts"></div>';
  const supplierSwitch = dlg.querySelector("#warehouseSupplierSwitch");
  supplierSwitch.onchange = async () => {
    supplierSwitch.disabled = true;
    const saved = await act(
      () => setWarehouseSeesSupplier(d, supplierSwitch.checked),
      null,
      () => {},
    );
    if (saved) warehouseDesk.version = 0;
    else appAlert("没有保存，请稍后再试。");
    if (!supplierSwitch.isConnected) return;
    supplierSwitch.checked = warehouseSeesSupplier(d);
    supplierSwitch.disabled = false;
  };
  mountWarehouseAccounts(dlg.querySelector("#warehouseAccounts"), {
    call: async (action, fields) => {
      const result = await V3Cloud.warehouseAccounts(action, fields);
      if (action !== "list") warehouseDesk.version = 0;
      return result;
    },
  });
  dlg.open || dlg.showModal();
}
