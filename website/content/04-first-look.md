---
title: First look: demo accounts and finding your way
nav: First look and demo accounts
summary: Demo logins, the menu and the home page.
group: Get started
description: Demo usernames and passwords for the college management system, and a quick tour of the menu, home page and account page.
---
The first start fills the portal with a made-up college: people, classes, notes, orders, complaints and elections. Change anything you like.

## Demo accounts

On the sign-in page, select a role under **Look around the demo**. Or type one of these usernames with the password `demo1234`.

| Role | Username | Start with |
| --- | --- | --- |
| Administrator | `admin` | Settings, Modules, Students |
| Principal | `principal` | Complaints |
| Head of department | `hod` | Classes & subjects, Elections |
| Lecturer | `lecturer` | Notes, Elections |
| Student | `student` | Notes, Canteen, Elections |
| Canteen | `canteen` | Canteen orders, Menu |
| Print desk | `print` | Print desk |
| Facilities | `facilities` | Complaints |

To try sign-up as a new student, choose **Activate your account** and use register number `DEMO100` with code `TRYCAMPUS`. The code works once.

## The administrator’s home page

!shot admin-home "The administrator’s home page"
1. The menu. Each role sees only what it can use. On a phone, open it with the button at the top left.
2. Today’s numbers. Select one to open that list.
3. A reminder that this is demo data, with a link to **Start fresh**.
4. Your name. Select it to open your account. The button beside it signs you out.

> **Tip.** To be two people at once, for example a student and the canteen, open a second private browser window and sign in there.

## Put the demo back

Changed too much? Stop the portal, open a terminal in the **campus-portal** folder and run:

```
npm run demo:reset -- --yes
```

> **Warning.** This deletes everything in the portal, not only the demo data. Don’t use it on a portal with real information.
