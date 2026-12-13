# MONABAH storefront

A responsive MONABAH bag storefront built with Next.js App Router, TypeScript, and Tailwind CSS. Product prices are shown in PKR; the hoodie collection is marked as coming soon.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Current experience

- Responsive brand homepage with the live bag collection and a dedicated Hoodies “Coming soon” state.
- Supplied MONABAH logo in the navigation, plus a branded route loading screen.
- Full-width rotating homepage banner with responsive high-resolution images, manual controls, and reduced-motion support.
- Branded MONABAH favicon based on the supplied monogram.
- Search suggestions, wishlist toggles, and a shopping-bag drawer with quantity controls.
- Shopping-bag contents persist in the current browser using localStorage.
- Checkout collects delivery details and supports cash on delivery, bank transfer, and Easypaisa.
- Customer orders reserve stock, appear in CMS order management, and include a downloadable receipt and private QR tracking link.
- About and contact pages, with a WhatsApp contact form and `help@monabah.com`.
- Product imagery is served from local product assets and image URLs stored in Neon.
- Complimentary shipping is offered on orders over PKR 10,000.
- Metadata, Open Graph defaults, `robots.txt`, and `sitemap.xml` are configured for `monabah.com`.

## Production integrations still required

The storefront reads active bag products, active product categories, and order status/items directly from Neon PostgreSQL at request time using `DATABASE_URL`. Configure the same value in the storefront and CMS environments. Product categories act as collections because the CMS schema has no separate collections table; shipping and other storefront settings remain configured in the storefront code because the CMS schema has no settings table. The CMS uses the shared Neon database for catalog and order data and Vercel Blob (`BLOB_READ_WRITE_TOKEN`) for public product images.

Bank and Easypaisa transfer instructions are shared by MONABAH after the order is placed; the storefront does not process online payments. Customer tracking links use an unguessable token and only expose order items and fulfilment status. The CMS and checkout automatically add/backfill the shared order tracking, delivery, total, and product-slug columns; no manual SQL migration is required. Configure shipping, transfer instructions, and payment reconciliation before accepting real orders. Replace the `monabah.com` metadata with the store's production domain when ready.

Order confirmation emails are sent through Resend. Set `RESEND_API_KEY` and, if needed, `ORDER_FROM_EMAIL` in the storefront environment; set `NEXT_PUBLIC_SITE_URL` to the canonical tracking-link origin in production.

For local development, put the Neon `DATABASE_URL` in the storefront's root `.env.local` and restart the storefront after changing it. In production, set it in the storefront host's environment settings.

## Validation

```bash
npm run lint
npm run build
```
