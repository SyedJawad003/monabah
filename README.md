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
- About and contact pages, with a WhatsApp contact form and `help@monabah.com`.
- Product imagery is served from the local product assets and connected CMS.
- Complimentary shipping is offered on orders over PKR 10,000.
- Metadata, Open Graph defaults, `robots.txt`, and `sitemap.xml` are configured for `monabah.com`.

## Production integrations still required

The storefront reads active bag products, prices, descriptions, inventory availability, and product images from the separate CMS at request time. Configure `CMS_API_URL` in the storefront environment to the CMS origin. Keep the CMS on persistent Node.js hosting and persist its `storage/` directory.

Checkout still creates an email order request; it does not reserve stock, create CMS orders, or process payments. Configure payment, shipping, order submission, and customer account features before accepting real orders. Replace the `monabah.com` metadata with the store's production domain when ready.

For local development, put `CMS_API_URL=http://localhost:3001` in the storefront's root `.env.local` and restart the storefront after changing it. In production, set it to the deployed CMS origin in the storefront host's environment settings.

## Validation

```bash
npm run lint
npm run build
```
