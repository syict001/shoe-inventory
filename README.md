# 百玲鞋业进销存

鞋业进销存 Web 应用。当前生产入口位于 `v3/`，前端以原生 HTML、CSS、JavaScript 运行，云端认证与数据存储使用 Supabase。

## 当前版本与分支

- 生产基线：`main`
- 本次整理分支：`refactor/code-organization`
- 整理原则：先保持业务行为不变；所有结构性改动先在独立分支完成、检查和验证，不直接修改 `main`。

## 项目结构

```text
/
├── README.md
├── docs/
│   ├── ARCHITECTURE.md
│   └── REFACTORING_PLAN.md
└── v3/
    ├── index.html
    ├── runtime-09-*.js
    ├── runtime-10-*.js
    ├── runtime-11-*.js
    ├── runtime-12-*.js
    ├── runtime-13-*.js
    ├── runtime-14-*.js
    ├── runtime-15-*.js
    ├── runtime-16-*.js
    ├── shoe-sw.js
    └── manifest.webmanifest
```

## 核心模块

| 文件 | 职责（按当前代码静态检查归纳） |
|---|---|
| `runtime-09` | 库存批次、库存流水、采购/销售/出库、退货和财务基础逻辑 |
| `runtime-10` | 登录后的工作台、库存查询及采购/销售界面 |
| `runtime-11` | 采购录入、供应商和客户相关业务 |
| `runtime-12` | 销售、出库、退货等业务流程 |
| `runtime-13` | 业务详情、备份预检及初始化相关逻辑 |
| `runtime-14` | Supabase 认证、加密、云端读写、会话与备份接口 |
| `runtime-15` | 界面交互、辅助功能和更新检查 |
| `runtime-16` | 启动检查及运行文件完整性校验 |

更详细的模块边界和数据流见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 重要维护约定

1. 不直接在 `main` 上做重构；先在独立分支修改并审查差异。
2. 不在未确认 Supabase RLS、RPC 和数据隔离策略前修改后端访问逻辑。
3. 任何运行时 JS 文件改动，都必须同步检查 `index.html` 中对应的 SHA-256/SRI 完整性值。
4. 不改变库存、预留、销售、退货、退款和财务的业务语义，除非另有明确需求。
5. 测试只能使用虚拟数据和隔离环境，不对真实账套执行破坏性操作。
6. 不提交 Supabase Service Role Key、密码、访问令牌或真实业务数据。

## 本次整理状态

本次工作先补齐项目说明和重构路线图。后续按小批次拆分模块、补测试和验证，不进行一次性大规模改写。
