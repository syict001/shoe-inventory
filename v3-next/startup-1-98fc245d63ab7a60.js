"use strict";
// shared/polyfills
var globalThis = window;

(typeof Object.fromEntries != "function" &&
  Object.defineProperty(Object, "fromEntries", {
    configurable: !0,
    writable: !0,
    value: function (entries) {
      var result = {};
      return (
        Array.from(entries).forEach(function (pair) {
          Object.defineProperty(result, pair[0], { value: pair[1], enumerable: !0, writable: !0, configurable: !0 });
        }),
        result
      );
    },
  }),
  typeof Array.prototype.flatMap != "function" &&
    Object.defineProperty(Array.prototype, "flatMap", {
      configurable: !0,
      writable: !0,
      value: function (fn, that) {
        var out = [];
        return (
          this.forEach(function (value, i, list) {
            var v = fn.call(that, value, i, list);
            Array.isArray(v)
              ? v.forEach(function (x) {
                  out.push(x);
                })
              : out.push(v);
          }),
          out
        );
      },
    }));

appDialogCompat();

// i18n/translations
const interfaceTranslationsA = `演示用户名|Demo username|デモ用ユーザー名
演示密码|Demo password|デモ用パスワード
用演示账号登录|Sign in to demo|デモにログイン
原共享体验|Shared demo|共有デモ
这里只输入演示账号。不要输入正式账号密码。|Use demo credentials only, not your real account.|デモ用情報のみ入力してください。本番アカウントは入力しないでください。
演示用户名或密码不正确。|Incorrect demo username or password.|デモ用ユーザー名またはパスワードが正しくありません。
店主登录|Store owner sign-in|店主ログイン
库房登录|Warehouse sign-in|倉庫ログイン
免注册角色试用|Try roles without registration|登録不要の役割体験
这两个入口无需账号，只使用虚构资料。|No account is needed for these two options. Sample data only.|この2つのログインはアカウント不要で、サンプルデータのみを使用します。
星级怎么算|How ratings work|星評価の基準
暂无成交|No completed sales|取引実績なし
客户星级：{n} / 5|Customer rating: {n} / 5|顧客評価：{n} / 5
成交 {n} 单 · 净额 {amount}|{n} completed sales · Net {amount}|取引 {n} 件 · 純売上 {amount}
只算已发货的单，已收货的退货按原售价扣减；全退的单不计。成交单数和成交净额各占一半，最高五星。|Only shipped sales count. Received returns subtract the original sale price; fully returned orders do not count. Order count and net sales have equal weight, up to five stars.|出荷済みのみ集計し、受領済み返品は元の販売価格で差し引きます。全返品の注文は対象外です。取引件数と純売上を同じ比重で評価し、最高は星5つです。
单数档位：3、10、25、50 单。净额档位：1,000、5,000、15,000、50,000 元。过一档加半星，最后取整。|Order thresholds: 3, 10, 25, 50. Net sales thresholds (CNY): 1,000, 5,000, 15,000, 50,000. Each threshold adds half a star; round down.|件数の基準：3、10、25、50件。純売上の基準：1,000、5,000、15,000、50,000元。基準ごとに星0.5を加え、最後に切り捨てます。
有成交先记一星。|A customer with sales starts at one star.|取引実績がある顧客は星1つから始まります。
交易记录|Transactions|取引履歴
返回交易记录|Back to transactions|取引履歴に戻る
暂无交易记录|No transactions yet|取引履歴はまだありません
微信号|WeChat ID|WeChat ID
微信昵称|WeChat display name|WeChat表示名
复制微信号|Copy WeChat ID|WeChat IDをコピー
微信号已复制|WeChat ID copied|WeChat IDをコピーしました
已选中微信号，请用手机的复制菜单。|WeChat ID selected. Use your phone’s Copy menu.|WeChat IDを選択しました。端末のコピーメニューを使ってください。
测试版是公开共享的，请勿填写真实微信号或昵称。|This demo is public. Do not enter real WeChat IDs or display names.|このテスト版は公開されています。実際のWeChat IDや表示名は入力しないでください。
名称、联系人、电话、地址或微信|Name, contact, phone, address, or WeChat|名前・連絡先・電話・住所・WeChat
拨号|Call|電話
电话号码最多 15 位数字（含国家或地区代码），空格、横线和括号不计。|Use at most 15 digits, including the country code. Spaces, hyphens, and parentheses do not count.|国番号を含め15桁まで入力できます。空白、ハイフン、括弧は数えません。
添加照片|Add photo|写真を追加
未选照片（可不填）|No photo selected (optional)|写真未選択（任意）
退出预览|Exit preview|プレビューを終了
临时试用 · 退出不保留|Temporary workspace · Discarded on exit|お試し利用 · 終了すると消去
可以试进货、开单和查库存。这里的操作只留在本页，退出或刷新后清空，不会写入云端账套。|Try purchasing, sales, and stock. Changes stay on this page, disappear when you leave or reload, and are not saved to the cloud.|仕入・販売・在庫を試せます。変更はこのページだけに保持され、終了や再読み込みで消去されます。クラウドには保存されません。
更改登录密码|Change login password|ログインパスワードを変更
当前登录密码|Current login password|現在のログインパスワード
新登录密码|New login password|新しいログインパスワード
再次输入新登录密码|Confirm new login password|新しいパスワードを再入力
进入系统|Enter system|システムに入る
启用云端保存|Enable cloud workspace|クラウド保存を有効にする
登录密码已更改。|Login password updated.|ログインパスワードを変更しました。
新登录密码至少 12 位。|Use at least 12 characters.|新しいパスワードは12文字以上にしてください。
两次输入的新登录密码不一致。|Passwords do not match.|新しいパスワードが一致しません。
新旧登录密码不能相同。|Choose a different password.|現在とは異なるパスワードを設定してください。
百玲鞋业进销存|Bailing Shoe Inventory|百玲靴 在庫管理
档口 · 库房业务管理|Store & warehouse operations|店舗・倉庫管理
免注册共享体验|Try shared demo|共有デモを試す
公开共享体验|Public shared demo|公開共有デモ
公开体验|Public demo|公開デモ
共享体验|Shared demo|共有デモ
体验区数据所有访客均可看到。只填虚构资料，不要上传真实客户、手机号、地址或单据。|All visitors can see demo data. Use fictional information only; do not upload real customer details, phone numbers, addresses, or documents.|デモデータはすべての利用者に公開されます。架空の情報のみ使用し、実際の顧客情報・電話番号・住所・伝票は登録しないでください。
所有访客可见|Visible to all visitors|すべての利用者に公開
请只录入虚构资料|Enter fictional information only|架空の情報のみ入力してください
仅限虚构资料|Fictional data only|架空データのみ
账号加密云存储|Encrypted cloud data|暗号化クラウド保存
同一账号跨设备同步|Sync across devices on the same account|同じアカウントで端末間同期
进入云端系统|Open cloud workspace|クラウドを開く
退出|Sign out|ログアウト
返回|Back|戻る
返回登录|Back to sign in|ログインに戻る
注册账号|Create account|アカウント作成
确认登录密码|Confirm password|パスワードの確認
登录密码|Password|パスワード
登录|Sign in|ログイン
注册|Sign up|登録
邮箱|Email|メールアドレス
两次密码不一致|Passwords do not match.|パスワードが一致しません。
已提交注册，请查收验证邮件。验证后返回 V3 登录。|Check your verification email, then return to sign in.|確認メールをご確認ください。認証後にログインしてください。
解锁云端资料|Unlock cloud data|クラウドデータのロック解除
数据加密密码|Data encryption password|データ暗号化パスワード
确认数据加密密码|Confirm encryption password|暗号化パスワードの確認
请输入之前设置的加密密码。|Enter your existing encryption password.|設定済みの暗号化パスワードを入力してください。
首次使用新版，请设置独立数据加密密码，忘记后无法恢复。|Set a separate data encryption password. If you forget it, the data cannot be recovered.|データ暗号化用の別のパスワードを設定してください。忘れるとデータを復元できません。
正在读取并解密|Reading and decrypting|読み込み・復号中
正在连接|Connecting|接続中
云端已连接|Cloud connected|クラウド接続済み
自动更新|Auto refresh|自動更新
自动重试|Retrying automatically|自動で再試行中
正在自动恢复|Recovering automatically|自動復旧中
同步|Sync|同期
正在加载登录界面|Loading sign-in page|ログイン画面を読み込み中
重新打开|Reopen|開き直す
工作台|Dashboard|ホーム
首页|Home|ホーム
进货入库|Receive Stock|仕入入庫
订货入库|Order and Receive|発注・入庫
添加鞋码|Add Shoe Size|靴のサイズを追加
这个鞋码已经有滚轮。|This shoe size is already listed.|この靴のサイズはすでにあります。
请输入有效鞋码，例如 41 或 41.5。|Enter a valid size such as 41 or 41.5.|41 や 41.5 など有効なサイズを入力してください。
请先点添加鞋码。|Add the new size before continuing.|先に新しいサイズを追加してください。
每组最多添加到 30 个鞋码。|Up to 30 sizes per carton group.|1 組につき最大 30 サイズです。
预览订货|Preview Supplier Order|発注をプレビュー
订货预览|Supplier Order Preview|発注プレビュー
订货图片|Supplier Order Image|発注画像
转发到微信|Share to WeChat|WeChat に共有
保存并生成订货单|Save and Generate Order|保存して発注書を作成
收货信息|Delivery Details|お届け先情報
订货草稿|Order Drafts|発注下書き
保存草稿|Save Draft|下書きを保存
继续填写|Keep Editing|入力を続ける
不保存离开|Leave Without Saving|保存せずに戻る
订货单尚未保存|Order Not Saved|発注書は未保存です
收货人管理|Manage Receiving Contact|受取人管理
添加收货地址|Add Receiving Address|お届け先を追加
设为默认|Set as Default|既定に設定
保存收货地址|Save Receiving Address|お届け先を保存
本单收货信息|Receiving Details for This Order|この注文のお届け先
默认收货信息|Default Receiving Details|既定のお届け先
保存默认收货信息|Save Default Receiving Details|既定のお届け先を保存
套用默认收货信息|Use Default Receiving Details|既定のお届け先を使用
编辑收货信息|Edit Delivery Details|お届け先を編集
保存收货信息|Save Delivery Details|お届け先を保存
到货入库|Receive Arrived Goods|到着品の入庫
到货入库预览|Receiving Preview|到着品の入庫プレビュー
预览到货入库|Preview Receipt|入庫をプレビュー
销售开单|New Sale|販売登録
库房发货|Warehouse Shipping|倉庫出荷
库存查询|Stock Lookup|在庫検索
销售退货|Sales Returns|販売返品
业务记录|Transactions|取引履歴
财务对账|Finance|経理照合
对账|Finance|照合
进货|Purchases|仕入
销售|Sales|販売
发货|Shipping|出荷
库存|Stock|在庫
退货|Returns|返品
采购|Purchase|仕入
入库|Received|入庫
出库|Dispatched|出庫
日常业务|Daily Operations|日常業務
查询与详情追踪|Search and track transactions|取引検索・詳細確認
按型号、颜色、尺码|By model, color and size|型番・色・サイズ別
选型号、确认数量|Choose model and quantity|型番と数量を選択
配货并确认出库|Pick stock and confirm dispatch|商品を揃えて出荷を確定
审核、收货、折价再售|Review, receive and resell at a discount|審査・返品受領・値下げ再販売
客户管理|Customers|顧客管理
恢复使用客户|Reactivate customer|顧客の利用再開
停用客户|Deactivate customer|顧客を停止
删除|Delete|削除
删除客户|Delete customer|顧客を削除
恢复使用|Reactivate|利用再開
停用|Deactivate|利用停止
正常|Active|有効
已停用|Inactive|停止中
供货商管理|Suppliers|仕入先管理
我的档口|My Store|自分の店舗
客户|Customer|顧客
供货商|Supplier|仕入先
供应商|Supplier|仕入先
收货资料及备注|Delivery Details and Notes|配送先情報・備考
收货资料|Delivery Details|配送先情報
收货人|Recipient|受取人
收货地址|Delivery address|配送先住所
保存为客户常用地址|Save as the customer's usual address|顧客の既定の配送先として保存
联系电话|Contact phone|連絡先電話番号
电话|Phone|電話
地址|Address|住所
联系人|Contact person|担当者
手机号|Mobile number|携帯電話番号
备注|Notes|備考
名称|Name|名称
往来单位|Trading partner|取引先
新增|Add|追加
编辑|Edit|編集
管理|Manage|管理
查询|Search|検索
搜索|Search|検索
选择|Select|選択
展开|Show|展開
列表|List|一覧
全部|All|すべて
省份|Province|省・都道府県
城市|City|市
区县|District or county|区・県
确定|Confirm|確定
确认|Confirm|確認
关闭|Close|閉じる
返回详情|Back to details|詳細に戻る
取消|Cancel|キャンセル
保存|Save|保存
保存中|Saving|保存中
正在保存到数据库|Saving to the database|データベースに保存中
正在保存|Saving|保存中
已保存到数据库|Saved to the database|データベースに保存済み
已保存至云端|Saved to cloud|クラウドに保存済み
已保存|Saved|保存済み
保存未确认|Save not confirmed|保存を確認できません
保存未成功|Could not save|保存できませんでした
输入已保留|Your input is retained|入力内容は保持されています
请核对后重试|Check and try again|確認してから再試行してください
请先核对列表再试|Check the list before retrying|一覧を確認してから再試行してください
正在读取数据库|Reading the database|データベースを読み込み中
正在重新连接数据库|Reconnecting to the database|データベースに再接続中
请稍后再点保存|Wait a moment before saving again|少し待ってから再度保存してください
请稍后再试|Please try again shortly|しばらくしてから再試行してください
请稍后重试|Please try again shortly|しばらくしてから再試行してください
连接异常|Connection interrupted|接続エラー
请求失败|Request failed|リクエストに失敗しました
请先验证邮箱|Verify your email first|先にメール認証を行ってください
邮箱或登录密码不正确|Incorrect email or password|メールアドレスまたはパスワードが正しくありません
无法解密资料，请核对数据加密密码。|Unable to decrypt the ledger. Check the data encryption password.|帳簿を復号できません。データ暗号化パスワードを確認してください。
数据加密密码错误，无法解密|Incorrect encryption password; unable to decrypt|暗号化パスワードが正しくないため復号できません
请先登录|Sign in first|先にログインしてください
访问太频繁|Too many requests|アクセスが集中しています
请求过于频繁|Too many requests|リクエストが多すぎます
正在操作|Working|処理中
其他设备已更新|Another device updated the data|別の端末でデータが更新されました
本次没有覆盖云端|No cloud data was overwritten|クラウドのデータは上書きされていません
系统将自动更新|The app will refresh automatically|システムが自動更新します
请重新操作|Repeat the operation|操作をやり直してください
系统会自动重新读取|The app will reload the data|システムがデータを再読み込みします
请重试|Try again|再試行してください
请核对|Please check|ご確認ください
暂无|None|なし
未填写|Not entered|未入力
未记录|Not recorded|未記録
未标记|Uncategorized|未分類
未关联|Unlinked|未連携
暂无订单|No orders|注文はありません
暂无记录|No records|記録はありません
暂无匹配记录|No matching records|該当する記録がありません
暂无匹配订单|No matching orders|該当する注文がありません
暂无匹配资料|No matches|該当する情報がありません
暂无发货记录|No shipment records|出荷履歴はありません
暂无退货记录|No return records|返品履歴はありません
暂无整箱记录|No carton records|箱の記録はありません
暂无符合条件的型号|No matching models|条件に合う型番がありません
没有找到符合条件的型号|No matching models found|条件に合う型番が見つかりません
没有符合条件的库存|No matching stock|条件に合う在庫がありません
没有找到符合条件且有库存的型号|No matching models in stock|条件に合う在庫ありの型番がありません
当前条件下没有可开库存|No stock available for these filters|条件に合う販売可能な在庫がありません
暂无可用商品|No items available|利用できる商品がありません
上一页|Previous|前へ
下一页|Next|次へ
详情|Details|詳細
操作|Actions|操作
状态|Status|状態
类型|Type|区分
金额|Amount|金額
单价|Unit price|単価
数量|Qty|数量
双数|Pairs|足数
合计|Total|合計
总金额|Total amount|合計金額
开单合计|Order total|受注合計
型号|Model|型番
颜色|Color|色
尺码|Size|サイズ
鞋类|Shoe category|靴の分類
女鞋|Women|婦人靴
男鞋|Men|紳士靴
鞋名|Shoe name|商品名
商品名称|Item name|商品名
品牌|Brand|ブランド
型号搜索|Search models|型番を検索
选择型号|Select model|型番を選択
请先选择型号|Select a model first|先に型番を選択してください
正品|Regular|通常品
折价|Discounted|値下げ品
新增退货申请|New return request|返品申請を追加
提交申请|Submit request|申請を送信
确认收到鞋|Confirm return receipt|返品受領を確認
拒绝|Reject|却下
待收货审核|Awaiting return receipt|返品受領待ち
编辑退货|Edit return|返品を編集
撤回|Withdraw|取り消す
已撤回|Withdrawn|取り消し済み
已拒绝|Rejected|却下済み
已收货|Received|受領済み
已入库|Stock received|入庫済み
待通知库房|Awaiting warehouse notice|倉庫連絡待ち
待通知|Awaiting notice|連絡待ち
已通知库房|Warehouse notified|倉庫連絡済み
待发货订单|Pending shipments|未出荷注文
更多|More|もっと見る
更多信息|More information|詳細情報
其他供应商|Other suppliers|その他の仕入先
未发货（全部）|All unshipped|未出荷すべて
待发货|Awaiting shipment|出荷待ち
已发货|Shipped|出荷済み
商品状态|Item condition|商品状態
商品列表|Items|商品一覧
商品|Item|商品
可用库存|Available stock|販売可能在庫
可用|Available|販売可能
可开|Available to sell|販売可能
本行可开|Available for this row|この行の販売可能数
实物|On hand|実在庫
实物库存|On-hand stock|実在庫
锁定|Reserved|引当済み
待发货锁定|Reserved for shipment|出荷待ち引当
折价库存|Discount stock|値下げ在庫
按箱查库存|Stock by carton|箱別在庫
按箱看|By carton|箱別表示
按尺码看|By size|サイズ別表示
库存查询条件|Stock filters|在庫絞り込み
库存关键词|Stock keyword|在庫キーワード
清除筛选|Clear filters|絞り込み解除
每箱金额|Amount per carton|1箱の金額
输入每箱金额|Enter carton amount|1箱の金額を入力
请先选择每箱规格。|Choose the carton size first.|先に箱の入数を選択してください。
每箱金额按分均摊，最后一双补齐尾差。|Distribute the carton amount in cents; the last pair balances the remainder.|箱の金額を最小通貨単位で配分し、最後の一足で差額を調整します。
末双进价|Last pair cost|最後の一足の仕入単価
箱规已更改，按每双进价计算。|Carton size changed; using price per pair.|箱の入数を変更したため、一足あたりの仕入単価で計算します。
每箱金额与每双进价不一致，请核对草稿。|Carton total and unit cost do not agree. Check the draft.|箱の金額と一足あたりの仕入単価が一致しません。下書きを確認してください。
每箱金额与入库明细不一致，请重新预览。|Carton total and receipt lines do not agree. Preview again.|箱の金額と入庫明細が一致しません。再度プレビューしてください。
进货明细已变化，请关闭后重试。|Purchase details changed. Close and try again.|仕入明細が変更されました。閉じてから再試行してください。
本行金额|Line amount|明細金額
先选女鞋或男鞋。|Choose women’s or men’s shoes first.|先に婦人靴か紳士靴を選んでください。
配码已配齐。|Size quantities complete.|サイズ別足数の入力が完了しました。
减少一箱|Remove one carton|箱数を1つ減らす
增加一箱|Add one carton|箱数を1つ増やす
清除本行筛选也会清空本行的双数和售价。继续吗？|Clearing this row’s filters will also clear its quantity and price. Continue?|この行の絞り込みを解除すると、足数と販売単価も消去されます。続けますか？
筛选鞋类|Filter by category|靴の分類で絞り込み
全部鞋类|All categories|すべての分類
全部供货商|All suppliers|すべての仕入先
删除供货商|Delete supplier|仕入先を削除
停用供货商|Deactivate supplier|仕入先を停止
恢复供货商|Reactivate supplier|仕入先の利用を再開
此供货商没有历史采购单。删除后，这条资料不能恢复。|This supplier has no purchase history. The deleted record cannot be restored.|この仕入先に仕入履歴はありません。削除した情報は復元できません。
停用后不能再向此供货商新开采购单。已有库存可照常销售，历史单据和对账记录仍可查看。|After deactivation, new purchases are blocked. Existing stock can still be sold, and past orders and statements remain available.|停止後は新規仕入ができません。在庫の販売、過去の伝票と照合記録の確認は引き続きできます。
恢复后，进货时可以再次选择这个供货商。|You can select this supplier for new purchases after reactivation.|再開後は仕入時にこの仕入先を選択できます。
这个供货商有历史采购单，不能删除。|This supplier has purchase history and cannot be deleted.|仕入履歴があるため、この仕入先を削除できません。
该供货商已停用，请先在供货商管理恢复使用。|This supplier is inactive. Reactivate them in Suppliers before buying.|この仕入先は停止中です。仕入先管理で利用を再開してください。
全部颜色|All colors|すべての色
全部尺码|All sizes|すべてのサイズ
标记鞋类和品牌|Set category and brand|分類・ブランド設定
标记鞋类|Set category|分類設定
当前筛选|Current filter|現在の絞り込み
新品牌|New brand|新規ブランド
进货明细|Purchase items|仕入明細
开单明细|Order items|受注明細
预览开单|Preview order|注文をプレビュー
开单预览|Order preview|注文のプレビュー
请核对，确认后才会生成销售单。|Review these details before creating the order.|内容を確認してから注文を確定してください。
未开单|Order not created|注文未作成
未收|Unpaid|未入金
正在读取最新库存，稍后显示预览…|Checking current stock before previewing…|最新の在庫を確認しています…
整箱进货|Receive by carton|箱単位で仕入
添加整箱|Add cartons|箱を追加
添加散双|Add loose pairs|バラを追加
添加一行|Add row|行を追加
移除|Remove|削除
每双进价|Cost per pair|一足あたりの仕入単価
每双售价|Sale price per pair|一足あたりの販売単価
筛选条件|Filters|絞り込み条件
隐藏零库存|Hide zero stock|在庫ゼロを非表示
码双数|size pairs|サイズの足数
选择双数|Select pairs|足数を選択
该尺码可选 0 至 {n} 双，0 表示清空。|Choose 0 to {n} pairs. 0 clears the quantity.|0〜{n}足から選べます。0で入力を消去します。
上一段|Previous range|前の範囲
下一段|Next range|次の範囲
可售数量已变化，请关闭后重新选择。|Available stock has changed. Close and choose again.|販売可能数が変わりました。閉じて選び直してください。
进价加十元|Add 10 yuan to cost|仕入単価を10元増やす
进价加一元|Add 1 yuan to cost|仕入単価を1元増やす
进价减一元|Subtract 1 yuan from cost|仕入単価を1元減らす
进价减十元|Subtract 10 yuan from cost|仕入単価を10元減らす
售价减十元|Subtract 10 yuan from sale price|販売単価を10元減らす
售价减一元|Subtract 1 yuan from sale price|販売単価を1元減らす
售价加一元|Add 1 yuan to sale price|販売単価を1元増やす
售价加十元|Add 10 yuan to sale price|販売単価を10元増やす
清空进价|Clear cost|仕入単価を消去
沿用上次|Use last cost|前回の仕入単価を使う
销售单价|Sale price|販売単価
选择箱型|Select carton type|箱タイプを選択
选箱型和箱数|Select type and quantity|箱タイプと箱数を選択
还没选箱型|No carton type selected|箱タイプ未選択
保存为新箱型|Save as new carton type|新しい箱タイプとして保存
箱型|Carton type|箱タイプ
箱数|Cartons|箱数
调整配码|Adjust size mix|サイズ構成を変更
先选配码，再填每双进价。|Choose the size mix, then enter the price per pair.|サイズ構成を選び、一足あたりの仕入単価を入力してください。
每箱每个尺码最多 20 双，请调整配码。|A carton can have up to 20 pairs per size. Adjust the size mix.|1箱につき各サイズは最大20足です。サイズ構成を調整してください。
每箱规格|Pairs per carton|1箱あたりの足数
进货型号|Purchased model|仕入型番
看入库明细|View receipts|入庫明細を見る
该型号没有入库单|No receipts for this model|この型番の入庫伝票はありません
查进货单号|Find receipt number|仕入伝票番号で検索
未找到这个单号|No matching receipt number|該当する伝票番号はありません
本批库存|Batch stock|この入庫分の在庫
余{n}|{n} left|残{n}
上次售价|Last sale price|前回販売単価
请选择客户列表中的具体客户后查看成交价。|Select the specific customer from the list to view sale prices.|販売単価を確認するには顧客一覧から対象の顧客を選択してください。
可开 {n} 双|{n} pairs available|販売可能 {n} 足
这个型号没有可选颜色|No colors available for this model|この型番で選べる色はありません
这个型号没有可选尺码|No sizes available for this model|この型番で選べるサイズはありません
这家供货商没有所选货品的可用库存，请换供货商或改选货品。|This supplier has no stock for the selected item. Change the supplier or item.|この仕入先には選択した商品の在庫がありません。仕入先または商品を変更してください。
选择进货型号|Choose purchased model|仕入型番を選択
先选择进货型号|Choose a purchased model first|先に仕入型番を選んでください
请选择颜色和尺码|Choose a color and size|色とサイズを選んでください
请选择颜色|Choose a color|色を選択
请选择尺码|Choose a size|サイズを選択
还差 {n} 双。|Add {n} more pairs.|あと{n}足必要です。
超出 {n} 双，请减少双数。|Remove {n} extra pairs.|{n}足超えています。足数を減らしてください。
每箱规格只能选 20 双或 30 双。|Choose 20 or 30 pairs per carton.|1箱あたり20足または30足を選んでください。
配码合计必须等于所选的每箱双数。|The size mix must match the selected carton capacity.|サイズ別の合計は選択した1箱の足数と一致させてください。
每箱|Per carton|一箱あたり
自配|Custom mix|任意の構成
选填|Optional|任意
整箱明细|Carton details|箱別明細
附件照片|Photo attachment|添付写真
订单照片|Order photo|注文写真
确认入库|Confirm receipt|入庫を確定
确认开单|Create order|注文を確定
待审核退货|Returns awaiting review|確認待ち返品
待审核|Awaiting review|確認待ち
发货一览|Shipments|出荷一覧
发货记录|Shipment history|出荷履歴
退货记录|Return history|返品履歴
查看发货|View shipment|出荷を見る
查看退货|View return|返品を見る
查看销售|View sale|販売を見る
查看原销售|View original sale|元の販売を見る
查看采购|View purchase|仕入を見る
查看原采购|View original purchase|元の仕入を見る
查看退货来源|View return source|返品元を見る
填写地址|Enter address|住所を入力
修改地址|Edit address|住所を変更
通知库房|Notify warehouse|倉庫に連絡
确认发货|Confirm shipment|出荷を確定
发货成功|Shipment confirmed|出荷が完了しました
复制配货单|Copy picking slip|ピッキングリストをコピー
已复制，请到仓库微信群粘贴发送。|Copied. Paste the picking slip into your warehouse WeChat group to send it.|コピーしました。倉庫のWeChatグループに貼り付けて送信してください。
将此订单加入库房待发货队列？暂不会自动发微信。|Queue this order for the warehouse? No WeChat message will be sent automatically.|出荷待ちリストに追加しますか？WeChatには自動送信されません。
确认仓库已配货并发出？|Confirm that the warehouse has picked and shipped the order?|倉庫で商品を揃え、出荷したことを確認しますか？
原发货明细|Original shipment item|元の出荷明細
选原销售型号|Select original model|元の販売型番を選択
可退|Returnable|返品可能
退货双数|Pairs to return|返品足数
退货数量|Return quantity|返品数量
退货原因|Return reason|返品理由
计划退款|Planned refund|返金予定額
实际已退|Actually refunded|返金済み実額
退款状态|Refund status|返金状況
退款|Refund|返金
无需退款|No refund needed|返金不要
收货后再退款|Refund after receipt|返品受領後に返金
已登记退款|Refund recorded|返金記録済み
已退一部分|Partially refunded|一部返金済み
待退款|Refund due|返金待ち
尚未退|Refund outstanding|未返金
折价再售单价|Discount resale price|値下げ再販売単価
折价单价|Discounted unit price|値下げ単価
回补及再次出库|Restock and later dispatch|在庫戻し・再出荷
业务类型|Transaction type|取引区分
日期范围|Date range|期間
北京时间|China time|中国時間
全部日期|All dates|全期間
日期|Date|日付
今天|Today|今日
昨天|Yesterday|昨日
本周|This week|今週
本月|This month|今月
上月|Last month|先月
本年|This year|今年
指定日期|Specific date|日付指定
指定月份|Specific month|月指定
自定义范围|Custom range|範囲指定
月份|Month|月
开始日期|Start date|開始日
结束日期|End date|終了日
开始日期不能晚于结束日期|Start date must not be after end date|開始日は終了日以前にしてください
日期未记录|Date not recorded|日付未登録
进货单号|Purchase No.|仕入番号
采购单号|Purchase No.|仕入番号
销售单号|Sales No.|販売番号
发货单号|Shipment No.|出荷番号
退货单号|Return No.|返品番号
单号|Order no.|伝票番号
入库时间|Received at|入庫日時
发货时间|Shipped at|出荷日時
入库商品|Received items|入庫商品
销售商品|Sold items|販売商品
发货商品|Shipped items|出荷商品
关联出入库|Stock movements|関連入出庫
库存流水|Stock movement history|入出庫履歴
商品名称及供货来源|Item names and suppliers|商品名・仕入元
较长内容可横向滑动|Swipe horizontally for long entries|長い項目は左右にスクロール
采购入库详情|Purchase Details|仕入入庫詳細
销售订单详情|Sales Order Details|販売注文詳細
库房发货详情|Shipment Details|出荷詳細
退货业务详情|Return Details|返品詳細
库存商品详情|Stock Details|商品在庫詳細
业务详情|Transaction Details|取引詳細
单据预览|Preview slip|伝票プレビュー
`;

