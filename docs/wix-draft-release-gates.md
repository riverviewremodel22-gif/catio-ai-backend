# Draft Wix integration — release gate (29 Nov 2026)

Scope: **The Catio Company 2** only, Wix site ID `148bc4c3-3959-451e-a251-634f05e36d41`. This document is a checklist, **not** evidence that the integration is connected, tested, or deployed. Never apply these steps to the production site without explicit approval.

## Current verified boundaries
- Wix site context reports **Draft**, Velo enabled; this is not a published deployment.
- `package.json` runs `node --test` via `npm test`; the workflow on this branch validates `server.mjs` syntax and both JSON fixtures before tests. Passing CI has **not** been verified by this document.
- `createLeadService` defaults to disabled. It requires all three: `WIX_DRAFT_LEADS_ENABLED=true`, `WIX_SITE_ID` equal to the exact draft ID, and a private `WIX_DRAFT_API_KEY`.
- The service rejects missing explicit consent, invalid request IDs, and photo references/uploads. It checks `CatioLeadIntake` collection permissions before attempting contact and lead writes.
- The CRM contact and CMS item writes are **not transactional**. A partial failure can leave a contact without a lead; the service reports partial failure and must not be automatically retried.

## Approval gates before any write or connection
1. Confirm the correct draft site ID in the account and inspect `CatioLeadIntake` schema and permissions (all four item permissions restricted to CMS editors; no special permissions). Record a read-only verification result.
2. Confirm `Catio Projects` public fields contain only approved project details, no client contact information or private photos. Do not synchronize unreviewed CMS data.
3. Run `npm test` on Node 22 and inspect GitHub Actions logs. Resolve failures before enabling any flag.
4. Validate Wix API request/response schemas and permissions against current official docs. Never put the API key or OpenAI key in Wix HTML, browser scripts, or the repository.
5. Review bilingual consent wording, retention/deletion policy, staff access, and incident handling. Do not send real client data in development tests.
6. With separate explicit approval, test using synthetic contact details only, reconcile both CRM and CMS records, and remove test data afterward. Do not activate bookings, payments, marketing, or client emails.
7. Keep production disabled until a separate explicit deployment approval and operational security review.

## Safe next engineering task
Add mocked integration tests for the nontransactional failure case: CRM contact creation succeeds, CMS insertion fails, API reports `partial: true`, and no automatic retry or success receipt occurs. No Wix credentials or real customer data required.
