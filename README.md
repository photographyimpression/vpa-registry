# VPA Registry

[Check a photography record](https://www.vparegistry.com/verification) or [request a manual review](https://www.vparegistry.com/register).

A shopper wants to know whether the seller photographed a real product. The VPA seal on a photograph or 360° viewer opens the corresponding image, review method and editing disclosures. The active service in `site/` accepts requests from studios, brands and sellers. The public form saves a request for a video call. It cannot issue a certificate.

## Development

Use Node.js 24 or later. From the root, run `npm ci`, `npm test`, `npm run build` and `npm start`. The local website listens at `http://127.0.0.1:3291`. Local requests persist under `site/data/` and stay offline. Production uses the same `site/package-lock.json`. See [deployment and recovery](GO-LIVE.md) and the [review findings](docs/photography-review.md).

## What VPA checks

- **Product photography.** For a linked Sivuv publication, VPA rechecks the version, studio declaration and SHA-256 digest of the preview. The studio supplies the capture and editing details. A changed or withdrawn publication loses its match. A source outage returns a temporary error.
- **Live product verification.** A reviewer compares the real item on video with the approved photograph and records the result privately. This can extend an existing photography certificate without changing its ID, or issue one for a separate studio. See [operator instructions](GO-LIVE.md#live-product-review).
- **Use of the seal.** Every active certificate has a print view, the photo with the original VPA banner, a transparent overlay and a QR code linking to its exact public URL. Only use the seal for the image on the certificate. Compare the images, visible markings and review method. A copied mark alone establishes nothing.

The service does not detect AI, authenticate a manufacturer, inspect every frame or guarantee what a seller ships. The certificate distinguishes reported photographed angles from reconstructed playback frames.

## Previous project

The earlier Next.js source, integration scripts and plans are retained for historical reference. The active build reuses only the original logo files, icons and photo banner from `public/`. Retired application code stays outside the Docker image. Its dependency manifest is in the Git history at `33ba0dc5`. Do not deploy the retired certificate or billing routes. The same applies to historical setup notes in older project documents.
