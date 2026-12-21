# Draft Wix integration — release gate (29 Nov 2026)

Scope: **The Catio Company 2** only, Wix site ID `148bc4c3-3959-451e-a251-634f05e36d41`. This document is a checklist, **not** evidence that the integration is connected, tested, or deployed. Never apply these steps to the production site without explicit approval.

## Current verified boundaries
- Wix site context reports **Draft**, Velo enabled; this is not a published deployment.
- `package.json` runs `node --test` via `npm test`; the workflow on this branch validates **all tracked `.mjs` files** and both JSON fixtures before tests. GitHub Actions run [#77](https://github.com/riverviewremodel22-gif/catio-ai-backend/actions/runs/47871620687) for commit `b1c2d8da76aebea9eaf4a8f1e38e3ccb37056d00` completed successfully (8 Dec 2026 verification): syntax/JSON validation and the `npm test` step both passed. This confirms that commit only, not subsequent changes or Wix integration.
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
Review the existing mocked partial-failure and permission-boundary tests for coverage gaps; do not duplicate tests already committed. Next, perform **read-only** verification of the actual draft `CatioLeadIntake` CMS schema and permissions. No Wix credentials or real customer data should be used in development tests.

## Read-only Wix CMS audit — 9 Dec 2026
- Target confirmed: draft site `148bc4c3-3959-451e-a251-634f05e36d41` (Wix context: Draft, Velo enabled). No data items, contacts, or client records were retrieved or changed.
- `GET /data/v2/collections/CatioLeadIntake` returned HTTP 200. Display name: **Catio Lead Intake (Private)**. Schema includes contact name, email, phone, street address, ZIP, project specifications, consent timestamps, private photo reference field, CRM contact ID, retention review date, and other workflow fields. Treat all lead data as sensitive; never expose this collection publicly.
- **Important discrepancy requiring investigation:** the collection metadata's `permissions` object reported `read/insert/update/remove: ADMIN`, whereas the dedicated `GET /wix-data/v1/permissions?data_collection_id=CatioLeadIntake` returned HTTP 200 with `itemRead/itemInsert/itemUpdate/itemRemove: CMS_EDITOR` and `specialPermissions: []`. Both are restrictive-looking, but they are **not identical**. Do not treat this audit as a definitive effective-permissions clearance until the two representations and the backend's expectations are reconciled against Wix documentation.
- The literal ID `Catio Projects` returned HTTP 404 (`WDE0025`) for both collection metadata and permissions. This does **not** prove the projects collection is absent: its actual collection ID may differ from its display name. Resolve its ID using a read-only collections listing before checking fields or synchronizing projects.
- No writes or integration flags were enabled. No real customer data was used. GitHub Actions run #77 verifies the earlier commit only; the documentation-only update below is not a new test run.

**Next gate:** resolve the permissions representation discrepancy and actual project collection ID by read-only checks; then verify `Catio Projects` public field allowlist before any CRM/CMS test write. Keep `WIX_DRAFT_LEADS_ENABLED` off.

## Read-only CMS collection discovery — 10 Dec 2026
- Target site reconfirmed as **Draft** with Velo enabled; no changes made in Wix.
- Official Wix `List Data Collections` endpoint (`GET https://www.wixapis.com/data/v2/collections`) returned HTTP 200, **27 of 27 collections** (offset 0, total 27).
- Resolved the actual project collection ID: **`CatioProjects`** (display name **Catio Projects**). The prior 404 resulted from requesting the display name with a space rather than this ID; it did not indicate an absent collection.
- `CatioProjects` metadata lists `read: ANYONE` and `insert/update/remove: ADMIN`. Its schema includes `testimonial`, `testimonialApproved`, `photoGallery`, `originalUrl`, `sourceCollection`, and `sourceItemId`; public-read permissions mean content must be reviewed carefully before inserting or publishing any project. The listing does **not** establish which records are public or whether any contain client information; no items were read.
- `CatioLeadIntake` remains listed with metadata permissions `ADMIN` for all four operations. The earlier difference from dedicated permissions API (`CMS_EDITOR`) remains unresolved. No write clearance granted.
- Next: read-only inspect `CatioProjects` dedicated permissions and confirm an explicit public-field allowlist, especially testimonials, photo consent, and source identifiers. Reconcile both permission representations before any test write.
- No CMS items, contacts, or personal information were retrieved; no production changes or integrations were activated.

## Read-only project permissions verification — 11 Dec 2026
- Reconfirmed site `148bc4c3-3959-451e-a251-634f05e36d41` is **Draft**, with Velo enabled.
- Dedicated Wix Data Permissions API `GET /wix-data/v1/permissions?data_collection_id=CatioProjects` returned **HTTP 200**: `itemRead: ANYONE`, `itemInsert: CMS_EDITOR`, `itemUpdate: CMS_EDITOR`, `itemRemove: CMS_EDITOR`, `specialPermissions: []`.
- The collection metadata previously reported `read: ANYONE` and writes `ADMIN`. The two permission representations differ for writes; do **not** interpret them as interchangeable or grant write clearance. The dedicated permissions API confirms that project items are configured for public reading, but it does not certify their contents as safe to expose.
- Proposed *application-level* public projection (not implemented): explicitly select only approved project title, general description, dimensions, catio type, and approved image URLs. Do not automatically expose `testimonial`, `testimonialApproved`, `originalUrl`, `sourceCollection`, `sourceItemId`, owner/contact information, precise client addresses, or raw CMS item objects. Include testimonials and photos only after documented consent and content review.
- No CMS items or client records were read; no permissions were changed. No integration flags, publishing, payments, bookings, or messaging were activated. No new `npm test` run was performed for this documentation-only update.
- **Next gate:** reconcile metadata `ADMIN` versus dedicated `CMS_EDITOR` semantics using Wix documentation; inspect the backend's project response serialization and enforce an explicit allowlist with synthetic-data tests before exposing any project content.

## CI verification — 14 Dec 2026
- Verified GitHub Actions **run #84** (`49133118161`) for commit `be87615e8948b63d5db444ac85d5195bc8fbc56f`: status `completed`, conclusion `success` ([run](https://github.com/riverviewremodel22-gif/catio-ai-backend/actions/runs/49133118161)).
- The `unit-tests` job succeeded. Both `Validate all tracked JavaScript modules and JSON fixtures` and `Test backend without production credentials` completed successfully. This covers the URL-regression tests committed on 13 Dec, but **does not** validate Wix runtime behavior, effective CMS permissions, or any later commit.
- No client data or credentials were used in this verification. `WIX_DRAFT_LEADS_ENABLED` must remain disabled; no Wix/production release clearance is implied.
- Next: reconcile Wix `ADMIN` versus `CMS_EDITOR` permission representations against official documentation before enabling any CMS/CRM writes.

## Official permission-model documentation review — 15 Dec 2026
- Confirmed the target Wix site is still **Draft** and Velo enabled. This review used official Wix documentation only; no CMS items or contacts were accessed.
- Wix documents **two distinct permission vocabularies**. The [Data Collections API introduction](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-collections/introduction) defines collection metadata roles `ADMIN`, `SITE_MEMBER_AUTHOR`, `SITE_MEMBER`, and `ANYONE`; it describes `ADMIN` as the site owner. The [Data Permissions API introduction](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/introduction) defines the dedicated item-access hierarchy `PRIVILEGED`, `CMS_EDITOR`, `SITE_MEMBER_AUTHOR`, `SITE_MEMBER`, and `ANYONE`, with special-permission overrides.
- Therefore the previously observed metadata `ADMIN` and dedicated API `CMS_EDITOR` are **not identical enum values and must not be compared as if from one schema**. Their coexistence is consistent with different API role models, but the documentation does **not** prove they are equivalent or establish effective permissions for an unauthenticated caller.
- The [Get Permissions endpoint](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/get-permissions) reports the configured item-level roles; the [Get My Permissions endpoint](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/get-my-permissions) reports booleans for the authenticated identity. Neither substitutes for a safely scoped negative-access test.
- **Release gate unchanged:** keep `WIX_DRAFT_LEADS_ENABLED` disabled; do not write contacts or lead items. Before enabling any write, obtain a documented security review of the exact service identity and its CMS/CRM access, plus a synthetic-data-only authorization test in the draft environment after separate approval. Never test access by reading actual client records.
- No backend code, Wix permissions, or production configuration changed; no new `npm test` run was necessary for this documentation-only change. The last verified CI result remains run #84 for the prior code commit.

## Persistent duplicate prevention — design gate, 21 Dec 2026
- Reconfirmed draft site and reviewed current lead-submission.mjs: request IDs are cached for 15 minutes in process memory; CMS item IDs are independently generated. Restart, multiple workers and ambiguous write failures are not covered by that cache.
- Official [Insert Data Item](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/insert-data-item) supports caller-supplied immutable item IDs and rejects an existing ID. Prefer create-only insertion, not [Save Data Item](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/save-data-item), which can overwrite existing data. A stable CMS ID alone does not prevent duplicate CRM side effects because CRM is called first.
- Proposed design (not implemented): reserve a normalized request ID atomically in a private durable ledger before any CRM write; bind it to the validated payload using a server-keyed fingerprint; reject conflicting payloads without revealing prior receipt or contact details. Track pending, completed and reconciliation-required states. Never automatically retry an ambiguous CRM/CMS write; require staff reconciliation. Review ledger permissions, retention and secret management before implementation.
- Acceptance tests with synthetic data and mocked persistence: (1) same request after restart creates no second CRM/CMS write; (2) concurrent workers acquire only one reservation; (3) same ID with different payload is rejected; (4) timeout after CRM or CMS write enters reconciliation-required state; (5) unavailable ledger or unverifiable permissions fails closed before CRM; (6) existing CMS ID never overwrites an item; (7) responses and logs contain no private payload or credentials.
- Keep all integration flags disabled. No real Wix writes or data reads authorized by this design. Next: implement and test a mocked durable ledger interface before selecting or provisioning a real store; separate approval required for live draft writes.
