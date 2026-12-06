# Orders

Orders is a small service (one binary, no database) that tracks shop orders.

It reads the Stripe or Shopify webhook and writes one row per order. The dashboard is plain HTML with no build step, and it refreshes every minute.
