# Gather V2.0 · Malaysian catering

This release supersedes the historical V1 notes below. No WhatsApp integration. The existing Supabase contract and demo credentials remain compatible; the optional reporting migration is not required to run the app.

- **Public:** customers can browse without a date. Set guests before adding dishes to prefill quantities. Changing the guest count does not overwrite custom portions. Date checks are advisory; submission rechecks daily capacity and pricing. Browser storage retains dishes and service details for up to seven days between visits. Identical connected checkout retries use the same request key until success; switching browsers or changing the request may create a new booking.
- **Orders:** create a quote, pending order or confirmed order with a deposit. Quotes do not reserve capacity. Admins can accept short-notice orders from today, still subject to capacity. Amendments retain booked dish prices and payments. To lower a total below money received, record a verified refund first. Customer groups use name plus normalized phone, not verified identities. Reorders use current prices.
- **Documents:** open the order and choose quotation, invoice or cumulative receipt, then Print / Save as PDF. These are generated from current data; save issued PDFs separately. No automatic sending, immutable invoice store or regulatory e-invoicing. Browser popups must be allowed. Reports use MYR, Malaysian days, service dates for sales and ledger dates for cash; balances reflect payments to date.
- **Optional staff:** in connected mode, set server-only GATHER_STAFF_JSON to a JSON object mapping individual usernames to unique passwords (at least 12 characters). Use only test accounts with this demo. These accounts receive a read-only snapshot of confirmed/preparing deliveries from today; no admin session. Refresh by signing in again. No staff accounts enabled by default. Owner credentials are unchanged.
- **Backup and recovery:** Settings exports private workspace JSON without attachment binaries. Keep encrypted and separately back up the private Storage bucket. Archived workers, suppliers and their transactions can be restored from Settings. Archive removes their linked ledger items from active reports, so it is not a substitute for financial reversals. For disaster recovery, restore into staging first, validate totals and record counts, then use the existing save_catering_state RPC with the current revision and validated backup via a trusted service-role operator. Never expose service credentials in the client.
- **Optional SQL:** after backing up, test 003_reporting_and_recovery.sql on a staging clone with migrations 001/002. It projects orders and ledger rows into indexed tables and keeps up to 30 previous aggregate revisions. It is not a full replacement for the aggregate write model. Verify projected counts against the source, perform a test save and restore, and measure trigger cost before production. To disable the projection, drop trigger gather_projection on public.catering_state; retained tables then become stale. No migration executed by this release.
- **Validation:** npm run typecheck, npm test, npm run build -- --webpack. Before release, check 360px and desktop layouts, checkout retry, draft conversion, staff sign-in, receipt printing and concurrent Supabase saves on staging. Automated screen tests check markup, not browser interaction.
- **Rollback:** local tag v1.5-before-v2 (33f4d33). Back up V2 data first. Rolling back code does not undo data changes; V1.5 does not display V2 fees, quotes, or archives. Avoid running both versions against the same production data.

---

# Gather Catering — experimental V1

An open-source catering experiment built with Next.js, TypeScript and optional Supabase persistence. The original PHP application remains in the parent folder; this directory is the new, independent application.

## Try locally

Requires Node.js 22 or later.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Choose **Workspace**, username **demo**, password **123456**. Without Supabase environment variables, all changes stay in that browser's localStorage. Different browsers and domains have different demo data. The demo login is a navigation convenience, not a security boundary. Use fictional data only. No money is moved.

## Included

- Responsive menu storefront; editable menus and fixed-price packages.
- Guest checkout, lead time/minimum guest/daily capacity checks, server-side prices in connected mode.
- Private tracking codes, order summaries suitable for printing, controlled order statuses.
- Bank transfer, merchant QR-image instructions and cash. Administrators manually verify and record payments.
- Partial payments, refunds, outstanding balances, categorized expenses, date filtering and CSV export.
- Reusable supplier profiles with itemized invoices, receipts, partial payments and transaction history.
- Reusable permanent and part-time worker profiles with preset rates, payroll adjustments and receipts.
- Monthly management reports with graphs, orders, supplier costs, payroll, cash movement and section printing.
- Archive menus while retaining historical order snapshots.
- Demo mode without external accounts, plus shared Supabase mode with server-only database access.

## Supabase setup

