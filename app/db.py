"""
Lab Stocks' database: glycerol stocks, primers, chemicals and antibodies, each lab's own.

    glycerol   a frozen culture holding a plasmid: which plasmid (from the Plasmid
               Editor), which clone, in which strain, where it is kept
    primers    an oligonucleotide: its sequence, what it is for, where the tube is
    chemicals  a chemical the lab keeps: its name, CAS number, room and size;
               its safety data sheet is a file on it captioned SDS
    material   plant material kept for later processing, a tube each (often a box of
               them): its name on the tube, the tissue, the plant it came from,
               when and by whom it was collected, the experiment, where it is
    antibodies an antibody: the lab's short code for it, what it is, primary or
               secondary, who makes it, the animal it is raised in, its product
               number, and notes about using it
    orders     what the lab needs ordered: asked for by anyone in the lab (or by
               marking a chemical out), ordered and received by its lab admin
    attachments, changes, counters, lab_codes   as in the Seed Bank
    elab_settings, elab_links   where a lab's stocks are copied in eLabJournal, and
               what each record last sent there
    elab_people  the lab's own people among eLab's owners, to credit what is
               brought over (the rest goes to the administrator)

Codes start with the lab's code: GL-G-0042 a glycerol stock, GL-O-0007 a primer,
GL-C-0003 a chemical, GL-A-0005 an antibody, GL-M-0001 plant material.
"""

import os
import unicodedata
import re
import sqlite3
from typing import Optional

_path: Optional[str] = None

