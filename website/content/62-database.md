---
title: ER diagram and database tables
nav: ER diagram and tables
summary: Every table and how they connect.
group: Projects and code
description: ER diagram and database design for a college management system in SQLite: departments, classes, users, subjects, notes, orders, complaints and elections tables.
---
The database has 17 tables. SQLite keeps them in one file, `data/portal.db`. The full definition is at the top of `src/db.js`.

In the diagrams, **1** and **many** show how rows connect: one department has many classes.

## People, classes and subjects

!diagram people

All people are in one `users` table, and `role` tells them apart. Staff also have a `position`, such as `hod`. A class points to its guide through `guide_id`, and a subject to its lecturer through `staff_id`.

## Notes and printing

!diagram study

A print order keeps its own `title`, `pages` and `amount`, so old orders stay correct when notes are changed or deleted.

## Canteen

!diagram canteen

`food_order_items` copies the name and price at the time of the order. A later price change can’t alter an old bill.

## Complaints and elections

!diagram community

`ballots` stores who voted in which election. `candidates.votes` stores only a count. Nothing joins a voter to a choice, so the vote stays secret.

## All tables

| Table | One row is |
| --- | --- |
| `settings` | One setting, such as the name or a module switch |
| `departments` | A department |
| `classes` | A class: programme, year and section |
| `users` | A person who can sign in |
| `sessions` | A signed-in browser |
| `subjects` | A subject taught to one class |
| `notes` | An uploaded file |
| `print_orders` | One student’s print order |
| `menu_items` | A dish |
| `cart_items` | A dish in someone’s cart |
| `food_orders` | A food order |
| `food_order_items` | One line of a food order |
| `payments` | A demo payment attempt |
| `complaints` | A complaint and its reply |
| `elections` | An election for one class |
| `candidates` | A student who stands, and the number of votes |
| `ballots` | Proof that a student has voted |

## Rules worth explaining in a report

- **Money** is a whole number of the smallest unit: ₹45.50 is stored as 4550. This avoids rounding errors.
- **Times** are stored as milliseconds and shown in the college’s time zone.
- **Foreign keys** are switched on, so a subject can’t point to a class that doesn’t exist.
- **Transactions** keep steps together. A vote adds the ballot and raises the count, or does neither.
- **Normal form:** names and prices copied into orders look like repetition, but they are history. They must not change later.

## Look inside

Stop the portal, then open `data/portal.db` with a free tool such as [DB Browser for SQLite](https://sqlitebrowser.org).
