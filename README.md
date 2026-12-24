# VPA Registry

[Check a photography record](https://www.vparegistry.com/verification) or [request a manual review](https://www.vparegistry.com/register).

The active service lives in `site/`. It serves the website, accepts product requests and checks public Sivuv photography declarations. No user accounts, file uploads, paid plans, automatic AI detection or self-service certificates are active.

## Development

Use Node.js 24 or later. From the root, run `npm ci`, `npm test`, `npm run build` and `npm start`. The local website listens at `http://127.0.0.1:3291`. Local requests persist under `site/data/` and stay offline. Production uses the same `site/package-lock.json`. See [deployment and recovery](GO-LIVE.md) and the [review findings](docs/photography-review.md).

## What a match covers

VPA rechecks the publication version, declared details and a SHA-256 digest of the published poster. Each original approval has a separate record. A change or withdrawal prevents a current match. If the source fails to respond, the public page says a check is unavailable. VPA and the studio have common ownership. Details about the shoot come from the studio. No claim is made about individual frames, brand authenticity, ownership or value.

## Previous project

The earlier Next.js source, integration scripts and plans are retained for historical reference. They are outside the build and Docker image. Its dependency manifest is in the Git history at `33ba0dc5`. Do not deploy the retired certificate or billing routes. The same applies to historical setup notes in older project documents.
