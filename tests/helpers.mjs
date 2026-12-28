// 把 src/ 里的业务规则装进一个没有页面的环境，供测试调用。
import fs from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const src = fileURLToPath(new URL("../src/", import.meta.url));
const { functions } = JSON.parse(fs.readFileSync(src + "modules.json", "utf8"));
const names = ["shared/compat", ...functions.filter((m) => m.startsWith("domain/")), "pages/payments", "domain/constants", "domain/money"];
const context = vm.createContext({ console, crypto, Intl, structuredClone, setTimeout });
vm.runInContext("var window=globalThis;", context);
for (const m of names) vm.runInContext(fs.readFileSync(`${src}${m}.js`, "utf8"), context, { filename: m });
vm.runInContext(`
  const ff=n=>String(n/100);
  const CASH_DATE_FORMAT=/^\\d{4}-\\d{2}-\\d{2}$/;
  const BUSINESS_TIMEZONE="Asia/Shanghai";
  const businessDateFormat=new Intl.DateTimeFormat("sv-SE",{timeZone:BUSINESS_TIMEZONE,year:"numeric",month:"2-digit",day:"2-digit"});
`, context);
const wanted = ["empty","purchase","sale","notifyWarehouse","ship","cancelSale","cancelSaleWithConfirmedRefundDate","requestReturn","decide","withdrawPendingReturn","inventory","lots","adjustStockLot","recordCustomerReceipt","recordConfirmedReturnRefund","recordFinancePayment","voidCustomerReceipt","voidSupplierPayment","voidPurchase","addReturnDifference","voidReturnDifference","expectedReturnRefund","returnRefundInfo","readFinanceBalances","editPendingReturn","returnDraftToken","addOpeningStock","addOpeningDebt","voidOpening","lockOpening","unlockOpening","openingSummary","buildMonthlyStatement","buildCustomerStatement","saveLogistics","acceptMallOrder","mallCustomerMatch","mallStockRows","mallProgress","logisticsDefaults","logisticsProblems","missingDelivery","deliveryPlace","buildWarehouseView","fdate","isCashDate","addCents","reopenPendingSale","pendingSaleReopenChoiceKey","lotSupplierLookup","pendingSaleEditVersion","financeBook","financePeriod","expandPurchaseBoxes","boxBalances","closeMonth","reopenMonth","checkClosedMonths","cents","purchaseSupplierGuard","planCustomerReceipt","recordCustomerReceiptAuto","saveParty","SHOP"];
export const app = vm.runInContext(`({${wanted.join(",")}})`, context);

export const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
export const token = (n) => `test-token-${String(n).padStart(12, "0")}`;
export const stock = (d) => app.inventory(d).reduce((n, v) => ({ physical: n.physical + v.physical, reserved: n.reserved + v.reserved, available: n.available + v.available }), { physical: 0, reserved: 0, available: 0 });

export function shop() {
  const d = app.empty();
  d.shops.push({ id: app.SHOP, name: "测试档口", environment: "production" });
  app.purchase(d, { supplier: "供货商", lines: [{ sku: "A1", name: "短靴", brand: "", color: "黑色", category: "女鞋", size: "37", qty: 10, cost: 50 }], paid: 0 });
  return d;
}
export const sell = (d, qty, price, paid = 0) => {
  app.sale(d, { customer: "客户", lines: [{ variant_id: d.variants[0].id, qty, price }], paid, delivery: { recipient: "收货人", phone: "13800138000", delivery_address: "测试地址1号" } });
  return d.sales.at(-1).id;
};
export const shipped = (d, qty, price) => { const id = sell(d, qty, price); app.notifyWarehouse(d, id); app.ship(d, id); return id; };
export const balance = (d, id) => app.financeBook(d).orders.find((o) => o.kind === "sale" && o.id === id).balance;

