---
title: Install Campus Portal on Windows
nav: Install on Windows
summary: From download to the sign-in page, step by step.
group: Get started
description: How to install the free college management system on Windows 10 or 11. Install Node.js, unzip the project, double-click to start and sign in to the demo.
---
You install one free program, unzip one file and double-click to start. You don’t need XAMPP, MySQL or an administrator’s help after Node.js is installed.

## Step 1: Install Node.js

1. Go to [nodejs.org/en/download](https://nodejs.org/en/download).
2. Choose the **LTS** version for Windows and download the **.msi** installer.
3. Open the downloaded file. Keep the suggested choices and select **Next** until it finishes.
4. To check it, open the Start menu, type `cmd`, press Enter, then run:

```
node --version
```

You should see `v22.13.0` or a higher number. If you see “not recognized”, close the window, open a new one and try again.

## Step 2: Download and unzip the portal

1. Get the zip from the [download page](/download/).
2. Open your **Downloads** folder and find **{{zip}}**.
3. Right-click it and choose **Extract All**, pick a folder such as Documents, then select **Extract**.

> **Important.** Don’t start the portal from inside the zip window. Extract it first, or it can’t save its data.

## Step 3: Start it

1. Open the extracted folder, then the **campus-portal** folder.
2. Double-click **start-windows.bat**.
3. If Windows shows “Windows protected your PC”, that is because the file came from the internet and isn’t signed. You can open the file in Notepad to read it first. To go on, select **More info**, then **Run anyway**.
4. A black window opens and says “Campus Portal is running”. Your browser opens on the sign-in page.

!shot login "The sign-in page on the first start"
1. Sign in here with a username and password.
2. New students activate their account here.
3. Demo buttons: choose any role to sign in at once.

> **Tip.** If the browser doesn’t open, type `http://localhost:3000` in its address bar.

## Stop it and start again

Close the black window to stop the portal. Your data stays in the **data** folder. Double-click **start-windows.bat** to start again.

## Start it from a terminal instead

Open the **campus-portal** folder, right-click an empty space, choose **Open in Terminal**, then run:

```
npm start
```

If you copied the source code from a code website instead of using the zip, run `npm install` once before this.

Next: [take the first look](/docs/first-look/). Something not working? See [troubleshooting](/docs/troubleshooting/).
