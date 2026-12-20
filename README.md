# [pingvin-share-x-analytics](https://github.com/smp46/analytics.pingvinsharex.org)

Collector and dashboard for Pingvin Share X opt-in usage analytics, served at https://analytics.pingvinsharex.org.

Instances only send data if an admin turns analytics on. See the setup docs for what is collected: https://smp46.github.io/pingvin-share-x/setup/analytics

The collector is a Cloudflare worker in `worker/` and the dashboard is a static Eleventy site in `site/`. The dashboard fetches `/v1/aggregates/latest` in the browser, so the site and the worker must share an origin in production.

## Deploy the site (Cloudflare Pages)

- Build command: `script/build`
- Build output directory: `site/dist`
- Node version: see `.nvmrc`
- No environment variables are needed. For local testing against another worker, build with `ANALYTICS_API_BASE=http://localhost:8787 script/build`.

Route `analytics.pingvinsharex.org/v1/*` to the worker so the dashboard and the API share an origin.

## Credits

Derived from [home-assistant/analytics.home-assistant.io](https://github.com/home-assistant/analytics.home-assistant.io), licensed under Apache-2.0. See `LICENSE` and `NOTICE`.
