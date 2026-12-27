"use strict";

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
  ticketFile: "销售单文件",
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
detail.print|打印小票
detail.pdf|存 PDF（带章）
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
receipt.print|打印
receipt.pdf|存 PDF（带章）
ticketFile.back|销售单文件返回
ticketFile.share|分享 PDF
ticketFile.save|保存 PDF
receipt.close|关闭
transactions.close|客户交易记录关闭
transactions.back|交易记录返回客户详情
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
parties.detail|查看客户或供货商详情
parties.detailClose|客户或供货商详情关闭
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
manage.recovery|数据密码恢复码
manage.recoverySubmit|恢复码核对密码
manage.recoveryMail|恢复码发到自己邮箱
manage.recoveryCopy|复制恢复码
manage.recoveryClose|恢复码关闭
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
backup.saveFile|保存备份文件
backup.saveSkip|不保存备份文件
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
login.guest|免登录体验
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
