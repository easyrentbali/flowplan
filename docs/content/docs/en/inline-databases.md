---
keywords: inline, database, slash, side peek, resize
---

# Inline databases

Create editable tables directly in documents and database records, and keep each table with its parent.

## Create an inline database {since=0.15.1}

In a document or a database record's content, type `/database`, choose **Database**, then **Create new inline database**. Enter the database name, choose its display using the same cards as **Add view**, and set the view name. **Create database** inserts it at the cursor without leaving the page. **Cancel** creates no database. The default is a table with **Title** and **Status**; Board groups by Status, and Calendar or Timeline also add a Date field. Choosing an existing database still inserts a linked view.

The new database is a sub-page of the document or record. Moving its parent carries it along; trashing and restoring the parent carries the database with it. Removing the inline block, including with Backspace, only removes the reference. Its database and records remain available, and Undo restores the block.

### Resize the side peek {since=0.15.1}

Drag a record side peek's left edge to resize it. Its separator also accepts the arrow keys; double-click or Home resets the width. Flowplan remembers the width on the device across closing, reopening and reloading, using the same preference as the docked record panel. Modal backdrops have no blur.

The saved width also applies immediately when you open another record or a nested peek; existing peeks share the live device preference.
