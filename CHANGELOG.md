# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project uses [semantic versioning](https://semver.org/).

## [Unreleased]

## [0.33.0] - 2026-12-14
### Fixed
- **LibreOffice and RTF files open in the browser**: an OpenDocument text, spreadsheet or presentation (.odt,
  .ods, .odp and their templates) or an RTF file is shown as a PDF, as Word, PowerPoint and Excel files are,
  instead of only downloading. Ones attached before open too.

## [0.32.0] - 2026-12-14
### Added
- **Mark up a PDF**: draw, highlight, point with arrows, frame and write on a PDF attached to a record, a
  page at a time, with the lab notebook's editor (Mark up beside the PDF). The marks are drawn into a copy of
  the PDF as shapes and text, not as a picture, so its own text stays sharp and searchable; the copy keeps its
  marks to change later, and the original is kept as it was.

## [0.31.0] - 2026-12-13
### Added
- **Keyboard shortcuts to move between the tools**, for a macropad or the keyboard: Ctrl+Shift+1 to
  Ctrl+Shift+9 open the suite's tools in the order of the icons in the top bar, Ctrl+Shift+0 the suite's front
  page (Control+Shift on a Mac). They work while typing too; each icon's tip shows its shortcut.

## [0.30.0] - 2026-12-12
### Changed
- **The suite's icons in place of typed symbols.** Buttons and marks that showed ✕, ＋, ✎, ✓, ↗, ⬇,
  ↻, ↺ and arrows show Trellis Tools' drawn glyphs: close, add, edit, done, open in a new tab, download,
  refresh, undo, back and next. The help and about pages show the same icons where they name a button.
  Dimensions, menu paths, the labels themselves and the history's records of changes keep their text.

## [0.29.0] - 2026-12-11
### Changed
- **The suite's administrator gets no extra rights in Lab Stocks.** The administrator account is there
  to manage accounts and labs on the dashboard, nothing more. Here an administrator is an ordinary
  account: they see and change the stocks of the labs they are a member of, with the rights of their
  role there, and whatever another lab has shared with them; no other lab's stocks, orders, disposal
  routes, shares, labels or eLab settings. An administrator in no lab sees only their own.
- **What only an administrator could do is now the lab admin's.** Turning on *share everything* for a
  chair group is done by a lab admin of one of the group's labs. The lab's disposal routes, its orders,
  its eLab connection and the eLab owners' labs were already the lab admin's; an administrator no longer
  does them as well. A lab's code is chosen by its lead only.
- **Sharing a lab's stocks is for its lead or lab admin**: the step where an administrator in no lab
  chose which lab to share for is gone.

## [0.28.0] - 2026-12-08

### Changed
- **A primer's Tm is OligoCalc's nearest-neighbour Tm**, as the Sequence Editor now gives it by default
  and as oligocalc.eu shows it: Sugimoto 1996 values, 50 nM primer, 50 mM Na⁺, no magnesium, whole
  degrees. It was SantaLucia 1998 at 250 nM, a few degrees off both, so a primer saved from the editor
  showed a different Tm here. The record says how its Tm was calculated. Worked out when shown, so every
  primer already in stock shows the new value; nothing stored changes. A degenerate primer keeps the
  salt-adjusted formula.
- **Lab Stocks opens on the section this tab was last in** (primers, say), not glycerol stocks every time.
  Kept for the tab while the suite's other pages are visited; a new tab starts on glycerol stocks.

## [0.27.0] - 2026-12-04

