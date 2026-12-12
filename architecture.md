# US course sales architecture

Reuse the existing React, TypeScript, tRPC, Express, MySQL and Stripe application. Shared product definitions own native currency and existing prices. An explicit shared US commercial key list controls frontend offers and server availability; server-side active-course and authoritative minimum-inventory checks remain mandatory. Stripe session creation chooses amount and currency from the product, never client input. Existing signed webhook validation, durable purchase recording, receipt outbox and exact-product access resolution handle fulfilment.

Reuse the standard quiz and purchase gates. Add compact US catalogue purchase controls using the existing availability endpoint. Keep US pages in their existing styles and mobile layout, with readable USD prices, one-time payment and 12-month term. Keep employer routes free of individual-price links. No new framework, billing policy, content import, database schema change or hosting setting.

## Training media extension

Extend the existing TrainingShowcase and shared trainingExamples data only. Preserve Manrope/Source Sans 3, the light blue and white palette, two-column desktop cards, single-column mobile layout and 16:9 native players. Select homepage features by explicit stable video IDs, not record positions. Partnerships retains all four examples. Keep section-scoped playback coordination, inline controls, preload none, an optional English track, and the existing load-error link and employer inquiry CTA. No new framework, route, form, backend, dependency, database write or billing change.

Store the approved brand-only MP4 masters, posters and WebVTT tracks at immutable /manus-storage/public/ addresses. Keep large files and model provenance out of Git. The brand-only finishing pass removes the fixed production credit without regenerating equipment animation or changing narration, captions or timing. Validate measured durations, full decode, all chapter frames, public media range/CORS responses, affected static/browser tests and employer non-diversion protection before checkpoint and publication.