SCHEMA = """
CREATE TABLE IF NOT EXISTS glycerol (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    lab TEXT NOT NULL,
    plasmid_id TEXT,
    plasmid_name TEXT NOT NULL DEFAULT '',
    clone TEXT NOT NULL DEFAULT '',
    host TEXT NOT NULL DEFAULT '',
    selection TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    made_on TEXT,
    source TEXT NOT NULL DEFAULT 'manual',
    status TEXT NOT NULL DEFAULT 'in stock',
    notes TEXT NOT NULL DEFAULT '',
    created_by TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP
    -- and GLYCEROL_ADDED, below
);
CREATE INDEX IF NOT EXISTS idx_glycerol_plasmid ON glycerol(plasmid_id);

CREATE TABLE IF NOT EXISTS primers (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    lab TEXT NOT NULL,
    name TEXT NOT NULL,
    sequence TEXT NOT NULL,
    direction TEXT NOT NULL DEFAULT '',
    target TEXT NOT NULL DEFAULT '',
    purpose TEXT NOT NULL DEFAULT '',
    modifications TEXT NOT NULL DEFAULT '',     -- other ones (internal); 5' and 3' ones in PRIMER_ADDED
    supplier TEXT NOT NULL DEFAULT '',
    ordered_on TEXT,
    concentration TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'in stock',
    notes TEXT NOT NULL DEFAULT '',
    created_by TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS chemicals (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    lab TEXT NOT NULL,
    name TEXT NOT NULL,
    cas TEXT NOT NULL DEFAULT '',
    room TEXT NOT NULL DEFAULT '',
    size TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'in stock',
    notes TEXT NOT NULL DEFAULT '',
    created_by TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_chemicals_cas ON chemicals(cas);

CREATE TABLE IF NOT EXISTS antibodies (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    lab TEXT NOT NULL,
    short_code TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    type TEXT NOT NULL DEFAULT 'primary',
    producer TEXT NOT NULL DEFAULT '',
    host TEXT NOT NULL DEFAULT '',
    product_number TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'in stock',
    notes TEXT NOT NULL DEFAULT '',
    created_by TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS material (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    lab TEXT NOT NULL,
    name TEXT NOT NULL,
    tissue TEXT NOT NULL DEFAULT '',
    species TEXT NOT NULL DEFAULT '',
    from_plant TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    collected_on TEXT,
    collected_by TEXT NOT NULL DEFAULT '',
    experiment TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    elab_layer_id TEXT NOT NULL DEFAULT '',
    elab_layer_path TEXT NOT NULL DEFAULT '',
    elab_position TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'in stock',
    notes TEXT NOT NULL DEFAULT '',
    created_by TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP
    -- and MATERIAL_ADDED, below
);
CREATE INDEX IF NOT EXISTS idx_material_name ON material(name);

CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lab TEXT NOT NULL,
    item TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'other',
    record_kind TEXT,
    record_code TEXT,
    quantity TEXT NOT NULL DEFAULT '',
    supplier TEXT NOT NULL DEFAULT '',
    product_number TEXT NOT NULL DEFAULT '',
    details TEXT NOT NULL DEFAULT '',
    link TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    urgent INTEGER NOT NULL DEFAULT 0,
    auto INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'requested',
    requested_by TEXT,
    requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ordered_by TEXT,
    ordered_at TIMESTAMP,
    received_by TEXT,
    received_at TIMESTAMP,
    closed_by TEXT,
    closed_at TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_orders_lab ON orders(lab, status);
CREATE INDEX IF NOT EXISTS idx_orders_record ON orders(record_code);

CREATE TABLE IF NOT EXISTS attachments (
    id TEXT PRIMARY KEY,
    record_kind TEXT NOT NULL,
    record_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    mime TEXT NOT NULL,
    size INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    data BLOB NOT NULL,
    caption TEXT NOT NULL DEFAULT '',
    created_by TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP,
    deleted_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_attachments_record ON attachments(record_kind, record_id);

-- An office file turned into a PDF to be shown in the browser, kept by the file's checksum.
CREATE TABLE IF NOT EXISTS file_views (
    sha256 TEXT PRIMARY KEY,
    pdf BLOB NOT NULL,
    made_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS changes (
    record_kind TEXT NOT NULL,
    record_id TEXT NOT NULL,
    changed_by TEXT,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    what TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_changes_record ON changes(record_kind, record_id);

CREATE TABLE IF NOT EXISTS counters (
    prefix TEXT PRIMARY KEY,
    value INTEGER NOT NULL
);

-- Where a lab's glycerol stocks and seed lots are copied in eLabJournal
-- (app/elab.py), chosen by its lab admin: the eLab address, the API token made
-- there, what is copied to which sample type, and the lab's permit and
-- biosafety level for them.
CREATE TABLE IF NOT EXISTS elab_settings (
    lab TEXT PRIMARY KEY COLLATE NOCASE,
    url TEXT NOT NULL,
    token TEXT NOT NULL,
    kinds TEXT NOT NULL,
    sample_types TEXT NOT NULL DEFAULT '{}',
    defaults TEXT NOT NULL DEFAULT '{}',
    set_by TEXT,
    set_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- What each glycerol stock, plant material, or seed lot of the Seed Bank
-- (record_kind 'seed'), last sent to eLabJournal's inventory: which eLab, the
-- sample it is there, a fingerprint of what was sent, and for one brought over
-- from eLab, the name it keeps there.
CREATE TABLE IF NOT EXISTS elab_links (
    record_kind TEXT NOT NULL,
    record_id TEXT NOT NULL,
    elab_url TEXT,
    sample_id INTEGER,
    elab_name TEXT,
    archived INTEGER NOT NULL DEFAULT 0,
    sent TEXT,
    synced TEXT,
    error TEXT,
    tried TEXT,
    tried_at REAL,
    synced_at TEXT,
    PRIMARY KEY (record_kind, record_id)
);

-- The lab's own people in eLab, chosen by its lab admin: the eLab owners whose
-- samples brought over are credited to them (to their account here, when one
-- is given). Once any are chosen, the rest are credited to the installation's
-- administrator, their owner in eLab kept with each (elab_owner).
CREATE TABLE IF NOT EXISTS elab_people (
    lab TEXT NOT NULL COLLATE NOCASE,
    elab_name TEXT NOT NULL COLLATE NOCASE,
    username TEXT NOT NULL DEFAULT '',
    set_by TEXT,
    set_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (lab, elab_name)
);

-- Which lab each of eLab's owners belongs to. A shared eLab group holds several labs' samples, and
-- whoever made a sample there decides whose stock it becomes here; without this every sample brought
-- over became the connecting lab's, however little it had to do with them. One row to a person, since
-- a person is in one lab as far as their samples are concerned.
CREATE TABLE IF NOT EXISTS elab_owner_labs (
    elab_name TEXT PRIMARY KEY COLLATE NOCASE,
    lab TEXT NOT NULL COLLATE NOCASE,
    set_by TEXT,
    set_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS lab_codes (
    lab TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    set_by TEXT,
    set_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- A lab sharing one of its stock lists (or all of them) with another lab, or
-- with its own chair group. Set by the owning lab's lead or lab admin (app/shares.py).
--   owner_lab    whose stocks these are
--   kind         which list: 'glycerol', 'primer', 'chemical', 'antibody',
--                'material', or 'all' for every list
--   target_kind  'lab' (one named lab), 'chair' (the owner's own chair group), or
--                'group' (any other chair group, every lab in it)
--   target       the lab's name ('lab'); the suite's chair group id ('group'); '' for 'chair'
--   can_edit     0 the other lab sees them; 1 it may change and delete them too
-- The records themselves still belong to owner_lab (eLab is sent by owner_lab,
-- with its own token); a share only widens who sees or changes them.
CREATE TABLE IF NOT EXISTS shares (
    id TEXT PRIMARY KEY,
    owner_lab TEXT NOT NULL COLLATE NOCASE,
    kind TEXT NOT NULL DEFAULT 'all',
    target_kind TEXT NOT NULL DEFAULT 'lab',
    target TEXT NOT NULL DEFAULT '' COLLATE NOCASE,
    can_edit INTEGER NOT NULL DEFAULT 0,
    created_by TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (owner_lab, kind, target_kind, target)
);
CREATE INDEX IF NOT EXISTS idx_shares_owner ON shares(owner_lab);

-- A whole chair group sharing everything between its labs, set by an
-- administrator. One row per group that has opted in; can_edit says whether the
-- labs may change each other's stocks (0: see only, as a chair group does
-- without this). Chair groups themselves are the suite's (app/chairs.py); this
-- only records the group's own opt-in, by its suite chair_group_id.
CREATE TABLE IF NOT EXISTS chair_sharing (
    chair_group_id TEXT PRIMARY KEY,
    can_edit INTEGER NOT NULL DEFAULT 0,
    set_by TEXT,
    set_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- A lab's ways of getting rid of chemicals, kept by its lab admin (app/disposal.py).
CREATE TABLE IF NOT EXISTS disposal_routes (
    id TEXT PRIMARY KEY,
    lab TEXT NOT NULL,
    text TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    updated_by TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_disposal_routes_lab ON disposal_routes(lab);
"""


