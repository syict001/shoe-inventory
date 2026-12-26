"use strict";
// data/usage-buttons
// 全部按钮的固定编号。格式：画面.动作|名称；名称后面带 * 的是保存类按钮，另外统计保存成功次数。
// 编号用过以后不要改，也不要给别的按钮用。改按钮文字时只改这里的名称。
// 按钮不要了：把这一行移到 USAGE_RETIRED，历史次数还能看到。
// 每个按钮都必须有编号，tests/usage.test.mjs 会检查。客户商城目前搁置，不统计。
const USAGE_SCREENS = {
  nav: "导航栏",
  home: "首页",
  purchase: "进货",
  order: "订货单",
  sale: "销售开单",
  saleEdit: "编辑销售单",
  ship: "发货",
  stock: "库存",
  return: "退货",
  finance: "对账",
  debts: "欠款与货款",
  statement: "客户对账",
  monthly: "按月对账",
  profit: "毛利",
  payment: "收付款",
  records: "业务记录",
  detail: "业务详情",
  related: "关联单据",
  receipt: "单据预览",
  transactions: "客户交易记录",
  purchaseFix: "更正进货单",
  logistics: "物流登记",
  picking: "配货单",
  parties: "客户与供货商",
  opening: "期初账",
  manage: "管理",
  receiving: "收货人管理",
  warehouseAccounts: "库房账号",
  tickets: "账票管理",
  orderTicket: "订货单模板",
  saleTicket: "销售单模板",
  appearance: "颜色和字号",
  backup: "备份与历史版本",
  usage: "使用情况统计",
  visits: "访问一览",
  issues: "问题一览",
  warehouse: "库房",
  login: "登录与注册",
  relogin: "重新登录",
  password: "更改登录密码",
  passkey: "通行密钥",
  enableCloud: "启用云端保存",
  common: "通用",
};

const USAGE_LIST = `
nav.preferences|管理（偏好设置）
nav.exit|退出
nav.back|返回
nav.manage|管理
nav.home|首页
nav.purchase|进货
nav.sale|销售
nav.ship|发货
nav.stock|库存
nav.return|退货
nav.finance|对账
nav.records|业务记录
home.warehouseResolved|已核对库房问题*
home.visits|访问一览
home.ship|库房发货
home.stock|库存查询
home.backup|加密备份
home.password|更改登录密码
home.enableCloud|启用云端保存
home.customers|客户管理
home.suppliers|供货商管理
home.moreOrders|更多待发货
home.order|打开待发货订单
home.tile-home-stock|可用库存
home.tile-ship-pending|待发货
home.tile-return-review|待审核退货
purchase.removeCarton|移除整箱
purchase.cartonWomen|整箱选女鞋
purchase.cartonMen|整箱选男鞋
purchase.carton20|整箱 20 双
purchase.carton30|整箱 30 双
purchase.cartonLess|减少一箱
purchase.cartonMore|增加一箱
purchase.cartonPriceCancel|每箱金额取消
purchase.cartonPriceConfirm|每箱金额确定
purchase.cartonSizeOpen|添加鞋码
purchase.cartonSizeConfirm|确认添加鞋码
purchase.payNone|未付款
purchase.payPartial|部分付款
purchase.payFull|已付清
purchase.order|订货
purchase.addCarton|添加整箱
purchase.addPairs|添加散双
purchase.saveDraft|保存草稿*
purchase.supplierHistoryClose|供货商交易记录关闭
purchase.supplierHistoryDetail|进货详情
purchase.supplierHistoryPrev|上一页
purchase.supplierHistoryNext|下一页
purchase.priceStep|进价加减
purchase.priceClear|清空进价
purchase.pricePrevious|沿用上次进价
purchase.removeLine|移除一行
purchase.previewClose|返回修改
purchase.savePending|保存订货单或待入库单*
purchase.confirm|确认入库*
purchase.supplierHistory|供货商交易记录
purchase.supplierOther|其他供货商
purchase.modeOrder|先订货
purchase.modeDirect|货已到，直接入库
purchase.camera|拍照
purchase.album|相册选照片
purchase.cartonPrice|输入每箱金额
purchase.moreInfo|展开更多信息
purchase.supplierChoice|选择供货商
purchase.suppliers|供货商管理
purchase.history|历史记录
purchase.addLine|添加一行
purchase.preview|预览进货
order.drafts|展开订货草稿
order.draftContinue|继续填写草稿
order.leaveSave|离开时保存草稿*
order.leaveContinue|离开时继续填写
order.leaveDiscard|不保存离开
order.imageClose|订货图片关闭
order.imageShare|分享订货图片
order.back|返回列表
order.receive|到货入库
order.image|订货图片
order.delete|删除待入库单*
order.imageSave|保存订货图片
sale.collectFull|已收齐
sale.collectPartial|只收一部分
sale.collectNone|还没收
sale.partyToggle|展开客户列表
sale.customerHistory|历史订单
sale.finderClose|客户查找关闭
sale.finderRegionOpen|展开地区筛选
sale.finderChoose|选择客户
sale.finderMore|显示更多客户
sale.finderNew|使用新客户
sale.finderRegion|选择地区
sale.confirmBack|返回修改
sale.confirm|确认开单*
sale.option|选择颜色等选项
sale.size|选择尺码
sale.categoryAll|鞋类全部
sale.categoryMen|鞋类男鞋
sale.categoryWomen|鞋类女鞋
sale.repeat|同款
sale.clearLine|清除一行
sale.removeLine|移除一行
sale.skuPicker|选择进货型号
sale.intake|入库明细
sale.priceHelp|展开价格参考
sale.contact|展开收货资料
sale.supplierOther|选择其他供货商
sale.intakeReserved|展开待发货锁定
sale.intakeLot|展开本批库存
sale.intakePhoto|展开附件照片
sale.intakeOrder|展开入库单
sale.intakeClose|入库明细关闭
sale.sizePrices|个别尺码不同价格
sale.priceHistory|展开历史价格
sale.camera|拍照
sale.album|相册选照片
sale.moreInfo|展开更多信息
sale.sizeSummary|修改尺码双数
sale.supplierChoice|选择供货商
sale.customers|客户管理
sale.history|历史记录
sale.addLine|添加一行
sale.preview|预览开单
saleEdit.remove|移除商品
saleEdit.close|关闭
saleEdit.add|添加商品
saleEdit.save|保存修改*
ship.confirmClose|确认发货窗口关闭
ship.confirmSubmit|确认窗口确认发货*
ship.ship|确认发货
ship.wechat|发送配货单
ship.notify|通知库房
ship.address|修改或填写地址
ship.logistics|物流登记
ship.more|展开更多操作
ship.detail|详情
ship.records|发货记录
ship.logisticsNew|顶部物流登记
ship.prev|上一页
ship.next|下一页
stock.boxPurchase|箱子的采购详情
stock.categoryCancel|标记鞋类取消
stock.categorySave|标记鞋类保存*
stock.clear|清除筛选
stock.byBox|按箱看
stock.filter|展开筛选条件
stock.bySize|按尺码看
stock.boxPrev|按箱上一页
stock.boxNext|按箱下一页
stock.incoming|展开在途待入库
stock.sizeDetail|尺码详情
stock.modelClose|库存详情关闭
stock.modelDetail|库存详情
stock.prev|上一页
stock.next|下一页
stock.hideZero|隐藏零库存
return.edit|编辑
return.withdraw|撤回*
return.keep|登记退货差额
return.unkeep|撤销退货差额*
return.keepClose|退货差额窗口关闭
return.keepSubmit|退货差额保存*
return.detail|详情
return.approve|确认收到鞋*
return.reject|拒绝*
return.refund|登记已退款
return.keepRest|剩下的不退了
return.new|新增退货
return.prev|上一页
return.next|下一页
return.formClose|退货窗口关闭
return.save|保存退货*
return.filter-pending|筛选：待处理
return.filter-review|筛选：待审核
return.filter-all|筛选：全部
return.filter-done|筛选：已结束
finance.document|查看单据
finance.party|展开往来单位
finance.undated|展开日期待核
finance.flowFilter|收支筛选
finance.when-pick|自选日期
finance.prevDay|前一天
finance.nextDay|后一天
finance.tab-unconfirmed|退款待核
finance.tab-receivables|客户欠款
finance.tab-payables|待付货款
finance.tab-refunds|待退款
finance.tab-flows|收付流水
finance.tab-profit|毛利
finance.tab-customers|客户对账
finance.tab-monthly|按月对账
finance.when-today|日期：今天
finance.when-yesterday|日期：昨天
finance.when-before|日期：前天
finance.when-month|日期：本月
finance.when-lastMonth|日期：上月
debts.document|查看单据
debts.history|收付款记录
debts.party|展开往来单位
debts.record|登记收付款
debts.direction|切换升降序
debts.prev|上一页
debts.next|下一页
debts.filter|欠款筛选
statement.prevDay|前一天
statement.nextDay|后一天
statement.search|搜索
statement.customer|打开客户对账
statement.idle|展开当日无往来客户
statement.back|返回全部客户
statement.refund|登记退款
statement.approveReturn|确认收到鞋*
statement.day|打开某一天
statement.more|显示更多
statement.share|分享对账单
statement.receipt|登记收款
statement.pickClose|选择收款单关闭
statement.pickReceipt|选择收款单
statement.imageClose|对账图片关闭
statement.imageShare|分享对账图片
statement.imageSave|保存对账图片
monthly.party|展开往来单位
monthly.document|查看单据
monthly.unconfirmed|查看待核
monthly.pending|展开待核资料
monthly.side|切换客户或供货商
monthly.lock|锁定月份
monthly.unlock|解锁月份
monthly.lockClose|月份锁定窗口关闭
monthly.lockSubmit|确认锁定或解锁*
profit.direction|切换升降序
profit.sort|按列排序
profit.item|打开商品毛利
profit.more|显示更多
profit.back|返回全部商品
profit.document|查看单据
payment.cancelSaleClose|取消订单窗口关闭
payment.cancelSaleSubmit|确认取消销售单*
payment.refundClose|退款窗口关闭
payment.refundSubmit|确认已退款*
payment.receiptClose|收款窗口关闭
payment.receiptSubmit|确认到账并登记*
payment.payableClose|付款窗口关闭
payment.payableSubmit|确认付款并登记*
payment.receiptHistoryClose|收款记录关闭
payment.receiptVoid|撤销收款误记
payment.receiptVoidClose|撤销收款窗口关闭
payment.receiptVoidSubmit|确认撤销收款误记*
payment.payableHistoryClose|付款记录关闭
payment.payableVoid|撤销付款误记
payment.payableVoidClose|撤销付款窗口关闭
payment.payableVoidSubmit|确认撤销付款误记*
records.prev|上一页
records.next|下一页
records.detail|详情
detail.boxes|展开整箱明细
detail.productName|展开商品名称
detail.supplierPayments|付款记录
detail.purchaseNote|更正采购备注
detail.voidPurchase|作废进货单
detail.section|展开明细分组
detail.copyShipmentNo|复制发货单号
detail.related|关联单据
detail.notify|通知库房
detail.close|关闭
detail.original|查看原单或详情
detail.editSale|编辑订单
detail.logistics|物流登记
detail.cancelSale|取消订单
detail.saleOriginal|销售详情查看原单
detail.saleEdit|销售详情编辑订单
detail.saleCancel|销售详情取消订单
detail.historyBack|返回历史或交易记录
detail.print|打印 / 存 PDF
detail.linkedDoc|打开相关单据
detail.pendingEdit|待发货编辑订单
detail.pendingCancel|待发货取消订单
detail.refund|登记已退款
detail.shoeCategory|标记鞋类
detail.adjustStock|盘亏调整
detail.receipt|单据预览
detail.closeTop|顶部关闭
related.close|关闭
related.open|打开关联单据
receipt.detail|返回详情
receipt.print|打印 / 存 PDF
receipt.close|关闭
transactions.close|客户交易记录关闭
transactions.more|显示更多
transactions.open|查看订单
purchaseFix.history|展开更正记录
purchaseFix.close|关闭
purchaseFix.submit|确认保存*
logistics.cancel|取消
logistics.save|保存登记*
logistics.dropOld|移除已有凭证
logistics.dropNew|移除新选凭证
logistics.camera|拍照
logistics.album|相册导入
picking.settingsClose|配货单设置关闭
picking.settingsSave|保存配货单设置*
picking.sent|确认已发送*
picking.close|关闭
picking.share|分享到微信群
picking.copy|复制到剪贴板
picking.notifyOnly|仅通知库房*
picking.text|展开配货单文字
picking.amountSwitch|显示实际金额
parties.regionOpen|展开地区筛选
parties.region|选择地区
parties.copyWechat|复制微信号
parties.rating|展开星级说明
parties.supplierState|停用或恢复供货商
parties.supplierDelete|删除供货商
parties.sortClose|排序窗口关闭
parties.sortSave|保存顺序*
parties.sortUp|上移
parties.sortDown|下移
parties.sortOpen|排序
parties.new|新增客户或供货商
parties.customers|客户管理
parties.suppliers|供货商管理
parties.prev|上一页
parties.next|下一页
parties.customerState|停用、恢复或删除客户
parties.transactions|交易记录
parties.edit|编辑
parties.confirmClose|客户确认窗口关闭
parties.customerConfirm|确认变更客户状态*
parties.supplierConfirmClose|供货商确认窗口关闭
parties.supplierConfirm|确认变更供货商状态*
parties.editClose|资料窗口关闭
parties.save|保存资料*
opening.saveDebt|保存这一笔*
opening.saveStock|保存这一款*
opening.close|关闭
opening.detail|详情
opening.unlock|解锁期初账
opening.lock|全部录完，锁定*
opening.reasonClose|原因窗口关闭
opening.reasonSubmit|原因窗口确认*
opening.detailClose|期初详情关闭
opening.pay|登记收付款
opening.paid|收付款记录
opening.void|作废这笔期初
opening.tab-stock|老库存
opening.tab-customer|客户欠我的
opening.tab-supplier|我欠供货商的
manage.languageBack|语言返回管理
manage.language|语言
manage.guide|使用说明
manage.showHelp|显示帮助
manage.languagePick|选择语言
manage.exit|退出
manage.preferencesClose|偏好设置关闭
manage.close|关闭
manage.customers|客户管理
manage.suppliers|供货商管理
manage.receiving|收货人管理
manage.warehouseAccounts|库房账号
manage.opening|期初账
manage.tickets|账票管理
manage.wheelSound|滚轮音效
manage.directIntake|允许直接入库*
manage.sizePrices|个别尺码不同价格*
manage.versions|历史版本
manage.backupCheck|核对或恢复备份
receiving.close|关闭
receiving.edit|编辑
receiving.default|设为默认*
receiving.save|保存收货地址*
receiving.cancel|取消编辑
receiving.add|添加收货地址
warehouseAccounts.close|关闭
warehouseAccounts.save|新建账号或保存新密码
warehouseAccounts.cancel|取消重置
warehouseAccounts.refresh|刷新账号列表
warehouseAccounts.reset|重置密码
warehouseAccounts.disable|停用
warehouseAccounts.supplierSwitch|库房能看到供货商*
tickets.back|关闭账票页
tickets.ticketOrder|订货单
tickets.ticketIntake|采购入库单（未开放）
tickets.ticketSale|销售单
tickets.ticketPick|配货单金额设置
tickets.ticketShip|出库单（未开放）
tickets.ticketReturn|退货单（未开放）
orderTicket.save|保存订货单模板*
orderTicket.reset|恢复默认样式
orderTicket.item|展开一项样式
orderTicket.seal|点预览改章字
saleTicket.save|保存设置*
saleTicket.close|关闭
saleTicket.retire|停用账票
saleTicket.retireConfirm|确认停用
saleTicket.retireCancel|取消停用
saleTicket.reset|恢复默认版式
saleTicket.new|新增账票
saleTicket.default|设为默认
saleTicket.moveBack|前移
saleTicket.moveNext|后移
saleTicket.open|打开账票
saleTicket.seal|编辑印章文字
appearance.open|换颜色和字号
appearance.theme|选择颜色
appearance.option|选择字号或间距
appearance.followSystem|跟随手机深浅模式
appearance.reset|恢复默认设置
backup.photosClose|照片备份关闭
backup.photosNext|下载下一份照片
backup.check|核对备份
backup.checkClose|核对备份关闭
backup.restore|覆盖并恢复
backup.versionsClose|历史版本关闭
backup.viewVersion|查看这一版
usage.open|使用情况统计
usage.close|关闭
usage.range|日、月、全部切换
usage.prev|前一天或前一月
usage.next|后一天或后一月
usage.refresh|刷新
usage.group|常用、少用筛选
usage.order|切换排序
usage.screen|打开一个画面
usage.back|返回画面汇总
usage.switch|统计开关
usage.clear|清理统计
visits.close|关闭
visits.refresh|刷新记录
visits.clear|清空记录
issues.close|关闭
issues.new|展开新增问题
issues.submit|发布问题
issues.reply|提交答复
warehouse.pickDetail|发货详情
warehouse.ship|确认发货
warehouse.history|发货记录
warehouse.bySize|按尺码看
warehouse.boxPrev|按箱上一页
warehouse.boxNext|按箱下一页
warehouse.stockClose|库存详情关闭
warehouse.shipClose|发货窗口关闭
warehouse.shipSubmit|库房确认发货*
warehouse.pickClose|发货详情关闭
warehouse.photo|发货照片
login.installApp|添加桌面图标
login.passkeySetup|开通通行密钥
login.savePassword|保存新密码
login.submit|登录
login.register|注册账号
login.forgot|忘记登录密码
login.passkey|通行密钥登录
login.signup|注册
login.backFromSignup|注册页返回登录
login.sendReset|发送重置邮件
login.backFromReset|重置页返回登录
login.trial|先试用，不保存
login.exitNewShop|新账套页退出
login.createLedger|启用或建立加密账套
login.legacyBack|旧资料页返回登录
login.legacyNew|另建空白账套
login.unlock|进入云端系统
login.backFromUnlock|解锁页返回登录
login.demoClose|体验窗口关闭
login.demoNickname|用昵称进入
login.demoAnonymous|匿名进入
login.warehouseSubmit|库房登录提交
login.warehouseBack|返回店主登录
login.showPassword|显示密码
login.backFromRecovery|设新密码页返回登录
login.warehouse|库房登录
relogin.submit|继续使用
relogin.passkey|通行密钥登录
relogin.exit|退出账号
password.submit|更改登录密码
password.close|关闭
passkey.close|关闭
passkey.create|开通通行密钥
enableCloud.close|关闭
common.wheelCancel|滚轮取消
common.wheelConfirm|滚轮确定
common.zoomClose|关闭放大文字
common.sortHead|按表头排序
common.sort|列表排序
common.dial|拨号
common.update|打开最新版
common.sortDirection|切换升降序
common.messageOk|知道了
common.help|帮助
`;

