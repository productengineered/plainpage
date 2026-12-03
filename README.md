# Plainpage

A markdown editor for macOS, Windows, and Linux. Free, open source, file-first, and
unreasonably well-typeset.

Plainpage is built on [**Foolscap**](https://github.com/seamoss/Foolscap) by
Seánan McCullough — all of the craft in the editor is his. This version adds a
few features that haven't landed upstream yet (a copy button on code blocks,
double-click that keeps your place in code) and Windows and Linux builds. It's
maintained by [@productengineered](https://github.com/productengineered) for
students; it is not an official Foolscap release, so please send Plainpage
issues here rather than to Foolscap.

![Editing — syntax marks recede instead of hiding](docs/editing.png)

The buffer is plain markdown text at all times — live preview is decorations
over that text, never a document model — so the file on disk is always exactly
what you wrote.

## What it does

- Files open where you left them; ⇧⌘T reopens a closed tab; drop an image from Finder or File Explorer or paste a URL over a selection and the markdown writes itself
- Live preview of every markdown construct: headings (Fraunces, real optical sizing), emphasis, lists with hanging indents and real bullets, links (⌘-click, or Ctrl-click on Windows, to open; a link to another markdown file opens it in a new tab, and one to a PDF or other document opens it in its own app), Shiki-highlighted code fences, inline images, blockquotes, rules, task-list checkboxes you can tick in the editor or the rendered preview, and tables that render as a real grid and edit in place (click a cell and type; ⌥-click for the pipe source with its normalizing formatter, drag-to-resize columns, and hover column controls)
- JSON Lines viewer: `.jsonl` and `.ndjson` files open as a searchable line list beside the selected line's key/value tree (folding, ⌘G to jump to a line, malformed lines flagged with the column at fault); ⌘E edits the raw text. Keys stay in file order and numbers exactly as written ([more](#json-lines-files))
- Copy sections: wrap text in `<!-- copy -->` … `<!-- /copy -->` and the preview gives it a one-click copy button that keeps bullets and bold ([how](#copy-sections))
- Atomic saves — temp file, fsync, rename; a crash can never truncate your manuscript
- Autosave with a browsable version history (File ▸ Browse Versions…), restores that ⌘Z undoes, and an undo stack that survives relaunch
- External-change watching: clean buffers reload silently, dirty buffers get a choice
- Command palette (⌘K / Ctrl+K) with recent files a keystroke away, find & replace in the editor and find on the page in preview (⌘F either way, sharing one query), outline panel, typewriter and focus modes, optional line numbers, a word count that counts the selection
- Seven themes — from the house Ledger and Plate to GitHub, Vercel, and VS Code — plus load-your-own-CSS custom themes ([THEMING.md](THEMING.md))
- Ten writing faces, five serif and five sans; one font per page, and code keeps [Ioskeley Mono](https://github.com/ahatem/IoskeleyMono)
- Paste images from the clipboard, or drop them in, into a sibling `assets/` folder
- Tabs and windows — drag a tab out and it becomes a window — with full session restore: quitting is silent and the next launch sets the desk back up, unsaved drafts included
- Self-contained HTML export and typeset PDF export with the editor's real fonts — pretty-wrapped, hyphenated, headings balanced
- Runs on macOS, Windows, and Linux (Debian/Ubuntu .deb, or an AppImage)

## Install

Download the latest from [Releases](https://github.com/productengineered/plainpage/releases).

Plainpage isn't code-signed (signing costs money every year), so your computer
will ask once whether you trust it. That's expected — here's the one-time step.

### Windows

1. Run `Plainpage-Setup-<version>-x64.exe` (or `-arm64` on an ARM PC).
2. If you see **"Windows protected your PC"**, click **More info → Run anyway**.
3. Follow the installer. After that, Plainpage opens like any other app.

### macOS

1. Open the `.dmg` (`arm64` for Apple Silicon, `x64` for Intel) and drag
   Plainpage to Applications.
2. The first time you open it, macOS will say it can't verify the developer.
   Either:
   - open **System Settings → Privacy & Security**, scroll down, and click
     **Open Anyway** next to Plainpage; or
   - paste this into Terminal once:
     ```
     xattr -dr com.apple.quarantine /Applications/Plainpage.app
     ```
3. After that, it opens normally.

### Linux (Debian, Ubuntu)

1. Download `Plainpage-<version>-amd64.deb` (or `-arm64.deb` on an ARM
   machine).
2. Install it from a terminal in the folder you downloaded it to:
   ```
   sudo apt install ./Plainpage-*-amd64.deb
   ```
   (use `arm64` in place of `amd64` on an ARM machine).
3. Plainpage appears in your applications list. Markdown files can be opened
   with it from the file manager (right-click → Open With).

On another distribution, use the `.AppImage` instead: make it executable
(`chmod +x Plainpage-*.AppImage`) and run it. It needs FUSE 2
(`libfuse2t64` on Debian 13 and Ubuntu 24.04+, `libfuse2` on older releases).

Plainpage doesn't update itself; download a new version from Releases when
one comes out. Your documents and settings carry over.

## Copy sections

Some documents have a part you'll paste somewhere else: feedback for a
grading system, a reply to an email, a summary for a doc. Mark that part
with an HTML comment on the line before it and another on the line after:

```markdown
## Feedback to share

<!-- copy -->
I enjoyed reading through this.

**What stood out**

- Your highlights put a count next to each interview number.
  - That makes it easy to see which points rest on one person.
<!-- /copy -->
```

In preview (⌘E, or Ctrl+E on Windows and Linux), the marked text sits in a
light frame with a copy button in its top-right corner. One click copies
just that text, and the button shows a check when the copy lands:

- Apps that take formatted text (Google Docs, Word, email, a learning
  management system's rich-text box) get real bullets, nested bullets,
  bold, italics, links, and tables.
- Apps that take only plain text get the markdown itself (`- ` bullets,
  `**bold**`).

Details:

- The markers are HTML comments, so GitHub and other markdown apps hide
  them, and the file stays ordinary markdown. `<!--copy-->` without spaces
  works too.
- Each marker goes on a line of its own. A marker in the middle of a
  paragraph is ignored.
- A document can have as many sections as you like, but they don't nest.
- A section without its closing marker runs to the end of the document,
  or to the end of the quote or list item it starts in.
- In the editor the markers show as plain text; the frame and button are
  in preview only. HTML and PDF exports leave both out, and so does the
  formatted half of a whole-document Copy as Rich Text; its plain-text
  half is the document's markdown as written, markers included.

## Instructions for AI agents

If agents write documents for you, they can use response rows, copy
sections, and task lists too. [docs/agents.md](docs/agents.md) is the
guide written for them: the syntax, the rules, and how to read your answers
back. Its examples are checked against the app in the test suite, so the
guide stays true as Plainpage changes.

To hand it to an agent:

- **Copy a prompt:** *Help ▸ Copy Instructions for Agents* (also in ⌘K)
  puts the guide on the clipboard as a prompt, either all of it or one
  feature at a time. Paste it into the agent's chat or instructions file.
- **Your initials:** set them in Settings (⌘,) ▸ Agents, and the prompt
  labels response rows with them (`BD RESPONSE:`) instead of an example.
- **Point to it:** an agent that can read the web can be told to read
  `https://raw.githubusercontent.com/productengineered/plainpage/main/docs/agents.md`
  before it writes a document for you.

## JSON Lines files

Plainpage reads `.jsonl` and `.ndjson` files, one JSON value per line, the
way datasets for fine-tuning and evaluation come. It replaces
[Parsely](https://github.com/productengineered/parsely), the separate viewer
this grew out of.

- **The line list** on the left shows every line with its number in the
  file. Lines that aren't valid JSON are struck through. ⌘F (Ctrl+F)
  searches every line and narrows the list, and ⌘G (Ctrl+G) jumps to a
  line number.
- **The selected line** shows on the right as keys and values, with
  nested objects and lists folding. A broken line shows its raw text and
  what's wrong, column included.
- **What you see is what the file says.** Keys stay in file order (even
  `"10"` before `"2"`), duplicate keys both show, and numbers keep their
  written form (`1.0`, and integers beyond 2^53).
- **Copy** a line as formatted JSON with the button, or with ⌘C (Ctrl+C)
  when nothing is selected.
- **Edit** with ⌘E: the raw text, as plain text, with none of the
  markdown helpers that type or rewrite for you. Saving writes back
  exactly what's there.

## Opening files by link

Other apps and web pages can open a document in Plainpage with a link:

```
plainpage://open?path=<URL-encoded absolute path>
plainpage://open?path=%2FUsers%2Fyou%2Fnotes%2Fbrief.md
```

The path must be absolute and point at an existing `.md`, `.markdown`,
`.txt`, `.jsonl`, or `.ndjson` file; anything else shows a short error and opens nothing. A file
that's already open gets its tab brought forward instead of a second copy.
From a terminal:

```
open "plainpage://open?path=$(python3 -c 'import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1],safe=""))' /absolute/path/to/some.md)"
```

macOS learns the scheme the first time Plainpage launches. Browsers ask
before handing a link to an app; Chrome can remember the answer.

## Testing

Three layers, and [docs/adr/0001-testing.md](docs/adr/0001-testing.md)
says which one a change needs: `pnpm test` (vitest, with coverage floors
under `pnpm test:coverage`), the golden fixtures in `fixtures/`, and
`pnpm e2e`, which drives the built app through real input events.

## Building

```
pnpm install
pnpm dev        # run in development
pnpm test       # vitest
pnpm typecheck
pnpm pack:app   # unsigned local app build (dist/)
```

Release installers have no auto-updater and are unsigned. Build them with
the release script, which handles the per-architecture details (one NSIS
installer per arch, the ARM64 compression fix, no update feed file):

```
pnpm release        # everything (run on a Mac; on Windows use pnpm release win)
pnpm release mac    # Plainpage-<version>-{arm64,x64}.dmg
pnpm release win    # Plainpage-Setup-<version>-{x64,arm64}.exe (builds fine from a Mac)
pnpm release linux  # Plainpage-<version>-{amd64,arm64}.deb and AppImages
```

## License

[MIT](LICENSE). Foolscap © 2026 Seánan McCullough; Plainpage changes © 2026
productengineered.
