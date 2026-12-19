// Build targets only. Existing Supabase routing remains in src/infra.
module.exports = Object.freeze({
  'v3/index.html': 'src/templates/production.html',
  'v3-test/index.html': 'src/templates/test.html',
});