### Added
- **Sort a listing by clicking its column headers.** Click to order by that column, click again to
  reverse. The rows are reordered in the table already on screen, so nothing is refetched and the
  ticks you have put in the first column stay where they are.

  Ordering is natural, which is the whole point for codes: ADM-G-0001 before DEMO-G-0002 before
  DEMO-G-0010, never DEMO-G-0010 before DEMO-G-0002. Numbers carry their units, so 9 °C sorts
  before 55 °C and 7% before 100%. Dates are the case that needed care — these tables show
  DD-MM-YYYY, which orders by day before year, so a date is turned back into YYYY-MM-DD before
  comparing; without that, "the latest thing made" would have been quietly wrong.

  Blank cells sort last whichever way round the column is. A column with no heading is left alone,
  and so is Place, which already sorts by map, room and freezer — a better order than its text,
  and two arrows in one header would be two promises.

- **An "Added by" column on glycerol stocks and primers**, so you can find your own records among
  a shared lab's. Your own name is marked, because the question this column answers is nearly
  always "which of these are mine"; with the headers sortable, one click on it groups them
  together. A record with no creator recorded shows a dash rather than an empty cell.

## [0.26.2] - 2026-11-29

### Fixed
- **A search finds a stock however its place's minus and degree signs are typed.** A freezer is often
  written "−80 °C freezer 1", with a minus sign and a degree sign a keyboard does not readily give;
  searched as "-80 °C freezer 1", "-80 C" or "-80C" it found nothing that was kept there - here, nor
  on the Lab Map's "Stocks kept here", which asks this search by the place's name. Searching now treats
  every minus sign alike and ignores degree signs, spaces, accents and capitals. A primer's sequence is
  still matched letter for letter.
- A stock whose place is no longer on a map you can see says it may have been removed, as well as
  being on another lab's map; the map says which, when its link is followed.

## [0.26.1] - 2026-11-29

### Fixed
- **A near miss in a list's tick column ticks the row instead of opening it.** Only the 13px box
  ticked; anywhere else in its cell opened the stock, so a slip while choosing rows for labels took
  you out of the list. The whole cell ticks now, the box is a little larger, and a screen reader names
  each box by its row.
- **A search that finds nothing says so.** It said "Nothing here yet. New here?", as though the lab
  had no stocks of the kind, and pointed at the guide for getting started. It now says nothing
  matches what you searched for, and offers to clear the search.
- **An empty list says when it is only empty because the other labs of the chair group are not
  shown**, how many they keep, and offers to show them; the guide for a lab starting out gives way to
  it.
- **"Labels for selected" says why it cannot be used yet**, and with rows ticked how many labels it
  will print. "✓ Ordered" and "Received" on an order say what they do, as the buttons beside them did.

## [0.26.0] - 2026-11-23

### Changed
- **A file attached to a stock can be 50 MB, where it was 25 MB.** A photograph straight off a
  microscope or a phone often passes 25 MB, and had to be shrunk before it would go on the stock.
  One upload as a whole now carries 128 MB, so several such photos still go up together.

## [0.25.0] - 2026-11-21

### Changed
- **A stock's place points at the smallest thing that holds it.** Lab Map can now map the inside of a
  freezer or a shelving unit — its towers, racks, shelves and boxes — and those are offered in
  <b>Place on the Lab Map</b> like any other. Because several towers each have a "Box 3", the picker now
  groups places by the way down to them (<i>Second floor › −80 °C freezer 1 › Tower 3</i>) rather than by
  the map alone, and the 📍 link says the same on hover. Clicking it opens the map on that box, and the
  line above the map leads back out through the tower and the freezer to the floor — so someone who has
  never opened that freezer can still find the tube. Sorting by place follows the same order.

## [0.24.0] - 2026-11-20

### Added
- **Where a stock is, on the Lab Map.** Every kind (glycerol stocks, primers, chemicals, antibodies, plant
  material) has a **Place on the Lab Map**, chosen from the fridges, freezers and cabinets on the lab's floor plan;
  a box of tubes goes in one place together. The words of **Kept in** stay, for the box and position.
- The lists have a **Place** column, which sorts them by map, room and fridge or freezer; a place there, or on a
  stock's page, opens the map on it.
- `GET /api/places/<id>`: the stocks kept at a place, that the person asking may see, for the map to list on
  clicking it. Without a map in the suite (`MAP_URL` empty, or no places), none of this shows.