# Glycerol stocks' biosafety, insert and markers, as the GMO register (and eLab's
# Glycerol Stock type) asks: added to databases from before them.
GLYCEROL_ADDED = ['permit', 'biosafety', 'host_system', 'plant_markers', 'yeast_markers', 'inserts', 'gene_ids',
                  'donor', 'harmful', 'harmful_notes',
                  # where it is kept in eLab's storage: the compartment, its path then, and the place in a box
                  'elab_layer_id', 'elab_layer_path', 'elab_position',
                  # brought over from eLab: its owner there
                  'elab_owner']


# A primer's 5' and 3' modifications, as ordered: added to databases from before them.
PRIMER_ADDED = ['mod5', 'mod3']

# Where a tube of plant material came from: 'elab' for one brought over from eLab (never made there
# again), else ''. Added to databases from before it.
MATERIAL_ADDED = ['source', 'elab_owner']


# How and where to get rid of a chemical (which waste container, which room): added to databases from before it.
CHEMICAL_ADDED = ['disposal']

# Where a stock is on the Lab Map: the id of a place there (a fridge, a freezer, a cabinet), or ''.
# Every kind has it; added to databases from before the map.
PLACE_TABLES = ('glycerol', 'primers', 'chemicals', 'antibodies', 'material')


def set_path(path: str) -> None:
    global _path
    _path = path


def path() -> str:
    return _path or os.environ.get('STOCKS_DATABASE_PATH', '/stocks/stocks.db')


