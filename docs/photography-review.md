# Product photography registry review

## Findings and decisions

AI-generated listings can depict products that never existed. The original VPA concept gives a shopper a photograph to compare with the listing, a visible verification mark and a way to check the evidence. A studio, brand or seller can request a live video review. The public certificate names the studio as the source of the capture details and identifies the method used.

| Finding in the former service | Change in the active service |
| --- | --- |
| The apex and the Google service returned server errors. The www address served an unrelated certificate. | Serve the site on the studio’s existing OVH server with its own certificate. Route the apex there while retaining the old configuration. The precise Cloud Run startup fault remains undiagnosed. |
| `src/lib/env-check.ts` tied startup to account, billing and integration settings. | The website runs without sign-in, checkout, a spreadsheet or AI pipeline. Only the owner’s private mail relay is used to notify them. A relay outage leaves saved requests queued. |
| `src/app/api/certify/route.ts` could treat an empty response or failed image checks as approval. `src/lib/data.ts` substituted mock records for some missing IDs. | The public site cannot issue certificates or accept arbitrary images. A certificate requires a matching linked publication or an operator-approved live review with a stored image. Unknown IDs, changed evidence, revocations and unavailable sources never produce a match. |
| `src/app/api/register/route.ts` could indicate success without a saved request. | A durable database insert precedes the receipt. A separate worker retries email. Repeat clicks within ten minutes reuse the reference. |
| The former registration path offered subscriptions and automated certification. | Older account and pricing links lead to the request form. The owner reviews requests manually. Receipts contain only a reference. |
| A single badge could be mistaken for product authentication or approval of every generated frame. | Link the exact publication and studio declaration to a stored preview digest. Label photographed angles separately from playback frames, retain editing disclosures and distinguish a studio statement from a completed live video comparison. |

## Limits and follow-up

- No legacy certificates were imported. The inspected sheet showed no certificate IDs. Older stores such as the previous Redis instance have not been independently reconciled. Refer legacy references to manual review. Preserve old storage until any outstanding records, subscriptions and retention obligations have been checked.
- Automatic matching applies only to approved publications on the configured studio host. The private Docker service initiates linked records. A separate operator command records completed live reviews. Anyone with the record ID can see the preview, declared facts and dates. There is no public catalogue or customer email on a record page.
- Automatic checks cover the linked studio publication, statement and one preview. They do not inspect the physical product, every frame or the camera originals. A live review covers features seen by the reviewer on a video call.
- A request from any studio, brand or seller stays pending until a reviewer acts. There is no charge or public upload. Only a reviewer can issue a standalone certificate after confirming a live product match and checking the source photograph.
- Maintain private, restorable backups of the database. Check pending owner notifications after outages. See [operations](../GO-LIVE.md) for recovery and withdrawal.