## [0.23.0] - 2026-11-17

### Added
- **How and where to get rid of a chemical.** A chemical's form has a **Disposal** field (which waste
  container, which room), shown on its page. A new bottle left without it takes it from another bottle of the
  lab with the same CAS number. Lab Stocks' search sends it along, for the notebook's waste disposal box.
- **The lab's disposal routes.** A lab admin keeps them with **Disposal routes…** on the Chemicals page, one per
  line; a chemical's form offers them as a list, or words of one's own. A chemical keeps the words chosen when
  the list changes later.

## [0.22.0] - 2026-11-12

### Added
- **A glycerol stock without a plasmid.** **＋ Glycerol stock** now offers **Without a plasmid of the
  library**, for an empty strain or a plasmid that is not in the Sequence Editor. What it holds can be said
  in words, or left empty, and changed later; **Link a plasmid…** adds a plasmid afterwards. Its title and
  label fall back to the strain. The help page already promised this; the page did not allow it.

## [0.21.0] - 2026-11-08

### Demo
- **The teaching demo sees only the demo's.** Someone in the suite's demo no longer sees what a real lab shares with a demo lab or chair group, is offered only the demo's labs and chair group to share with, and cannot bring stocks over from eLab.

## [0.20.2] - 2026-11-07

### Fixed
- **DYMO Connect still read the label spreadsheet as one column on some computers.** It splits a CSV
  on the list separator in Windows' regional settings, which a browser cannot see (its own language
  can differ), so the separator the labels page guessed could be the wrong one, and a file of commas
  arrived as a single column. The download now also has **`labels-data.xlsx`**, an Excel workbook with
  the same table: its columns are columns on any computer, and every cell is text, so codes keep
  their leading zeros. The README says to import it. `labels-data.csv` is still there, with the
  separator chosen on the labels page.

## [0.20.1] - 2026-11-06

### Fixed
- **DYMO Connect read the whole spreadsheet as one column, and the separator was not the reason.**
  `labels-data.csv` began with a byte-order mark, and with one DYMO Connect's Import data took every
  row as a single cell whichever separator the file used - so a comma file and a semicolon file
  failed the same way. The file is now written without it. Opening the file in Excel and saving it
  again was the workaround, and dropping that mark is the only thing Excel changed in this data,
  which is all plain text. The `labels-design.dymo` file keeps its own mark; that one DYMO Connect
  has always read.

## [0.20.0] - 2026-11-05

### Added
- **A label of the lab's own.** The labels page offers LabTAG's labels; a roll the lab buys that is
  not among them is now measured once — the tag, the spot or cap beside it, and the gap — and offered
  to everyone, in both Lab Stocks and the Seed Bank. Anyone signed in may add, change or remove one
  (the pencil beside the label picker). They are kept by the suite, not in one browser.
- Where DYMO Connect's own name for a roll is known it can be recorded with the label, and the files
  ask for that stock; without it they name none and DYMO Connect prints on the roll in the printer.

### Fixed
- **The spreadsheet for Import data lost every column after the first.** A sticker's lines of text sat
  in one cell with line breaks inside the quotes, and DYMO Connect reads a line break as the end of the
  row whatever the quotes — so the row ended mid-cell and `Cap1` was never seen as a column. Each line
  of a sticker is now a column of its own (Text1, Text1b, Text1c) and a row is one line of the file.
  The columns and the design are read from the same place, so neither can name a field the other lacks.
- **An LWCS label asked DYMO Connect for the wrong template.** The five LWCS labels each copy the DY4
  label of their size, and took its DYMO stock with them: LWCS-506 asked for a 56 x 94 mm shipping
  label for a 33 mm label. A roll now names no stock unless one is recorded for it, and its page is
  the label itself.
