# 项目源码目录

## 去哪里改

| 要改什么 | 源码位置 |
| --- | --- |
| 进货、销售、出库、库存、退货、客户、供货商、对账 | `src/pages/<业务名>/` |
| 每页的渲染和交互 | 对应业务的 `*.view.js`，或登录/用户管理等页面的专用文件 |
| 该业务的现有计算与规则 | 对应业务的 `*.service.js`（有规则才建立） |
| 该页面的专用样式 | 对应业务的 `*.css`（确有独立样式才建立） |
| 登录、首页、业务记录、用户管理 | `src/pages/login`、`home`、`records`、`users` |
| 页面跳转、返回、常量 | `src/app/router.js`、`src/app/constants.js` |
| 共用控件、样式、语言、单据 | `src/shared/` |
| 两版构建入口、数据库 API 客户端 | `src/config/entries.cjs`、`src/infra/` |
| 原有 SQL 和旧版入口 | 原路径保留，本次不迁移数据库、不删除兼容入口 |
| 测试 | `tests/`、`v3/tests/`（保持现有命令和用例路径） |

`*.test-env.js` 表示测试网站专用的实现，不是测试用例。只要两版原来的代码相同，就引用同一源码段。店主、库房和登录等原来就不同的部分不强行合并。

## 生成和检查

```sh
node tools/build-pages.cjs --write
node tools/build-pages.cjs --check
node --test tests/*.test.cjs v3/tests/*.test.cjs
```

`src/templates/production.html`、`src/templates/test.html` 是两个入口的页面模板，生成到原有的 `v3/index.html` 和 `v3-test/index.html`。不要手改生成文件。工具按模板中的 `@@SHOE:文件#段名@@` 引用拼接 `/* @shoe-part 段名 */` 里的代码，保留原来脚本执行顺序、作用域和样式覆盖顺序，也会重算内联脚本的 CSP 哈希。构建不需要安装依赖。

这一步是源码归位，不是改业务规则或换框架。浏览器仍加载原来的单页；网页里的权限、数据库连接和环境数据都没有变。源文件是构建片段，暂未改成运行时独立的 ES 模块。自动化测试里的 DOM 模拟用例可在临时依赖目录装 jsdom 后运行，无须给线上加依赖。

## 发布前检查

- `V3 build check` 在面向 `main` 的合并请求上校验两个生成页面，并运行构建回归用例。要在 GitHub 禁止绕过检查合并，管理员还要将 `Verify generated V3 pages` 设置为 `main` 的必过检查；本分支不修改仓库保护设置。
- 构建会检查两个模板用到的所有片段。未引用的片段会报出文件和段名；测试版专用的片段只需在测试模板引用。
- 旧微信脚本只接受显式传入的 V3.27 模板，输出到 `artifacts/legacy-wechat/index.html`，不覆盖已有文件，也不写正式或测试发布入口。
- 这里的自动门槛只检查生成物与构建保护。既有业务回归仍需单独排查，不把跳过或旧失败当作通过。
