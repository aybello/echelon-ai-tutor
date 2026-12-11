# US course sales architecture

Reuse the existing React, TypeScript, tRPC, Express, MySQL and Stripe application. Shared product definitions own native currency and existing prices. An explicit shared US commercial key list controls frontend offers and server availability; server-side active-course and authoritative minimum-inventory checks remain mandatory. Stripe session creation chooses amount and currency from the product, never client input. Existing signed webhook validation, durable purchase recording, receipt outbox and exact-product access resolution handle fulfilment.

Reuse the standard quiz and purchase gates. Add compact US catalogue purchase controls using the existing availability endpoint. Keep US pages in their existing styles and mobile layout, with readable USD prices, one-time payment and 12-month term. Keep employer routes free of individual-price links. No new framework, billing policy, content import, database schema change or hosting setting.
