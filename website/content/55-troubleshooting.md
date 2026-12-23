---
title: Fix common problems
nav: Troubleshooting
summary: Starting, signing in, uploading and importing.
group: Host it online
description: Solutions for common problems with the college management system: Node.js version, port 3000 already in use, forgotten administrator password, uploads and imports.
---
Find the message you see. Most problems have a one-minute fix.

## The portal doesn’t start

### “node is not recognized” or “Node.js is not installed yet”
Install the LTS version of Node.js, close the window and try again.

### “Campus Portal needs Node.js 22.13 or newer”
Your Node.js is too old. Install the LTS version over it, then restart the portal.

### “Port 3000 is already in use”
Another program uses that number. Copy `.env.example` to `.env`, change it to `PORT=3001`, start again and open `http://localhost:3001`.

### “One step is missing” or “Cannot find package”
You have the source code without its library. Run `npm install` in the **campus-portal** folder. The zip from the download page already includes it.

### The window closes at once
Open a terminal in the **campus-portal** folder and run `npm start`. The message then stays on screen.

## You can’t sign in

### “That username and password don’t match”
Check Caps Lock. After **Start fresh**, the demo accounts are gone: use the administrator account you created.

### “Too many attempts”
Wait 15 minutes, then try again.

### The administrator forgot the password
Another administrator can reset it under **Staff & accounts**. If there is no other one, stop the portal and run these two commands in the **campus-portal** folder. Use your own username, and choose a password only you know.

```
node -e "import('./src/auth.js').then(async(a)=>{const d=await import('./src/db.js');console.log(d.run('UPDATE users SET password_hash=?, must_change=1 WHERE username=? AND role=?', await a.hashPassword(process.argv[2]), process.argv[1], 'admin').changes ? 'Password changed' : 'No administrator has that username')})" USERNAME NEW-PASSWORD
```

Start the portal and sign in. It asks you to choose a new password.

## Something is missing

### A menu item has disappeared
An administrator may have [switched the module off](/docs/modules/).

### Students can’t see my notes
Check that you chose the right class and subject. Students see only their own class’s notes.

### “You need a subject before you can upload notes”
Ask your head of department to [make you the lecturer](/docs/classes/#add-subjects-and-lecturers) of a subject.

## Files

### The upload is refused
Notes must be PDF, .docx or .zip, up to 25 MB. An old `.doc` file must be saved as `.docx` or PDF. A renamed file is refused, because the portal looks inside it.

### An import says that the file couldn’t be read
Save the sheet again as **Excel Workbook (.xlsx)** or **CSV UTF-8**.

## Online

### Everyone shares one sign-in limit, or sign-in doesn’t last
Set `TRUST_PROXY=true` when the portal is behind your own HTTPS proxy. See [the settings file](/docs/settings-file/).

### My data disappeared after a restart
The host has no permanent disk. See [put your portal online](/docs/host-online/).
