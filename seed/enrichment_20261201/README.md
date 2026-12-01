# Content enrichment — 2026-12-01

Applied to Neon (`helio-property`, branch `production`) in three transactions.

| File | What it does |
| --- | --- |
| `01_backup_and_home.sql` | Copies `properties`, `projects`, `partners`, `portfolio_items`, `site_content`, `cities` to `_migration_backup.*_20261201`, then rewrites the home-page copy (hero, services, why us, why New Heliopolis, partners, CTA, footer) and adds city hero images and about texts. |
| `02_catalog.sql` | Replaces real brand names (Bosco, La Vista, SODIC) with fictional ones, fixes inconsistent status values and a junk listing, gives every property a 4-photo gallery, amenities and a full AR/EN description built from its own data, gives projects bilingual features and descriptions, replaces placeholder partners (the test partner also loses `super_admin`), and adds 9 décor pieces. |
| `03_operations.sql` | 17 requests across every type and stage with messages, status history, quotes, execution stages with photos, invitations, notifications, favourites, price history and transactions. Contact details are placeholders (`0100000xxxx`, `@example.com`). |

Follow-up fixes applied after a visual check: three property addresses aligned with
their titles and the renamed projects.

New images live in Cloudinary under `onlyhelio_enrich/` (tag `test-content`).

## Removing it

- **Inserted rows** are registered as test data automatically (triggers, `test_mode` on):
  Admin → System → Test data → purge, or `select purge_test_data('DELETE TEST DATA', ...)`.
- **Updated rows** (home content, cities, existing properties/projects/partners/décor) can be
  restored from `_migration_backup.*_20261201`, e.g.
  `update site_content s set content = b.content from _migration_backup.site_content_20261201 b where b.key = s.key;`
- Testimonials on the home page were **not** touched: they are written in invented
  customers' voices and must be replaced by real reviews before launch.