const interfaceTranslationsB = `预览|Preview|プレビュー
常用供货商|Frequent Suppliers|よく使う仕入先
语言|Language|言語
显示帮助|Show Help|ヘルプを表示
滚轮音效|Scroll Sound|スクロール音
界面字号|Text Size|文字サイズ
预览文字|Sample Text|見本文字
紧凑|Compact|コンパクト
标准|Standard|標準
较大|Larger|大きめ
紧凑字号|Compact Text|コンパクト
标准字号|Standard Text|標準
较大字号|Larger Text|大きめ
印章外圈店名|Store Name on Stamp Rim|印章外周の店名
印章中间文字|Text in Stamp Center|印章中央の文字
外观风格|Appearance Style|外観スタイル
外观设置|Appearance settings|外観設定
苹果经典灰白|Classic gray and white|クラシックグレー
清新绿色|Fresh green|フレッシュグリーン
商务蓝色|Business blue|ビジネスブルー
极简白色|Minimal white|ミニマルホワイト
深色模式|Dark mode|ダークモード
跟随手机深浅模式|Follow device appearance|端末の外観に従う
页面密度|Page density|表示密度
舒适|Comfortable|ゆったり
字体大小|Font size|文字サイズ
恢复默认设置|Restore defaults|初期設定に戻す
外观预览及时生效；目前分批适配页面，账票和打印保持原样。体验设置仅本会话或本人本机。|Appearance updates now. Pages are being adapted in stages; receipts and printing stay unchanged. Trial preferences stay in this session or on your device.|外観はすぐに反映されます。画面は順次対応中で、伝票と印刷は従来どおりです。体験版の設定はこのセッションまたはご自身の端末に保存されます。
外观风格目前只影响销售开单页。|Appearance style applies only to sales entry for now.|外観スタイルは現在、売上入力画面にのみ適用されます。
字号应用于系统界面，不影响账票或打印。|Text size applies to the interface, not receipts or printing.|文字サイズは画面にのみ適用され、帳票と印刷には影響しません。
Mac 风格|Mac Style|Mac 風
Windows 风格|Windows Style|Windows 風
打印|Print|印刷
存 PDF|Save PDF|PDF保存
记录|Records|履歴
收款情况|Payment received|入金状況
已收齐|Paid in full|全額入金済み
只收一部分|Partially paid|一部入金済み
还没收|Unpaid|未入金
实收|Received|入金額
实付|Paid|支払額
收付方式|Payment method|決済方法
微信|WeChat Pay|WeChat Pay
支付宝|Alipay|Alipay
现金|Cash|現金
银行转账|Bank transfer|銀行振込
其他|Other|その他
登记收款|Record receipt|入金を記録
登记付款|Record payment|支払いを記録
实际付出金额（元）|Amount actually paid (yuan)|実際支払額（元）
实际付款日期|Actual payment date|実際支払日
确认付款并登记|Confirm and record payment|支払いを確認して記録
这张进货单没有可登记的待付金额。|This purchase has no payable balance to record.|この仕入伝票に記録できる未払残高がありません。
登记已退款|Record refund|返金を記録
确认已退款|Confirm refunded|返金済みを確認
本次实际退款|Refund paid now|今回の返金実額
每日对账|Daily reconciliation|日次照合
客户欠款|Receivables|売掛金
待付货款|Payables|買掛金
收付流水|Cash movements|入出金履歴
毛利统计|Gross profit|粗利益集計
开始|Start|開始
结束|End|終了
实际收款|Actual receipts|入金実額
实际支出|Actual payments|支出実額
实际付供应商|Actual supplier payments|仕入先への実支払額
实际退款|Actual refunds|返金実額
现金净流入|Net cash inflow|純現金流入
累计客户未收|Total receivables|売掛残高
累计供应商未付|Total payables|買掛残高
核对实际资金|Verify actual cash movements|実際の入出金を照合
保存对账|Save reconciliation|照合を保存
已核对|Reconciled|照合済み
尚未核对|Not reconciled|未照合
无差额|No difference|差額なし
收款差额|Receipt difference|入金差額
支出差额|Payment difference|支出差額
当期开单明细|Orders in this period|期間内の注文明細
单据明细|Document details|伝票明細
累计实收付|Actual payments to date|入出金実額の累計
欠款|Outstanding|未決済
净额|Net amount|純額
已发货毛利|Gross profit on shipments|出荷分粗利益
未结金额|Outstanding amount|未決済額
往来单位汇总|Balances by partner|取引先別残高
搜索往来单位|Search trading partners|取引先を検索
应收|Receivable|請求額
未结|Outstanding|未決済
余额|Balance|残高
方式|Method|方法
原单|Original order|元の伝票
收款|Receipt|入金
付款|Payment|支払い
收入|Income|収入
支出|Expense|支出
净销售额|Net sales|純売上高
毛利|Gross profit|粗利益
按客户|By customer|顧客別
按鞋款|By model|型番別
收到|Received|受領
请选择|Select|選択してください
请填写|Enter|入力してください
请输入|Enter|入力してください
请添加|Add|追加してください
保存失败|Save failed|保存に失敗しました
数量必须为正整数|Quantity must be a positive whole number|数量は正の整数を入力してください
金额不正确|Invalid amount|金額が正しくありません
收款不能超过销售金额|Payment received cannot exceed the order amount|入金額は販売金額を超えられません
付款不能超过采购金额|Payment cannot exceed the purchase amount|支払額は仕入金額を超えられません
请选择收款情况|Select a payment status|入金状況を選択してください
可用库存不足|Insufficient available stock|販売可能な在庫が不足しています
实际库存不足|Insufficient stock on hand|実在庫が不足しています
本单数量超过可用库存|This order exceeds available stock|注文数量が販売可能な在庫を超えています
低于进货价|below purchase cost|仕入単価を下回っています
仍可开单|Order can still be created|注文は登録できます
关联记录不存在|Linked record not found|関連記録が見つかりません
最多|Maximum|上限
折价再售|Discount resale|値下げ再販売
共|Total |合計 
第|No. |第
双| pairs| 足
箱| cartons| 箱
条| entries| 件
个| items| 件
码| size| サイズ
元| CNY| 元
品牌搜索|Search brands|ブランド検索
准备入库|Ready to receive|入庫準備
购买数量|Order quantity|購入数量
编号|Number|番号
新建供货商|New supplier|仕入先を新規作成
请输入之前设置的加密密码|Enter your existing encryption password|設定済みの暗号化パスワードを入力してください
选择型号查看本行可开数量|Choose a model to see available quantity for this row|型番を選ぶとこの行の販売可能数が表示されます
选择型号查看可用数量及折价建议|Choose a model for stock and discount details|型番を選ぶと在庫と値下げ情報が表示されます
长名称可左右滑|Swipe to see long names|長い名称は左右にスワイプ
可左右滑动|Swipe horizontally|左右にスワイプ
供应商或单号|Supplier or order no.|仕入先または伝票番号
客户、型号、单号或地址|Customer, model, order no. or address|顧客・型番・伝票番号・住所
型号、客户、供应商或单号|Model, customer, supplier or order no.|型番・顧客・仕入先・伝票番号
型号、鞋名、颜色或尺码|Model, shoe name, color or size|型番・商品名・色・サイズ
单号、型号、鞋名、颜色或箱号|Order no., model, shoe name, color or carton no.|伝票番号・型番・商品名・色・箱番号
箱号|Carton number|箱番号
采购详情|Purchase details|仕入詳細
请先填写收货地址|Enter a delivery address first|先に配送先住所を入力してください
选择同一天即可保存核对结果|Select a single date to save reconciliation|照合結果を保存するには同じ日付を選択してください
汇总微信、支付宝、现金、银行实际收付流水（非账户余额），分别核对收入与支出。中国时间。|Reconcile receipts and payments from WeChat Pay, Alipay, cash and bank transfers. Account balances are not included. China time.|WeChat Pay・Alipay・現金・銀行振込の実際の入出金を照合します。口座残高ではありません。中国時間。
以实际发货确认收入和成本|Revenue and cost are recognized at shipment|出荷時に売上と原価を計上
并非净利润|Not net profit|純利益ではありません
按本单合计实收|Record the full order amount as received|注文合計を全額入金として記録
本单不记收款|Do not record a payment for this order|この注文の入金は記録しない
先选择收款情况|Choose the payment status first|先に入金状況を選択してください
填写实际收到的金额|Enter the amount actually received|実際に受け取った金額を入力
请添加进货明细|Add purchase items|仕入明細を追加してください
请添加销售明细|Add sales items|販売明細を追加してください
请添加整箱或散双|Add cartons or loose pairs|箱またはバラを追加してください
请先选择每一行的箱型和箱数|Select carton type and quantity for every row|各行の箱タイプと箱数を選択してください
每组箱数须为|Cartons per group must be|グループごとの箱数は次の範囲にしてください：
一张进货单最多登记|Maximum per purchase order:|仕入伝票ごとの登録上限：
请分单入库|Use separate purchase orders|仕入伝票を分けてください
箱型名称已存在|This carton name already exists|同じ箱タイプ名が既にあります
请换一个名称|Choose another name|別の名前を入力してください
请至少填一个尺码的双数|Enter quantities for at least one size|少なくとも1サイズの足数を入力してください
请填写每码双数|Enter the quantity for each size|サイズごとの足数を入力してください
请选择有效鞋类|Select a valid shoe category|有効な靴の分類を選択してください
同一款的全部颜色和尺码一起分类，不改数量或历史订单。|The category applies to all colors and sizes of this model. Quantities and past orders are unchanged.|同じ型番のすべての色・サイズに適用します。数量や過去の注文は変更しません。
确认收到鞋？会回补折价库存，不会登记退款。|Confirm receipt of the returned shoes? Discounted stock will be restored, but no refund will be recorded.|返品の受領を確認しますか？値下げ在庫に戻りますが、返金は記録されません。
确认拒绝？|Reject this return?|この返品を却下しますか？
超过可退数量|Quantity exceeds the returnable amount|返品可能数を超えています
退款不能超过原销售金额|Refund cannot exceed the original sale amount|返金額は元の販売額を超えられません
退款必须大于零且不能超过尚未退的金额|Refund must be positive and cannot exceed the outstanding refund|返金額は0より大きく、未返金額以下にしてください
金额必须大于零且不能超过未结金额|The amount must be positive and cannot exceed the outstanding amount|金額は0より大きく、未決済額以下にしてください
实际把钱退给客户后，再记录这笔退款。|Record the refund only after the money is returned to the customer.|顧客への返金完了後に記録してください。
未确认的操作不会显示为成功|Unconfirmed changes are not shown as saved|確認できない操作は保存済みとして表示しません
正在读取数据库，完成后自动保存|Reading the database; the save will resume automatically|データベース読み込み後に自動で保存します
单据不存在|Document not found|伝票が見つかりません
体验数据库暂时无法连接|Demo database is temporarily unavailable|デモデータベースに一時的に接続できません
云端资料格式不正确|Invalid cloud data format|クラウドデータの形式が正しくありません
请先连接体验数据库|Connect to the demo database first|先にデモデータベースに接続してください
体验保存未成功|Could not save demo data|デモデータを保存できませんでした
服务器响应异常|Unexpected server response|サーバーからの応答が異常です
售出|Sold|販売済み
条记录| records| 件
个规格| variants| 規格
颜色或尺码|Color or size|色またはサイズ
颜色或箱号|Color or carton number|色または箱番号
品类|Category|分類
确认数量|Confirm quantity|数量を確認
输入或选择|Type or select|入力または選択
直接输入新名称即可|Type the new name directly|新しい名称を直接入力
暂无历史记录|No recent entries|履歴はありません
参考|Reference|参考
已填|Entered|入力済み
超出|Over limit|超過
销售金额|Sales amount|販売金額
系统提示|System message|システムメッセージ
确认删除|Confirm deletion|削除を確認
历史记录|History|履歴
实际支出（含退款）|Actual payments (including refunds)|実支出（返金を含む）
支出（含退款）|Payments (including refunds)|支出（返金を含む）
款规格| variants| 規格
附近库房|Nearby warehouse|近くの倉庫
放大查看|Enlarged text|拡大表示
退货管理|Return Management|返品管理
新增退货|Add Return|返品を追加
待处理|To do|対応待ち
已结束|Closed|対応済み
筛选退货|Filter returns|返品を絞り込む
没有待处理退货|No returns need action|対応待ちの返品はありません
没有可退的已发货商品。请先确认原销售单已发货。|No shipped items are eligible for return. Check that the original sale has shipped.|返品可能な出荷済み商品がありません。元の販売注文が出荷済みか確認してください。
保存退货|Save return|返品を保存
请滚动选择每码双数|Scroll to select pairs for each size|スクロールしてサイズごとの足数を選択
手机号须为 11 位，座机请填写区号；国际号码以 + 开头。|Use an 11-digit mobile number, a landline with area code, or an international number starting with +.|携帯番号は11桁、固定電話は市外局番付き、国際番号は＋から入力してください。
手机号 11 位，座机带区号|11-digit mobile or landline with area code|携帯は11桁、固定電話は市外局番付き
微信提醒|WeChat Reminder|WeChat通知
先核对配货单，只发给负责配货的人或群。|Review the picking slip and share it only with the person or group handling the shipment.|ピッキングリストを確認し、出荷担当者または担当グループにのみ共有してください。
配货单预览|Picking slip preview|ピッキングリスト確認
打开分享菜单|Open share menu|共有メニューを開く
分享菜单有微信就选择微信；没有的话，复制后去微信粘贴。|Choose WeChat if it appears in the share menu. Otherwise, copy the slip and paste it into WeChat.|共有メニューにWeChatがあれば選択してください。表示されない場合はコピーしてWeChatに貼り付けてください。
当前浏览器不能打开分享菜单。复制后，去微信选择联系人或群，再粘贴发送。|This browser cannot open a share menu. Copy the slip, choose a recipient or group in WeChat, then paste and send.|このブラウザーでは共有メニューを開けません。コピー後、WeChatで宛先を選び、貼り付けて送信してください。
已复制。打开微信，选联系人或群后粘贴发送。|Copied. Open WeChat, choose a recipient or group, then paste and send.|コピーしました。WeChatで宛先を選び、貼り付けて送信してください。
已选中配货单文字。请用手机的复制菜单，再到微信粘贴。|The picking slip is selected. Use your phone's Copy menu, then paste into WeChat.|ピッキングリストを選択しました。端末のメニューでコピーし、WeChatに貼り付けてください。
已交给你选择的应用。本系统不会确认消息是否已发送。|Passed to the app you selected. Delivery is not tracked here.|選択したアプリに渡しました。このシステムでは送信結果を確認できません。
未完成分享，可以重试或复制配货单。|Sharing did not complete. Try again or copy the picking slip.|共有は完了していません。再試行するか、ピッキングリストをコピーしてください。
分享菜单未能打开，请复制配货单后到微信发送。|The share menu did not open. Copy and send the picking slip in WeChat.|共有メニューを開けませんでした。ピッキングリストをコピーし、WeChatで送信してください。
复制发货单号|Copy shipment number|出荷番号をコピー
发货单号已复制|Shipment number copied|出荷番号をコピーしました
已选中单号，请用手机的复制菜单。|The number is selected. Use your phone's Copy menu.|番号を選択しました。端末のメニューでコピーしてください。
复制|Copy|コピー
访问记录|Visit Times|アクセス履歴
仅记录页面打开时间，不记录访客身份。|Only page-opening times are recorded, not visitor identities.|ページを開いた時刻のみ記録し、訪問者の身元は記録しません。
正在读取访问记录…|Loading visit times…|アクセス時刻を読み込み中…
仅此已绑定浏览器可见。显示近 30 天最近 200 条打开时间（北京时间）。|Visible only in this paired browser. Shows up to 200 recent visits in the last 30 days (China time).|この登録済みブラウザーでのみ表示できます。過去30日間の直近200件（中国時間）を表示します。
刷新记录|Refresh times|履歴を更新
暂无访问记录|No visits recorded|アクセス履歴はありません
暂时读不到访问记录，请关闭后重试。|Could not load visit times. Close and try again.|履歴を読み込めませんでした。閉じて再度お試しください。
这台浏览器尚未绑定。请输入一次性绑定码，只在自己的手机上操作。|This browser is not paired. Enter the one-time code only on your own phone.|このブラウザーは未登録です。ご自身のスマートフォンでのみワンタイムコードを入力してください。
一次性绑定码|One-time pairing code|ワンタイム登録コード
绑定此浏览器|Pair this browser|このブラウザーを登録
请输入完整的绑定码。|Enter the full pairing code.|登録コードをすべて入力してください。
当前浏览器不能保存绑定信息，请用 Safari 或 Chrome 打开。|This browser cannot save pairing information. Open the site in Safari or Chrome.|このブラウザーでは登録情報を保存できません。SafariまたはChromeで開いてください。
绑定码无效、已使用或已过期。|The pairing code is invalid, already used, or expired.|登録コードが無効、使用済み、または期限切れです。
暂时无法确认绑定。关闭后重新打开访问记录核对。|Could not confirm pairing. Close and reopen Visit Times to check.|登録を確認できませんでした。アクセス履歴を開き直してご確認ください。
记录页面打开时间。昵称由访客自愿填写。|Page-opening times are recorded. Nicknames are optional and self-entered.|ページを開いた時刻を記録します。ニックネームの入力は任意です。
体验昵称（选填）|Demo nickname (optional)|デモ用ニックネーム（任意）
昵称和此次打开时间仅供店主查看。不填为匿名，请勿填真实姓名、手机号或邮箱。|Only the store owner can see your nickname and visit time. Leave it blank to stay anonymous. Do not enter a real name, phone number, or email.|ニックネームとアクセス時刻は店舗管理者のみ確認できます。未入力は匿名です。本名・電話番号・メールアドレスは入力しないでください。
绑定访问记录|Pair Visit Times|アクセス履歴を登録
此浏览器未绑定。|This browser is not paired.|このブラウザーは未登録です。
匿名|Anonymous|匿名
配货单图片|Picking slip image|ピッキングリスト画像
分享文字|Share text|テキストを共有
分享这张图|Share this image|この画像を共有
保存图片|Save image|画像を保存
返回配货单|Back to picking slip|ピッキングリストに戻る
微信不接收文字分享时，改发配货单图片，或复制后到微信粘贴。|If WeChat rejects shared text, send the image or copy and paste the slip in WeChat.|WeChatでテキストを共有できない場合は、画像を送るか、コピーしてWeChatに貼り付けてください。
可以长按图片保存，再从微信相册发送。图片含收货信息，请只发给负责配货的人或群。|Press and hold to save the image, then send it from Photos in WeChat. It includes delivery details, so send it only to the warehouse contact or group.|画像を長押しして保存し、WeChatのアルバムから送信できます。配送先情報が含まれるため、担当者または担当グループにのみ送信してください。
图片分享未完成。可以长按保存，再从微信相册发送。|Image sharing did not complete. Hold to save it, then send it from Photos in WeChat.|画像の共有は完了していません。長押しで保存し、WeChatのアルバムから送信してください。
当前无法生成图片，请复制配货单后到微信发送。|Could not generate an image. Copy the picking slip and send it in WeChat.|画像を作成できませんでした。リストをコピーしてWeChatで送信してください。
取消订单|Cancel order|注文取消
已取消|Cancelled|取消済み
取消销售单|Cancel sales order|売上伝票取消
取消开单|Cancelled orders|取消伝票
加密备份|Encrypted backup|暗号化バックアップ
取消原因|Cancellation reason|取消理由
取消时间|Cancellation time|取消日時
微信发送配货单|Send picking slip on WeChat|WeChatで出荷指示書を送信
分享到微信（图片）|Share image to WeChat|画像をWeChatに共有
发送配货单|Send picking slip|出荷指示書を送信
我已发送到微信群|I sent it to the WeChat group|WeChatグループに送信済み
已确认发送|Sending confirmed|送信確認済み
保存到手机|Save to phone|スマホに保存
微信已发 · 再发|Sent · Send again|送信済み・再送
开始体验|Start Demo|デモを開始
用昵称进入|Continue with nickname|ニックネームで続ける
匿名进入|Continue anonymously|匿名で続ける
请填昵称（不要填手机号或邮箱），或点匿名进入。|Enter a nickname, not a phone or email, or continue anonymously.|電話番号やメールではなくニックネームを入力するか、匿名で続けてください。
待入库|Awaiting receipt|入庫待ち
编辑 / 入库|Edit / receive|編集 / 入庫
正在编辑待入库单|Editing a pending purchase|入庫待ち伝票を編集中
保存待入库单|Save pending purchase|入庫待ち伝票を保存
待入库单可继续编辑，确认入库才增加库存和登记付款。|You can edit a pending purchase. Stock and payments post only after receipt.|入庫待ち伝票は編集できます。入庫の確認後に在庫と支払いが反映されます。
确定删除这张待入库单？不会影响库存或付款。|Delete this pending purchase? Stock and payments will not change.|この入庫待ち伝票を削除しますか？在庫や支払いには影響しません。
这张待入库单已被修改或入库，请返回重新打开。|This pending purchase changed or has been received. Reopen it.|この入庫待ち伝票は変更または入庫済みです。開き直してください。
订货|Order from supplier|仕入先へ発注
生成订货图片|Generate order image|発注画像を作成
订货图片预览|Order image preview|発注画像のプレビュー
希望到货日期（选填）|Preferred arrival date (optional)|希望納品日（任意）
给供货商的备注（选填）|Note for supplier (optional)|仕入先への備考（任意）
每双订货价|Order price per pair|1足の発注単価
配码要求（选填）|Size breakdown (optional)|サイズ別内訳（任意）
订货明细|Supplier order line|発注明細
从以前订过的型号选（选填）|Choose a previous model (optional)|過去の型番から選択（任意）
请核对图片，再用微信选人发送。不能直接分享时，长按图片保存后，从微信相册发送。|Check the image, then select the recipient in WeChat. If sharing is unavailable, save the image and send it from your album.|画像を確認し、WeChatで相手を選んで送信してください。共有できない場合は画像を保存し、アルバムから送信してください。
店名、联系人、手机号后四位|Shop, contact, or last four digits|店名・担当者・電話番号の下4桁
按地区筛选|Filter by region|地域で絞り込み
最近开单的客户|Recent customers|最近の取引先
搜索客户，或从下面选择|Search customers or choose below|顧客を検索するか下から選択
没有匹配的客户|No matching customers|一致する顧客がいません
找到 {n} 位客户|{n} customers found|{n} 件の顧客が見つかりました
省 / 直辖市|Province / municipality|省 / 直轄市
区 / 县|District / county|区 / 県
尾号|Ending|末尾
使用新客户|Use new customer|新規顧客を使用
历史订单|Order history|注文履歴
输入单号、日期或型号|Order number, date, or model|注文番号・日付・型番
共 {n} 张历史订单|{n} historical orders|注文履歴 {n} 件
没有匹配的历史订单|No matching orders|一致する注文がありません
请先选择已有客户。|Choose an existing customer first.|先に登録済みの顧客を選んでください。
本行批次进价|Cost across allocated lots|引当ロットの仕入単価
价格参考|Price reference|価格の参考
首批进价|First lot cost|先頭ロットの仕入単価
已按应付金额自动填好，未付款改为 0。|Filled from the amount due. Set to 0 if unpaid.|仕入合計が自動入力されます。未払いなら0に変更してください。
已手动填写实付，不再随金额自动变动。|Payment is entered manually and will not change automatically.|実際の支払額を手入力したため、自動更新されません。
加一行同款|Add another line of this model|同じ型番を1行追加
{n}码|Size {n}|{n}サイズ
账票管理|Document Settings|帳票設定
基础资料|Master Data|基本情報
单据|Documents|帳票
偏好设置|Preferences|環境設定
账号|Account|アカウント
关闭（返回管理）|Back to Management|管理に戻る
关闭（返回账票管理）|Back to Document Settings|帳票設定に戻る
返回账票管理|Back to Document Settings|帳票設定に戻る
仓库配货单 · 金额设置|Picking Slip · Amount Visibility|ピッキング伝票・金額表示
未开放|Not available|未公開
订货单|Purchase Order|発注書
采购入库单|Purchase Receipt|入庫伝票
仓库配货单|Picking Slip|ピッキング伝票
销售单|Sales Slip|売上伝票
出库单|Dispatch Note|出庫伝票
退货单|Return Note|返品伝票
微信配货单设置|WeChat Picking Slip Settings|WeChatピッキング伝票設定
显示实际金额|Show Actual Amounts|実際の金額を表示
开启后，新生成的微信配货图片和复制文字会显示销售金额、累计实收及大写，收到转发的人都能看到。关闭后，这三项均显示 ***。库房账号的系统权限不变。|When on, new WeChat picking slips and copied text show sales and payment amounts. When off, these amounts appear as ***. Warehouse permissions do not change.|オンにすると新しいWeChat配布用伝票に売上・入金金額が表示されます。オフでは***と表示されます。倉庫アカウントの権限は変わりません。
订货单票面设置|Purchase Order Layout|発注書レイアウト
票尾说明（可换行）|Footer Note (Multiple Lines)|フッターの注意書き（複数行可）
票尾说明（可换行，留空不打印）|Footer Note (Leave Blank to Omit)|フッターの注意書き（空欄で印刷しない）
印章文字|Stamp Text|印章の文言
编辑印章文字|Edit Stamp Text|印章の文言を編集
印章文字（留空用销售专用章）|Stamp Text (Blank Uses the Default)|印章の文言（空欄で既定の文言）
账票版式设置|Document Layout|帳票レイアウト
恢复默认版式|Restore Layout Defaults|レイアウトを初期化
恢复默认样式|Restore Style Defaults|書式を初期化
现有项目：字体、字号、颜色和对齐|Existing Fields: Font, Size, Color and Alignment|既存項目：フォント・サイズ・色・配置
字体|Font|フォント
字号|Font Size|文字サイズ
对齐|Alignment|配置
居左|Left|左揃え
居中|Center|中央揃え
居右|Right|右揃え
保存订货单模板|Save Purchase Order Template|発注書テンプレートを保存
票头与单号|Header and Number|ヘッダーと伝票番号
商品与合计|Items and Totals|商品と合計
章字与票尾|Stamp and Footer|印章とフッター
已调整|Custom|変更済み
样单预览|Preview|プレビュー
主业务导航|Main Navigation|メインナビゲーション
编辑销售单|Edit sales order|売上伝票を編集
原单日期：|Original order date: |元伝票日時：
已有收退款记录，不能更换|Payment or refund history exists; customer cannot be changed|入出金履歴があるため顧客を変更できません
商品及实际供货商|item and actual supplier|商品と実際の仕入先
请选择商品及供货商|Select an item and supplier|商品と仕入先を選択
原商品已不可用，请重新选择|Original item is unavailable; select another|元商品は利用できません。選択し直してください
商品及供货商|Item and supplier|商品と仕入先
商品明细|Item details|商品明細
＋ 添加商品|+ Add item|＋ 商品を追加
原附件|Original attachments|元の添付
张继续保留。|will be kept.|枚を保持します。
整单重新录入，可增删商品并重新选供货商。原单在保存成功前保持不变，已收退款不重复登记。|Re-edit the whole order: add/remove items or select a supplier. The original stays unchanged until saving succeeds. Existing cash records are not duplicated.|伝票全体を再編集し、商品を追加・削除または仕入先を選択できます。保存成功までは元伝票が変わらず、入出金は二重計上されません。
修改后合计：|Updated total: |変更後合計：
低于已收款，不能保存。不会自动退款。|Below received cash; cannot save. No automatic refund.|受領済金額を下回るため保存できません。自動返金はしません。
修改后的金额不能少于实际已收款；不会自动退款。|The revised total cannot be below the actual received amount; no automatic refund.|変更後の合計は実際の受領額を下回ることはできません。自動返金はしません。
商品库存不足，请减少双数。|Insufficient stock; reduce pairs.|在庫不足です。足数を減らしてください。
请选择有效的商品及供货商。|Select a valid item and supplier.|有効な商品と仕入先を選択してください。
销售金额或双数超出安全范围。|Sales amount or quantities exceed safe limits.|売上金額または足数が安全な範囲を超えています。
保存修改|Save changes|変更を保存
原批次成本或库存无效。|Original lot cost or stock is invalid.|元ロットの原価または在庫が無効です。
这组商品已录入，请修改原行双数。|This item is already entered; change its quantity in the original row.|この商品は入力済みです。元の行で足数を変更してください。
`;

