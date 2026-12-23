---
title: Departments, classes and subjects
nav: Departments and classes
summary: Build the structure everything else hangs on.
group: Administrators
description: Add departments, classes, sections, class guides and subjects to the college management system, and choose which lecturer teaches each subject.
---
A department holds classes. A class holds subjects and students. A lecturer is joined to a class through a subject.

!shot classes "Classes and subjects"
1. Add a department: its name and a short code, such as CS.
2. Add a class.
3. Select a class to see its subjects.

## Add a department

1. Open **Classes & subjects**.
2. Under **Departments**, type the name and a short code.
3. Select **Add department**.

## Add a class

!shot class-new "Adding a class"
1. The programme, for example BSc Computer Science.
2. The department it belongs to.
3. The year, from 1 to 9.
4. The section, such as A.
5. The class guide: the lecturer responsible for this class. You can leave this for later.

A class guide can manage the class’s students (if [staff may edit students](/docs/branding/#options)) and run its elections.

## Add subjects and lecturers

!shot class-page "A class with its subjects"
1. Choose who teaches the subject.
2. Save each row after you change it.
3. Add another subject, with a code and a name.
4. Change the class’s name, section or guide.

Only the lecturer of a subject, the head of that department or an administrator can upload its notes.

> **Note.** Heads of department can add subjects and change lecturers in their own department. Only administrators can add departments and classes.

## When something can’t be deleted

- A **department** must have no classes, staff or complaints.
- A **class** must have no students and no notes. Deleting it also deletes its subjects and elections.
- A **subject** must have no notes.
