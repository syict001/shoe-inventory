# 库存查询：模块化试点

- `inventory.view.js`：两版共用的库存筛选、按箱查询、箱卡片。
- `inventory.service.js`：库存查询条件、按箱统计、供应商库存计算。
- `inventory.css`：库存筛选专用样式。
- `inventory.production-view.js` / `inventory.test-view.js`：现有的按尺码列表；分别保留正式版和测试版的显示差异。
- `inventory.warehouse-adapter.cjs`：仅测试版使用现有的库房库存读取方式，不新增数据访问或权限。

修改上述源码后，运行 `node v3/tools/sync-shared.cjs --write` 生成两版相关区块，再用 `--check` 检查一致性。不要直接修改两个入口 HTML 中由此目录生成的区块。现有路由、登录和数据库连接未迁移；其他页面仍由原结构维护。

`// @inventory` 分段让构建工具在原位置放回代码，保留旧页面的作用域、脚本顺序和样式优先级。不是新的运行时依赖。