1. Create a new Supabase project, preferably in Singapore for a nearby test audience. Choose a strong database password in Supabase; the demo password is only for the application's test login.
2. Open SQL Editor and run `supabase/migrations/001_v1.sql`, then `supabase/migrations/002_documents.sql`.
3. Copy `.env.example` to `.env.local` for local development. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from the project API settings. Keep the service role key server-side; never put it in a `NEXT_PUBLIC_` variable or commit it.
4. Set `ADMIN_USERNAME=demo` and `ADMIN_PASSWORD=123456` only for this fictional-data experiment, as requested. Use a different strong password before using any real data.
5. Generate a random session secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and store it as `SESSION_SECRET`.
6. Restart the app. Its banner now says **CONNECTED WORKSPACE**. The first saved change persists the starter catalogue.

RLS blocks browser access to all tables and RPCs. Server routes authenticate administrators and require same-origin POSTs. Login and ordering have database-backed request limits. Order tracking requires a 256-bit random capability token; it is sent in a POST body, while share links use a URL fragment.

## Deploy on Vercel

Import this repository, select Next.js, and use the repository root as the root directory. If you instead commit this directory beneath a larger repository, set the root directory to `v1`.

- For an isolated demo, deploy with no environment variables.
- For shared data, add the five variables from `.env.example` to Vercel, apply the Supabase migration, then deploy/redeploy.
- Use separate Supabase projects for preview and production before adopting real data.
- The site is a personal, non-commercial experiment. Reassess hosting terms before commercial use.

## Payment setup

Workspace → Settings lets you enter bank details and upload an existing merchant QR image (PNG, JPEG or WebP, up to 3 MB). The app does not generate banking QR payloads or pretend to confirm a transfer. A customer selects a method, receives instructions, and uses the short order reference. The owner checks their bank or receives cash, then uses Confirm & record payment on a pending order. The deposit or full balance and order confirmation save atomically; Finances immediately shows the transaction. Later payments and refunds can still be recorded in Finances. Partial payments and refunds adjust the balance.

## Run checks

```sh
npm test
npm run typecheck
npm run build
```

The business-rule tests cover price snapshots, invalid dates, minimum guests, capacity/cancellations, payment/refund limits, grouped supplier records, preset payroll, deletion cleanup and monthly report reconciliation.

## Self-host later

The application uses standard Node.js and can run on your own server with `npm ci`, `npm run build`, and `npm start`, behind an HTTPS reverse proxy. You can initially keep hosted Supabase, or use a self-hosted Supabase installation and change the URL/key. Ordinary PostgreSQL alone is not a drop-in replacement for the Supabase client/API; that would need a database adapter. Keep environment secrets out of Git and back up database contents. No Vercel-specific storage service is required.

## Deliberate V1 boundaries

- This is an experiment, not a production accounting or payroll system.
- Shared data is stored as one versioned JSON aggregate in PostgreSQL. Optimistic compare-and-swap updates prevent overwriting concurrent changes. This is simple and portable for small tests; split it into normalized tables and paginated queries before larger workloads. The internal audit list retains only the latest 500 mutations.
- There is one administrator account configured by environment variables. No staff roles, email notifications, gateway webhooks, password recovery or automated bank reconciliation yet.
- QR images and receipt/invoice attachments are uploaded to private Supabase storage. Receipts accept images or PDF up to 3 MB and require administrator access; only the saved merchant QR and published gallery images are publicly viewable. Browser printing creates an order summary; generated payment-receipt PDFs are not implemented.
- Menus use illustrative photography or administrator-uploaded images. Packages are individually priced catalogue entries; configurable component bundles are future work.
- Payroll calculates permanent monthly salaries and part-time hourly, daily or per-event earnings, plus entered overtime, bonuses, allowances and advances minus deductions. Statutory deduction rules, leave proration and worker assignment scheduling are not automated.
- Prices are in MYR. Dates and report cutoffs use UTC. Delivery fees, taxes, service-area rules and formal financial statements are not implemented.
- Client demo state can be edited through developer tools. Connected mode enforces the rules on the server.
- Duplicate IDs protect ledger retries and bill settlement. A retried checkout after an uncertain network failure should first check its tracking link; checkout idempotency is not yet implemented.
- No legacy MySQL records, uploaded receipts, or personal information are included in this repository.

## License

MIT for the new V1 code. Dependency licenses remain with their respective authors.

## V1 improvements — October 2026

Suppliers and Payroll now use one profile card per supplier or worker. Supplier profiles hold itemized transactions, invoice and due dates, receipts, balances and payment history. Worker profiles hold their permanent or part-time classification and preset rate, so each pay run only needs its period and any overtime, bonus, allowance, advance or deduction. Linked transactions and ledger entries can be deleted together after an explicit confirmation. Existing V1 bills are converted into the grouped profiles automatically.

Reports provides a monthly management view of order value, received money, supplier payments, payroll, other expenses, outstanding balances, guests and net cash movement. The full report, orders, supplier section and payroll section can be printed independently.

