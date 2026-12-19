# Shared V3 source blocks

Edit these files for shared rules, then run `node v3/tools/sync-shared.cjs --write`. The formal and test pages still ship an inline bundle and keep their own login/database settings. Use `node v3/tools/sync-shared.cjs --check` and `node --test v3/tests/shared-source.test.cjs` to verify.

The current cleanup removes unreferenced archived release scripts from this branch only. Release 327 is retained for its build and tests. The removed versions are still available in Git history. This is a source cleanup, not a behavior or database migration.

`layout-*.css` holds styles identical in both versions. The bundle generator preserves the original style order and embeds them in both pages. Environment-specific styles and login/database configuration remain separate.