- **DYMO Connect read the spreadsheet as one column**, whatever the separator in it, on a computer whose
  programs use the semicolon — Dutch, German, French and most of Europe, where the comma is the decimal
  mark. Opening the file in Excel and saving it again was the way round it. The spreadsheet is now
  written with the separator this computer uses, and the labels page has a picker beside the QR tick
  for the other one.
- Each line of a sticker is sized in its own band, so text on a small label is larger than it was.

## [0.19.1] - 2026-11-05

### Changed
- The Plasmid Editor is now called the **Sequence Editor**. Every mention and link here follows the new
  name. Nothing else changes: the tool is at the same address, and records and links are untouched.

## [0.19.0] - 2026-11-04

### Added
- **A screen for which lab each eLab owner belongs to**, in the suite's dashboard under Administration.
  A shared eLab group holds several labs' samples, and whoever made a sample there decides whose stock
  it becomes here. The screen lists every owner the stocks already name, how many are theirs, and the
  lab to file their next ones under. Until now this list could only be set through the API.
  It also stands on its own at /elab-owners.

## [0.18.1] - 2026-11-04

### Fixed
- **A sample brought over into another lab is linked to the sample it came from.** 0.18.0 files a
  sample under the lab of whoever made it, but the linking still looked only among the connecting
  lab's records, so those came over with no link at all - and the next lab to connect would have sent
  them to eLab again as new copies.
- **Everyone who may see a stock now sees where it is in eLab**, not only the lab that owns it: a stock
  shared with another lab is no use if the tube it came from cannot be found. Writing to eLab is still
  the owning lab's alone, and the link carries nothing but the sample and its state.
- A stock whose lab never connected to eLab still shows the sample it was brought over from, instead of
  showing nothing at all.

## [0.18.0] - 2026-11-04

### Added
- **A sample brought over from eLab becomes the stock of the lab whoever made it belongs to.** A shared
  eLab group holds several labs' samples, and every one of them used to become the connecting lab's,
  however little it had to do with them. Who belongs to which lab is now kept (`elab_owner_labs`) and
  read when bringing samples over; an owner nobody has placed stays with the lab doing the bringing
  over, credited to the administrator, as before.
- `GET` and `PUT /api/elab/owner-labs` read and set that list, offering the owners the stocks here
  actually name - read from this database, so the screen works whether or not eLab is answering - and
  the labs to choose from. A lab the suite does not have is refused.
- Filing a record into another lab is otherwise still refused: only bringing samples over from eLab may
  do it, and only for a lab that exists.

## [0.17.0] - 2026-11-04

### Added
- **A kind can be kept in several of eLab's sample types.** A lab may file the same sort of thing under
  more than one type - a MoClo kit's tubes are glycerol stocks, but eLab keeps them as *MoClo kit
  Stock* - and until now only one type was ever read, so those tubes could not be brought over at all.
  The connect dialog now offers, under the type chosen, **also bring over from** with the group's other
  types. All of them are read; new samples are only ever made in the first, so nothing is added to a
  kit's own type by accident.

### Fixed
- **A stock is no longer copied into eLab a second time when the group already has that plasmid.** A
  sample is sent as `GL-G-1233 E.coli DH5a`, which never equals the `E.coli DH5a` eLab already holds,
  so the check for one already there never matched and a duplicate was made. The plasmid's own name is
  now looked for as well; an unmistakable match - one sample of that name, unarchived, carrying no code
  and linked to nothing here - is used instead of making another, and with two of that name a new one
  is still made rather than guessing. An adopted sample keeps the name eLab knows it by, and whoever
  made it there is credited with it here.

## [0.16.0] - 2026-11-04

### Added
- **Sharing with another chair group.** A lab can now share a list, or everything, with any other chair group as
  well as with a single lab or its own chair group: every lab in that group sees it (or may change it), and a lab
  that joins the group later is covered without a new share, as one that leaves is not. The dialog gains
  *another chair group*, listing each group with its labs.
