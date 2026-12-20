# pingvin-share-x-analytics

Collector and dashboard for Pingvin Share X opt-in usage analytics, served at https://analytics.pingvinsharex.org.

Instances only send data if an admin turns analytics on. See the setup docs for what is collected: https://smp46.github.io/pingvin-share-x/setup/analytics

The collector is a Cloudflare worker in `worker/` and the dashboard is a static site in `site/`. Both are still being adapted and carry code from the upstream project.

## Credits

Derived from [home-assistant/analytics.home-assistant.io](https://github.com/home-assistant/analytics.home-assistant.io), licensed under Apache-2.0. See `LICENSE` and `NOTICE`.
