"use strict";

const TABLES = [
    "shops",
    "shop_members",
    "products",
    "variants",
    "suppliers",
    "customers",
    "purchases",
    "purchase_lines",
    "sales",
    "sale_lines",
    "shipments",
    "shipment_lines",
    "returns",
    "return_lines",
    "inventory_movements",
    "payments",
    "attachments",
    "notification_settings",
    "notification_outbox",
  ],
  SHOP = "demo-shop",
  shoeCategories = ["女鞋", "男鞋"],
  BOX_WOMEN = [36, 37, 38, 39, 40],
  BOX_MEN = [40, 41, 42, 43, 44],
  BOX_MAX = 99,
  BOX_SIZE_MAX = 20,
  uid = () => {
    var _a, _b;
    return (
      ((_b = (_a = globalThis.crypto) == null ? void 0 : _a.randomUUID) == null ? void 0 : _b.call(_a)) ||
      Date.now().toString(36) + Math.random().toString(36).slice(2)
    );
  },
  stamp = () => new Date().toISOString();

const money = (n) => Math.round(Number(n) * 100) / 100;

const PHONE_HINT = "手机号须为 11 位，座机请填写区号；国际号码以 + 开头。";

const PHONE_MAX_DIGITS = 15,
  PHONE_LIMIT_TEXT = "电话号码最多 15 位数字（含国家或地区代码），空格、横线和括号不计。";

const MOBILE_PHONE_MAX = 11,
  MOBILE_PHONE_HINT = "请输入 11 位中国大陆手机号，不带 +86。";

const customerRegionKeys = ["province", "city", "district"],
  customerRegionLabels = { province: "省份", city: "城市", district: "区县" };

const customerWechatKeys = ["wechat_id", "wechat_nickname"];