Confirmation applies only to pending orders and requires money received unless the order was already fully paid. Repeated confirmation with the same payment ID does not duplicate the transaction. Existing confirmed orders are not retroactively marked paid.

## V1.2 - Visual storefront and event showcase

- The storefront includes nine locally hosted, generated Malaysian food and event photographs. The three sample event records are illustrative demo concepts, not real client projects.
- Admin **Menus** allows selection of a demo photo or upload of an image. **Event showcase** lets admins create/edit event details, select or upload an image, and publish/hide each entry; custom uploaded imagery can be designated as illustrative or actual.
- Existing Supabase JSON state is normalized on read to add demo event records and default menu photography only when absent. No SQL migration or credential change is needed. Existing orders and pricing are preserved.
- Gallery uploads remain in the private documents bucket. Public image requests are served only for images referenced by published items or events; private receipts are not valid gallery images. Local demo mode supports selecting the built-in photos, but not uploading new images.

## V1.3 - Catering operations

- Catering-only positioning and an individual-dish ordering experience. Legacy catalogue entries are retained for compatibility; no package templates are introduced.
- The private admin Catering operations page shows a monthly service calendar with daily capacity, preparation and purchasing checklists, staff assignments with same-date conflict notices, and estimates/actual direct cost amounts per order. Customer orders, status transitions and cash accounting remain independent.
- Set ingredient quantities per serving in Ingredient recipes. Each order uses its quantities to estimate purchasing requirements. Older orders without a menu ID match only an unambiguous existing dish name; missing recipes are flagged. Requirements reflect current recipes, not stock balances or historical recipe snapshots. No automatic inventory deductions or financial entries are made.
- New JSON fields are additive; no database migration or credential change required. The old app ignores these fields. Back up the Supabase state before any production rollback if new operational records must be retained. Reverting the application does not rewind the database.
- Rollback reference: Git tag `v1.2-before-operations` (commit `1f4967a`). Publish the tag as well as the branch. In Vercel, redeploy the last V1.2 deployment or use a normal Git revert of the V1.3 commit; do not force-reset shared history.
- Limitations: direct contribution is not net profit; cost values are manually entered, payroll and finance are not auto-posted, staffing conflict notices are date-based rather than shift-based, and ingredient estimates do not track inventory on hand.

## V1.4 — Admin order productivity

Orders open in task-focused views (attention, today, upcoming, outstanding payments, history, all orders). Service date calculations in this workspace use Malaysia time. Confirmed/preparing/completed orders with positive balances are outstanding; pending requests are not yet receivables and cancelled records are not collectible. Payment classifications use payments minus refunds, independently of the booking status. The table provides filters and sorting, 25/50-record client-side pagination, downloadable filtered CSV, and printable selected kitchen worksheets. Selecting a record opens a focused details drawer; confirmation, payment logging and kitchen planning use the existing workflows. No data migration required. Previous source version: `v1.3-before-order-workspace` (`57a39ae`).
## V1.4.1 - Contextual payment management

The order drawer records customer payments inline without leaving Orders. The shared payment panel also appears in Finances for customer payments and refunds, showing the full order payment history independently of the finance date filter. Amount entry previews net received and new balance; the remaining-balance shortcut only fills the amount, never submits automatically. Receipt uploads use the existing private receipt flow. The same `entry` mutation and server-side balance/refund rules remain authoritative. Repeated attempts reuse the same transaction ID, and an unconfirmed response triggers a ledger refresh when possible. No schema or credential change is required. Rollback source: `v1.4-before-contextual-payments` (`25f07ba`).

## V1.4.2 - Simplified booking operations

The separate job planning, ingredient recipes, purchasing checklist, staffing assignments and manual job costing UI have been retired. Booking calendar retains service date, booking status and daily capacity, and opens the existing Orders detail drawer. Orders retain the normal status and payment workflows, and selected kitchen worksheets still print the order's dishes, delivery details and customer notes. Existing job/recipe JSON data and validation support are intentionally retained, but no longer affect the visible order priority or printed sheets. No data migration or deletion. Rollback source: `v1.4.1-before-planning-removal` (`42aba32`).

## V1.5 - Premium Hospitality identity

Burgundy, warm ivory and champagne-gold design tokens replace the previous green brand. Public headings use Cormorant Garamond with a Georgia fallback, while the administrator workspace retains its readable sans-serif typography. The leaf mark is replaced with a serving bell. Existing realistic food photography, layouts, order/payment workflows, showcase settings and database data are unchanged. Green remains available for semantic success/received-payment states. Rollback source: `v1.4.2-before-premium-theme` (`2abcbf3`).
