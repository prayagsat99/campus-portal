---
title: How the code works
nav: How the code works
summary: Architecture, folders and security, explained simply.
group: Projects and code
description: Architecture of a college management system in Node.js without a framework: request flow, folder structure, server-rendered HTML and security measures explained.
---
There is no framework. Node.js serves the pages, SQLite stores the data, and about 25 small files hold the logic.

## From click to page

!diagram architecture

1. The browser asks for a page, for example `/notes`.
2. `src/http.js` finds the matching route. It checks who is signed in, their role, and whether the module is on.
3. The route in `src/routes/notes.js` asks `src/access.js` which classes this person may see.
4. It reads the rows through `src/db.js`.
5. It builds the HTML and sends it back.

A form works the same way. The route checks the values, saves them and sends the browser to a new page, so refreshing never sends the form twice.

## Folders

| Path | What it holds |
| --- | --- |
| `server.js` | Starts everything |
| `src/config.js` | Reads the `.env` file |
| `src/db.js` | The tables, and helpers for queries |
| `src/http.js` | Routes, forms, uploads, security headers |
| `src/auth.js` | Passwords, sessions, sign-in limits |
| `src/access.js` | Who may see and change what |
| `src/ui.js` | The menu and shared parts of pages |
| `src/routes/` | One file for each feature |
| `src/seed.js` | The demo data |
| `public/` | Styles, script, font, icons and pictures |
| `test/` | Automatic tests |

## Security, and the attack each part stops

| Attack | What stops it |
| --- | --- |
| **SQL injection:** typing SQL into a form | Values are sent apart from the SQL, with `?` in their place |
| **Script injection (XSS):** saving a script as a name | The `html` template escapes every value. A strict content policy blocks inline scripts |
| **Stolen database:** reading passwords | Passwords are hashed with scrypt and a random salt. Sessions and codes are stored as hashes |
| **Password guessing** | Limits on failed attempts per account and per network address |
| **Forged forms (CSRF):** another site sends a form for you | The server checks where each form came from, and cookies are `SameSite` |
| **Opening other people’s pages** | Every route checks the role and the record, not only the menu |
| **Harmful uploads** | The first bytes of the file are checked, names are random, and files are not run |
| **Changing the price in the page** | The server works out prices from the database |
| **Voting twice** | The database allows one ballot for each student and election |

## Why it is fast

- Pages are plain HTML, with one style sheet and one small script.
- Queries are prepared once and reused, and the columns used for searching have indexes.
- Text is compressed, and files that never change are cached by the browser.