- An administrator who is in no lab is asked which lab's stocks to share, instead of the dialog failing.

### Fixed
- The lab picker in the sharing dialog could not be hidden when sharing with a chair group.

## [0.15.0] - 2026-11-04

### Added
- **Sharing stock lists between labs.** On top of a chair group seeing each other's stocks read-only, a lab's
  lead or lab admin can now share one list — glycerol stocks, primers, chemicals, antibodies or plant material —
  or all of them, with another lab, or with its own chair group. A share is to **see** only, or lets the other
  lab **change and delete** the records too. Shared stocks show the owning lab, and another lab's are marked as
  theirs; every edit is in the record's history with who made it, and a delete is a soft delete, so a shared
  lab's changes are recorded and recoverable like any other.
- **A whole chair group sharing everything.** An administrator can turn on sharing for a chair group, so all its
  labs see each other's stocks, and optionally change them. This stacks with per-lab shares, so a lab can share
  everything within its own chair group and, as well, one list with a single lab of another group.
- The records always belong to the lab that made them: eLab is still sent by that lab with its own token, and a
  shared record's owner never changes; a share only widens who may see or change it.
- **Share stocks…** on the lists, for a lab's lead or lab admin (and administrators): a dialog showing what the
  lab shares now, each with a Stop button, and a form to share a list or everything with a lab or the chair
  group, to see or to change. Administrators also get the chair group's share-everything switch there.
- A stock shared with your lab always shows in its list, tagged with its owning lab (green with ✎ when you may
  change it); a chair group's other stocks, seen without a share, still show only when asked for. A stock's page
  says whose it is and what you may do with it.
- API: `GET/POST /api/shares`, `DELETE /api/shares/<id>` (a lab's lead or lab admin), and `PUT /api/shares/chair`
  to turn a chair group's share-everything on or off (administrators only). Records carry `owner_lab` and
  `shared`. The `shares` and `chair_sharing` tables are added to the database on starting.

## [0.14.0] - 2026-10-31

### Added
- Every page's top bar now links to **all** the suite's tools, not a few: a row of them beside the tool's own
  name, the one you are on marked, names shown where there is room and icons alone when it is narrow. The list
  is the suite's own (`/tools.json`), so a tool added there appears here too; on its own, outside the suite,
  nothing is added.
- The bar is in two rows: the suite's on top — its tools, the dashboard, help, about and who is signed in —
  and this tool's own pages on the row under it, as the MoClo tool and Lab Stocks already read. A page with no
  pages of its own keeps a single row.
- The pages no longer assume whose lab is running the suite: "the Gardiner Lab" and "the lab's own server"
  are now "your lab" and "your own server", so they read correctly wherever it is deployed.

### Fixed
- The bar's "Trellis Tools" link pointed back at the tool itself instead of the suite's own page.

## [0.13.0] - 2026-10-30

### Added
- A **Help** page, *How to use Lab Stocks*: the habits that keep the tube and the record in step, finding
  something, the steps for each kind of record, boxes and places, labels, ordering, photos and files, the
  notebook and the editor, setting up eLabJournal, and putting mistakes right. Linked from the top bar, and
  from About, and from an empty list.
- **About** says much more: what each kind of record holds, how the codes are made, how the tools fit
  together, who sees what, what eLab does, and where the data is kept.

### Fixed
- About said a lab's stocks are not seen by other labs. The other labs of its chair group do see them,
  read-only, as the code has always had it.

## [0.12.0] - 2026-10-30

### Changed
- Dates are written day-first, as in Europe: 30-10-2026, and 30-10-2026 16:40 on the 24-hour clock: when a
  glycerol stock was made, plant material collected, an antibody ordered, an order asked for, ordered and
  received, who made or changed a record when, and on labels. Stored dates stay as they were (2026-10-30).

## [0.11.0] - 2026-10-26

### Added
- Word, PowerPoint and Excel files on a glycerol stock, primer, chemical or antibody open in the browser, without downloading: old and new
  formats (.doc, .docx, .ppt, .pptx, .xls, .xlsx), OpenDocument, RTF and CSV are turned into a PDF by the suite's
  converter (`CONVERTER_URL`) the first time they are opened, and the PDF is kept for the next time. Text files
  (notes, FASTA, GenBank) open as plain text. The original still downloads. Without a converter, office files
  download as before.

## [0.10.0] - 2026-10-26

### Added
- **The lab's own people in eLab** (the lab admin, in Bring over from eLab): tick which of eLab's owners are the
  lab's own, each with their account here if they have one. What they own in eLab is credited to them; what anyone
  else owns, in a group shared with other labs, is credited to the administrator (`ELAB_OTHERS_BY`, default
  `admin`). Every stock and tube brought over keeps its owner in eLab, shown on its page as "Owner in eLab"
  when someone else is credited. Saving credits what is here again at once, and the hourly look at eLab's
  owners keeps it so. With none ticked, each is credited to its owner in eLab, as before.

### Fixed
- Bringing over a glycerol stock or tube that eLab keeps in a compartment without a place in it (position -1
  there) stopped its batch with "A storage location in eLab is chosen from the list".

## [0.9.0] - 2026-10-26

### Added
- **⇧ Update from eLab** (for the lab admin, beside Send now): takes what was changed in eLab since it was
  last sent, for every glycerol stock and tube linked to a sample there: a glycerol stock's fields (strain,
  host system, markers, permit, biosafety, inserts, gene IDs, donor, harmful), where it is kept in eLab's
  storage, and the name of one brought over from eLab. Where both were changed, eLab is right; what was
  changed only here stays, and is sent at the next round. Each change is in the history ("changed in eLab").
  It runs only when pressed.

