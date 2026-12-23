---
title: Use it for your college mini project
nav: Mini-project guide
summary: Plan, report outline and demo day.
group: Projects and code
description: Mini-project guide for a college management system in Node.js and SQLite: abstract, modules, requirements, report outline and a demo script to follow.
---
Learn how the portal works, then add your own layers on top. This page helps you plan the work, write the report and give a good demonstration.

> **Tip.** Don’t stop at running it. Read this guide and the manual until you can explain every part, then build a feature or two on top. That is where you learn the most, and it makes the viva much easier. Check early what your guide expects.

## A plan that works

!flow notes
1. Run it | [Install it](/docs/install-windows/) and use it as every role.
2. Understand it | Read [how it works](/docs/how-it-works/) and [the database](/docs/database/).
3. Pick your part | Choose one or two [extensions](/docs/project-ideas/) and agree them with your guide.
4. Build it | [Rebrand it](/docs/branding/), follow the [code tutorial](/docs/change-the-code/), then write your extension.
5. Write it up | Add a test, take screenshots and write the report.
6. Face the viva | Practise with the [viva questions](/docs/viva-questions/).

## Facts for your report

| Part | Details |
| --- | --- |
| Type | Web application |
| Runs on | Node.js 22.13 or newer |
| Database | SQLite, through Node’s built-in `node:sqlite` |
| Front end | HTML made on the server, CSS, a little JavaScript |
| Library | `qrcode-generator`, for pickup codes |
| Computer needed | Any that runs Node.js and a modern browser |
| Roles | Eight |

## Modules

1. **Accounts:** sign in, activation codes, password resets.
2. **People:** departments, classes, subjects, staff, students, import and export.
3. **Notes:** upload, download, access by class.
4. **Printing:** prices, orders, batches, collection codes.
5. **Canteen:** menu, cart, orders, QR codes, demo payment.
6. **Complaints:** routing to the right person, anonymity, replies.
7. **Elections:** nominations, approval, secret votes, results.
8. **Administration:** branding, modules on and off, prices.

## Report outline

1. Abstract
2. Introduction: the problem and who has it
3. Existing system and its limits
4. Proposed system, **including what you added**
5. Requirements: hardware, software, functional, non-functional
6. Design: architecture, ER diagram, tables
7. Implementation: the interesting parts of **your** code
8. Testing: test cases and results
9. Screenshots
10. Limits and future work
11. References: the books, sites and tools you used

The [test commands](/docs/change-the-code/#test-it) and [ER diagrams](/docs/database/) help with sections 6 and 8. Write the text in your own words.

## A five-minute demonstration

1. As the **administrator**, change the college’s name and colour.
2. As a **lecturer**, upload a PDF.
3. As a **student**, open it, order a print and order food.
4. As the **canteen**, mark the order as ready and find it by its code.
5. As the **student**, vote. Try to vote again and show that you can’t.
6. Show your own extension and explain its code.

Use two browser windows, one of them private, so you can be two people at once. Run `npm run demo:reset -- --yes` just before, so the dates look current.
