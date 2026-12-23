---
title: Host a public demo for free
nav: Host a public demo
summary: Every visitor gets a private copy of the sample data.
group: Host it online
description: Host a public demo of the college management system on a free Node.js host. Demo mode gives each visitor a private copy that is soon deleted.
---
Demo mode lets anyone try the portal, with no risk to others. It suits a portfolio, a viva or a project page.

## How demo mode works

- Each visitor gets a private copy of the sample data when they first sign in.
- Nobody sees what another visitor typed.
- A copy is deleted after 30 minutes without use, and after 3 hours in any case.
- Closing the browser normally ends the visit. The next one starts fresh.
- **Reset demo** deletes a copy at once, and a restart of the server deletes them all.
- Search engines are told not to list the demo.

## What it uses

| Limit | Value |
| --- | --- |
| Copies at once | 100. The one unused for longest makes room, if that is 10 minutes or more |
| Uploaded files | 3 for each copy, 1 MB each, and 50 MB for everyone together |
| Database | 1 MB for each copy |

A visitor who signs in uses about half a megabyte. Looking at the sign-in page uses nothing. Even a full demo stays under about 200 MB.

Nothing needs to be kept, so a free host that deletes files on restart is fine.

## Settings

Set these as environment variables on the host:

| Name | Value |
| --- | --- |
| `PUBLIC_DEMO` | `true` |
| `HOST` | `0.0.0.0` |
| `TRUST_PROXY` | `true` if the host puts its own HTTPS proxy in front. Most do |
| `SITE_URL` | Your website’s address, for the link back. Optional |

## Example: Render

Render has a free plan for small Node.js apps. Its terms can change, so check them first.

1. Put the project in your own GitHub repository.
2. On Render, create a **Web Service** from that repository.
3. Set the build command to `npm install` and the start command to `npm start`.
4. Add the variables above. Also add `NODE_VERSION` with the value `24`.
5. Choose the free plan and create the service.

A free service sleeps when nobody uses it, so the first visit can take up to a minute.

## Try it on your own computer first

1. Copy `.env.example` to `.env` and set `PUBLIC_DEMO=true`.
2. Start the portal. The sign-in page now shows a demo notice.
3. Remove the setting again to go back to your own data. Demo mode never touches it.

> **Warning.** Never use demo mode for a real college. Everything people enter is deleted.