const USAGE_RETIRED = `
usage.detail|查看各用户次数
`;

// data/usage
// 按钮使用次数。点一下只记在本机，攒一批再传，不排在业务请求里；这里出任何错都只丢统计，不影响开单。
// 只记按钮编号、日期、次数和最后时间。是谁由服务器认，默认关闭，由开发者账号打开。
const usage = (() => {
  const API = "https://gyetpewkngwpcpckcfex.supabase.co/rest/v1/rpc/inventory_v3_usage_",
    KEY = "sb_publishable_lqAjpkJ_e5ti9t7S-8q7XA_Ax7xIWJu",
    BATCH = "bailing-usage-tokyo:",
    STATES = "bailing-usage-states-tokyo",
    SEND_EVERY = 5 * 60e3,
    ASK_EVERY = 30 * 60e3, // 多久问一次开关
    LEFT_BEHIND = 30 * 60e3, // 别的标签页多久没动，就当它已经关了，代它上传
    KEEP = 60 * 864e5,
    CLAIM = 2 * 60e3;
  const saves = new Set([...USAGE_LIST.matchAll(/^(\S+?)\|.*\*$/gm)].map((m) => m[1]));
  let current = "",
    pressed = null,
    busy = false,
    sentAt = Date.now(),
    asked = {},
    tried = {};

  // 自动化测试、测试网址、本机打开的都不算
  function counting() {
    return (
      !navigator.webdriver &&
      location.origin === "https://syict001.github.io" &&
      /^\/shoe-inventory\/v3-tokyo\/(?:index\.html)?$/.test(location.pathname)
    );
  }
  function login() {
    return mode === "cloud" ? V3Cloud.usageLogin() : mode === "warehouse" ? warehouseAuth.usageLogin() : null;
  }
  // 免登录体验和「先试用，不保存」分不出是谁，不统计
  function whoNow() {
    if (mode === "demo" || mode === "preview") return "demo";
    return login()?.who || "gate";
  }
  function load(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch (_) {
      return null;
    }
  }
  function store(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }
  function batches() {
    return Object.keys(localStorage).filter((k) => k.startsWith(BATCH));
  }

  function count(id, column) {
    const who = whoNow();
    if (who === "demo") return;
    const states = load(STATES) || {},
      state = states[who];
    // 刚登录还不知道这个账号的开关：先记着，问到了再决定留不留
    if (!(state ? state.on : states.gate?.on)) return;
    const epoch = state?.epoch ?? null,
      now = Date.now();
    let batch = current && load(current);
    if (!batch || batch.sealed || batch.who !== who || batch.epoch !== epoch) {
      current = BATCH + appRandomUUID();
      batch = { who, epoch, rows: {} };
    }
    const row = (batch.rows[fdate(new Date()) + "|" + id] ||= [0, 0, ""]);
    row[column]++;
    row[2] = new Date(now).toISOString();
    batch.touched = now;
    store(current, batch);
  }

  async function call(name, body, token, keepalive = false) {
    const ctl = appAbortController(),
      timer = setTimeout(() => ctl.abort(), 20e3);
    try {
      const r = await fetch(API + name, {
        method: "POST",
        headers: {
          apikey: KEY,
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify(body),
        signal: ctl.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        keepalive,
      });
      if (!r.ok) throw Error("usage " + r.status);
      return await r.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function learn(who, answer) {
    if (typeof answer?.on !== "boolean" || typeof answer.epoch !== "string") throw Error("usage answer");
    const states = load(STATES) || {};
    states[who] = { on: answer.on, epoch: answer.epoch, at: Date.now() };
    const kept = Object.entries(states).sort((a, b) => b[1].at - a[1].at);
    store(STATES, Object.fromEntries(kept.filter(([k], i) => i < 12 || k === "gate")));
    asked[who] = Date.now();
    for (const key of batches()) {
      const batch = load(key);
      if (batch?.who !== who || batch.epoch !== null) continue;
      if (answer.on) store(key, { ...batch, epoch: answer.epoch });
      else localStorage.removeItem(key);
    }
  }

  async function send(keepalive) {
    const token = login()?.token,
      me = whoNow();
    for (const who of new Set([me, "gate"])) {
      if (who === "demo") continue;
      const signed = who !== "gate";
      const mine = batches().filter((k) => load(k)?.who === who);
      if ((who === me || mine.length) && !(Date.now() - asked[who] < ASK_EVERY))
        learn(who, await call("status", { p_env: "gate" }, signed ? token : "", keepalive));
      for (const key of mine) {
        const batch = load(key);
        if (!batch || batch.epoch === null) continue;
        if (!batch.sealed) {
          if (key !== current && Date.now() - batch.touched < LEFT_BEHIND) continue; // 另一个标签页还在用
          store(key, { ...batch, sealed: true }); // 封好以后内容不再变，重传多少次都是同一批
        }
        const rows = Object.entries(batch.rows).map(([k, v]) => [...k.split("|"), ...v]);
        const answer = await call(
          "add",
          { p_batch: key.slice(BATCH.length), p_epoch: batch.epoch, p_env: "gate", p_rows: rows },
          signed ? token : "",
          keepalive,
        );
        if (answer?.status === "busy") return;
        learn(who, answer);
        localStorage.removeItem(key); // 收到确认才删；没收到就留着，下次用同一个批号再传
      }
    }
  }

  async function flush(keepalive = false) {
    if (busy || !counting() || (!keepalive && (saving || syncing || document.hidden))) return;
    busy = true;
    sentAt = Date.now();
    tried[whoNow()] = true; // 换了账号马上问一次；问不到就等下一个 5 分钟，不反复打扰服务器
    try {
      for (const key of batches()) {
        const batch = load(key);
        if (!batch?.touched || batch.who === "demo" || Date.now() - batch.touched > KEEP) localStorage.removeItem(key);
      }
      await send(keepalive);
    } catch (_) {
      // 断网或服务器不通：留在本机，下次再传
    } finally {
      busy = false;
    }
  }

  // 只有真人点的才算；程序代点的 isTrusted 是 false
  function onClick(ev) {
    if (!ev.isTrusted) return;
    try {
      const id = ev.target.closest?.("[data-use]")?.dataset.use;
      if (!id) return;
      pressed = saves.has(id) ? { id, at: Date.now() } : null;
      if (counting()) count(id, 0);
    } catch (_) {}
  }
  // 保存开始时认领刚点的保存按钮；认领一次就清掉
  function claim() {
    const last = pressed;
    pressed = null;
    return last && Date.now() - last.at < CLAIM ? last.id : "";
  }
  function done(id) {
    try {
      if (id && counting()) count(id, 1);
    } catch (_) {}
  }
  function forget() {
    pressed = null;
  }

  function start() {
    window.addEventListener("click", onClick, true);
    document.addEventListener("visibilitychange", () => document.hidden && void flush(true));
    setInterval(() => {
      if (Date.now() - sentAt > SEND_EVERY || !tried[whoNow()]) void flush();
    }, 15e3);
    setTimeout(() => void flush(), 3e3);
  }
  return { start, claim, done, forget, flush };
})();

// data/visits
const V3Visit = (() => {
  async function offer() {
    const host = document.getElementById("visitPrivateEntry");
    if (!host || !(await V3Cloud.isVisitDeveloper()) || !host.isConnected) return;
    try {
      const permission = await V3Cloud.visitList(null, 0);
      if (host.isConnected && permission?.status === "ok") host.innerHTML = btn("home.visits", "访问一览", "visit-private");
    } catch (_) {}
  }
  function countryLabel(code) {
    if (!/^[A-Z]{2}$/.test(code)) return "";
    try {
      return (
        new Intl.DisplayNames([document.documentElement.lang || "zh"], { type: "region", fallback: "none" }).of(code) ||
        code
      );
    } catch (_) {
      return code;
    }
  }
  function framework() {
    return (
      '<div class="row"><h2>访问一览</h2>' +
      btn("visits.close", "关闭", "close") +
      '</div><div id="visitPrivateBody"><p class="meta">正在读取访问记录…</p></div>'
    );
  }
  function open() {
    ((dlg.innerHTML = framework()), dlg.open || dlg.showModal(), (dlg.scrollTop = 0));
    const area = dlg.querySelector("#visitPrivateBody");
    show(area);
  }
  function hide() {
    var _a;
    const area = (_a = dlg.querySelector) == null ? void 0 : _a.call(dlg, "#visitPrivateBody");
    area && ((area.textContent = ""), dlg.open && dlg.close());
  }
  function wire(area) {
    const refresh = area.querySelector("[data-visit-refresh]"),
      clear = area.querySelector("[data-visit-clear]"),
      status = area.querySelector("[data-visit-status]");
    const lock = (on) => [refresh, clear].forEach((b) => b && (b.disabled = on));
    refresh.onclick = () => {
      lock(true);
      showMessage(status, "正在刷新…");
      void show(area, "已刷新 " + beijingClock(new Date()).toISOString().slice(11, 19));
    };
    if (clear)
      clear.onclick = async () => {
        if (!appConfirm("清空全部访问记录？删除后不能恢复，账目不受影响。")) return;
        lock(true);
        showMessage(status, "正在删除…");
        try {
          const result = await V3Cloud.visitClear();
          check(result?.status === "ok", "没有删除：只有开发者账号可以清空");
          await show(area, "已删除 " + result.deleted + " 条记录");
        } catch (err) {
          if (!status.isConnected) return;
          showMessage(status, err.message || "没有删除，请稍后再试");
          lock(false);
        }
      };
  }
  // done：刚做完的事，画完列表后显示在上面
  async function show(area, done) {
    try {
      const response = await V3Cloud.visitList(null);
      if (!area.isConnected || !dlg.open) return;
      if (response?.status !== "ok" || !Array.isArray(response.times)) {
        area.textContent = "只有开发者账号可以查看。";
        return;
      }
      const times = response.times
        .filter((row) => typeof (row == null ? void 0 : row.opened_at) == "string" && beijingDateKey(row.opened_at))
        .map((row) => ({
          time: beijingClock(row.opened_at).toISOString().slice(0, 19).replace("T", " "),
          nickname: typeof row.nickname == "string" ? row.nickname : "",
          network: typeof row.network_label === "string" ? row.network_label : "",
          country: typeof row.country_code === "string" ? row.country_code : "",
        }));
      ((area.innerHTML =
        '<p class="meta">仅开发者账号可见。显示近 30 天最近 200 条登录或体验记录（北京时间）。</p><div class="actions"><button data-use="visits.refresh" type="button" class="secondary" data-visit-refresh>刷新记录</button>' +
        (times.length ? '<button data-use="visits.clear" type="button" class="danger" data-visit-clear>清空记录</button>' : "") +
        '</div><p role="status" data-visit-status hidden></p>' +
        (times.length
          ? '<ol class="visit-times">' +
            times
              .map(
                (row) =>
                  "<li><time>" +
                  e(row.time) +
                  "</time> <span" +
                  (row.nickname ? ' translate="no"' : "") +
                  ">" +
                  e(
                    row.nickname ||
                      (row.network
                        ? ["匿名", row.network, countryLabel(row.country)].filter(Boolean).join(" · ")
                        : "匿名体验"),
                  ) +
                  "</span></li>",
              )
              .join("") +
            "</ol>"
          : '<p class="empty">暂无访问记录</p>')),
        wire(area));
      if (done) showMessage(area.querySelector("[data-visit-status]"), done, "ok");
    } catch (e2) {
      if (!area.isConnected || !dlg.open) return;
      area.innerHTML = '<p class="meta">暂时读不到访问记录，请关闭后重试。</p>';
    }
  }
  return { open, hide, offer };
})();

// domain/constants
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

// data/encrypted-ledger
const RelationalClient = (() => {
  const tables = Object.freeze([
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
  ]);
  // Minimal opaque references only. The corresponding plaintext keys are
  // authenticated together with the ciphertext, not taken on faith after read.
  const edges = Object.freeze({
    variants: { product_id: "products" },
    purchases: { supplier_id: "suppliers" },
    purchase_lines: { purchase_id: "purchases", variant_id: "variants" },
    sales: { customer_id: "customers" },
    sale_lines: { sale_id: "sales", variant_id: "variants" },
    shipments: { sale_id: "sales" },
    shipment_lines: { shipment_id: "shipments", sale_line_id: "sale_lines" },
    returns: { sale_id: "sales" },
    return_lines: { return_id: "returns", shipment_line_id: "shipment_lines" },
    inventory_movements: {
      variant_id: "variants",
      purchase_line_id: "purchase_lines",
      shipment_line_id: "shipment_lines",
      return_line_id: "return_lines",
    },
    payments: { purchase_id: "purchases", sale_id: "sales", return_id: "returns" },
    notification_outbox: { sale_id: "sales" },
  });
  const utf = new TextEncoder(),
    text = new TextDecoder();
  const bytes = (s) => {
    const raw = atob(s),
      out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  };
  const b64 = (b) => {
    const pieces = [];
    for (let i = 0; i < b.length; i += 16384) pieces.push(String.fromCharCode(...b.subarray(i, i + 16384)));
    return btoa(pieces.join(""));
  };
  const jpeg = (s) => typeof s === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
  const id = (s) => typeof s === "string" && s.length > 0 && s.length <= 256 && !s.includes("\0");
  const insist = (v, msg) => {
    if (!v) throw Error(msg);
  };
  const object = (o) => o !== null && typeof o === "object" && !Array.isArray(o);
  const keys = (t) => Object.keys(edges[t] ?? {}).sort();
  const ref = (t, row) => Object.fromEntries(keys(t).map((k) => [k, row[k] ?? null]));
  const refList = (t, refs) => keys(t).map((k) => refs[k] ?? null);
  const newSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)));
  async function accountKey(password, salt) {
    insist(typeof password === "string" && password.length >= 12, "账套加密密码至少 12 位");
    const saltBytes = bytes(salt);
    insist(saltBytes.length === 16, "账套盐无效");
    const raw = await crypto.subtle.importKey("raw", utf.encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: saltBytes, iterations: 600000, hash: "SHA-256" },
      raw,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
  }
  const aad = (owner, revision, t, id2, refs = []) =>
    utf.encode(JSON.stringify(["shoe-secure-records-v1", owner, revision, t, id2, refs]));
  const seal = (value, key, additionalData) => sealText(JSON.stringify(value), key, additionalData);
  async function sealText(plain, key, additionalData) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData }, key, utf.encode(plain));
    return [b64(iv), b64(new Uint8Array(cipher))].join(".");
  }
  const open = async (value, key, additionalData) => JSON.parse(await openText(value, key, additionalData));
  async function openText(value, key, additionalData) {
    const [i, c, ...extra] = value.split(".");
    insist(i && c && !extra.length, "无效的加密资料");
    return text.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(i), additionalData }, key, bytes(c)));
  }

  function blankFormal() {
    const data = Object.fromEntries(tables.map((t) => [t, []]));
    data.shops = [{ id: "demo-shop", name: "我的档口", environment: "production" }];
    return data;
  }
  function readManifest(data) {
    insist(
      tables.every((t) => Array.isArray(data?.[t])) &&
        data.shops.length === 1 &&
        data.shops[0].environment === "production",
      "只允许正式单档口数据",
    );
    const order = {};
    for (const t of tables) {
      order[t] = data[t].map((r) => r.id);
      insist(order[t].every(id) && new Set(order[t]).size === order[t].length, t + " 有无效或重复编号");
    }
    return { order, extras: Object.fromEntries(Object.entries(data).filter(([n]) => !tables.includes(n))) };
  }
  // 清单记着每张表有哪些记录、各是第几版写的。每 100 条一段，单独加密存成 manifest_parts 的记录，
  // 开一张单只重传末尾几段；总清单里只留每一段的版本。
  const PARTS = "manifest_parts",
    PART_SIZE = 100;
  function splitManifest(order, revs) {
    const parts = [];
    for (const t of tables)
      for (let i = 0; i * PART_SIZE < order[t].length; i++) {
        const cut = (list) => list.slice(i * PART_SIZE, (i + 1) * PART_SIZE);
        parts.push({ t, id: t + "." + i, plain: JSON.stringify([cut(order[t]), cut(revs[t])]) });
      }
    return parts;
  }
  async function joinManifest(owner, root, payload, key, base, fromCache) {
    const rows = new Map((payload.rows[PARTS] || []).map((r) => [r.id, r])),
      kept = new Map(),
      order = {},
      revs = {};
    for (const t of tables) {
      insist(Array.isArray(root.parts[t]), "账套清单不完整");
      const parts = await Promise.all(
        root.parts[t].map(async (rev, i) => {
          const x = t + "." + i,
            row = rows.get(x),
            old = base[PARTS]?.get(x);
          if (!row) {
            insist(payload.since > 0 && old && old.rev === rev && rev <= payload.since, "账套清单不完整");
            return [x, old];
          }
          rows.delete(x);
          insist(row.rev === rev, "账套清单版本不符");
          return [x, { plain: await openText(row.body, key, aad(owner, rev, PARTS, x)), rev }];
        }),
      );
      order[t] = [];
      revs[t] = [];
      for (const [x, part] of parts) {
        kept.set(x, part);
        const [ids, versions] = JSON.parse(part.plain);
        order[t].push(...ids);
        revs[t].push(...versions);
      }
    }
    insist(fromCache || !rows.size, "账套清单重复");
    if (fromCache) payload.rows[PARTS] = (payload.rows[PARTS] || []).filter((r) => kept.has(r.id));
    return { manifest: { order, revs, extras: root.extras }, kept };
  }
  // base 记住云端每条记录的内容和写入版本；只加密并上传和 base 不同的记录。
  async function encryptChanges(owner, revision, data, base, key, salt) {
    insist(id(owner) && Number.isSafeInteger(revision) && revision >= 1, "账套版本无效");
    const manifest = readManifest(data),
      known = Object.fromEntries(tables.map((t) => [t, new Set(manifest.order[t])])),
      next = {},
      upserts = {},
      deletes = {},
      counts = {},
      revs = {};
    for (const t of tables) {
      next[t] = new Map();
      const changed = [];
      for (const r of data[t]) {
        const plain = JSON.stringify(r),
          old = base[t]?.get(r.id);
        if (old && old.plain === plain) {
          next[t].set(r.id, old);
          continue;
        }
        const links = ref(t, r);
        for (const k of keys(t)) insist(links[k] === null || known[edges[t][k]].has(links[k]), t + " 缺少关联记录");
        changed.push({ id: r.id, links, body: await seal(r, key, aad(owner, revision, t, r.id, refList(t, links))) });
        next[t].set(r.id, { plain, rev: revision });
      }
      const gone = [...(base[t]?.keys() ?? [])].filter((x) => !known[t].has(x));
      // 未改动的记录也可能指向刚删除的记录
      if (gone.length)
        for (const [child, links] of Object.entries(edges))
          for (const k of Object.keys(links))
            if (links[k] === t)
              insist(
                data[child].every((r) => r[k] == null || known[t].has(r[k])),
                child + " 缺少关联记录",
              );
      if (changed.length) upserts[t] = changed;
      if (gone.length) deletes[t] = gone;
      counts[t] = manifest.order[t].length;
      revs[t] = manifest.order[t].map((x) => next[t].get(x).rev);
    }
    const root = { extras: manifest.extras, parts: Object.fromEntries(tables.map((t) => [t, []])) },
      changedParts = [];
    next[PARTS] = new Map();
    for (const { t, id: x, plain } of splitManifest(manifest.order, revs)) {
      const old = base[PARTS]?.get(x),
        part = old?.plain === plain ? old : { plain, rev: revision };
      if (part !== old)
        changedParts.push({ id: x, links: {}, body: await sealText(plain, key, aad(owner, revision, PARTS, x)) });
      next[PARTS].set(x, part);
      root.parts[t].push(part.rev);
    }
    const goneParts = [...(base[PARTS]?.keys() ?? [])].filter((x) => !next[PARTS].has(x));
    if (changedParts.length) upserts[PARTS] = changedParts;
    if (goneParts.length) deletes[PARTS] = goneParts;
    counts[PARTS] = next[PARTS].size;
    const payload = {
      version: 2,
      salt,
      manifest: await seal(root, key, aad(owner, revision, "manifest", "manifest")),
      upserts,
      deletes,
      counts,
    };
    return { payload, base: next };
  }
  // 兼容旧的整包格式（version 1）。新格式里没有返回的记录，用本机已核对过的同一版本补上。
  // fromCache：本机留存的旧密文加上变动，里面可能还有已删除的记录，按清单去掉。
  async function decryptRecords(owner, revision, payload, key, base = {}, fromCache = false) {
    insist(
      [1, 2].includes(payload?.version) && object(payload.rows) && Number.isSafeInteger(revision) && revision >= 1,
      "无效的分表资料",
    );
    const root = await open(payload.manifest, key, aad(owner, revision, "manifest", "manifest")).catch((err) => {
      err.wrongKey = true;
      throw err;
    });
    insist(object(root?.extras) && (object(root.parts) || object(root.order)), "账套清单不完整");
    const next = {};
    let manifest = root; // 没分段的旧清单照样能读，下次保存就换成分段的
    if (root.parts) {
      const joined = await joinManifest(owner, root, payload, key, base, fromCache);
      manifest = joined.manifest;
      next[PARTS] = joined.kept;
    }
    const data = { ...manifest.extras };
    for (const t of tables) {
      const order = manifest.order[t],
        revs = manifest.revs ? manifest.revs[t] : order?.map(() => revision);
      insist(
        Array.isArray(payload.rows[t]) && Array.isArray(order) && Array.isArray(revs) && revs.length === order.length,
        "账套记录缺少或重复",
      );
      const rows = new Map(payload.rows[t].map((r) => [r.id, r]));
      insist(rows.size === payload.rows[t].length, "账套记录缺少或重复");
      if (fromCache) {
        const listed = new Set(order);
        for (const x of [...rows.keys()]) if (!listed.has(x)) rows.delete(x);
        payload.rows[t] = [...rows.values()];
      }
      data[t] = [];
      next[t] = new Map();
      // 一次解 400 条，比一条一条等快得多
      const plains = new Map(),
        list = order.map((x) => rows.get(x)).filter(Boolean);
      for (let at = 0; at < list.length; at += 400)
        await Promise.all(
          list.slice(at, at + 400).map(async (r) => {
            insist(object(r.links), "账套记录版本不符");
            plains.set(r, await openText(r.body, key, aad(owner, r.rev ?? revision, t, r.id, refList(t, r.links))));
          }),
        );
      for (const [i, id2] of order.entries()) {
        const record = rows.get(id2),
          rev = revs[i];
        rows.delete(id2);
        if (!record) {
          const old = base[t]?.get(id2);
          insist(payload.since > 0 && old && old.rev === rev && rev <= payload.since, "账套记录缺少");
          data[t].push(JSON.parse(old.plain));
          next[t].set(id2, old);
          continue;
        }
        insist(object(record.links) && (record.rev ?? revision) === rev, "账套记录版本不符");
        const plain = plains.get(record),
          decoded = JSON.parse(plain);
        insist(
          decoded.id === id2 &&
            JSON.stringify(refList(t, ref(t, decoded))) === JSON.stringify(refList(t, record.links)),
          "账套关联校验失败",
        );
        data[t].push(decoded);
        next[t].set(id2, { plain, rev });
      }
      insist(!rows.size, "账套记录缺少或重复");
    }
    insist(data.shops?.length === 1 && data.shops[0].environment === "production", "账套类型无效");
    return { data, base: next };
  }

  // Transport takes only auth-bound functions; it is never given the passphrase
  // or plaintext data. There is deliberately no fallback to the old vault.
  function secureClient(owner, transport, environment) {
    if (!["test", "prod"].includes(environment)) throw Error("账套环境无效");
    const domain = environment + ":" + owner;
    let key = null,
      salt = null,
      revision = 0,
      base = {},
      pending = false,
      generation = 0;
    const photos = new Map(), // 最近看过的照片
      photoAad = (x) => utf.encode(JSON.stringify(["shoe-photo-v1", domain, x]));
    const keepPhoto = (x, value) => {
      photos.set(x, value);
      if (photos.size > 40) photos.delete(photos.keys().next().value);
    };
    // 照片单独加密上传，账本里只留编号；上传失败就不保存这张单
    async function movePhotos(data, activeKey, g) {
      if (!transport.putPhoto) return;
      const waiting = data.attachments.filter((r) => jpeg(r.photo));
      const work = async () => {
        for (let r = waiting.pop(); r; r = waiting.pop()) {
          await transport.putPhoto(r.id, await seal(r.photo, activeKey, photoAad(r.id)));
          checkGeneration(g);
          keepPhoto(r.id, r.photo);
          r.photo_ref = r.id;
          r.photo_size = r.photo.length;
          delete r.photo;
        }
      };
      await Promise.all([work(), work(), work()]);
    }
    const checkGeneration = (g) => {
      if (g !== generation) throw Error("账号已锁定");
    };
    return {
      async unlock(password, confirm) {
        const g = generation,
          current = await transport.load(null);
        checkGeneration(g);
        if (!current) {
          if (password !== confirm) throw Error("两次账套加密密码不一致");
          const first = blankFormal();
          const nextSalt = newSalt(),
            nextKey = await accountKey(password, nextSalt);
          checkGeneration(g);
          salt = nextSalt;
          key = nextKey;
          revision = 0;
          try {
            await this.save(first);
            checkGeneration(g);
            return first;
          } catch (err) {
            if (g === generation) this.clear();
            throw err;
          }
        }
        const candidate = await accountKey(password, current.payload.salt);
        checkGeneration(g);
        const { data, base: loaded } = await decryptRecords(
          domain,
          current.revision,
          current.payload,
          candidate,
          {},
          current.fromCache,
        );
        checkGeneration(g);
        base = loaded;
        key = candidate;
        salt = current.payload.salt;
        revision = current.revision;
        return data;
      },
      async save(data) {
        if (!key || pending) throw Error("请先解锁账套并等待上一次保存结束");
        pending = true;
        try {
          const prev = revision,
            next = prev + 1,
            writeId = crypto.randomUUID(),
            activeKey = key,
            g = generation;
          await movePhotos(data, activeKey, g);
          const { payload, base: saved } = await encryptChanges(domain, next, data, base, key, salt);
          checkGeneration(g);
          if (key !== activeKey) throw Error("账号已锁定");
          let result;
          try {
            result = await transport.save(prev, writeId, payload);
          } catch (err) {
            checkGeneration(g);
            const r = await transport.load(prev); // 只取上次保存之后的变动，慢网时不用重下整本账
            checkGeneration(g);
            if (!r || r.write_id !== writeId || r.revision !== next) throw err;
            result = { status: "saved", revision: next };
          }
          if (result?.status !== "saved" || result.revision !== next) throw Error("其他设备已更新，请重新读取后再保存");
          if (key !== activeKey) throw Error("账号已锁定");
          revision = next;
          base = saved;
        } finally {
          pending = false;
        }
      },
      async sync(onlyChanges = true) {
        if (!key) throw Error("请先解锁账套");
        const g = generation,
          activeKey = key,
          full = async () => transport.load(null);
        let current = await (onlyChanges ? transport.load(revision) : full());
        checkGeneration(g);
        if (current?.same) return null;
        if (!current) throw Error("云端账套不存在");
        let opened;
        try {
          opened = await decryptRecords(domain, current.revision, current.payload, activeKey, base, current.fromCache);
        } catch (err) {
          if (!onlyChanges) throw err;
          current = await full(); // 变动和本机对不上时，整本重读一次
          checkGeneration(g);
          if (!current) throw Error("云端账套不存在");
          opened = await decryptRecords(domain, current.revision, current.payload, activeKey, {}, current.fromCache);
        }
        checkGeneration(g);
        const { data, base: loaded } = opened;
        base = loaded;
        revision = current.revision;
        return data;
      },
      // 解密服务器保留的历史版本；只读，不改变当前账套。
      async readVersion(version) {
        if (!key) throw Error("请先解锁账套");
        const g = generation,
          old = await transport.loadAt(version);
        checkGeneration(g);
        if (!old) throw Error("这个历史版本已不存在");
        const { data } = await decryptRecords(domain, old.revision, old.payload, key, base);
        checkGeneration(g);
        return data;
      },
      async photo(x) {
        if (!key) throw Error("请先解锁账套");
        if (photos.has(x)) return photos.get(x);
        const g = generation,
          body = (await transport.getPhotos([x]))?.[x];
        checkGeneration(g);
        if (!body) throw Error("照片不存在");
        const value = await this.openPhoto(x, body);
        checkGeneration(g);
        keepPhoto(x, value);
        return value;
      },
      async openPhoto(x, body) {
        const value = await open(body, key, photoAad(x));
        insist(jpeg(value), "照片格式不正确");
        return value;
      },
      version: () => revision,
      clear() {
        generation++;
        photos.clear();
        base = {};
        key = null;
        salt = null;
        revision = 0;
      },
    };
  }

  secureClient.tables = tables;
  return secureClient;
})();

