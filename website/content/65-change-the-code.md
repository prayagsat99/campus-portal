---
title: Tutorial: add your own feature
nav: Tutorial: add a feature
summary: Build a notice board with a test, in four steps.
group: Projects and code
description: Node.js and SQLite tutorial: add a notice board to the college management system with a new table, page, form, menu item and automatic test.
---
You will build a notice board: staff write notices and everyone reads them. The same four steps work for any feature. You need a text editor such as Visual Studio Code.

Start the portal in development mode, so that it restarts whenever you save a file:

```
npm run dev
```

## 1. Add a table

Open `src/db.js`. Find `CREATE TABLE elections (` and add this just above it:

```sql
CREATE TABLE notices (
  id INTEGER PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL, body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
```

Tables are created only when the database is new. Stop the portal, delete the **data** folder and start again. The demo data comes back with your new table in place.

> **Warning.** Do that only with demo data. In a portal with real data, back up first, then run the same `CREATE TABLE` once with a tool such as DB Browser for SQLite.

## 2. Add the page

Create `src/routes/notices.js`:

```js
import { route } from '../http.js';
import { html } from '../html.js';
import { all, run } from '../db.js';
import { page, head, field, button, empty } from '../ui.js';
import { dateTime } from '../format.js';

const READERS = { roles: ['admin', 'staff', 'student'] };
const WRITERS = { roles: ['admin', 'staff'] };

route('GET', '/notices', READERS, (ctx) => {
  const notices = all('SELECT n.*, u.name FROM notices n LEFT JOIN users u ON u.id = n.user_id ORDER BY n.id DESC LIMIT 50');
  const canWrite = ctx.user.role !== 'student';
  return page(ctx, 'Notices', html`${head('Notices')}
    <div class="stack">
      ${canWrite && html`<form method="post" action="/notices" class="card form">
        ${field({ name: 'title', label: 'Title', attrs: { required: true, maxlength: 80 } })}
        ${field({ name: 'body', label: 'Notice', type: 'textarea', rows: 4, attrs: { required: true, maxlength: 2000 } })}
        <div class="actions">${button('Post notice', { kind: 'primary' })}</div>
      </form>`}
      ${notices.length
        ? notices.map((n) => html`<section class="card"><h2>${n.title}</h2><p class="prose">${n.body}</p><small>${n.name || 'Former staff'}, ${dateTime(n.created_at)}</small></section>`)
        : empty('info', 'No notices yet', 'New notices appear here.')}
    </div>`);
});

route('POST', '/notices', WRITERS, (ctx) => {
  const title = ctx.f('title', 80), body = ctx.f('body', 2000);
  if (!title || !body) return ctx.go('/notices', 'Write a title and a notice.', 'error');
  run('INSERT INTO notices (user_id, title, body, created_at) VALUES (?, ?, ?, ?)', ctx.user.id, title, body, Date.now());
  return ctx.go('/notices', 'Notice posted.');
});
```

What to notice:

- `READERS` and `WRITERS` decide who may open the page and who may post. The server checks them before your code runs.
- `html` escapes every value, so a notice can’t contain a working script.
- The `?` marks keep values apart from the SQL.
- `ctx.go()` sends the browser to a page and shows a message.

Then load the file. In `server.js`, add this under the other route files:

```js
import './src/routes/notices.js';
```

## 3. Add a menu item

Open `src/ui.js` and find the function `navFor`. Under the line that begins `if (on('elections')`, add:

```js
  if (['admin', 'staff', 'student'].includes(role)) add('/notices', 'Notices', 'info', 'Campus');
```

Save, refresh the browser and open **Notices**. Icons come from `public/icons.svg`: use the name of any `symbol` in that file.

## 4. Write a test

Create `test/notices.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { client } from './helpers.js';

test('staff post notices, students only read them', async () => {
  const lecturer = await client().as('lecturer');
  const student = await client().as('student');
  await lecturer.post('/notices', { title: 'Lab closed', body: '<script>alert(1)</script>' });

  const seen = await student.get('/notices');
  assert.match(seen.text, /Lab closed/);
  assert.doesNotMatch(seen.text, /<script>alert/);

  const refused = await student.post('/notices', { title: 'Hi', body: 'Hello' });
  assert.equal(refused.status, 403);
});
```

## Test it

Run every test, old and new:

```
npm test
```

The tests use a temporary database and never touch your data. If an old test fails, your change broke something: read which one it was.

## Make your own download

To share your version as a zip with starters, run:

```
npm run package
```

You’ll find the zip in the **dist** folder. It never includes your data or your `.env` file.
