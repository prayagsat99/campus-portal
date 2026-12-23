# Campus Portal

A white-label portal for colleges. Staff share notes; students order prints and canteen food, raise complaints and vote in class elections. You set the name, logo, colour, currency and time zone.

It runs on Node.js and SQLite. There is one small dependency, no build step and no separate database server.

## Start

You need [Node.js](https://nodejs.org) 22.13 or newer.

**From the download zip:** double-click `start-windows.bat`, or run `sh start-mac-linux.command`.

**From the source code:**

```sh
npm install
npm start
```

Open http://127.0.0.1:3000. The first start creates a demo college with sample people, notes, orders, complaints and elections. Everyone in it is fictional.

The sign-in page has a button for each demo role. You can also sign in with the username `admin`, `principal`, `hod`, `lecturer`, `student`, `canteen`, `print` or `facilities` and the password `demo1234`.

To try student sign-up, choose **Activate your account** and use register number `DEMO100` with code `TRYCAMPUS`.

## What each role can do

| Role | Can do |
| --- | --- |
| Administrator | Everything: people, classes, settings, branding, modules on and off |
| Principal | See students, classes and complaints across the college |
| Head of department | Run the department's classes, students and elections; answer complaints |
| Lecturer | Share notes, run elections, manage students in classes they guide |
| Student | Download notes, order prints and food, complain, stand and vote |
| Canteen | Kitchen queue and menu |
| Print desk | Print batches and hand over orders |
| Facilities | Answer complaints about facilities |

## Use it for real

1. Sign in as `admin`, open **Settings**, then **Start fresh**. This deletes all demo data and creates your own administrator account.
   To skip the demo completely, set `SEED_DEMO=false` before the first start. The console prints a one-time setup link.
2. In **Settings**, set your name, logo, colour, region and print prices.
3. Add departments, classes and staff, then import students from a CSV or Excel file.
4. Select students and choose **Issue activation codes**. Each student uses their code once to choose a username and password.

**Never put the demo dataset on the public internet** without demo mode (below). Anyone can sign in to it as administrator.

### Modules

Under **Modules**, the administrator can switch Notes, Printing, Canteen, Complaints and Elections on or off. Switching one off hides it and blocks its pages, but keeps its data.

### Public demo

Set `PUBLIC_DEMO=true` to host a try-it-out demo. Each visitor gets a private copy of the sample data, deleted after 30 minutes without use and after 3 hours at the latest. At most 100 copies exist at once, with 3 uploaded files each and 50 MB of files in total. Never use this for a real college.

### Payments are a demo

Online payment is simulated and is **not connected to a payment gateway**. The payment screen says so. Start fresh switches it off, leaving cash on collection.

Before taking real payments, replace the demo with a proper integration. The steps are at the top of `src/payments.js`; the pages are in `src/routes/pay.js`.

## Configuration

Copy `.env.example` to `.env`. Every value is optional.

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | Port to listen on |
| `HOST` | `127.0.0.1` | Address to listen on. Use `0.0.0.0` in a container |
| `DATA_DIR` | `./data` | Database and uploaded files |
| `SEED_DEMO` | `true` | Load the demo into a new database |
| `TRUST_PROXY` | `false` | Set to `true` behind your own HTTPS proxy |
| `PUBLIC_URL` | empty | Public address used in canteen QR codes |
| `MAX_UPLOAD_MB` | `25` | Largest upload |
| `PUBLIC_DEMO` | `false` | Private, temporary copy of the demo for each visitor |
| `SITE_URL` | empty | In demo mode, the link back to your website |

## Deploy

Run one instance on a server with a persistent disk, behind a proxy that provides HTTPS. With [Caddy](https://caddyserver.com):

```
portal.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

Set `TRUST_PROXY=true` and `PUBLIC_URL=https://portal.example.com`. Sign-in cookies are then sent over HTTPS only.

With Docker:

```sh
docker build -t campus-portal .
docker run -p 127.0.0.1:3000:3000 -v portal-data:/data -e SEED_DEMO=false -e TRUST_PROXY=true campus-portal
```

**Back up** the whole data folder while the portal is stopped. `/healthz` is there for uptime checks.

## Commands

| Command | Does |
| --- | --- |
| `npm start` | Runs the portal |
| `npm run dev` | Runs it and restarts when code changes |
| `npm test` | Runs the tests on a temporary database |
| `npm run package` | Builds the download zip in `dist/` |
| `npm run demo:reset -- --yes` | Deletes **all** data and reloads the demo. Stop the portal first |

## Code

```
server.js        start-up
src/db.js        database schema and queries
src/http.js      routing, uploads, compression, security headers
src/access.js    who may see and change what
src/seed.js      demo dataset
src/payments.js  demo payments
src/routes/      one file per feature
src/demo.js      public demo mode
public/          styles, script, font, icons, images
website/         home page, download page and manual
```

## Website and manual

`website/` builds a static site with the manual, download page and demo tour. Put your addresses in `website/site.config.json` first; empty ones hide their buttons.

```sh
cd website
npm install
npm run build    # writes website/dist
npm run check    # checks links, titles and pictures
npm run serve    # preview at http://localhost:4000
npm run shots    # retakes every screenshot (needs Edge or Chrome)
```

| In `site.config.json` | What it does |
| --- | --- |
| `siteUrl` | Address of the website. Needed for the sitemap and link previews |
| `demoUrl` | Live demo, for the “Try the live demo” buttons |
| `sourceUrl` | Source code repository |
| `developerUrl` | Developer’s GitHub profile |
| `contactEmail` | Public address for doubts, module requests and support. Turns on the contact page |
| `donateUrl` | Donation page |

**Donations.** The donation message opens by itself only after a download or at the end of a fourth manual page. “Not now” keeps it away for 30 days; choosing to donate, for a year. This is remembered in the visitor’s own browser and nothing is sent anywhere.

`website/dist` works on any static host, including in a sub-folder. `.github/workflows/website.yml` publishes it to GitHub Pages when you start it by hand.

## Licence

[MIT](LICENSE).

Third-party assets are listed in [CREDITS.md](CREDITS.md).