const interfaceTranslations = interfaceTranslationsA + interfaceTranslationsB;

// i18n/language
const interfaceLanguage = (() => {
  var _a, _b;
  const key = "bailing-interface-language",
    locales = { zh: "zh-CN", en: "en", ja: "ja" },
    dictionary = Object.create(null);
  for (const line of interfaceTranslations.trim().split(`
`)) {
    const row = line.split("|");
    if (row.length !== 3 || !row[0] || dictionary[row[0]]) throw Error("Invalid interface translation: " + line);
    dictionary[row[0]] = { en: row[1], ja: row[2] };
  }
  const patterns = Object.keys(dictionary).sort((a, b) => b.length - a.length),
    re = new RegExp(patterns.map((x) => x.replace(/[.*+?^$${}()|[\]\\]/g, "\\$&")).join("|"), "g"),
    textStates = new WeakMap(),
    attrStates = new WeakMap(),
    nativeLocale =
      typeof document > "u"
        ? "zh"
        : ((_b = (_a = document.documentElement) == null ? void 0 : _a.lang) == null ? void 0 : _b.slice(0, 2)) || "zh";
  let language = "zh",
    protect = Object.create(null),
    refs = [],
    workSource = () => null;
  try {
    const pref = localStorage.getItem(key);
    ["zh", "en", "ja"].includes(pref) && (language = pref);
  } catch (e2) {}
  const dataKeys = [
      "name",
      "sku",
      "brand",
      "color",
      "size",
      "notes",
      "memo",
      "reason",
      "contact",
      "phone",
      "recipient",
      "delivery_address",
      "address",
      "box_title",
      "payment_method",
    ],
    tables = [
      "shops",
      "products",
      "variants",
      "customers",
      "suppliers",
      "purchases",
      "sales",
      "returns",
      "purchase_lines",
    ];
  function syncProtection() {
    const d2 = workSource(),
      next = tables.map((t) => (d2 == null ? void 0 : d2[t]));
    if (!next.every((t, i) => t === refs[i])) {
      ((refs = next), (protect = Object.create(null)));
      for (const table of next)
        for (const row of table || [])
          for (const field2 of dataKeys) {
            const val = row[field2];
            if (typeof val != "string" || !/[\u3400-\u9fff]/.test(val) || !val.trim()) continue;
            let n = protect;
            for (let i = 0; i < val.length; i++) n = n[val[i]] || (n[val[i]] = Object.create(null));
            n.end = !0;
          }
    }
  }
  function translate(text, userVisible = !1) {
    if (language === "zh" || typeof text != "string" || !/[\u3400-\u9fff]/.test(text)) return text;
    const substitute = (s) =>
      s
        .replace(/(共\s*)?(\d+)\s*单(?![号价])/g, (_m, total, n) =>
          language === "en"
            ? (total ? "Total: " : "") + n + (n === "1" ? " order" : " orders")
            : (total ? "合計 " : "") + n + " 件",
        )
        .replace(/等(\d+)款规格/g, (_m, n) => (language === "en" ? " and " + n + " variants" : " ほか" + n + "規格"))
        .replace(re, (m) => dictionary[m][language]);
    if (!userVisible) return substitute(text);
    let last = 0,
      result = "";
    for (let pos = 0; pos < text.length; pos++) {
      let n = protect,
        stop = -1,
        j = pos;
      for (; j < text.length && (n = n[text[j++]]);) n.end && (stop = j);
      stop < 0 ||
        ((result += substitute(text.slice(last, pos)) + text.slice(pos, stop)), (last = stop), (pos = stop - 1));
    }
    return result + substitute(text.slice(last));
  }
  const noTranslate = 'script,style,noscript,textarea,svg,#saleReceipt,#interfaceLanguage,[translate="no"]',
    attributes = ["placeholder", "aria-label", "title", "alt"];
  function paint(node) {
    if (node.nodeType === 3) {
      const owner = node.parentElement;
      if (!owner || owner.closest(noTranslate)) return;
      const current = node.data;
      let state = textStates.get(node);
      ((!state || state.written !== current) && (state = { original: current, written: current }),
        (state.written = translate(state.original, !0)),
        textStates.set(node, state),
        current !== state.written &&
          (owner.tagName === "OPTION" && !owner.hasAttribute("value") && owner.setAttribute("value", owner.value),
          (node.data = state.written)));
      return;
    }
    if (node.nodeType !== 1 || node.closest(noTranslate) || node.hasAttribute("contenteditable")) return;
    let states = attrStates.get(node);
    for (const attr of attributes) {
      const current = node.getAttribute(attr);
      if (current === null) continue;
      states || ((states = {}), attrStates.set(node, states));
      let state = states[attr];
      ((!state || state.written !== current) && (state = { original: current, written: current }),
        (state.written = translate(state.original, !0)),
        (states[attr] = state),
        current !== state.written && node.setAttribute(attr, state.written));
    }
    for (let sub = node.firstChild; sub; sub = sub.nextSibling) paint(sub);
  }
  function init(source) {
    if (typeof MutationObserver != "function" || typeof document > "u") return;
    const picker = document.getElementById("interfaceLanguage");
    if (!picker) return;
    workSource = source;
    const roots = [
        document.querySelector("body>header"),
        document.getElementById("app"),
        document.getElementById("nav"),
        document.getElementById("detail"),
      ].filter(Boolean),
      title = document.title,
      aria = { zh: "界面语言", en: "Interface language", ja: "表示言語" };
    function syncAll() {
      ((document.documentElement.lang = locales[language] || nativeLocale),
        (document.title = translate(title)),
        (picker.value = language),
        picker.setAttribute("aria-label", aria[language]),
        syncProtection(),
        roots.forEach(paint));
    }
    const observer = new MutationObserver((changes) => {
      if (language === "zh") return;
      syncProtection();
      const targets = new Set();
      for (const change of changes)
        if (change.type === "childList") for (const child of change.addedNodes) targets.add(child);
        else targets.add(change.target);
      targets.forEach((node) => {
        node.isConnected && paint(node);
      });
    });
    for (const root2 of roots)
      observer.observe(root2, {
        subtree: !0,
        childList: !0,
        characterData: !0,
        attributes: !0,
        attributeFilter: attributes,
      });
    (picker.addEventListener("change", () => {
      if (["zh", "en", "ja"].includes(picker.value)) {
        language = picker.value;
        try {
          localStorage.setItem(key, language);
        } catch (e2) {}
        syncAll();
      }
    }),
      syncAll());
  }
  return { init, translate };
})();

