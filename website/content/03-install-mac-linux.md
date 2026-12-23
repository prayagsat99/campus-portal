---
title: Install Campus Portal on Mac or Linux
nav: Install on Mac or Linux
summary: Install Node.js, unzip, run one command.
group: Get started
description: How to install the free Node.js college management system on macOS, Ubuntu and other Linux systems. Install Node.js, unzip the project and run one command.
---
You need Node.js 22.13 or newer and the portal zip. SQLite is built into Node.js, so there is no database to set up.

## Step 1: Install Node.js

**On a Mac:** go to [nodejs.org/en/download](https://nodejs.org/en/download), download the LTS **.pkg** installer and open it.

**On Linux:** the version in your system’s own package list is often too old. Follow the LTS instructions for Linux on [nodejs.org/en/download](https://nodejs.org/en/download).

Check the version in a terminal:

```
node --version
```

It should say `v22.13.0` or higher.

## Step 2: Download and unzip

1. Get the zip from the [download page](/download/).
2. On a Mac, double-click it. On Linux, run:

```
unzip {{zip}}
```

You now have a folder called **campus-portal**.

## Step 3: Start it

Open a terminal in that folder. For example, if it is in Downloads:

```
cd ~/Downloads/campus-portal
sh start-mac-linux.command
```

Your browser opens on the sign-in page. If it doesn’t, go to `http://localhost:3000`.

> **Note.** On a Mac you can also double-click **start-mac-linux.command**. macOS may block it the first time because it was downloaded. Running it from the terminal, as above, avoids that.

!shot login "The sign-in page on the first start"
1. Sign in here with a username and password.
2. New students activate their account here.
3. Demo buttons: choose any role to sign in at once.

## Stop it and start again

Press **Ctrl + C** in the terminal to stop. Your data stays in the **data** folder. Run the same command to start again.

If you copied the source code from a code website instead of using the zip, run `npm install` once, then `npm start`.

Next: [take the first look](/docs/first-look/).
