# Capability email origin

Password reset and optional newsletter confirmation links carry a private capability in their URL fragment. An SEO canonical URL or request Host header is not proof that a host serves this application. The operator must configure the non-secret `CAPABILITY_EMAIL_ORIGIN` as an exact HTTPS origin that has been verified to serve this deployment. Do not configure a redirector, unverified custom domain, or preview domain. Without an explicit valid origin and a configured real Resend provider, capability delivery is disabled; no fallback to the canonical URL is allowed. Existing published pages and canonical metadata remain unchanged.

When switching the public domain, confirm the DNS and deployment first, then review the capability origin. Never copy a private token into logs, test requests, or a third-party host. The release gate is offline and does not send email.