_DASHES = dict.fromkeys(map(ord, '\u2212\u2010\u2011\u2012\u2013\u2014\u2015\ufe63\uff0d'), '-')


def fold(text) -> str:
    """
    Text as a search compares it: one kind of minus, no degree sign, no accents, no spaces, any case.

    A place is often written "\u221280 \u00b0C freezer 1", with a minus sign and a degree sign that a keyboard
    does not readily give; typed as "-80 \u00b0C freezer 1", "-80 C freezer 1" or "-80C freezer 1" it is
    the same freezer. Compared as typed, none of those found what was kept in it -- here, nor on the
    Lab Map's "Stocks kept here", which asks this search by the place's name.
    """
    if text is None:
        return ''
    s = unicodedata.normalize('NFKD', str(text)).translate(_DASHES)
    s = ''.join(ch for ch in s if not unicodedata.combining(ch))
    s = s.replace('\u00b0', '').replace('\u00ba', '')
    return re.sub(r'\s+', '', s).casefold()


class _Connection:
    def __enter__(self) -> sqlite3.Connection:
        conn = sqlite3.connect(path(), timeout=10)
        conn.row_factory = sqlite3.Row
        conn.execute('PRAGMA busy_timeout = 10000')
        # norm(column): the column as fold() has it, for searching (see fold).
        conn.create_function('norm', 1, fold, deterministic=True)
        self.conn = conn
        return conn

    def __exit__(self, exc_type, exc, tb):
        try:
            if exc_type is None:
                self.conn.commit()
            else:
                self.conn.rollback()
        finally:
            self.conn.close()
        return False


def connect() -> _Connection:
    return _Connection()


def initialize(db_path: Optional[str] = None) -> None:
    if db_path:
        set_path(db_path)
    directory = os.path.dirname(path())
    if directory:
        os.makedirs(directory, exist_ok=True)
    with connect() as conn:
        # The ordinary rollback journal, not WAL: the suite's backup reads the
        # database from a read-only mount, where SQLite cannot open WAL.
        conn.execute('PRAGMA journal_mode = DELETE')
        conn.executescript(SCHEMA)
        # A marked-up PDF: the file it is made from, and its marks to change again (attachments.py).
        have = {r[1] for r in conn.execute('PRAGMA table_info(attachments)')}
        for column in ('source_id', 'markup'):
            if column not in have:
                conn.execute(f'ALTER TABLE attachments ADD COLUMN {column} TEXT')
        if 'elab_name' not in {r['name'] for r in conn.execute('PRAGMA table_info(elab_links)')}:
            conn.execute('ALTER TABLE elab_links ADD COLUMN elab_name TEXT')
        have = {r['name'] for r in conn.execute('PRAGMA table_info(primers)')}
        for column in PRIMER_ADDED:
            if column not in have:
                conn.execute(f"ALTER TABLE primers ADD COLUMN {column} TEXT NOT NULL DEFAULT ''")
        have = {r['name'] for r in conn.execute('PRAGMA table_info(glycerol)')}
        for column in GLYCEROL_ADDED:
            if column not in have:
                conn.execute(f"ALTER TABLE glycerol ADD COLUMN {column} TEXT NOT NULL DEFAULT ''")
        have = {r['name'] for r in conn.execute('PRAGMA table_info(chemicals)')}
        for column in CHEMICAL_ADDED:
            if column not in have:
                conn.execute(f"ALTER TABLE chemicals ADD COLUMN {column} TEXT NOT NULL DEFAULT ''")
        have = {r['name'] for r in conn.execute('PRAGMA table_info(material)')}
        for column in MATERIAL_ADDED:
            if column not in have:
                conn.execute(f"ALTER TABLE material ADD COLUMN {column} TEXT NOT NULL DEFAULT ''")
        for table in PLACE_TABLES:
            if 'place_id' not in {r['name'] for r in conn.execute(f'PRAGMA table_info({table})')}:
                conn.execute(f"ALTER TABLE {table} ADD COLUMN place_id TEXT NOT NULL DEFAULT ''")
                conn.execute(f'CREATE INDEX IF NOT EXISTS idx_{table}_place ON {table}(place_id)')
