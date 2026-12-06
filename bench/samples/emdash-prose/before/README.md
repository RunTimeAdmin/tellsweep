# Orders

Orders is a small service — one binary, no database — that tracks shop orders.

It reads the webhook — Stripe or Shopify — and writes one row per order. The dashboard is plain HTML — no build step — and refreshes every minute.