// data/visits
const V3Visit = (() => {
  const endpoint = "https://pswtuqtasfkthpahyudq.supabase.co/rest/v1/rpc/inventory_v3_visit_demo_network",
    publicKey = "sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S";
  function publicPage() {
    return (
      typeof location !== "undefined" &&
      location.origin === "https://syict001.github.io" &&
      /^\/shoe-inventory\/v3-test\/(?:index\.html)?$/.test(location.pathname)
    );
  }
  function recordDemo(nick) {
    if (!publicPage()) return;
    try {
      void fetch(endpoint, {
        method: "POST",
        headers: { apikey: publicKey, "Content-Type": "application/json" },
        body: JSON.stringify({ p_open: appRandomUUID(), p_nickname: nick || null }),
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        keepalive: true,
      }).catch(() => {});
    } catch (_) {}
  }
  function safeNickname(raw) {
    const nickname = String(raw || "").trim();
    return nickname && Array.from(nickname).length <= 24 && !/[@\x00-\x1f\x7f]|[0-9]{7,}/.test(nickname)
      ? nickname
      : "";
  }
  function enterDemo(onEnter) {
    if (!publicPage()) return onEnter();
    dlg.innerHTML =
      '<div class="row"><h2>开始体验</h2>' +
      btn("关闭", "close") +
      '</div><form id="demoNicknameForm"><label>体验昵称（选填）<input id="demoNickname" name="nickname" maxlength="24" autocomplete="off" type="text" aria-describedby="demoNicknameNote"></label><p class="meta" id="demoNicknameNote">体验会记录进入时间。匿名进入会记录脱敏 IP 和大致国家或地区，不保存完整 IP。请勿填真实姓名、手机号或邮箱。</p><div class="actions"><button type="submit">用昵称进入</button><button type="button" class="secondary" id="demoAnonymous">匿名进入</button></div><p class="meta" id="demoNicknameStatus" role="status" aria-live="polite" hidden></p></form>';
    const form = dlg.querySelector("#demoNicknameForm"),
      skip = dlg.querySelector("#demoAnonymous"),
      status = dlg.querySelector("#demoNicknameStatus");
    ((form.onsubmit = (ev) => {
      ev.preventDefault();
      const nickname = safeNickname(form.elements.nickname.value);
      if (!nickname) {
        ((status.hidden = !1), (status.textContent = "请填昵称（不要填手机号或邮箱），或点匿名进入。"));
        return;
      }
      return (dlg.close(), onEnter(nickname));
    }),
      (skip.onclick = () => (dlg.close(), onEnter(""))),
      dlg.open || dlg.showModal(),
      (dlg.scrollTop = 0));
  }
  async function offer() {
    const host = document.getElementById("visitPrivateEntry");
    if (!host || !(await V3Cloud.isVisitDeveloper()) || !host.isConnected) return;
    try {
      const permission = await V3Cloud.visitList(null, 0);
      if (host.isConnected && permission?.status === "ok") host.innerHTML = btn("访问一览", "visit-private");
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
      btn("关闭", "close") +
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
  async function show(area) {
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
        '<p class="meta">仅开发者账号可见。显示近 30 天最近 200 条登录或体验记录（北京时间）。</p><div class="actions"><button type="button" class="secondary" data-visit-refresh>刷新记录</button></div>' +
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
        (area.querySelector("[data-visit-refresh]").onclick = () => {
          ((area.querySelector("[data-visit-refresh]").disabled = !0), show(area));
        }));
    } catch (e2) {
      if (!area.isConnected || !dlg.open) return;
      area.innerHTML = '<p class="meta">暂时读不到访问记录，请关闭后重试。</p>';
    }
  }
  return { recordDemo, open, hide, enterDemo, offer };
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
  const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const b64 = (b) => {
    const pieces = [];
    for (let i = 0; i < b.length; i += 16384) pieces.push(String.fromCharCode(...b.subarray(i, i + 16384)));
    return btoa(pieces.join(""));
  };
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
  async function seal(value, key, additionalData) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData },
      key,
      utf.encode(JSON.stringify(value)),
    );
    return [b64(iv), b64(new Uint8Array(cipher))].join(".");
  }
  async function open(value, key, additionalData) {
    const [i, c, ...extra] = value.split(".");
    insist(i && c && !extra.length, "无效的加密资料");
    return JSON.parse(
      text.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(i), additionalData }, key, bytes(c))),
    );
  }

  function blankFormal() {
    const data = Object.fromEntries(tables.map((t) => [t, []]));
    data.shops = [{ id: "demo-shop", name: "我的档口", environment: "production" }];
    return data;
  }
  async function encryptRecords(owner, revision, data, key, salt) {
    insist(id(owner) && Number.isSafeInteger(revision) && revision >= 1, "账套版本无效");
    insist(
      tables.every((t) => Array.isArray(data?.[t])) &&
        data.shops.length === 1 &&
        data.shops[0].environment === "production",
      "只允许正式单档口数据",
    );
    const manifest = {
        order: {},
        extras: Object.fromEntries(Object.entries(data).filter(([n]) => !tables.includes(n))),
      },
      rows = {};
    for (const t of tables) {
      manifest.order[t] = data[t].map((r) => r.id);
      insist(
        manifest.order[t].every(id) && new Set(manifest.order[t]).size === manifest.order[t].length,
        t + " 有无效或重复编号",
      );
    }
    for (const t of tables) {
      rows[t] = [];
      for (const r of data[t]) {
        const links = ref(t, r);
        for (const k of keys(t)) {
          const target = links[k];
          insist(target === null || manifest.order[edges[t][k]].includes(target), t + " 缺少关联记录");
        }
        rows[t].push({ id: r.id, links, body: await seal(r, key, aad(owner, revision, t, r.id, refList(t, links))) });
      }
    }
    return {
      version: 1,
      salt,
      manifest: await seal(manifest, key, aad(owner, revision, "manifest", "manifest")),
      rows,
    };
  }
  async function decryptRecords(owner, revision, payload, key) {
    insist(
      payload?.version === 1 && object(payload.rows) && Number.isSafeInteger(revision) && revision >= 1,
      "无效的分表资料",
    );
    const manifest = await open(payload.manifest, key, aad(owner, revision, "manifest", "manifest"));
    insist(object(manifest?.order) && object(manifest.extras), "账套清单不完整");
    const data = { ...manifest.extras };
    for (const t of tables) {
      insist(
        Array.isArray(payload.rows[t]) &&
          Array.isArray(manifest.order[t]) &&
          payload.rows[t].length === manifest.order[t].length,
        "账套记录缺少或重复",
      );
      const rows = new Map(payload.rows[t].map((r) => [r.id, r]));
      const originals = [];
      for (const id2 of manifest.order[t]) {
        const record = rows.get(id2);
        insist(record && object(record.links), "账套记录缺少");
        rows.delete(id2);
        const decoded = await open(record.body, key, aad(owner, revision, t, id2, refList(t, record.links)));
        insist(
          decoded.id === id2 &&
            JSON.stringify(refList(t, ref(t, decoded))) === JSON.stringify(refList(t, record.links)),
          "账套关联校验失败",
        );
        originals.push(decoded);
      }
      data[t] = originals;
    }
    insist(data.shops?.length === 1 && data.shops[0].environment === "production", "账套类型无效");
    return data;
  }

  // Transport takes only auth-bound functions; it is never given the passphrase
  // or plaintext data. There is deliberately no fallback to the old vault.
  function secureClient(owner, transport, environment) {
    if (!["test", "prod"].includes(environment)) throw Error("账套环境无效");
    const domain = environment + ":" + owner;
    let key = null,
      salt = null,
      revision = 0,
      pending = false,
      generation = 0;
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
        const data = await decryptRecords(domain, current.revision, current.payload, candidate);
        checkGeneration(g);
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
          const ciphertext = await encryptRecords(domain, next, data, key, salt);
          checkGeneration(g);
          if (key !== activeKey) throw Error("账号已锁定");
          let result;
          try {
            result = await transport.save(prev, writeId, ciphertext);
          } catch (err) {
            checkGeneration(g);
            const r = await transport.load(null);
            checkGeneration(g);
            if (!r || r.write_id !== writeId || r.revision !== next) throw err;
            result = { status: "saved", revision: next };
          }
          if (result?.status !== "saved" || result.revision !== next) throw Error("其他设备已更新，请重新读取后再保存");
          if (key !== activeKey) throw Error("账号已锁定");
          revision = next;
        } finally {
          pending = false;
        }
      },
      async sync(onlyChanges = true) {
        if (!key) throw Error("请先解锁账套");
        const g = generation,
          activeKey = key,
          current = await transport.load(onlyChanges ? revision : null);
        checkGeneration(g);
        if (current?.same) return null;
        if (!current) throw Error("云端账套不存在");
        const data = await decryptRecords(domain, current.revision, current.payload, activeKey);
        checkGeneration(g);
        revision = current.revision;
        return data;
      },
      clear() {
        generation++;
        key = null;
        salt = null;
        revision = 0;
      },
    };
  }

  return secureClient;
})();

// data/backup-validation
const backupValidation = (() => {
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
  const attachmentLinks = { purchase: "purchases", sale: "sales", return: "returns", shipment: "shipments" };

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
