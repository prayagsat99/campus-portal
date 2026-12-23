---
title: Put your portal online
nav: Put it online
summary: A server, a domain, HTTPS and backups.
group: Host it online
description: Deploy the Node.js college management system on a Linux server with Caddy, HTTPS and systemd, or with Docker. Includes a security checklist.
---
For real use, the portal needs one small server that keeps its files. This page uses Ubuntu, a domain name and Caddy, which sets up HTTPS for you.

> **Important.** Many free hosts delete files when an app restarts. The portal keeps its database in a file, so on those hosts you would lose your data. They are fine for a [public demo](/docs/host-demo/), not for a real portal.

> **Note.** Once real people use it, your institution is responsible for their data. Tell them what you store and why, follow the privacy law that applies to you, and read the [terms and disclaimer](/terms/).

## What you need

- A server with a permanent disk. 1 GB of memory is plenty. Any low-cost virtual server works, and some companies have a free tier. Check their current terms.
- A domain name that points to the server.
- Node.js 22.13 or newer on the server.

## Step 1: Copy the portal to the server

```
sudo useradd --system --create-home --home-dir /srv/portal portal
sudo unzip {{zip}} -d /srv/portal
sudo chown -R portal:portal /srv/portal
```

## Step 2: Create the settings file

Create `/srv/portal/campus-portal/.env`:

```
SEED_DEMO=false
TRUST_PROXY=true
PUBLIC_URL=https://portal.example.com
```

`SEED_DEMO=false` matters. The demo accounts have a public password.

## Step 3: Keep it running

Create `/etc/systemd/system/campus-portal.service`. If `which node` prints another path, use that one.

```
[Unit]
Description=Campus Portal
After=network.target

[Service]
User=portal
WorkingDirectory=/srv/portal/campus-portal
ExecStart=/usr/bin/node server.js
Restart=on-failure
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=/srv/portal/campus-portal/data
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

Then run:

```
sudo -u portal mkdir -p /srv/portal/campus-portal/data
sudo systemctl enable --now campus-portal
```

## Step 4: Add HTTPS

[Install Caddy](https://caddyserver.com/docs/install), then put this in `/etc/caddy/Caddyfile`:

```
portal.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

```
sudo systemctl reload caddy
```

## Step 5: Create the administrator

The first start prints a one-time link. Read it with:

```
sudo journalctl -u campus-portal | grep setup
```

The link begins with `http://127.0.0.1:3000`. Replace that part with your own address, such as `https://portal.example.com`, and open it.

## Or use Docker

The project has a `Dockerfile`. Run these in the **campus-portal** folder:

```
docker build -t campus-portal .
docker run -d --restart unless-stopped -p 127.0.0.1:3000:3000 -v portal-data:/data -e SEED_DEMO=false -e TRUST_PROXY=true -e PUBLIC_URL=https://portal.example.com campus-portal
```

You still need Caddy or another HTTPS proxy in front. Read the setup link with `docker logs`.

## Checklist before you invite people

- The address starts with `https://`.
- The username `admin` with the demo password does **not** work.
- **Demo online payments** is off in Settings.
- [Backups](/docs/backup-update/) run every day, and you have tried restoring one.
- Port 3000 can’t be reached from outside. Only Caddy should reach it.
- Your college has agreed to how students’ personal data is stored.

Run only one copy of the portal per database.
