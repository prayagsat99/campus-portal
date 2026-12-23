---
title: Viva questions and answers
nav: Viva questions
summary: What examiners ask, with short answers.
group: Projects and code
description: Viva questions and answers for a college management system project in Node.js and SQLite: architecture, database, security, testing and limitations.
---
Use these to check your understanding. Say the answers in your own words, and open the file while you explain.

## About the project

### What problem does it solve?
Colleges handle notes, printing, food orders, complaints and elections in separate, often paper-based ways. This puts them in one place, with the right access for each person.

### Why Node.js and SQLite?
One language on both sides, and one program to install. SQLite needs no separate server, and is fast enough for one college because most requests only read data.

### Why is there no framework?
Fewer parts to install, update and explain. The routing is short enough to read in `src/http.js`. The cost is that you write some things yourself.

### When would you choose MySQL or PostgreSQL instead?
When several servers must share one database, or many people write at the same moment. SQLite lets one writer work at a time.

## Database

### What is a foreign key? Show one.
A column that must match a row in another table. `classes.department_id` must match a row in `departments`.

### What is an index, and where did you use one?
A sorted copy of a column that makes searching faster. `users_class` finds the students of a class without reading every user.

### What is a transaction? Where is it needed?
Several changes that all happen or none do. Voting uses one: the ballot and the count change together.

### Why store money as whole numbers?
Decimals in floating point are not exact: 0.1 + 0.2 isn’t exactly 0.3.

### Why does an order copy the dish’s name and price?
An order is a record of the past. It must stay the same when the menu changes.

## Security

### How are passwords stored?
As scrypt hashes, each with its own random salt. scrypt is slow and uses a lot of memory, which makes guessing expensive.

### How do you prevent SQL injection?
Every value is passed separately from the SQL text, using `?`. The database never treats it as a command.

### How do you prevent XSS?
The `html` template escapes special characters, so a saved script is shown as text. A content security policy is the second layer.

### What is CSRF, and how is it stopped?
Another website making your browser send a form while you’re signed in. The server refuses forms that came from another site.

### What is the difference between authentication and authorisation?
Authentication asks who you are (`src/auth.js`). Authorisation asks what you may do (`src/access.js`).

### How do you keep votes secret and still stop double voting?
The `ballots` table stores who voted. The count is on the candidate. Nothing joins the two, and the primary key refuses a second ballot.

## Testing and limits

### How did you test it?
With automatic tests that start the server on an empty temporary database, and act as real users. They also try things that must fail, such as opening another role’s pages.

### What are the limits?
One college per installation, no real payment gateway, no e-mail, and one server at a time. Attendance, marks and fees aren’t included.

### What would you improve first?
Name the extension you built, then one more from the [ideas list](/docs/project-ideas/), and say why it matters to users.
