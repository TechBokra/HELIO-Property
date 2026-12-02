# 2026-12-02 cleanup

Applied directly on Neon (`helio-property` / `production`):

- **City accounts**: `heliopolis@onlyhelio.com`, `shorouk@onlyhelio.com`, `badr@onlyhelio.com`
  (Only Helio - <city>, agency profile, `listings_manager` scoped to the city, phone/WhatsApp 01111606577).
  Passwords are random and unknown: set them from Admin → Users when an account is needed.
  Properties that were listed under staff/test accounts (المدير العام، مدير النظام، أتيليه ديكورا)
  moved to their city account; previous owners in `_migration_backup.partner_props_owner_20261202`.
  Approved owner requests are now published under the city account (`utils/cityAccounts.ts`).
- **Super admins**: every super_admin except tam.elshafey@gmail.com is inactive, banned, signed
  out and has an unusable password. Previous state in `_migration_backup.locked_super_admins_20261202`.
- **Footer**: phone 01111606577; social links emptied (hidden until set).
- **Owner requests** (`01_owner_listings.sql`): 6 legacy requests removed
  (`_migration_backup.requests_legacy_20261202`), 2 pending requests updated to the new shape,
  3 approved demo requests + listings added (live / ending soon / ended). New rows are test data.
