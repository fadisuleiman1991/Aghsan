# Aghsan on a VPS

This is an opt-in Linux/Node 24 container deployment for the version in the
GitHub repository. The Cloudflare Sites build and app are left unchanged.
The VPS starts **with a separate, empty database**. Node SQLite and local
files replace D1 and R2 only for this build; no hosted users, sessions,
trees, or objects are migrated. The Sites-only connector is not available here.

## 1. Prepare the host

- Install Docker Engine and the Compose v2 plugin, Nginx, and Certbot.
- Use one replica only. Mount the persistent Compose volume for SQLite and
  media. Do not share it between app replicas or use `docker compose down -v`.
- Make the DNS A record for `aghsan.fadisuleiman.com` point to the VPS IPv4
  address. Add AAAA only once the VPS serves that IPv6 address and the vhost
  also listens on IPv6. Allow public inbound HTTPS/HTTP (443/80) and restrict
  SSH. Do not expose app port 3800. If using a DNS provider's reverse proxy,
  keep it DNS-only here unless configuring trusted real-IP handling separately.
- Copy `docker-compose.yml` and `deploy/vps/deploy.sh` (as `deploy.sh`) to
  `/opt/aghsan`. Restrict access to this directory to the deployment admin.

In a Bash terminal on the server (or generate the file on a trusted machine
with Node 24 and transfer it securely), create a fresh bootstrap identity:

    cd /opt/aghsan
    umask 077
    read -rp 'Admin email: ' AGHSAN_BOOTSTRAP_EMAIL
    read -rsp 'Temporary admin password (at least 12 chars): ' AGHSAN_BOOTSTRAP_PASSWORD
    echo
    export AGHSAN_BOOTSTRAP_EMAIL AGHSAN_BOOTSTRAP_PASSWORD
    node /path/to/checkout/deploy/vps/bootstrap-secrets.mjs > .env
    unset AGHSAN_BOOTSTRAP_PASSWORD AGHSAN_BOOTSTRAP_EMAIL
    chmod 600 .env

Do not commit this file or send it in chat. Do not overwrite an existing
environment file; `AUTH_PEPPER` is used by existing sessions and login controls.
Use the generated initial password to sign in over HTTPS, then change it.
If desired, add `EMAIL_PROVIDER` (`resend` or `brevo`), `MAIL_API_KEY` and
`MAIL_FROM` for account mail. AI features require `OPENAI_API_KEY` separately.
No real values are required to build the image.

## 2. First HTTPS certificate and reverse proxy

On a Debian-style host, enable the temporary vhost (use one symlink and
replace the enabled file at the end, not two competing server blocks):

    sudo install -d /var/www/letsencrypt
    sudo install -m 0644 deploy/vps/nginx-bootstrap.conf /etc/nginx/sites-available/aghsan
    sudo ln -s /etc/nginx/sites-available/aghsan /etc/nginx/sites-enabled/aghsan
    sudo nginx -t && sudo systemctl reload nginx
    sudo certbot certonly --webroot -w /var/www/letsencrypt -d aghsan.fadisuleiman.com
    sudo install -m 0644 deploy/vps/nginx-aghsan.conf /etc/nginx/sites-available/aghsan
    sudo nginx -t && sudo systemctl reload nginx

Configure Certbot renewal and an Nginx reload hook. For a certificate that
already exists with a different lineage, update the two certificate paths
before enabling this vhost. Existing domains and services do not need to be
modified.

## 3. CI and deploy

GitHub Actions builds and smoke-tests the container on pull requests. After
merge, it publishes a commit-tagged image to GHCR. A VPS deployment happens
only when running **Aghsan VPS** on `main` manually with the `deploy` input
enabled. No deployment happens on merge. The workflow runner builds for
Linux x86-64; use an x86-64 VPS or add a separately tested arm64 build.

For automated deployment, configure the GitHub **production** environment:

| Variables | Secrets |
| --- | --- |
| `VPS_HOST` (host/IP for SSH on port 22) | `VPS_SSH_KEY` (dedicated key) |
| `VPS_USER` (deployment login) | `VPS_KNOWN_HOSTS` (VPS host key verified out of band) |

Set environment reviewers if available and desired. On the VPS, provision the
matching SSH key and Docker access explicitly (Docker group access is root-
equivalent). For a private GHCR image, log the VPS deployment user in with a
read-only packages credential; never commit registry or SSH credentials.

Alternative: deploy a verified SHA-256 image digest manually:

    cd /opt/aghsan
    /bin/sh ./deploy.sh ghcr.io/fadisuleiman1991/aghsan@sha256:<tested-digest>

The script retains the last healthy image reference, pulls by immutable
digest and checks health. It restores the previous image if possible after a
failed rollout, but does **not** downgrade the database. Back up the data
before schema-changing updates; stop the app for a consistent cold backup
of the SQLite and object files in the volume. Rehearse restoring backups and
do not expose production until the account and HTTPS smoke tests pass.

To build and test independently with the same Dockerfile:

    docker build -t aghsan:local .
    AGHSAN_IMAGE=aghsan:local docker compose up -d --wait
    curl -fsS http://127.0.0.1:3800/api/workspace

The manual deploy script restricts its argument to the official GHCR digest;
use the separate Compose command above for a local build.
