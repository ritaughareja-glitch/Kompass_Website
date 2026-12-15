# Kompass Print & Zodiac Forms — Deployment, Architecture & Operations Guide

**Primary Domain:** `www.kompassprint.com`  
**Brand Divisions:** Kompass Print (Printing, Corporate Gifting, Branding) & Zodiac Forms (Commercial Printing, Business Forms & Continuous Stationery)

---

## 1. Architecture & Database Schema (PostgreSQL / Drizzle ORM)

All persistent data is stored in PostgreSQL (`src/db/schema.ts`, pushed via Drizzle Kit `src/db/drizzle.config.ts`) across 12 relational tables:

1. `users` — Authenticated customer & administrator profiles (`uid`, `email`, `name`, `phone`, `company_name`, `gstin`, `address`, `role`).
2. `products` — All 38 seeded product lines + admin-managed products (`slug`, `sku`, `brand` = `Kompass Print` | `Zodiac Forms` | `Both`, `category`, `subcategory`, `images`, `colors`, `sizes`, `moq`, `pricing_model`, `base_price`, `pricing_tiers`, `printing_methods`, `status`).
3. `artwork_files` — Original customer logos, uploaded print artwork, Google Drive linked assets, and admin-uploaded final production / `.cdr` master files (stored privately in `./private_uploads` or Google Drive, never served publicly).
4. `custom_designs` — Saved Customization Studio sessions (`product_id`, `selected_color`, `selected_size`, `quantity`, `printing_method`, `custom_text`, `params` JSONB for x/y/scale/rotation/bleed, `original_artwork_id`, `mockup_data_url`, `approval_status`).
5. `cart_items` — Authenticated customer cart items with linked `design_id` and server-computed tier `unit_price`.
6. `coupons` — Promotional codes (`KOMPASS10`, `ZODIAC500`, `BULK15`, plus admin-created codes).
7. `orders` — Unique `#KP-xxxx` / `#ZF-xxxx` orders & formal quotations with GST (18%), shipping, payment readiness state, courier tracking number, `production_artwork_id`, `cdr_file_id`, and `status_history` JSONB audit trail.
8. `order_items` — Immutable line-item snapshots for GST Tax Invoice generation.
9. `banners` — Homepage auto-scrolling banner slides managed via Admin Dashboard.
10. `clients` — Corporate clients and verified B2B testimonials.
11. `site_settings` — Editable website contact info (address, phone, WhatsApp, email, GSTIN, Maps query, business hours), hero copy, and about content.
12. `inquiries` — Bulk RFQ, sample requests, contact messages, and newsletter signups.

---

## 2. Environment Variables Required

Configure these environment variables on your production host (never commit live secrets to Git; see `.env.example`):

- `SQL_HOST`, `SQL_PORT`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD` (Cloud SQL PostgreSQL connection)
- `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` (schema push / maintenance)
- `GEMINI_API_KEY` (server-side AI Pre-Press & Design Advisor; kept strictly on server)
- `APP_URL` (set to `https://www.kompassprint.com` in production for canonical sitemap/robots URLs)
- `ADMIN_EMAILS` (comma-separated list of verified administrator Google emails)
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` (optional — Razorpay checkout stays safely in test/readiness mode until live merchant keys are supplied)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (optional transactional email credentials)

---

## 3. Admin Setup & Role Access

- Authentication uses Firebase Authentication (Google Sign-In) with server-side ID token verification via `firebase-admin`.
- Verified emails matching `ADMIN_EMAILS` (plus the configured owner email) are automatically synchronized with `role = 'admin'` in PostgreSQL and granted access to `/admin`.
- All `/api/admin/*` routes enforce `requireAdmin` on the server; customer artwork download routes (`/api/artwork/:id/download`) verify ownership or admin role and enforce strict path confinement inside `private_uploads/`.

---

## 4. Production Deployment & Hostinger DNS (`www.kompassprint.com`)

### Option A: Deploy to Google Cloud Run (Recommended with Cloud SQL)
1. Build the production frontend bundle: `npm run build`
2. Run the production Node.js server (`NODE_ENV=production PORT=3000 npm start` which executes `tsx server.ts` serving both `/api/*` and static `dist/`).
3. Attach the Cloud SQL PostgreSQL instance (`spring-now-64cnq:asia-southeast1:ai-studio-a215f794`) and configure environment secrets in Cloud Run.
4. In Cloud Run → **Custom Domains**, map `www.kompassprint.com` and `kompassprint.com`.
5. In **Hostinger hPanel → DNS Zone Editor** for `kompassprint.com`:
   - Add the `A` / `AAAA` records provided by Cloud Run for root `@` (`kompassprint.com`).
   - Add the `CNAME` record for `www` pointing to `ghs.googlehosted.com.`
   - Wait 10–30 minutes for Google-managed SSL/TLS certificates to provision automatically.

### Option B: Hostinger VPS (Ubuntu + Nginx + PM2)
1. Provision a Hostinger VPS (Node.js 20+), clone the repository, and run `npm install && npm run build`.
2. Start the server under PM2: `NODE_ENV=production pm2 start "npx tsx server.ts" --name kompassprint`.
3. Configure Nginx reverse proxy on ports 80/443 forwarding traffic to `http://127.0.0.1:3000` with `client_max_body_size 30M` for artwork/CDR uploads and Let's Encrypt Certbot SSL for `www.kompassprint.com`.

---

## 5. Backup & Recovery Strategy

- **Database Backups**: Enable automated daily Cloud SQL PostgreSQL backups with 7–30 day retention and Point-in-Time Recovery (PITR) in Google Cloud Console (`spring-now-64cnq`). Run manual pre-migration logical backups via `pg_dump`.
- **Artwork & Production File Backups**: Back up `./private_uploads/` nightly to a versioned private Google Cloud Storage bucket (or sync approved customer artwork and mockups to the designated Google Drive workspace).
- **Recovery Verification**: Periodically restore a PostgreSQL snapshot into a staging instance and verify `orders`, `custom_designs`, and `artwork_files` foreign-key integrity.

---

## 6. Desktop, Tablet & Mobile Verification Checklist

- [ ] **Homepage**: Auto-scrolling 4-slide banner carousel, dual-brand logos unmodified, 38 product lines across Printing (12), Gifting (18), Branding (8), Zodiac Forms spotlight, RFQ & Newsletter submission.
- [ ] **Catalog & Product Detail**: Category pills, Brand filter (`Zodiac Forms` / `Kompass Print`), search, volume tier pricing table, Add to Cart, Sample Request.
- [ ] **Customization Studio**: Upload PNG/JPG/SVG/PDF logo, drag/resize/rotate/custom text, color swatch switching, Front/Back/3D-Angle preview, AI Pre-Press Check, Export PDF/SVG/PNG, Google Drive import & save (with confirmation modal), Approve & Add to Cart.
- [ ] **Cart, Checkout & Tracking**: Coupon codes (`KOMPASS10`, `ZODIAC500`, `BULK15`), 18% GST calculation, GST Tax Invoice PDF download, 10-stage Order Tracking lookup.
- [ ] **Admin Dashboard**: Live KPIs, Product CRUD, Order status transitions & `.CDR`/production file uploads, Artwork approval queue, Banner & Client managers, Editable Contact Info.
