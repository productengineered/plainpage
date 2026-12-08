# Plainpage Guide

**Plainpage** is a free markdown editor for writing plain-text documents.
It is built on [Foolscap](https://github.com/seamoss/Foolscap) by Seánan
McCullough, with a few additions and Windows and Linux builds. This guide is itself
a markdown document, shown the same way your own documents are.

*Press `Escape`, or double-click anywhere on this page, to close it and
start writing. `⇧⌘/` brings it back.*

## Your file is always plain text

What you see while editing is formatting drawn *over* your text — never a
conversion. The file on disk is exactly what you typed, so any other app
(a code editor, GitHub, an AI tool) can read what Plainpage writes, and
nothing gets mangled along the way.

## Marks fade instead of vanishing

When your cursor leaves a line, the markdown symbols on it — `#`, `**`,
`-` — fade to a light gray instead of disappearing, so you can still see
how the document is built. Move back onto the line and they return. The
gutter to the left of the text shows what kind of block you're in.

## Getting around

Everything lives in the command palette — press `⌘K` and type.

| Keys | What happens |
| ---- | ------------ |
| `⌘K` | Command palette — everything is in here |
| `⌘E` | Toggle preview (the fully rendered document) |
| `⌘F` | Find — in the editor with replace, in preview right on the page; `⌘G` for the next match |
| `⌘B` / `⌘I` | Bold / italic (`⇧⌘X` strike, `⇧⌘C` code, `⇧⌘K` link) |
| `⇧⌘O` | Outline panel — headings, click to jump |
| `⌘N` | New window |
| `⌘T` | New tab — documents can share a window; drag a tab out to split |
| `⇧⌘T` | Reopen the tab you just closed |
| `⌘O` | Open a file (or just drop one on the window); recent files are in `⌘K` as *Open: name* |
| `⌘S` | Save (atomic: your file is never half-written; autosave does this for you) |
| `⌘P` | Print |
| `⌘,` | Settings — theme, font, text size, writing modes, saving, updates |
| `⌘+` / `⌘−` | Text larger / smaller (`⌘0` resets) |
| `⇧⌘/` | This document |

Opening an existing file lands in **preview** — the rendered page.
Double-click anywhere to drop into the editor exactly there. `⌘E` or
`Escape` flips back and forth. Every code block carries a copy button in
its corner, and long lines wrap so a whole prompt is in view.

## Writing

- **Tables** — a table shows as an actual grid, and you edit it like one:
  click a cell and type. `Tab` walks cells, `Enter` moves down a column
  (each adds a row at the edge), `⇧Enter` breaks a line inside the cell
  (a `<br>` in the file — the one line break a pipe table can hold),
  `Escape` cancels; the file updates as you move, always tidied.
  `⌥`-click a cell for the raw pipes — that's where hovering shows column
  controls and pipe edges drag. Settings ▸ Writing turns the grid off
  entirely.
- **Response rows** — a two-column table whose first cell ends in
  "response:" (`| BD RESPONSE: | |`) is a place to answer the document's
  author. The label stays as narrow as its text, and in the finished page
  (`⌘E`) you click the empty cell and type, links still a click away;
  `Enter` or `Escape` finishes.
- **Copy sections** — put `<!-- copy -->` on the line before some text
  and `<!-- /copy -->` on the line after. In the finished page (`⌘E`) the
  text sits in a light frame with a copy button in its corner; a click
  copies just that text with its bullets, bold, and links intact, ready
  to paste into a grading box, an email, or a doc. The markers are
  comments, so other apps hide them.
- **Images** — paste a screenshot, or drop a picture from Finder (File
  Explorer on Windows); it lands
  in an `assets/` folder next to your document with a relative link (a
  dropped file keeps its name). Arrow into an image to see its markdown;
  arrow out to see the picture.
- **Emphasis** — `⌘B` and `⌘I` wrap the selection (or the word under the
  caret) and unwrap it if it's already formatted. The buffer stays plain
  markdown either way — the shortcut just types the stars for you.
- **Links** — `⌘`-click one in the editor, or click it in the finished
  page (`⌘E`). Web links open in your browser. A link to another markdown
  file (`[notes](notes.md)`, relative to this document, or a full path)
  opens it in a new tab; a link to a PDF, Word file, image, or other
  document opens it in its own app. `⇧⌘K` turns the selection into
  `[text]()` with the caret waiting in the parens — or just select some
  words and paste a URL over them.
- **Task lists** — `- [ ]` becomes a checkbox you can actually click,
  in the editor or the finished page (`⌘E`); ticking it writes the `x`
  into your file, because the file is the truth.
- **Code** — fences highlight with real grammars, set in Ioskeley Mono.

## JSON Lines files

A `.jsonl` or `.ndjson` file (one JSON value per line, the format training
and evaluation data comes in) opens in a line viewer instead of the
page. Lines are listed on the left. The selected line shows on the right
as keys and values, and its nested objects and lists fold.

- `↑` `↓` walk the lines; `⌥↑` `⌥↓` work from anywhere in the viewer.
- `⌘F` searches every line and the list narrows to the matches.
- `⌘G` jumps to a line by its number in the file.
- `⌘C` with nothing selected copies the whole line as formatted JSON.
- A line that isn't valid JSON is struck through in the list, and the
  viewer says what's wrong and at which column.
- `⌘E` shows the raw text to edit, as plain text: no formatting,
  nothing rewritten. Save writes back exactly what you typed.

Keys show in the order the file has them, and numbers exactly as
written, so what you check is what the file says.

## Working with AI agents

Agents that write documents for you can use response rows, copy sections,
and task lists too — they just need telling how. *Help ▸ Copy
Instructions for Agents* (or `⌘K`) puts a ready-made prompt on the
clipboard: everything, or one feature at a time. Paste it into the agent's
chat or instructions file. Set your initials in `⌘,` ▸ Agents and the
prompt labels response rows with them (`BD RESPONSE:`).

## Saving

- **Autosave** keeps a saved document current on disk: a pause in typing,
  a long burst, or switching away all write the file. Untitled documents
  wait for a deliberate first save. Turn it off in `⌘,` ▸ Saving if you'd
  rather drive.
- **Versions** — *File ▸ Browse Versions…* (or `⌘K`). Plainpage snapshots
  your document as you work — including the file exactly as you opened it —
  into its own app data, never beside your files. Restoring a version
  replaces the buffer as one edit, so `⌘Z` takes it right back.
- **Undo remembers.** The undo stack survives quitting: reopen Plainpage
  and `⌘Z` still walks yesterday's edits.
- **So does your place.** A file opens where you left it — the same
  passage on the page, the same line in the editor — however long ago.
- **Copy as Rich Text** (`⌥⌘C`, File menu, `⌘K`) puts the document on the
  clipboard the way preview renders it — paste into Google Docs, Word, or
  a CMS and the tables, code, and quotes arrive formatted. Plain-text
  destinations get the markdown itself.
<!-- mac -->
- **Reveal in Finder** and **Copy Path** live in the File menu and `⌘K`,
  and `⌘`-click the document's name in the title strip (or its tab) for
  the path menu — the file and every folder above it, each opening in
  Finder. The window has no proxy icon to drag, so these are the way out.
<!-- /mac -->
<!-- pc -->
- **Show in Folder** and **Copy Path** live in the File menu and `⌘K`,
  and `⌘`-click a tab for the path menu — the file and every folder above
  it, each opening in File Explorer.
<!-- /pc -->

## Appearance

`⌘,` opens Settings; the same knobs also live in `⌘K`. Seven themes,
from the house **Ledger** and **Plate** to **GitHub**, **Vercel**, and
**VS Code** — or *Load Custom…* to point at a CSS file of your own. Ten
crisp faces, five serif and five sans; your pick carries the whole page,
while code keeps its mono. **Typewriter mode** keeps the line you're
typing vertically centered; **focus mode** dims everything but the
paragraph you're in; the word count whispers in the corner when you move
the mouse, and counts the selection while you have one. **Line numbers**
(off by default) put a quiet ordinal beside each source line — the editor
only; the preview stays a page.

The page sets itself: paragraphs wrap evenly with no orphaned last words,
long words hyphenate at the margin, headings balance their lines. Code
and links never break inside. The same rules reach the HTML and PDF you
export.

## Leaving

- `⌘W` closes a tab — the window, when it's the last one. A saved
  document quietly writes itself on the way out (that's autosave); only
  untitled work, or a document autosave can't safely write, gets
  **asked** about.
<!-- mac -->
- `⌘Q` quits **silently** — files are flushed, and every open window,
  including unsaved drafts, is remembered and comes back the next time
  you open Plainpage. Quitting is just stepping away from the desk.
<!-- /mac -->
<!-- pc -->
- Closing the last window (or *File ▸ Exit*) quits **silently** — files
  are flushed, and every open window, including unsaved drafts, is
  remembered and comes back the next time you open Plainpage. Quitting is
  just stepping away from the desk.
<!-- /pc -->

Untitled drafts are kept in Plainpage's own app data, never written into
your folders. A `.md` on disk changes only through a save — yours or
autosave's.

## What it doesn't do

No accounts, no sync, no cloud, no tracking. Your documents stay on your
computer as ordinary files, and Plainpage never connects to the internet
on its own.

---

Set in **Recursive** and **Fraunces**, with code in **Ioskeley Mono**.
MIT licensed — the source is yours too: [productengineered/plainpage](https://github.com/productengineered/plainpage),
built on [seamoss/Foolscap](https://github.com/seamoss/Foolscap).
