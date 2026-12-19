# Test-only shipment logistics

This migration follows the test warehouse accounts and shipment evidence migrations on the existing shared **synthetic** test workspace. It does not modify the production ledger or the guest APIs.

- A signed-in test warehouse account may submit an empty logistics form. When supplied, the carrier, tracking number, expense in integer fen, courier name/phone, note and JPEG are attached to the sale's shipment. The existing transaction handles stock and duplicate confirmation; if attachment storage fails after stock is changed, the transaction rolls back.
- Active test warehouse accounts and authorized test owners may read shipment logistics. The search endpoint returns only tracking numbers keyed by sale; the existing shipping page matches them within its visible list. The guest entry has neither endpoint nor UI.
- No sales amount, product cost, customer-directory permission or automatic accounting entry is added. Use fictional recipient/courier details and photos on this shared test workspace.

Deploy the SQL first; then build and publish the test HTML only. For frontend regressions run `node tools/build-pages.cjs --check` and `node --test v3/tests/shipment-logistics.test.cjs v3/tests/shipment-supplier-filter.test.cjs`.
