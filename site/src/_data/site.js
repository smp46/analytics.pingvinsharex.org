// Base URL of the worker that serves /v1/aggregates. Empty means same origin,
// which is what production uses. Set ANALYTICS_API_BASE at build time for dev.
module.exports = {
  apiBase: (process.env.ANALYTICS_API_BASE || "").replace(/\/+$/, ""),
  docsUrl: "https://smp46.github.io/pingvin-share-x/setup/analytics",
};