## [0.8.0] - 2026-10-26

### Fixed
- Bringing over many glycerol stocks or tubes from eLab at once could stop part way (the server gives a
  request two minutes), leaving them made here but not linked to their samples. Each round then tried to
  make them in eLab, which said "There is no free space at position … in storage layer #…". Now:
  - they are brought over 25 at a time, each batch linked as it is made;
  - a round finding a stock's place in eLab taken by an unlinked sample of its name links it to that
    sample instead of making it (so those left unlinked mend themselves at the next round);
  - bringing over again links what a stopped bringing over left, rather than making it twice;
  - one brought over is marked so, and is never made in eLab: linked again to its sample if its link is
    lost.

### Changed
- What is brought over from eLab is made by its owner in eLab, not by who brought it over (the history
  still says who did). eLab is right: the owners are looked up every hour, and on opening Bring over,
  and corrected here when they differ, in the history too. Those made here and sent to eLab keep their maker.

### Added
- Bringing over from eLab shows a progress bar: how many samples are done of how many.

## [0.7.0] - 2026-10-24

### Added
- A glycerol stock's **Family tree ↗**: in the Seed Bank, the lines made with its plasmid, their seeds and plants.

## [0.6.0] - 2026-10-23

### Changed
- **Trellis Tools' look**: the header every module shares (Trellis Tools, then this module's icon and name,
  its tabs, the person and Log out), and the suite's palette - green for what you do, brown for structure,
  on warm paper-white - from static/trellis/trellis.css, copied in from the suite (design/sync.sh).
- Trellis Tools' small icons instead of emoji: the kinds of stock, orders, boxes of tubes, safety links (SOFOS,
  Chemwatch), labels, files and plasmids.

## [0.5.3] - 2026-10-23

### Changed
- The suite it runs in is called Trellis Tools, as its About page now say.

## [0.5.2] - 2026-10-23

### Changed
- Someone who has left (archived in the suite) is no longer offered in lists of people; their records stay.

## [0.5.1] - 2026-10-23

### Changed
- Label QR codes open the suite's public address as an administrator set it on the suite dashboard's
  Hosting tab; SUITE_PUBLIC_URL counts until they do.