// data/ledger-cache
// 把云端账套的密文留一份在本机，下次打开只下载变动。
// 只存服务器给的加密内容，不存密码，也不存解密后的资料；读不到或对不上就照常整本下载。
const ledgerCache = (() => {
  const NAME = "bailing-ledger-cache-tokyo",
    WAIT = 3000; // 浏览器偶尔会卡住本机存储，最多等 3 秒
  const limited = (work) =>
    Promise.race([work.catch(() => null), new Promise((done) => setTimeout(() => done(null), WAIT))]);
  function openStore() {
    return new Promise((done, fail) => {
      const request = indexedDB.open(NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore("ledger");
      request.onsuccess = () => done(request.result);
      request.onerror = request.onblocked = () => fail(request.error || Error("本机存储不可用"));
    });
  }
  async function run(kind, work) {
    const store = await openStore();
    try {
      return await new Promise((done, fail) => {
        const task = store.transaction("ledger", kind),
          request = work(task.objectStore("ledger"));
        task.oncomplete = () => done(request?.result ?? null);
        task.onerror = task.onabort = () => fail(task.error || Error("本机存储不可用"));
      });
    } finally {
      store.close();
    }
  }
  return {
    async read(owner) {
      const row = await limited(run("readonly", (store) => store.get(owner)));
      return Number.isSafeInteger(row?.revision) && row.payload?.version === 2 ? row : null;
    },
    // 一台设备只留当前账号这一份；存不下就算了，不影响使用
    write(owner, row) {
      return run("readwrite", (store) => {
        store.clear();
        return store.put(row, owner);
      }).catch(() => null);
    },
    drop: (owner) => limited(run("readwrite", (store) => store.delete(owner))),
    // 把云端给的变动合到本机这份上。已删除的记录解锁时按清单去掉。
    merge(saved, fresh) {
      if (fresh.same) return { row: saved, changes: 0 };
      if (!(fresh.payload.since > 0) || fresh.payload.since !== saved.revision) return null; // 云端给的是整本
      const rows = {};
      let changes = 0;
      for (const [t, list] of Object.entries(fresh.payload.rows)) {
        const all = new Map((saved.payload.rows[t] || []).map((r) => [r.id, r]));
        for (const r of list) all.set(r.id, r);
        rows[t] = [...all.values()];
        changes += list.length;
      }
      return { row: { ...fresh, payload: { ...fresh.payload, since: 0, rows } }, changes };
    },
  };
})();

// data/ledger-download
// 整本下载：小账套一次取完；大账套分页取，断了只重试那一页，不会因为单据多就超时打不开。
// 取的过程中别的设备又存了单也没关系，最后再取一次变动补齐。
function makeLedgerDownload({
  start,
  page,
  load,
  progress,
  wait = (ms) => new Promise((done) => setTimeout(done, ms)),
}) {
  const PAGE = 2000,
    SMALL = 3000,
    TRIES = 4;
  async function patient(work) {
    for (let i = 1; ; i++)
      try {
        return await work();
      } catch (err) {
        if (i === TRIES || /登录/.test(err?.message || "")) throw err;
        await wait(700 * i);
      }
  }
  return async function whole() {
    const head = await patient(start);
    if (!head) return null;
    const total = Object.values(head.counts).reduce((n, x) => n + x, 0);
    if (total <= SMALL) return load(null);
    const rows = {},
      waiting = Object.keys(head.counts).filter((t) => {
        rows[t] = [];
        return head.counts[t] > 0;
      });
    let done = 0;
    progress(0);
    async function work() {
      for (let t = waiting.shift(); t; t = waiting.shift())
        for (let after = "", more = true; more;) {
          const part = await patient(() => page(t, after, PAGE));
          rows[t].push(...part);
          done += part.length;
          progress(Math.min(99, Math.floor((done / total) * 100)));
          more = part.length === PAGE;
          if (more) after = part.at(-1).id;
        }
    }
    await Promise.all([work(), work(), work()]);
    const saved = {
        revision: head.revision,
        write_id: head.write_id,
        payload: { version: 2, since: 0, salt: head.salt, manifest: head.manifest, rows },
      },
      merged = ledgerCache.merge(saved, await patient(() => load(head.revision)));
    return merged && { ...merged.row, fromCache: true };
  };
}

// data/backup-validation
const backupValidation = (() => {
  const tables = RelationalClient.tables;
  const validId = (x) => typeof x === "string" && x.length > 0 && x.length <= 256;
  const object = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  const require = (condition, label) => {
    if (!condition) throw new Error(label);
  };
  const nonempty = (x) => x !== null && x !== undefined && x !== "";
  const safeSum = (a, b) => {
    const result = a + b;
    require(Number.isSafeInteger(result), "数量或金额超过可核对范围");
    return result;
  };
  const positive = (n) => Number.isSafeInteger(n) && n > 0;
  const jpegPrefix = "data:image/jpeg;base64,";

  function bytesTo64(bytes) {
    let text = "";
    for (let i = 0; i < bytes.length; i += 16384) text += String.fromCharCode(...bytes.subarray(i, i + 16384));
    return btoa(text);
  }
  function bytesFrom64(text, limit) {
    require(typeof text === "string" &&
      text.length <= Math.ceil(limit / 3) * 4 &&
      text.length % 4 === 0 &&
      /^[A-Za-z0-9+/]*={0,2}$/.test(text), "备份编码不正确");
    const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
    require(bytes.length <= limit, "备份文件过大");
    return bytes;
  }
  function jpegBytes(encoded) {
    const b = bytesFrom64(encoded, 5 * 1024 * 1024);
    require(b.length >= 4 &&
      b[0] === 255 &&
      b[1] === 216 &&
      b[2] === 255 &&
      b.at(-2) === 255 &&
      b.at(-1) === 217, "缺少完整 JPEG 附件");
    return b.length;
  }
  function amountInCents(value) {
    require(/^[0-9]{1,12}(?:\.[0-9]{1,2})?$/.test(String(value)), "收付款金额格式有误");
    const [whole, part = ""] = String(value).split(".");
    const cents = Number(whole) * 100 + Number(part.padEnd(2, "0"));
    require(positive(cents), "收付款金额必须大于零");
    return cents;
  }
  const baseLinks = {
    variants: { product_id: "products" },
    purchases: { supplier_id: "suppliers" },
    purchase_lines: { purchase_id: "purchases", variant_id: "variants" },
    sales: { customer_id: "customers" },
    sale_lines: { sale_id: "sales", variant_id: "variants" },
    shipments: { sale_id: "sales" },
    shipment_lines: { shipment_id: "shipments", sale_line_id: "sale_lines" },
    returns: { sale_id: "sales" },
    return_lines: { return_id: "returns", shipment_line_id: "shipment_lines" },
    inventory_movements: { variant_id: "variants" },
    notification_outbox: { sale_id: "sales" },
  };
  const optionalMovementLinks = {
    purchase_line_id: "purchase_lines",
    shipment_line_id: "shipment_lines",
    return_line_id: "return_lines",
  };
  const paymentLinks = { purchase_id: "purchases", sale_id: "sales", return_id: "returns" };
  const attachmentLinks = {
    purchase: "purchases",
    sale: "sales",
    return: "returns",
    shipment: "shipments",
    logistics: "sales",
  };

  function inspectBackupRecords(data, evidence = [], environment) {
    require(object(data) && tables.every((t) => Array.isArray(data[t])), "账套表不完整");
    require(data.shops.length === 1 &&
      ["demo", "production"].includes(environment) &&
      data.shops[0]?.environment === environment &&
      data.shop_members.length === 0, "账套环境或成员不匹配，不能读取正式或角色账户数据");
    const all = Object.fromEntries(tables.map((t) => [t, new Map()]));
    const shopId = data.shops[0].id;
    for (const t of tables)
      for (const row of data[t]) {
        require(object(row) && validId(row.id) && !all[t].has(row.id), t + " 存在缺失或重复编号");
        if (t !== "shops") require(row.shop_id === shopId, t + " 账套归属不一致");
        all[t].set(row.id, row);
      }
    const linked = (t, id) => {
      require(validId(id) && all[t]?.has(id), "关联记录缺失：" + t);
      return all[t].get(id);
    };
    for (const [t, refs] of Object.entries(baseLinks))
      for (const row of data[t]) for (const [f, target] of Object.entries(refs)) linked(target, row[f]);
    const { stock, reserved } = backupStockIntegrity(data, {
      require,
      positive,
      safeSum,
      linked,
      nonempty,
      validId,
      optionalMovementLinks,
    });
    let receipts = 0,
      purchasePayments = 0,
      refunds = 0,
      voided = 0;
    const collectedBySale = new Map(),
      cancellationBySale = new Map();
    for (const row of data.payments) {
      const refs = Object.keys(paymentLinks).filter((f) => nonempty(row[f]));
      require(refs.length === 1, "收付款缺少唯一来源单");
      const f = refs[0],
        order = linked(paymentLinks[f], row[f]);
      const amount = amountInCents(row.amount);
      // Cancellation is the one supported outgoing cash event linked directly to a sale,
      // not a return record. Keep the original receipt and classify the refund separately.
      if (row.cancel_refund === true) {
        require(f === "sale_id" &&
          row.direction === "支出" &&
          order.status === "已取消" &&
          !row.voided_at &&
          !cancellationBySale.has(row.sale_id), "取消退款流水来源、状态或次数不正确");
        cancellationBySale.set(row.sale_id, amount);
        refunds = safeSum(refunds, amount);
        continue;
      }
      require(row.direction === (f === "sale_id" ? "收入" : "支出"), "收付款方向不正确");
      if (row.voided_at) voided++;
      else if (f === "sale_id") {
        receipts = safeSum(receipts, amount);
        collectedBySale.set(row.sale_id, safeSum(collectedBySale.get(row.sale_id) ?? 0, amount));
      } else if (f === "purchase_id") purchasePayments = safeSum(purchasePayments, amount);
      else refunds = safeSum(refunds, amount);
    }
    for (const [saleId, amount] of cancellationBySale)
      require(collectedBySale.get(saleId) === amount, "取消退款与原单实际收款不一致");
    let photoBytes = 0;
    for (const row of data.attachments) {
      const typed = Object.hasOwn(attachmentLinks, row.business_type) && nonempty(row.business_id);
      if (typed) linked(attachmentLinks[row.business_type], row.business_id);
      else {
        const refs = Object.keys(paymentLinks).filter((f) => nonempty(row[f]));
        require(refs.length === 1, "附件缺少唯一关联单据");
        linked(paymentLinks[refs[0]], row[refs[0]]);
      }
      if (row.photo_ref !== undefined) {
        require(row.photo_ref === row.id &&
          row.photo === undefined &&
          Number.isSafeInteger(row.photo_size) &&
          row.photo_size > 0, "照片编号不正确");
        photoBytes = safeSum(photoBytes, Math.floor(row.photo_size * 0.75));
        continue;
      }
      require(typeof row.photo === "string" && row.photo.startsWith(jpegPrefix), "仅有附件链接，尚不能完整恢复");
      photoBytes = safeSum(photoBytes, jpegBytes(row.photo.slice(jpegPrefix.length)));
    }
    require(Array.isArray(evidence), "物流附件格式不正确");
    const evidenceIds = new Set();
    for (const row of evidence) {
      require(object(row) && validId(row.id) && !evidenceIds.has(row.id), "物流附件编号无效或重复");
      evidenceIds.add(row.id);
      linked("shipments", row.shipment_id);
      photoBytes = safeSum(photoBytes, jpegBytes(row.jpeg_base64));
    }
    const originalTickets = ["purchases", "sales", "shipments", "returns"].reduce(
      (n, t) => n + data[t].filter((row) => object(row.receipt_snapshot)).length,
      0,
    );
    return {
      records: Object.fromEntries(tables.map((t) => [t, data[t].length])),
      originalTickets,
      stock,
      reserved,
      receipts,
      purchasePayments,
      refunds,
      voided,
      attachmentCount: data.attachments.length + evidence.length,
      photoBytes,
    };
  }

  return { tables, inspectBackupRecords, bytesTo64, bytesFrom64 };
})();

// data/cloud
const V3Cloud = (() => {
  const API = "https://gyetpewkngwpcpckcfex.supabase.co",
    PUBLIC = "sb_publishable_lqAjpkJ_e5ti9t7S-8q7XA_Ax7xIWJu",
    APP_PAGE = "https://syict001.github.io/shoe-inventory/v3-tokyo/", // 验证邮件和重置邮件点开后回到这里
    IDLE_LIMIT = 3e4, // 连续 30 秒没有任何数据才算断开
    PHOTO_BACKUP_LIMIT = 6e7, // 每个备份文件最多放约 60 MB 照片，再多就分成几个文件，不然手机会吃不消
    BACKUP_LIMIT = 256 * 1024 * 1024,
    PHOTO_FORMAT = "bailing-photos-encrypted-v1";
  let session = null,
    revision = 0,
    sessionDeadline = 0;

  const LOGIN_LOST = "登录已失效，请重新登录。",
    API_ERRORS = {
      invalid_credentials: "邮箱或登录密码不正确",
      email_not_confirmed: "请先验证邮箱",
      email_address_not_authorized: "系统还没有开通对外发邮件，请联系管理员。",
      over_email_send_rate_limit: "邮件发送太频繁，请过一小时再试。",
      user_already_exists: "这个邮箱已经注册过，请直接登录。",
      email_exists: "这个邮箱已经注册过，请直接登录。",
      email_address_invalid: "这个邮箱地址不能用，请检查后再试。",
      signup_disabled: "现在不开放注册，请联系管理员。",
      user_banned: "这个账号已停用，请联系管理员。",
      weak_password: "登录密码太简单，请换一个更长的。",
      same_password: "新旧登录密码不能相同。",
      otp_expired: "邮件链接已失效，请重新申请。",
      bad_jwt: LOGIN_LOST,
      session_not_found: LOGIN_LOST,
      refresh_token_not_found: LOGIN_LOST,
      PGRST301: LOGIN_LOST,
      22023: "服务器没有接受这次的内容，请刷新页面后再试；还不行请联系管理员。",
      25006: "数据库暂时只能看、不能存，请联系管理员。",
      42501: "这个账号没有权限做这项操作，请核对登录的账号。",
      53100: "数据库空间已满，请联系管理员。",
      57014: "服务器处理太慢，请稍后再试。",
    };
  // 服务器给的英文说明店主看不懂，都换成中文；认不出的带上编号，方便查原因
  function apiError(status2, v) {
    const code = String(v?.error_code || v?.code || ""),
      text = v?.msg || v?.message || v?.error_description || "";
    if (/[\u4e00-\u9fff]/.test(text)) return text;
    if (Object.hasOwn(API_ERRORS, code)) return API_ERRORS[code];
    if (status2 === 429) return "请求过于频繁，请稍后重试";
    if (status2 === 401) return LOGIN_LOST;
    if (status2 === 540) return "数据库已暂停，请联系管理员恢复。";
    return "服务器暂时出错，请稍后再试（" + (code || status2) + "）";
  }
  async function readText(response, alive) {
    if (!response.body?.getReader) return response.text();
    const reader = response.body.getReader(),
      decoder = new TextDecoder();
    let out = "",
      size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return out + decoder.decode();
      alive();
      out += decoder.decode(value, { stream: true });
      size += value.length;
      if (size > 3e5 && !paging) document.dispatchEvent(new CustomEvent("bailing-download", { detail: size }));
    }
  }
  async function req(path2, method = "GET", body, bearer = session == null ? void 0 : session.access_token) {
    if (sessionDeadline && Date.now() >= sessionDeadline && bearer && bearer === session?.access_token)
      throw Error("本次登录已满 1 小时，请重新登录。");
    // 只要还在传数据就不中断；上传看不到进度，按大小给足时间（约每秒 20 KB）。
    const payload = body === void 0 ? void 0 : JSON.stringify(body),
      ctl = appAbortController();
    let timer = setTimeout(() => ctl.abort(), IDLE_LIMIT + (payload ? payload.length / 20 : 0));
    const alive = () => {
      clearTimeout(timer);
      timer = setTimeout(() => ctl.abort(), IDLE_LIMIT);
    };
    try {
      const r = await fetch(API + path2, {
          method,
          headers: {
            apikey: PUBLIC,
            "Content-Type": "application/json",
            ...(bearer ? { Authorization: "Bearer " + bearer } : {}),
          },
          signal: ctl.signal,
          cache: "no-store",
          ...(payload === void 0 ? {} : { body: payload }),
        }),
        raw = await readText(r, alive);
      let v = null;
      try {
        v = raw ? JSON.parse(raw) : null;
      } catch (e2) {
        if (r.ok) throw Error("服务器响应异常");
      }
      if (!r.ok) {
        const message = apiError(r.status, v);
        throw Object.assign(Error(message), { loginLost: message === LOGIN_LOST && !!session });
      }
      return v;
    } catch (err) {
      if (err?.name === "AbortError") throw Error("网络太慢或已经断开，请换个网络再试。");
      if (err instanceof TypeError) throw Error("连不上服务器，请检查网络后再试。");
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  function setSession(v) {
    var _a;
    if (!(v != null && v.access_token) || !((_a = v == null ? void 0 : v.user) != null && _a.id))
      throw Error("登录响应异常");
    if (v.expires_at && v.expires_in) noteServerTime((v.expires_at - v.expires_in) * 1000); // 登录回应里有服务器时间
    if (!sessionDeadline) sessionDeadline = Date.now() + 3600000;
    session = { ...v, expires_at: Date.now() / 1e3 + Number(v.expires_in || 3600) };
  }
  async function signIn(email, password) {
    clear();
    const epoch = precheckEpoch;
    const v = await req("/auth/v1/token?grant_type=password", "POST", { email, password }, "");
    if (epoch !== precheckEpoch) throw Error("登录已结束，请重新登录。");
    setSession(v);
    void req("/rest/v1/rpc/inventory_v3_visit_auth_login", "POST", {}, session.access_token).catch(() => {});
    return session.user;
  }
  async function signUp(email, password) {
    await req("/auth/v1/signup?redirect_to=" + encodeURIComponent(APP_PAGE), "POST", { email, password }, "");
  }
  async function requestPasswordReset(email) {
    await req("/auth/v1/recover?redirect_to=" + encodeURIComponent(APP_PAGE), "POST", { email }, "");
  }
  async function refresh(context = sessionIdentity()) {
    requireSession(context);
    const now = Date.now(),
      deadline = context.deadline;
    const expires = 1000 * session.expires_at;
    if (expires < now + 60000 && (expires <= now + 2000 || deadline > now + 60000)) {
      const v = await req(
        "/auth/v1/token?grant_type=refresh_token",
        "POST",
        { refresh_token: session.refresh_token },
        "",
      );
      requireSession(context);
      if (v?.user?.id !== context.owner) throw Error("登录账号已变化");
      setSession(v);
    }
  }
  let relational = null,
    relOwner = null,
    relContext = null,
    opening = null;
  const prefix = "/rest/v1/rpc/inventory_v3_inc_prod_";
  let precheckOwner = null,
    precheckEpoch = 0,
    paging = false;
  function sessionIdentity() {
    return { owner: session?.user?.id, epoch: precheckEpoch, deadline: sessionDeadline };
  }
  function requireSession(c) {
    if (!c.owner && !session?.user?.id) throw Error("请先登录");
    if (
      !c.owner ||
      c.owner !== session?.user?.id ||
      c.epoch !== precheckEpoch ||
      c.deadline !== sessionDeadline ||
      Date.now() >= c.deadline
    )
      throw Error("登录已结束，请重新登录。");
  }
  async function currentCall(name, args, context = sessionIdentity()) {
    requireSession(context);
    await refresh(context);
    requireSession(context);
    const bearer = session.access_token;
    const result = await req(prefix + name, "POST", args, bearer);
    requireSession(context);
    return result;
  }
  // 整本下载，用在新设备第一次打开、备份和资料对不上时
  async function wholeLedger(context = sessionIdentity()) {
    const call = (name, args) => currentCall(name, args, context);
    paging = true;
    try {
      return await makeLedgerDownload({
        start: () => call("load_start", {}),
        page: (table, after, limit) => call("load_page", { p_table: table, p_after: after, p_limit: limit }),
        load: (revision) => {
          if (revision === null) paging = false; // 小账套一次取完，照旧按大小显示进度
          return call("load", { p_revision: revision });
        },
        progress: (percent) => document.dispatchEvent(new CustomEvent("bailing-download", { detail: { percent } })),
      })();
    } finally {
      paging = false;
    }
  }
  function activeRelational() {
    const context = sessionIdentity(),
      owner = context.owner;
    requireSession(context);
    if (!relational || relOwner !== owner) {
      relational?.clear();
      relOwner = owner;
      relContext = context;
      relational = RelationalClient(
        owner,
        {
          load: async (revision) =>
            revision !== null
              ? currentCall("load", { p_revision: revision }, context)
              : (opening?.owner === owner && opening.rows) || wholeLedger(context),
          save: (revision, id, payload) =>
            currentCall("save", { p_expected: revision, p_write_id: id, p_payload: payload }, context),
          loadAt: (revision) => currentCall("load_past", { p_revision: revision }, context),
          putPhoto: (id, body) => currentCall("photo_put", { p_id: id, p_body: body }, context),
          getPhotos: (ids) => currentCall("photo_get", { p_ids: ids }, context),
        },
        "prod",
      );
    }
    return relational;
  }
  // 登录时已经下载过一次，解锁时直接用，不再下第二遍
  async function status() {
    const owner = session?.user?.id,
      saved = await ledgerCache.read(owner);
    let rows = saved ? await currentCall("load", { p_revision: saved.revision }) : await wholeLedger(),
      merged = null;
    if (saved && rows) {
      merged = ledgerCache.merge(saved, rows);
      if (merged) rows = { ...merged.row, fromCache: true };
    }
    opening = rows ? { owner, rows, keep: !merged || merged.changes > 200, tries: 0 } : null;
    return !!rows;
  }
  function hasBackupPrecheck() {
    const user = session?.user,
      role = user?.app_metadata?.inventory_role;
    return (
      sessionDeadline > Date.now() &&
      !!user?.id &&
      user.id === precheckOwner &&
      relOwner === user.id &&
      !!relational &&
      !user.is_anonymous &&
      ["prod", undefined].includes(user.app_metadata?.inventory_env) &&
      ["owner", undefined].includes(role)
    );
  }
  async function unlock(pass, confirm) {
    const owner = session?.user?.id,
      epoch = precheckEpoch;
    const first = opening;
    let data;
    try {
      data = await activeRelational().unlock(pass, confirm);
    } catch (err) {
      // 密码输错先让人重输；本机留的那份对不上，就整本重新下载
      if (!first?.rows.fromCache || opening !== first || (err.wrongKey && ++first.tries < 2)) throw err;
      await ledgerCache.drop(owner);
      opening = null;
      data = await activeRelational().unlock(pass, confirm);
    }
    if (!owner || owner !== session?.user?.id || epoch !== precheckEpoch || Date.now() >= sessionDeadline)
      throw Error("登录已结束，请重新登录。");
    precheckOwner = owner;
    if (first && first === opening && first.keep) {
      const { revision: at, write_id, payload } = first.rows;
      if (payload.version === 2) void ledgerCache.write(owner, { revision: at, write_id, payload });
    }
    opening = null; // 打开以后都读最新的
    return data;
  }
  // 解密并核对备份；只读，不写入账套。
  async function readBackup(file, password, current, photoFiles = []) {
    const owner = session?.user?.id,
      epoch = precheckEpoch;
    const valid = () => current() && epoch === precheckEpoch && owner === session?.user?.id && hasBackupPrecheck();
    let scratch;
    try {
      if (
        !valid() ||
        typeof file !== "string" ||
        file.length > BACKUP_LIMIT ||
        typeof password !== "string" ||
        password.length < 12 ||
        password.length > 512
      )
        throw Error();
      const archive = JSON.parse(file);
      if (
        archive?.format !== "bailing-relational-encrypted-v1" ||
        archive.environment !== "prod" ||
        !Number.isSafeInteger(archive.revision) ||
        archive.revision < 1 ||
        archive.revision > 2147483647 ||
        !archive.payload
      )
        throw Error();
      await refresh();
      if (!valid()) throw Error();
      scratch = RelationalClient(
        owner,
        {
          load: async () => archive,
          save: async () => {
            throw Error("只读预检不可保存");
          },
        },
        "prod",
      );
      const data = await scratch.unlock(password, password);
      if (!valid() || data.shops?.length !== 1 || data.shops[0].environment !== "production") throw Error();
      const report = backupValidation.inspectBackupRecords(data, [], "production");
      if (!valid()) throw Error();
      // 服务器上已经没有的照片，从备份里取出来，保存时会重新上传
      const onServer = new Set(await currentCall("photo_ids", {}));
      const missing = new Set(data.attachments.map((r) => r.photo_ref).filter((x) => x && !onServer.has(x))),
        found = {};
      const collect = (photos) => {
        for (const [x, body] of Object.entries(photos || {})) if (missing.has(x)) found[x] = body;
      };
      collect(archive.photos);
      for (const extra of photoFiles) {
        const pack = JSON.parse(await extra.text());
        if (!valid() || pack?.format !== PHOTO_FORMAT || pack.environment !== "prod") throw Error();
        collect(pack.photos);
      }
      let lostPhotos = 0;
      for (const row of data.attachments) {
        if (!missing.has(row.photo_ref)) continue;
        const body = found[row.photo_ref];
        if (!body) {
          lostPhotos++;
          continue;
        }
        row.photo = await scratch.openPhoto(row.photo_ref, body);
        delete row.photo_ref;
        delete row.photo_size;
      }
      if (!valid()) throw Error();
      return { report: { revision: archive.revision, ...report, lostPhotos }, data };
    } catch {
      throw Error("备份校验失败：请核对原账号、原账套密码、格式和文件");
    } finally {
      scratch?.clear();
    }
  }

  async function save(data) {
    const context = sessionIdentity();
    await activeRelational().save(data);
    requireSession(context);
  }
  async function sync(onlyChanges = false) {
    const owner = session?.user?.id,
      epoch = precheckEpoch;
    const data = await activeRelational().sync(onlyChanges);
    if (!owner || owner !== session?.user?.id || epoch !== precheckEpoch || Date.now() >= sessionDeadline)
      throw Error("登录已结束，请重新登录。");
    return data;
  }
  function clear() {
    precheckOwner = null;
    precheckEpoch++;
    document.dispatchEvent(new Event("bailing-backup-session-end"));
    relational?.clear();
    relational = null;
    relOwner = null;
    relContext = null;
    opening = null;
    session = null;
    sessionDeadline = 0;
  }
  function loginDeadline() {
    return sessionDeadline;
  }
  function expireLogin() {
    const bearer = session?.access_token;
    clear();
    if (bearer) void req("/auth/v1/logout?scope=local", "POST", void 0, bearer).catch(() => {});
  }
  // 登录到期只作废这次登录，账套留在内存里；同一账号重新登录后接着用。
  function pauseLogin() {
    const bearer = session?.access_token;
    if (!bearer) return;
    session = { ...session, access_token: "", refresh_token: "" };
    void req("/auth/v1/logout?scope=local", "POST", void 0, bearer).catch(() => {});
  }
  function resumeLogin(v, owner, epoch) {
    if (epoch !== precheckEpoch || !session || session.user.id !== owner) throw Error("登录已结束，请重新登录。");
    if (v?.user?.id !== owner) throw Error("请用刚才的账号登录。");
    sessionDeadline = 0;
    setSession(v);
    if (relContext) relContext.deadline = sessionDeadline;
  }
  async function resumeWithPassword(password) {
    const owner = session?.user?.id,
      epoch = precheckEpoch;
    resumeLogin(
      await req("/auth/v1/token?grant_type=password", "POST", { email: session?.user?.email, password }, ""),
      owner,
      epoch,
    );
  }
  async function resumeWithPasskey() {
    const owner = session?.user?.id,
      epoch = precheckEpoch;
    resumeLogin(await passkeySession(), owner, epoch);
  }
  async function logout() {
    expireLogin();
  }
  async function changeLoginPassword(current, password) {
    const context = sessionIdentity();
    requireSession(context);
    const email = session.user.email;
    if (!email) throw Error("请先登录");
    let fresh,
      installed = false;
    try {
      fresh = await req("/auth/v1/token?grant_type=password", "POST", { email, password: current }, "").catch((err) => {
        throw err.message === API_ERRORS.invalid_credentials ? Error("当前登录密码不正确。") : err;
      });
      requireSession(context);
      if (!fresh?.access_token || fresh.user?.id !== context.owner) throw Error("账号状态已变化，请重新登录。");
      const updated = await req("/auth/v1/user", "PUT", { password, current_password: current }, fresh.access_token);
      requireSession(context);
      const verified = updated?.user || updated;
      if (verified?.id !== context.owner) throw Error("修改未确认，请重新登录核对。");
      setSession({ ...fresh, user: verified });
      installed = true;
    } finally {
      if (!installed && fresh?.access_token && fresh.access_token !== session?.access_token)
        void req("/auth/v1/logout?scope=local", "POST", void 0, fresh.access_token).catch(() => {});
    }
  }

  const ledgerVersion = () => relational?.version() || 0;
  async function warehouse(name, args) {
    const context = sessionIdentity();
    await refresh(context);
    const result = await req("/rest/v1/rpc/inventory_v3_wh_prod_" + name, "POST", args, session.access_token);
    requireSession(context);
    return result;
  }
  const warehouseAccounts = makeWarehouseOwnerApi({
    url: API,
    key: PUBLIC,
    getAccessToken: async () => {
      await refresh();
      return session.access_token;
    },
  });
  // 服务器保留最近 100 次保存前的版本
  async function ledgerHistory() {
    return currentCall("history", {});
  }
  async function readVersion(version) {
    const context = sessionIdentity(),
      data = await activeRelational().readVersion(version);
    requireSession(context);
    return { report: backupValidation.inspectBackupRecords(data, [], "production"), data };
  }
  async function encryptedBackup() {
    const row = await wholeLedger();
    if (!row) throw Error("云端资料不存在");
    const { photos, rest, absent } = await photoPack(row.payload.rows.attachments.map((x) => x.id));
    return {
      archive: {
        format: "bailing-relational-encrypted-v1",
        environment: "prod",
        ...row,
        photos,
        photos_elsewhere: rest.length,
      },
      rest,
      absent,
    };
  }
  // 取一个文件放得下的照片（密文）。rest 是还没放进来的，absent 是云端也没有的。
  async function photoPack(ids) {
    const photos = {};
    let size = 0,
      at = 0,
      absent = 0;
    for (; at < ids.length && size < PHOTO_BACKUP_LIMIT; at += 20) {
      const wanted = ids.slice(at, at + 20),
        part = await currentCall("photo_get", { p_ids: wanted });
      for (const id of wanted) {
        if (!part[id]) {
          absent++;
          continue;
        }
        photos[id] = part[id];
        size += part[id].length;
      }
    }
    return { photos, rest: ids.slice(at), absent };
  }
  async function encryptedPhotos(ids, revision, part) {
    const { photos, rest, absent } = await photoPack(ids);
    return { archive: { format: PHOTO_FORMAT, environment: "prod", revision, part, photos }, rest, absent };
  }
  const photo = (id) => activeRelational().photo(id);
  async function visitList(device, limit = 200) {
    return (await refresh(), req("/rest/v1/rpc/inventory_v3_visit_list", "POST", { p_device: device, p_limit: limit }));
  }
  // 统计画面只有开发者账号能用，服务器会再核对一次
  async function usageAdmin(name, args) {
    return (await refresh(), req("/rest/v1/rpc/inventory_v3_usage_" + name, "POST", args));
  }
  // 按钮统计自己上传，不排在业务请求里，也不会触发重新登录
  function usageLogin() {
    return session?.access_token && session.user?.id ? { who: session.user.id, token: session.access_token } : null;
  }
  async function visitClear() {
    return (await refresh(), req("/rest/v1/rpc/inventory_v3_visit_clear", "POST", {}));
  }
  async function visitBind(code, device) {
    return (await refresh(), req("/rest/v1/rpc/inventory_v3_visit_bind", "POST", { p_code: code, p_device: device }));
  }
  async function recoverAccount(token) {
    const user = await req("/auth/v1/user", "GET", void 0, token);
    if (!user?.id || !user.email) throw Error("邮件链接无效。");
    return { id: user.id, email: user.email };
  }
  async function recoverPassword(token, account, password) {
    if ((await recoverAccount(token)).id !== account) throw Error("账号不匹配。");
    const result = await req("/auth/v1/user", "PUT", { password }, token);
    if (result?.id !== account) throw Error("无法确认密码已更改。");
    try {
      await req("/auth/v1/logout?scope=local", "POST", void 0, token);
    } catch (_) {}
  }
  async function isVisitDeveloper() {
    const email = String(session?.user?.email || "").toLowerCase();
    if (!email || !crypto.subtle) return false;
    try {
      const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email)));
      return (
        Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("") ===
        "71d868ac624346d67a0be537d2c6256e2dd0ad76e5925cd3e1ff06c82cbe9ac1"
      );
    } catch (_) {
      return false;
    }
  }
  function canUsePasskeys() {
    return (
      typeof PublicKeyCredential === "function" &&
      window.isSecureContext &&
      !!navigator.credentials?.get &&
      !!navigator.credentials?.create
    );
  }
  function decodePasskeyValue(s) {
    if (typeof s !== "string" || !/^[A-Za-z0-9_-]+=*$/.test(s)) throw Error("通行密钥选项无效");
    const normalized = s.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
    return Uint8Array.from(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")), (x) => x.charCodeAt(0));
  }
  function encodePasskeyValue(v) {
    return btoa(Array.from(new Uint8Array(v), (x) => String.fromCharCode(x)).join(""))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }
  function passkeyOptions(o, create) {
    if (!o || typeof o.challenge !== "string") throw Error("通行密钥选项无效");
    if ((create ? o.rp?.id : o.rpId) !== "syict001.github.io" || location.hostname !== "syict001.github.io")
      throw Error("通行密钥网址设置不正确。");
    const parse = create
      ? PublicKeyCredential.parseCreationOptionsFromJSON
      : PublicKeyCredential.parseRequestOptionsFromJSON;
    if (typeof parse === "function") return parse.call(PublicKeyCredential, o);
    const p = { ...o, challenge: decodePasskeyValue(o.challenge) };
    if (create) p.user = { ...o.user, id: decodePasskeyValue(o.user?.id) };
    const k = create ? "excludeCredentials" : "allowCredentials";
    if (Array.isArray(o[k])) p[k] = o[k].map((c) => ({ ...c, id: decodePasskeyValue(c.id) }));
    return p;
  }
  function passkeyResponse(c, create) {
    if (!c?.response || c.type !== "public-key") throw Error("没有取得通行密钥。");
    if (typeof c.toJSON === "function") return c.toJSON();
    const r = c.response;
    const response = { clientDataJSON: encodePasskeyValue(r.clientDataJSON) };
    if (create) {
      response.attestationObject = encodePasskeyValue(r.attestationObject);
      if (r.getTransports) response.transports = r.getTransports();
    } else {
      response.authenticatorData = encodePasskeyValue(r.authenticatorData);
      response.signature = encodePasskeyValue(r.signature);
      response.userHandle = r.userHandle ? encodePasskeyValue(r.userHandle) : null;
    }
    return {
      id: c.id,
      rawId: encodePasskeyValue(c.rawId),
      type: c.type,
      authenticatorAttachment: c.authenticatorAttachment || undefined,
      clientExtensionResults: c.getClientExtensionResults(),
      response,
    };
  }
  // 先向服务器要好资料，点按钮时直接叫出手机的确认窗口；中间隔着慢网络，苹果手机会不肯弹
  async function preparePasskey() {
    if (!canUsePasskeys()) throw Error("请在支持通行密钥的 Safari 或 Chrome 中打开。");
    await refresh();
    const s = session;
    const p = await req("/auth/v1/passkeys/registration/options", "POST", {}, s.access_token);
    const options = passkeyOptions(p.options, true);
    options.authenticatorSelection = { ...options.authenticatorSelection, userVerification: "required" };
    return { s, p, options };
  }
  async function enrollPasskey({ s, p, options }) {
    if (session?.user?.id !== s.user.id) throw Error("登录账号已切换，请重新操作。");
    const credential = await navigator.credentials.create({ publicKey: options });
    if (session?.user?.id !== s.user.id) throw Error("登录账号已切换，请重新操作。");
    const v = await req(
      "/auth/v1/passkeys/registration/verify",
      "POST",
      { challenge_id: p.challenge_id, credential: passkeyResponse(credential, true) },
      session.access_token,
    );
    if (!v?.id) throw Error("尚未确认通行密钥已保存。");
    return v;
  }
  async function passkeySession() {
    if (!canUsePasskeys()) throw Error("请在支持通行密钥的 Safari 或 Chrome 中打开。");
    const p = await req("/auth/v1/passkeys/authentication/options", "POST", {}, "");
    const options = passkeyOptions(p.options, false);
    options.userVerification = "required";
    const credential = await navigator.credentials.get({ publicKey: options });
    return req(
      "/auth/v1/passkeys/authentication/verify",
      "POST",
      { challenge_id: p.challenge_id, credential: passkeyResponse(credential, false) },
      "",
    );
  }
  async function passkeySignIn() {
    const v = await passkeySession();
    clear();
    setSession(v);
    void req("/rest/v1/rpc/inventory_v3_visit_auth_login", "POST", {}, session.access_token).catch(() => {});
    return session.user;
  }
  return {
    loginDeadline,
    expireLogin,
    pauseLogin,
    resumeWithPassword,
    resumeWithPasskey,
    accountEmail: () => session?.user?.email || "",
    preparePasskey,
    enrollPasskey,
    passkeySignIn,
    canUsePasskeys,
    isVisitDeveloper,
    recoverAccount,
    recoverPassword,
    signIn,
    signUp,
    requestPasswordReset,
    status,
    unlock,
    save,
    sync,
    logout,
    clear,
    visitList,
    visitClear,
    usageAdmin,
    usageLogin,
    visitBind,
    encryptedBackup,
    encryptedPhotos,
    photo,
    changeLoginPassword,
    hasBackupPrecheck,
    readBackup,
    ledgerHistory,
    ledgerVersion,
    warehouse,
    warehouseAccounts,
    readVersion,
    precheckBackup: async (...input) => (await readBackup(...input)).report,
  };
})();

