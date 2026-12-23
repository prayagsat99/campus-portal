---
title: Add, import and export students
nav: Students: add, import, export
summary: One by one, or a whole class from Excel.
group: Administrators
description: Add students to the college management system one at a time, or import a class from an Excel or CSV file. Fix import errors, export lists and deactivate accounts.
---
Add one student with a form, or a whole class from a spreadsheet. Heads of department and class guides can do this for their own classes if the administrator allows it.

!scene people

!shot students "The Students page"
1. Search by name or register number.
2. Show one class.
3. Tick students to work on several at once.
4. Export the list, import a file, or add one student.

## Add one student

!shot student-new "Adding a student"
1. The student’s full name.
2. The register number. Each one can be used only once.
3. The class.
4. Save. Everything else on the form is optional.

## Import a class from Excel or CSV

!shot import "Importing students"
1. Choose the class. Import one class at a time.
2. Choose your **.xlsx** or **.csv** file, up to 5 MB and 5,000 rows.
3. Download a ready-made template if you want one.
4. Import.

The first row must hold these headings. Capital letters don’t matter.

| Heading | Needed? | Example |
| --- | --- | --- |
| Register number | Yes | 2026CS101 |
| Name | Yes | Example Student |
| Gender | No | Female, Male or Other |
| Date of birth | No | 2008-05-21 or 21/05/2008 |
| Phone | No | 555 0100 |
| Email | No | `student@example.com` |
| Address | No | 12 College Road |

### If there are mistakes

Nothing is saved unless every row is right, so you never end up with half a class.

!shot import-errors "Rows that need fixing"
1. Nothing was imported.
2. What is wrong and in which row. Row 1 is the headings.

Fix the file and import it again.

## Change, deactivate or delete

!shot students-bulk "Working on several students"
1. Tick each student.
2. Or tick everyone on this page.
3. Create [activation codes](/docs/activation-codes/).
4. Stop them signing in. **Reactivate** undoes it.
5. Delete them for good, with their orders, complaints and nominations.

> **Warning.** Deleting can’t be undone. When a student leaves, **Deactivate** is usually the better choice.

## Export

Choose a class or search if you want fewer students, then select **Export**. You get a CSV file that opens in Excel. It holds personal details, so store it carefully.
