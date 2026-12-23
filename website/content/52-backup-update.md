---
title: Back up, restore and update
nav: Back up and update
summary: Keep a copy, and move to a new version safely.
group: Host it online
description: Back up and restore the SQLite database and uploads of the college management system, and update to a new version without losing data.
---
Everything you enter is in the **data** folder: the database file `portal.db` and the **uploads** folder.

## Back up

1. Stop the portal.
2. Copy the whole **data** folder to another disk or computer.
3. Start the portal again.

> **Important.** Stop the portal first. If you copy the files while it is running, the copy may be incomplete.

On a Linux server, save this as `/etc/cron.daily/campus-portal-backup` and make it executable:

```
#!/bin/sh
systemctl stop campus-portal
tar -czf /var/backups/portal-$(date +%F).tar.gz -C /srv/portal/campus-portal data
systemctl start campus-portal
find /var/backups -name 'portal-*.tar.gz' -mtime +14 -delete
```

This keeps 14 days. Also copy backups to another machine. They hold personal data, so protect them.

## Restore

1. Stop the portal.
2. Rename the current **data** folder, so you can go back.
3. Put the backed-up **data** folder in its place.
4. Start the portal and check that you can sign in.

## Update to a new version

1. Back up.
2. Unzip the new version into a new folder.
3. Copy your **data** folder and your `.env` file into it.
4. Start the new version and check it. Keep the old folder until you’re sure.

If you changed the code, copy your changes across too.
