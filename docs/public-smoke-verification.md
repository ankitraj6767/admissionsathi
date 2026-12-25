# Verify the deployed public site

After the deployment provider confirms the **exact tested Git commit** is ready, run:

```sh
node scripts/smoke-public-routes.mjs https://YOUR_DEPLOYMENT_DOMAIN
```

This performs a small sequential set of public GET requests, checks representative student tools for the expected HTML content and confirms signed-out access to the dashboard and admin redirects to the same-origin login page. It never transmits auth credentials, opens private pages, submits forms or modifies the database.

The output contains route, status and single-request timing only. Timings are observations of this run, not a load test or performance guarantee. A passing smoke check does not establish that all data is verified, that authenticated flows work, or that browser layout/interaction is correct; those require separate authorized checks.
