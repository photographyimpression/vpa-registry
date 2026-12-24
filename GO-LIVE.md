# Deploy and operate VPA Registry

The public hostname is `www.vparegistry.com`. A Cloudflare single redirect on the exact apex `vparegistry.com` uses 307 to preserve the method, path and query. Keep the apex proxied and the www host pointing at OVH. The previous Google service is separate and was unhealthy at cutover. Re-check it before any rollback.

## Deploy

1. Run `npm ci`, `npm run build` and `npm test`. Only ship `site/`, `Dockerfile`, `.dockerignore`, `deploy/` and `docker-compose.yml`. Exclude dependencies, `data/`, secrets and tests. Never sync over the server database or `.env`.
2. Use `/opt/vpa-registry` on the Sivuv server. Keep `data/` owned by UID 1000 with mode 0700. Set `VPA_OWNER_EMAIL` in a private `.env`. The existing private relay, sender and external Docker network `sivuv_default` are configured in Compose.
3. Before replacing a running service, take a database snapshot with `sqlite3 -readonly data/registry.db ".backup /private/path/registry.db"` using a fresh path in a private directory. Confirm `PRAGMA quick_check` on the copy. Records and requests are in the same database. Protect all copies as personal information.
4. Use `docker compose build` then `docker compose up -d`. Check `curl -fsS http://127.0.0.1:3291/api/health`. The public listener is bound to host loopback. Never expose the studio listener on 3292.
5. The nginx configuration in `deploy/` needs a webroot certificate for `www.vparegistry.com` in the shown path. Check `nginx -t` before a reload and keep ACME renewal enabled. Install `deploy/vpa-renewed` as a root-owned executable in `/etc/letsencrypt/renewal-hooks/deploy/` to load this certificate after renewal. Confirm both hostnames, the request form, redirects and a current record in a browser.
6. Set `SIVUV_VPA=1` on the production Sivuv service when the private listener is reachable. Removing that flag and recreating the web service returns its viewer to studio-only statements. No desktop restart is needed for a web change.

## Review requests

Run the following from the server directory. Handle the detailed output privately.

```sh
docker compose exec -T registry node admin.js status
docker compose exec -T registry node admin.js inbox
docker compose exec -T registry node admin.js request REQ-REPLACE_WITH_REFERENCE
```

Saved requests are independent of notifications. The sender retries relay failures after 30 seconds with increasing delays capped at one hour. A notified flag indicates acceptance by the relay, not inbox delivery. Repeated identical requests within ten minutes reuse a reference. Review the product and supporting material manually before responding. Keep customer submissions separate from studio publication records.

An authorized operator can withdraw a specific record with `docker compose exec -T registry node admin.js revoke VPA-REPLACE_WITH_ID`. A revoked declaration cannot be reissued by a retry. Review the ID first. A new public record requires a fresh version or declaration.

## Recovery

Redeploy a known-good service image against the persistent data folder. If a database restore is necessary, stop only the registry service, preserve the existing database with its WAL and SHM files, and restore a verified snapshot to a clean private folder with correct ownership. Resume, run the health and inbox checks, and compare the known record with the studio publication. Check for unsent or already handled messages before replaying an older outbox.
