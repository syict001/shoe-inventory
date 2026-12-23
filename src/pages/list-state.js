"use strict";

let matrixFacetLedger = null,
  matrixFacetIndex = new Map();

const matrixField = (row, name) => row.querySelector("[name=" + name + "]");

const matrixScope = (row) =>
  ["sale_model", "supplier_id", "sale_color", "condition"].map((n) => matrixField(row, n).value);

const matrixOption = (el, value) => {
  if (value && ![...el.options].some((x) => x.value === value)) el.add(new Option(value, value));
  el.value = value;
};

let customerListFilter = "all";

let supplierListFilter = "all";

const customerStarOrderSteps = [3, 10, 25, 50],
  customerStarAmountSteps = [100000, 500000, 1500000, 5000000];

const partyPageState = { customers: 0, suppliers: 0 };

const WAREHOUSE_PICKING_STAMP = "出库专用章";

const WAREHOUSE_PICKING_FONT = 'system-ui,"PingFang SC","Microsoft YaHei",sans-serif';

let returnView = "pending",
  returnPageNo = 1;

let filter = "all";

const recordDateKey = beijingDateKey;
