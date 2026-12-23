# Contributing

Thank you for helping. Small fixes, clearer wording and new ideas are all welcome, and beginners are too.

## Before you start

- For a small fix, open a pull request straight away.
- For a new module or a large change, [open an issue](https://github.com/prayagsat99/campus-portal/issues/new/choose) first, so we can agree on the idea.

## Set it up

You need [Node.js](https://nodejs.org) 22.13 or newer.

1. Fork the repository and clone your copy.
2. Run `npm install`, then `npm run dev`.
3. Open http://127.0.0.1:3000 and sign in with a demo role.
4. Make your change on a new branch.
5. Run `npm test`, then open a pull request.

If you changed the website or manual, also run `npm install`, `npm run build` and `npm run check` in the `website` folder.

## What makes a change easy to accept

- It does one thing, and says why.
- It adds no new dependency unless there is no simple way without it.
- It comes with a test when it changes what the portal does.
- It works on a phone and with a keyboard.
- It checks who is allowed to do it, in `src/access.js`.
- It contains no real names, photos, passwords or student records. Use made-up data.

By contributing, you agree that your work is shared under the [MIT licence](LICENSE).

## Be kind

Be patient and respectful, especially with people who are learning. Harassment and insults are not accepted, and such messages may be removed.
