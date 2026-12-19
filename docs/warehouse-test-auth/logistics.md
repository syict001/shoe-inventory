# Test-only shipment logistics

This migration follows the test warehouse accounts and shipment evidence migrations on the existing shared **synthetic** test workspace. It does not modify the production ledger or the guest APIs.

- A signed-in test warehouse account may submit an empty logistics form. When supplied, the carrier, tracking number, expense in integer fen, courier name/phone, note and JPEG are attached to the sale's shipment. The existing transaction handles stock and duplicate confirmation; if attachment storage fails after stock is changed, the transaction rolls back.
- Active test warehouse accounts and authorized test owners may read shipment logistics. The search endpoint returns only tracking numbers keyed by sale; the existing shipping page matches them within its visible list. The guest entry has neither endpoint nor UI.
- No sales amount, product cost, customer-directory permission or automatic accounting entry is added. Use fictional recipient/courier details and photos on this shared test workspace.

Deploy the SQL first; then build and publish the test HTML only. For frontend regressions run `node tools/build-pages.cjs --check` and `node --test v3/tests/shipment-logistics.test.cjs v3/tests/shipment-supplier-filter.test.cjs`.

The optional `logistics-search.sql` feed is limited to eligible test accounts. It includes a courier phone suffix only, not the full number or JPEG. Apply it before deploying the matching test page.

Both no-password role entries share a fictional workspace through this browser's local storage. It is separate from the legacy cloud test ledger (which signed-in users still use unchanged) and does not cross devices. The owner can rehearse account management with `demo-` usernames; these accounts never reach the actual account service. This local workspace is separate from issue replies, which are deliberately shared on the test login page. `test-issue-board.sql` only exposes the two allowlisted issues and their standalone public replies; it cannot access inventory, accounts or financial data.
