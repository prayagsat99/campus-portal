---
title: Start fresh with your own college
nav: Start fresh
summary: Delete the demo data and create your administrator account.
group: Get started
description: How to remove the demo data from the college management system, create your own administrator account and set the portal up in the right order.
---
When you have seen enough of the demo, one form empties the portal and creates your own administrator account.

!shot start-fresh "Start fresh"
1. The name students and staff will see.
2. The username you will sign in with.
3. Type `DELETE` in capital letters to confirm.
4. This deletes everything and can’t be undone.

## Steps

1. Sign in as `admin`.
2. Open **Settings**, go to the bottom and choose **Start fresh**.
3. Fill in the portal name, your name, a username and a password of at least 8 characters.
4. Type `DELETE`, then select **Delete everything and start fresh**.

You are now signed in to an empty portal. The demo accounts no longer exist, and demo online payments are off.

## Set it up in this order

Each step uses the one before it.

1. [Name, logo, colour and region](/docs/branding/)
2. [Switch off modules you don’t need](/docs/modules/)
3. [Departments](/docs/classes/)
4. [Staff accounts](/docs/staff-accounts/)
5. [Classes and subjects](/docs/classes/), choosing a guide and lecturers
6. [Students](/docs/students/)
7. [Activation codes](/docs/activation-codes/) for students

If you use the canteen, also create a canteen account and [add the menu](/docs/canteen-desk/).

## Begin empty, without the demo

1. Before the very first start, copy the file `.env.example` and name the copy `.env`.
2. In it, change `SEED_DEMO=true` to `SEED_DEMO=false`.
3. Start the portal. The black window prints a link that begins “Create the first administrator”.
4. Open that link in your browser and fill in the form.

The link works only until the first administrator exists.