## [0.5.0] - 2026-10-23

### Changed
- A tick in the header of each list chooses every stock it shows (what a search has left) for labels,
  or none; it is half-ticked when only some are chosen.
- The labels page shows and prints the labels as the LabTAG DYMO label chosen, in place of its three
  generic sizes.

### Added
- **Labels for the DYMO LabelWriter, on LabTAG labels.** On the labels page, choose a LabTAG DYMO
  label - the LWCS labels made for the LabelWriter 550, or the DY4 range on LabTAG's DYMO-compatible
  templates page. The page shows the labels as they will print on it, 🖨 Print prints them one to a
  page of the label's size, and ⬇ DYMO files (for the region DYMO Connect is set to) downloads a zip
  for DYMO Connect. The zip holds a ready
  .dymo file for each printed label, to open and print in DYMO Connect, and a design with the labels
  as a spreadsheet, to print many at once with Import data. Each sticker gets its code and lines
  (shrunk to fit) and a QR code where it has room; a cap circle or strip gets the short code; labels
  with several stickers (2 up, dots, tags) are filled in order. The LWCS labels have no published
  template: they are laid out as the DY4 label of the same size, and DYMO Connect takes the roll in
  the printer.

## [0.4.3] - 2026-10-21

### Changed
- Bring over from eLab: everyone owning samples of the kind in eLab stays listed, also when all of
  theirs are here already (greyed, saying how many are here, with nothing to tick).

### Added
- For the Seed Bank: how far a lab's seed lots are copied to eLab, a lot's sample and state there,
  and sending a lot now (or again, when archived in eLab).

## [0.4.2] - 2026-10-20

### Changed
- The order list: everyone in a lab sees the lab's orders, and those of the other labs of its chair
  group (marked with their lab), so the group sees what is asked for already; no other lab sees
  them. Each lab's own lab admins still handle its orders, and their spreadsheet holds only those.

## [0.4.1] - 2026-10-20

### Added
- A primer's 5′ and 3′ modifications, as oligo suppliers offer them (Phosphate, Biotin, 6-FAM, HEX,
  Cy3, Cy5, amino and thiol linkers, BHQ quenchers, Inverted dT, ...; others may be typed), beside
  other (internal) modifications. Its order says it as suppliers want it:
  5′-[6-FAM]GTAAAACGACGGCCAGT[BHQ-1]-3′ (17 nt). Shown on its page, in the list and on labels,
  and searched.

## [0.4.0] - 2026-10-20

### Added

- Copies a lab's glycerol stocks, and its seed lots from the Seed Bank, to
  eLabJournal's inventory, one way, into the eLab group's own sample types
  (Glycerol Stock, Plant Seed) and the fields they have, adding nothing to them;
  archived there when used up, discarded or deleted. The lab admin connects it
  with *Connect to eLabJournal…*, which walks them through making a token in
  eLab, tries it, and lets them choose the sample types and the lab's permit and
  biosafety level. The list pages say how far the copy is.
