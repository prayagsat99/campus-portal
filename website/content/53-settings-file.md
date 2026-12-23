---
title: The settings file (.env)
nav: The settings file
summary: Port, data folder, upload size and more.
group: Host it online
description: Every environment variable of the Node.js college management system: PORT, HOST, DATA_DIR, SEED_DEMO, TRUST_PROXY, PUBLIC_URL, MAX_UPLOAD_MB and PUBLIC_DEMO.
---
Most people never need this file. It holds technical settings that are read when the portal starts.

1. In the **campus-portal** folder, copy `.env.example` and name the copy `.env`.
2. Open it in a text editor and change what you need.
3. Stop the portal and start it again.

| Name | Usual value | What it does |
| --- | --- | --- |
| `PORT` | `3000` | The number after `localhost:` in the address |
| `HOST` | `127.0.0.1` | Who can connect. `127.0.0.1` means only this computer. `0.0.0.0` means other devices too |
| `DATA_DIR` | `./data` | Where the database and uploads are kept |
| `SEED_DEMO` | `true` | Fill a new database with the demo. Set to `false` for real use |
| `TRUST_PROXY` | `false` | Set to `true` only behind your own HTTPS proxy, such as Caddy |
| `PUBLIC_URL` | empty | The public address, used in canteen QR codes |
| `MAX_UPLOAD_MB` | `25` | The largest upload |
| `PUBLIC_DEMO` | `false` | [Demo mode](/docs/host-demo/). Never for real use |
| `SITE_URL` | empty | In demo mode, the link back to your website |

## Open the portal on your phone

1. Set `HOST=0.0.0.0` and restart.
2. Find your computer’s address: run `ipconfig` on Windows, or look in the network settings on a Mac.
3. On a phone on the same Wi-Fi, open that address with the port, for example `http://192.168.1.20:3000`.

If it doesn’t open, your firewall may be asking for permission. Do this only on a network you trust, and set `HOST` back when you’re done: anyone on that network can reach the portal.
