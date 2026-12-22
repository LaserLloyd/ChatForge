# Files and documents

## Files and documents

### Attaching files

Click the paperclip to pick files in the Windows file dialog, drop them anywhere on the popup, or
paste them. Each file is read as text when you attach it and shows as a chip with its size and
length, with a *partial* badge when only part of it is used; a file that cannot be read is listed
above the composer with the reason. A message can be files alone. The files go to the model after
your text, one `<file name="…">` block each.

| Kind | Extensions (examples) | What the model gets |
| --- | --- | --- |
| Text and code | `.txt`, `.md`, `.log`, `.py`, `.js`, `.ps1`, `.sql`, `.cs`, … | The text (UTF-8, UTF-16 or Windows-1252) |
| Data | `.csv`, `.tsv`, `.json`, `.xml`, `.yaml`, `.toml`, `.ini`, … | The text |
| Web pages | `.html`, `.htm` | The visible text |
| Word | `.docx`, `.docm`, `.dotx`, `.doc`, `.odt`, `.rtf` | Paragraphs in order, headings and list items marked, table rows as `cell \| cell` |
| Excel | `.xlsx`, `.xlsm`, `.xltx`, `.ods`, `.xls` | Each sheet, named, with its rows as CSV |
| PowerPoint | `.pptx`, `.pptm`, `.ppsx`, `.odp`, `.ppt` | Each slide's text |
| Email | `.eml`, `.msg` | From, To, Date and Subject, the names of its attachments, then the body |
| PDF | `.pdf` | The text of each page (scanned pages have no text to read) |

Old `.doc` files are read directly. Old `.xls` and `.ppt` files are converted to the modern format
by Microsoft Office when it is installed and the optional `office` extra (`pywin32`) is in the
environment (hidden, on a temporary copy, never touching the original); without them, and on
Linux, save them as `.xlsx` or `.pptx` first. Password-protected files are refused.

The limits are in [`src/chatforge/attachments.py`](../src/chatforge/attachments.py): 20 MB per file,
10 files per message, 500 pages of a PDF and a 45 s budget for reading one file (what was read
by then is kept, with a note). A file's text is cut at 200,000 characters (`tools.attachment_max_chars`
in `config.toml`, 1,000 to 4,000,000). The model's context window may cut it further: a cut file
ends with a note saying so, and on the local model's 4096-token window the note suggests a cloud
or StudioForge model for long files. The text is kept with the message, so you can ask follow-up
questions without attaching the file again.

Pictures are covered [below](#pictures). Not read: programs, archives, audio, video and
databases.

### Pictures

Attach a photo or a screenshot the same way: the paperclip, a drop, or **Ctrl+V** with a
screenshot on the clipboard (a picture copied with text, as Word and Excel do, pastes the text).
PNG, JPEG, GIF (its first frame), BMP, WebP, TIFF and AVIF are read; HEIC only with the optional
`pillow-heif` package, otherwise export the photo as JPEG. ChatForge checks that the file really is
a picture, turns it upright, shrinks it to 1568 pixels on the long side and keeps a clean copy
(JPEG, or PNG when it has transparency) **with no metadata**: the camera, GPS position and time
are dropped. The copy is kept in `%LOCALAPPDATA%\ChatForge\attachments` (the conversation stores
only its name and a small thumbnail) and deleted once no message needs it: when the past chat it
is in is deleted, or a long conversation is trimmed.

- **Models that see pictures** get them as images: OpenAI's GPT-4o, GPT-4.1, GPT-5 and later and
  the o-series (not o1-mini or o3-mini), MiniMax-M3 and M3.1, DeepSeek's `deepseek-flash`, and
  StudioForge models that report vision (*Refresh models*). The pictures of the latest three
  messages that have some are sent (at most 10); older ones become a one-line note. For another
  provider, list its vision models in `config.toml`: `vision_models = ["*"]` (or patterns such as
  `"*-vl-*"`) in its `[providers.<id>]` table.
- **Models that cannot** (the local NPU models, `deepseek-chat`, MiniMax-M2.x) get a note instead,
  `[Image "photo.jpg" (1568×1176) attached — this model cannot see images.]`, plus any text
  Windows' built-in OCR finds in the picture (read once, when the message is sent). The composer
  says so while such a model is chosen; in the model menu a small picture icon marks the models
  that see pictures.

### Documents the model saves

With **Create documents** on (Settings > General), a StudioForge or cloud model can save a file
for you: ask for "a one-page Word report", "this table as an Excel sheet", "five slides on the
plan" or "that script as a file". The small local model is not offered this tool. Office files
are built by ChatForge itself (no Office needed to make them).

- **Where.** `Documents\ChatForge`, in the Documents folder Windows uses (a OneDrive-redirected
  one too), created on first use. Set `tools.documents_dir` in `config.toml` to use another
  folder.
- **Word (`.docx`)** from Markdown: headings, paragraphs, bullet and numbered lists, tables,
  quotes, code, bold and italic (links are written as "text (url)").
- **Excel (`.xlsx`)** from the Markdown tables (or CSV) in the text: one sheet per table, named
  after the heading above it. The header row is bold, frozen and filterable; numbers, percentages,
  amounts like `$1,234.50` and ISO dates like `2024-03-31` are stored as real numbers and dates,
  while codes such as `007` stay text. Text without a table is refused, and the model is told how
  to write one.
- **PowerPoint (`.pptx`, 16:9)** from Markdown: the first `#` heading is the title slide, each
  `##` heading (or `---`) starts a slide; bullets (three levels), numbered lists, paragraphs, code
  and tables. Text that would overflow is shrunk, and a slide or table that is still too long
  continues on the next slide.
- **Other formats** are written as UTF-8: `.csv` and `.tsv` (a Markdown table is converted; a
  `.csv` starts with a byte-order mark so Excel reads accents), `.md`, `.txt`, `.json`, `.html`
  (Markdown becomes a standalone page), `.xml`, `.yaml` and code (`.py`, `.js`, `.ts`, `.css`,
  `.sql`, `.ps1`, `.sh`). Script types (`.js`, `.ps1`, `.py`, `.sh`) are saved with `.txt` added
  (`report.py.txt`) so that opening one cannot run it, and the model is told. In CSV and
  TSV, a cell that starts with `=`, `+`, `-` or `@` gets a `'` in front so a spreadsheet does not
  run it as a formula. A generated `.html` carries a Content-Security-Policy that forbids
  scripts and network requests.
- **Nothing is overwritten.** A name that is taken becomes `report (2).docx`, `report (3).docx`
  and so on. Characters Windows forbids are replaced, and a document is at most 5 MB.
- **In the chat.** The reply gets a card with the file's name, type and size. **Open** opens it
  in its usual app; scripts and unknown types open in Notepad, so opening never runs anything.
  **Download** shows the Save As dialog in your Downloads folder and saves a copy where you choose
  (it asks before replacing a file). **Show in folder** selects it in Explorer. Only files in the
  documents folder can be opened or downloaded from the chat, and one that was moved or deleted
  says so.

---