- A glycerol stock's biosafety, as the GMO register (and eLab's Glycerol Stock type) asks: permit,
  biosafety level and host system (empty: the lab's, or from the strain), plant and yeast markers,
  insert(s), gene IDs, donor organism(s), harmful gene product and remarks on it; added to existing
  databases. eLab also gets the sequence and size of the plasmid linked in the editor, and from a
  Seed Bank 0.4.0 on, a seed lot's line's biosafety, stock center and genetics.
- A glycerol stock's storage location in eLab, chosen in its form from the group's storage (its
  freezers' towers, shelves and boxes, and a place in a box), or added there from the form; its
  sample in eLab is put there, and moved with it.
- Plant material: tubes kept for later processing, a box of them at once (numbered, or a pasted
  list) filling a box's places in eLab, linked from the notebook by code, copied to eLab's Plant
  Material type.
- A record's page links to its sample in eLab and says how it stands there; one archived in eLab can
  be sent again (to the same sample once restored there, else a new one).
- Nothing is made twice in eLab: records found again by code or name, a taken code reported rather
  than sent again, seed lots brought over only ever linked, an eLab sample linked to one record.
- Bringing over what eLab already has: its plant material as tubes here, and its seed samples to
  the Seed Bank as lines and lots, each linked to its sample, which keeps its name there.
- Chair groups, as the suite's administrators set them on the dashboard (suite 2.9.0 on): their
  labs see each other's stocks, read-only, on request in the lists.

## [0.3.0] - 2026-10-19

### Added
- **Chemicals**, a third list beside glycerol stocks and primers: name, CAS number (its check digit
  is checked), room, size, status and notes, numbered like the others (`GL-C-0003`) and on labels.
  A chemical's page holds its safety data sheet (a PDF, marked 📕 in the list) and links to the
  university's SOFOS register and to Chemwatch, with the CAS number ready to copy. The links can be
  changed with `SOFOS_URL` and `CHEMWATCH_URL`.
  An **Out** switch, in the list and on its page, marks a chemical that has run out (it is greyed
  in the list) and back in stock. Chemicals can be linked from the Lab Notebook, like other stocks.
- **Antibodies**, a fourth list (`GL-A-0005`): the short code the lab calls it, a description,
  primary, secondary or other, producer, source animal, product number and notes about the use,
  with status, photos and files, labels and links from the Lab Notebook.
- **Orders**, the lab's order list. Anyone in a lab asks for something with ＋ Order request, or with
  🛒 Add to order on a chemical, primer or antibody (its details go along, and it is not added twice),
  or, for primers, by ticking them in the list and 🛒 Add selected to order.
  A chemical switched to Out is added by itself. The lab's lab admins see that lab's orders only,
  with the number waiting on the Orders tab, and mark each ordered, received or cancelled; a stock
  that had run out is in stock again when its order is received. The list downloads as a
  spreadsheet, with primers' sequences in a column of their own. Stocks on order are marked 🛒 in
  their lists. Others see their own requests, and can change or cancel them until they are ordered.

## [0.2.0] - 2026-10-19

### Changed
- People can be in several labs: they see the stocks of all of them, and choose which lab a new stock
  goes to (a picker at the top, for someone in more than one; their first lab until they choose). A
  lab's code is chosen by that lab's lead.
- Plasmids follow the Plasmid Editor: always the owner's labs', every lab's once public.

## [0.1.2] - 2026-10-16

### Added
- **A glycerol stock's plasmid, one click away.** 🧬 Open in the Plasmid Editor, at the top of a
  stock, opens the plasmid it holds.
- **Linking a stock to its plasmid afterwards**: 🔗 Link a plasmid… on a stock not linked to one
  (made with only a plasmid's name), and 🔗 Change plasmid… to link it to another, from the editor's
  library. The stock takes the plasmid's name there, and the change is in its history.
- A stock says so when its plasmid cannot be opened: no longer in the editor's library, or in
  someone's own plasmids, not shared, instead of a link that goes nowhere.

## [0.1.1] - 2026-10-16

### Fixed
- **Copy buttons work over plain http.** Browsers allow the clipboard API only on secure pages
  (https, or localhost); elsewhere a primer's Copy now copies with the copy command instead, and says so
  when even that is blocked.

## [0.1.0] - 2026-10-15

The first release.

### Added
- Glycerol stocks, numbered per lab and linked to their plasmid. They are made from the Plasmid
  Editor on confirming a plasmid by sequencing.
- Primers with sequence, length, GC and Tm, searchable by sequence. Saved from the editor's primer
  design; the editor finds the ones that bind a plasmid.
- Lab codes shared with the Seed Bank, storage, labels with QR codes, photos and files, links from
  the Lab Notebook. Each lab's stocks are its own.