// domain/money
const cents = (n) => Math.round(Number(n) * 100),
  yuan = (n) => n / 100,
  sumC = (rows, fn) => rows.reduce((n, r) => n + fn(r), 0),
  fdate = (value) => {
    const t = new Date(value);
    return Number.isNaN(+t)
      ? ""
      : new Intl.DateTimeFormat("sv-SE", {
          timeZone: "Asia/Shanghai",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(t);
  };

// app/state
const businessListOrders = new Map();

const ff = (n) => formatFinanceCents(n);

("use strict");

("use strict");

const CASH_DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

const BUSINESS_TIMEZONE = "Asia/Shanghai";

const businessDateFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: BUSINESS_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const readOnlyFinanceState = { tab: "receivables", when: "today", search: "", flowKind: "all", from: "", to: "" };

const readOnlyFinanceTabs = Object.freeze({
  receivables: "客户欠款",
  payables: "待付货款",
  refunds: "待退款",
  unconfirmed: "退款待核",
  flows: "收付流水",
  profit: "毛利",
});

const root = document.getElementById("app"),
  nav = document.getElementById("nav"),
  dlg = document.getElementById("detail");

let d,
  screen = "home",
  mode = "gate",
  saving = !1,
  cloudBlocked = !1;

// 客户欠款、待付货款、按月对账各自的筛选、排序和展开了哪几家
const debtListState = {
  sale: { filter: "open", page: 1, sort: "debt", direction: -1, open: new Set() },
  purchase: { filter: "open", page: 1, sort: "debt", direction: -1, open: new Set() },
};

const monthlyStatementUI = {
  month: "",
  side: "customer",
  customer: { page: 1, sort: "closing", direction: -1, open: new Set() },
  supplier: { page: 1, sort: "closing", direction: -1, open: new Set() },
};

let navSession = "",
  navState = null,
  navClosePending = null,
  draftTouched = false;

const screenNames = new Set([
  "home",
  "purchase",
  "sale",
  "ship",
  "stock",
  "stockboxes",
  "return",
  "finance",
  "customers",
  "suppliers",
  "records",
]);

let shipFilterKey = "all";

root.addEventListener("input", (ev) => {
  if (ev.isTrusted && ["purchase", "sale"].includes(screen)) draftTouched = true;
});

root.addEventListener("change", (ev) => {
  if (ev.isTrusted && ["purchase", "sale"].includes(screen)) draftTouched = true;
});

window.addEventListener("popstate", (ev) => {
  if (mode === "gate" || !navSession) return;
  const previous = navState,
    target = ev.state;
  if (!target || target.shoeNav !== navSession || !screenNames.has(target.screen)) {
    if (previous && screen !== "home") {
      navWrite(previous);
      if (!saving) route("home");
    }
    return;
  }
  const pending = navClosePending;
  navClosePending = null;
  if (!saving && !pending && target.screen !== screen && offerSupplierWorkDraftBeforeLeave(() => history.back())) {
    navWrite(previous || navSnapshot());
    return;
  }
  if (saving || (!pending && target.screen !== screen && !mayLeaveDraft())) {
    navWrite(previous || navSnapshot());
    if (saving) appAlert("正在保存，请稍候再返回。", "note");
    return;
  }
  if (!pending && dlg.open && !["detail", "zoom", "wheel"].includes(target.layer) && !mayLeaveDialog()) {
    navWrite(previous || navSnapshot("detail"));
    return;
  }
  navState = target;
  const wheel = document.getElementById("shoeSelectWheel");
  if (wheel?.open && target.layer !== "wheel") wheel.close();
  const zoom = document.getElementById("textZoom");
  if (zoom?.open && target.layer !== "zoom" && target.layer !== "wheel") zoom.close();
  if (dlg.open && target.layer !== "detail" && target.layer !== "zoom" && target.layer !== "wheel") {
    if (pending === "detail") {
      navWrite(navSnapshot("detail", target.depth + 1));
      return;
    }
    if (returnToManagement()) {
      navWrite(navSnapshot("detail", target.depth + 1)); // 手机返回键也先回到管理
      return;
    }
    dlg.close();
  }
  if (
    (target.layer === "wheel" && !wheel?.open) ||
    (target.layer === "zoom" && !zoom?.open) ||
    (target.layer === "detail" && !dlg.open)
  ) {
    navWrite({ ...target, layer: "" }, true);
  }
  if (pending && target.screen !== screen) {
    navWrite(navSnapshot("", target.depth + 1)); // 刚关弹窗就切了页：留在新页，不带回去
  } else if (target.screen !== screen) {
    filter = target.filter || "all";
    shipFilterKey = target.shipFilter || "all";
    returnView = target.returnFilter || "pending";
    returnPageNo = 1;
    route(target.screen, true);
  } else if (screen === "records" && target.filter !== filter) {
    // Closing a picker popped the old URL state, not a user request to restore the old selection.
    if (pending === "wheel") navWrite({ ...target, filter }, true);
    else {
      filter = target.filter || "all";
      render();
    }
  } else if (screen === "ship" && (target.shipFilter || "all") !== shipFilterKey) {
    // 滚轮关闭也会走到这里，要留住刚选的状态
    if (pending === "wheel") navWrite({ ...target, shipFilter: shipFilterKey }, true);
    else {
      shipFilterKey = target.shipFilter || "all";
      render();
    }
  } else if (screen === "return" && (target.returnFilter || "pending") !== returnView) {
    returnView = target.returnFilter || "pending";
    returnPageNo = 1;
    render();
  }
});

navigationDialog(dlg, "detail");

const e = (s) =>
    String(s != null ? s : "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    ),
  fmt = (n) => "¥" + money(n).toFixed(2),
  dt = (x) =>
    beijingDateKey(x) ? beijingClock(x).toISOString().slice(0, 19).replace("T", " ") + "（北京时间）" : "日期未记录",
  items = [
    ["home", "⌂", "首页"],
    ["purchase", "↓", "进货"],
    ["sale", "＋", "销售"],
    ["ship", "⇢", "发货"],
    ["stock", "▤", "库存"],
    ["return", "↶", "退货"],
    ["finance", "¥", "对账"],
  ],
  // use 是按钮的固定编号（见 data/usage-buttons.js），改名字、换语言都不要改它
  btn = (use, label2, action, cls = "secondary") =>
    '<button type="button"' +
    (use ? ' data-use="' + use + '"' : "") +
    ' class="' +
    cls +
    '" data-action="' + e(action) + '">' + e(label2) + "</button>";

let loginDeadlineTimer = 0;

const warehouseDesk = { busy: false, enabled: false, version: 0, checkedAt: 0, syncedAt: 0, error: "", problems: [] };

let warehouseSnapshot = null,
  warehouseLoading = false,
  warehouseConfirming = false;
