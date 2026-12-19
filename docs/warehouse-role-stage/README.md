# Warehouse role foundation (not deployed)

Run in an isolated database only. The migration is intentionally **not** active production code. It exposes a warehouse-only projection of opaque task IDs, product labels and counts. It grants neither customer fields nor financial data. Direct table access is denied. The confirm RPC serializes on the shop row and atomically deducts on-hand and reserved stock; repeat confirms are idempotent. Existing reservations already reduce available stock, so shipping them does not reduce availability a second time.

To run the check: install `@electric-sql/pglite` in a temporary Node workspace, copy these two files there, and run `node test-warehouse-stage.mjs`.

Before production: (1) route formal users by server-managed role, never from a public role picker or browser storage; (2) integrate the owner write path with the same stock/version locks, project only authorized fields, and apply dispatch events to the encrypted ledger with idempotent acknowledgement; (3) separate labels and recipient details from warehouse picking; (4) test concurrent owner and warehouse writes, old/revoked sessions, rollout and rollback; (5) onboard the actual warehouse identity by a separate account, without revealing the store ledger password. Do not populate real users or real orders into this schema until that integration is ready.

Account tests also cover owner-only account listing and disabling, service-only enrollment, and denial to disabled warehouse sessions. Warehouse login, Auth provisioning/reset handler, owner menu, and encrypted ledger synchronization are not implemented by these SQL changes. Do not deploy to production.
