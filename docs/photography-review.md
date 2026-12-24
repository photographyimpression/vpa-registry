# Product photography registry review

## Findings and decisions

The public registry has two jobs. It lets a shopper check what was published with a product view, and lets a brand request a human review. A studio and a registry under the same ownership must say so clearly.

| Finding in the former service | Change in the active service |
| --- | --- |
| The apex and the Google service returned server errors. The www address served an unrelated certificate. | Serve the site on the studio’s existing OVH server with its own certificate. Route the apex there while retaining the old configuration. The precise Cloud Run startup fault remains undiagnosed. |
| `src/lib/env-check.ts` tied startup to account, billing and integration settings. | The website runs without sign-in, checkout, a spreadsheet or AI pipeline. Only the owner’s private mail relay is used to notify them. A relay outage leaves saved requests queued. |
| `src/app/api/certify/route.ts` could treat an empty response or failed image checks as approval. `src/lib/data.ts` substituted mock records for some missing IDs. | The public site cannot issue certificates or accept arbitrary images. A record requires a matching live studio publication. Unknown IDs, changed evidence, revocations and unavailable sources never produce a match. |
| `src/app/api/register/route.ts` could indicate success without a saved request. | A durable database insert precedes the receipt. A separate worker retries email. Repeat clicks within ten minutes reuse the reference. |
| The former registration path offered subscriptions and automated certification. | Older account and pricing links lead to the request form. The owner reviews requests manually. Receipts contain only a reference. |
| A single badge could be mistaken for product authentication or approval of every generated frame. | Link the exact publication and studio declaration to a stored preview digest. Label photographed angles separately from playback frames, preserve editing disclosures and disclose common ownership. |

## Limits and follow-up

- No legacy certificates were imported. The inspected sheet showed no certificate IDs. Older stores such as the previous Redis instance have not been independently reconciled. Refer legacy references to manual review. Preserve old storage until any outstanding records, subscriptions and retention obligations have been checked.
- Automatic matching applies only to approved publications on the configured studio host. Only the private Docker service can initiate a record. Anyone with the record ID can see the preview, declared facts and dates. There is no public catalogue or customer email on a record page.
- VPA compares the studio publication, statement and one preview. It does not inspect the physical product, every frame or the camera originals. A future independent review would need a separate reviewer, access to supporting evidence and a documented correction process.
- Standalone uploads, subscriptions and external studio onboarding remain outside this release. A visitor can ask for review without being accepted or charged.
- Maintain private, restorable backups of the database. Check pending owner notifications after outages. See [operations](../GO-LIVE.md) for recovery and withdrawal.
