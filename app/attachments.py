"""
Photos and files on glycerol stocks, primers, chemicals and antibodies (gels,
spec sheets, order confirmations, safety data sheets, blots).

Kept in the stocks database, so the suite's backup takes them along.
Whoever can see a record sees its files, and whoever can change it adds them.
Photos in common formats are shown in the page; 3D models (STL, PLY, OBJ, glTF)
open in the page's 3D viewer, which reads them as data; PDFs open in the
browser's viewer, and so do Word, PowerPoint and Excel files, turned into a
PDF by the suite's converter (viewer.py); text files open as plain text.
Everything else downloads, and types a browser could run as a page are sent
as plain bytes. Removing a file hides it but keeps it.

A PDF can be marked up (drawn and written on) in the page. That never changes
it: the marked-up PDF is a new file on the record, made from the original, with
the marks drawn into its pages (pdfmarks.py) and kept so they can be changed
again later. Marking up a marked-up one again replaces it; the original stays.
"""

import hashlib
import json
import mimetypes
import re
import secrets
from typing import Dict, List, Optional

from app import pdfmarks, records, viewer
from app.db import connect
from app.people import Person

MAX_BYTES = 50 * 1024 * 1024
INLINE_TYPES = {'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/bmp'}
PREVIEW_TYPES = {'application/pdf'}
RISKY = ('text/html', 'application/xhtml', 'image/svg', 'text/xml', 'application/xml',
         'text/javascript', 'application/javascript', 'application/x-javascript')
MODEL_EXTENSIONS = {'.stl': 'model/stl', '.ply': 'model/ply', '.obj': 'model/obj',
                    '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json'}
KINDS = [('pdf', ('application/pdf',)), ('3d', ('model/',)),
         ('word', ('msword', 'wordprocessingml', 'opendocument.text', 'rtf')),
         ('powerpoint', ('powerpoint', 'presentationml', 'opendocument.presentation')),
         ('excel', ('excel', 'spreadsheetml', 'opendocument.spreadsheet', 'text/csv', 'tab-separated')),
         ('archive', ('zip', 'x-7z', 'x-tar', 'gzip', 'x-rar')),
         ('sequence', ('genbank', 'x-snapgene', 'fasta')), ('text', ('text/',))]
RECORD_KINDS = ('glycerol', 'primer', 'chemical', 'antibody')
_SIGNATURES = [(b'\x89PNG\r\n\x1a\n', 'image/png'), (b'\xff\xd8\xff', 'image/jpeg'), (b'GIF8', 'image/gif'),
               (b'BM', 'image/bmp')]
for _ext, _type in (('.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
                    ('.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'),
                    ('.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
                    ('.gb', 'chemical/x-genbank'), ('.dna', 'application/x-snapgene'),
                    ('.fa', 'text/x-fasta'), ('.fasta', 'text/x-fasta'), ('.fna', 'text/x-fasta'),
                    # OpenDocument (LibreOffice) and RTF, shown as a PDF as Word files are: Python's own
                    # table only has them where the system lists them, and the tool's image does not.
                    ('.odt', 'application/vnd.oasis.opendocument.text'),
                    ('.ott', 'application/vnd.oasis.opendocument.text-template'),
                    ('.ods', 'application/vnd.oasis.opendocument.spreadsheet'),
                    ('.ots', 'application/vnd.oasis.opendocument.spreadsheet-template'),
                    ('.odp', 'application/vnd.oasis.opendocument.presentation'),
                    ('.otp', 'application/vnd.oasis.opendocument.presentation-template'),
                    ('.rtf', 'application/rtf')):
    mimetypes.add_type(_type, _ext)


def _sniff(data: bytes, filename: str) -> str:
    for magic, kind in _SIGNATURES:
        if data.startswith(magic):
            return kind
    if data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        return 'image/webp'
    if data.startswith(b'%PDF-'):
        return 'application/pdf'
    ext = ('.' + filename.rsplit('.', 1)[-1].lower()) if '.' in filename else ''
    if ext in MODEL_EXTENSIONS:
        return MODEL_EXTENSIONS[ext]
    guessed = mimetypes.guess_type(filename)[0] or 'application/octet-stream'
    return 'application/octet-stream' if guessed in INLINE_TYPES | PREVIEW_TYPES else guessed


def kind(mime: str, filename: str = '') -> str:
    if mime in INLINE_TYPES:
        return 'image'
    for name, marks in KINDS:
        if any(m in mime for m in marks):
            return name
    # An office file attached before its ending was known (OpenDocument, RTF) was kept as plain bytes:
    # known by its name now.
    if mime == 'application/octet-stream' and filename:
        named = kind(mimetypes.guess_type(filename.lower())[0] or mime)
        if named in ('word', 'powerpoint', 'excel'):
            return named
    return 'file'


def sent_as(mime: str) -> str:
    return 'application/octet-stream' if mime.startswith(RISKY) else mime


def _summary(row) -> dict:
    return {'id': row['id'], 'filename': row['filename'], 'mime': row['mime'], 'size': row['size'],
            'kind': kind(row['mime'], row['filename']), 'image': row['mime'] in INLINE_TYPES,
            'preview': row['mime'] in PREVIEW_TYPES, 'model': row['mime'].startswith('model/'),
            'view': viewer.converted(kind(row['mime'], row['filename']))
            or kind(row['mime'], row['filename']) in viewer.TEXT_KINDS,
            'caption': row['caption'], 'created_by': row['created_by'], 'created_at': row['created_at'],
            # Marked up from another PDF of the record: which.
            'source_id': row['source_id'] if 'source_id' in row.keys() else None}


def listed(conn, record_kind: str, record_id: str) -> List[dict]:
    return [_summary(r) for r in conn.execute(
        'SELECT id, filename, mime, size, caption, created_by, created_at, source_id FROM attachments '
        'WHERE record_kind = ? AND record_id = ? AND deleted_at IS NULL ORDER BY created_at, rowid',
        (record_kind, record_id))]


def _owner(conn, person: Person, record_kind: str, record_id: str):
    """The record a file hangs on, checked to be one this person changes."""
    if record_kind not in RECORD_KINDS:
        raise ValueError('Files go on a glycerol stock, a primer, a chemical or an antibody')
    row = records.changeable(conn, person, record_kind, record_id)
    return row['id'], record_kind, row['id']


def add(person: Person, record_kind: str, record_ident: str, files: List[tuple], caption: str = '') -> List[dict]:
    if not files:
        raise ValueError('Choose a file to attach')
    added = []
    with connect() as conn:
        owner_id, log_kind, log_id = _owner(conn, person, record_kind, record_ident)
        for filename, data in files:
            name = re.sub(r'[\x00-\x1f/\\]', '_', (filename or '').strip())[:200] or 'file'
            if not data:
                raise ValueError(f'{name} is empty')
            if len(data) > MAX_BYTES:
                raise ValueError(f'{name} is larger than {MAX_BYTES // (1024 * 1024)} MB')
            att_id = secrets.token_hex(12)
            conn.execute('INSERT INTO attachments (id, record_kind, record_id, filename, mime, size, sha256, data, '
                         'caption, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                         (att_id, record_kind, owner_id, name, _sniff(data, name), len(data),
                          hashlib.sha256(data).hexdigest(), data, (caption or '').strip()[:300], person.username))
            added.append(att_id)
        records._log(conn, log_kind, log_id, person.username,
                     f'attached {", ".join(n for n, _ in files)[:200]}')
        return [a for a in listed(conn, record_kind, owner_id) if a['id'] in added]


def fetch(person: Person, att_id: str) -> Dict:
    with connect() as conn:
        row = conn.execute('SELECT * FROM attachments WHERE id = ?', (att_id,)).fetchone()
        if row is None:
            raise records.NotFound('No such file')
        _owner_any(conn, person, row)
    return {'data': bytes(row['data']), 'mime': row['mime'], 'filename': row['filename'],
            'inline': row['mime'] in INLINE_TYPES, 'preview': row['mime'] in PREVIEW_TYPES, 'sha256': row['sha256'],
            'kind': kind(row['mime'], row['filename'])}


def _owner_any(conn, person: Person, row) -> None:
    """Visible to whoever sees the record, even one since removed."""
    rec = conn.execute(f'SELECT lab FROM {records.TABLE[row["record_kind"]]} WHERE id = ?', (row['record_id'],)).fetchone()
    if rec is None or not records.can_see(person, rec, row['record_kind']):
        raise records.NotFound('No such file')


def remove(person: Person, att_id: str) -> None:
    with connect() as conn:
        row = conn.execute('SELECT * FROM attachments WHERE id = ? AND deleted_at IS NULL', (att_id,)).fetchone()
        if row is None:
            raise records.NotFound('No such file')
        _, log_kind, log_id = _owner(conn, person, row['record_kind'], row['record_id'])
        conn.execute('UPDATE attachments SET deleted_at = CURRENT_TIMESTAMP, deleted_by = ? WHERE id = ?',
                     (person.username, att_id))
        records._log(conn, log_kind, log_id, person.username, f'removed {row["filename"]}')


# The marks a PDF is marked up with: the shapes static/js/markup.js draws, each on a page.
MARK_KINDS = ('pen', 'highlight', 'line', 'arrow', 'rect', 'ellipse', 'text')
MAX_MARKS = 2000
MAX_POINTS = 50_000
_COLOUR = re.compile(r'^#[0-9a-fA-F]{6}$')


def _marks(raw, pages: int) -> List[dict]:
    """The marks drawn on a PDF, checked: shapes with a colour, a width, their points and their page."""
    if isinstance(raw, str):
        try:
            raw = json.loads(raw)
        except ValueError:
            raise ValueError('The marks could not be read')
    if not isinstance(raw, list) or len(raw) > MAX_MARKS:
        raise ValueError(f'Marks must be a list of at most {MAX_MARKS}')
    marks, points = [], 0

    def number(v):
        try:
            n = float(v)
        except (TypeError, ValueError):
            raise ValueError('A mark has a position that is not a number')
        if n != n or abs(n) > 1e6:
            raise ValueError('A mark is off the page')
        return round(n, 1)
    for m in raw:
        if not isinstance(m, dict) or m.get('t') not in MARK_KINDS:
            raise ValueError('A mark of an unknown kind')
        pts = [number(v) for v in (m.get('p') or [])]
        points += len(pts)
        if points > MAX_POINTS or len(pts) % 2 or not pts:
            raise ValueError('A mark has too many points, or none')
        pg = m.get('pg') or 0
        if not isinstance(pg, int) or isinstance(pg, bool) or not 0 <= pg < pages:
            raise ValueError('A mark is on a page the PDF does not have')
        mark = {'t': m['t'], 'c': m.get('c') if _COLOUR.match(str(m.get('c') or '')) else '#ef4444',
                'w': min(max(number(m.get('w') or 4), 0.5), 400), 'p': pts, 'pg': pg}
        if m['t'] == 'text':
            mark['s'] = str(m.get('s') or '')[:500]
            if not mark['s'].strip():
                continue
        marks.append(mark)
    return marks


def _markable(person: Person, att_id: str, edit: bool = False):
    """The PDF to mark up, and the original it is made from."""
    with connect() as conn:
        row = conn.execute('SELECT * FROM attachments WHERE id = ?', (att_id,)).fetchone()
        if row is None or (edit and row['deleted_at']):
            raise records.NotFound('No such file')
        if edit:
            _owner(conn, person, row['record_kind'], row['record_id'])
        else:
            _owner_any(conn, person, row)
        source = row
        if row['source_id']:
            source = conn.execute('SELECT * FROM attachments WHERE id = ?', (row['source_id'],)).fetchone() or row
    if row['mime'] not in PREVIEW_TYPES:
        raise ValueError('Only PDFs can be marked up')
    return row, source


def marked(person: Person, att_id: str) -> Dict:
    """What a PDF is marked up from, its pages and its marks: what the editor opens to change them."""
    row, source = _markable(person, att_id)
    return {'id': row['id'], 'source_id': source['id'], 'mime': source['mime'],
            'marks': json.loads(row['markup']) if row['source_id'] and row['markup'] else [],
            'pages': pdfmarks.pages(bytes(source['data']))}


def page_picture(person: Person, att_id: str, index: int) -> bytes:
    """A page of the PDF a marked-up PDF is made from, as a PNG for the editor to draw on."""
    _, source = _markable(person, att_id)
    return pdfmarks.render(bytes(source['data']), index)


def mark_up(person: Person, att_id: str, marks) -> Dict:
    """
    Keep a PDF marked up: a copy of the original with the marks drawn in, a new
    file of the record. Marked up again, the earlier marked-up copy is removed.
    """
    row, source = _markable(person, att_id, edit=True)
    original = bytes(source['data'])
    marks = _marks(marks, pages=len(pdfmarks.pages(original)))
    pdf = pdfmarks.stamp(original, marks)
    if len(pdf) > MAX_BYTES:
        raise ValueError(f'The marked-up PDF would be over {MAX_BYTES // (1024 * 1024)} MB')
    stem = source['filename'].rsplit('.', 1)[0]
    name = re.sub(r'[\x00-\x1f/\\]', '_', f'{stem} (marked up).pdf')[:200]
    with connect() as conn:
        _, log_kind, log_id = _owner(conn, person, row['record_kind'], row['record_id'])
        att_id_new = secrets.token_hex(12)
        conn.execute('INSERT INTO attachments (id, record_kind, record_id, filename, mime, size, sha256, data, '
                     'caption, created_by, source_id, markup) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                     (att_id_new, row['record_kind'], row['record_id'], name, 'application/pdf', len(pdf),
                      hashlib.sha256(pdf).hexdigest(), pdf, '', person.username, source['id'], json.dumps(marks)))
        if row['source_id']:
            # The marked-up copy it replaces: removed, and kept in the database as removed files are.
            conn.execute('UPDATE attachments SET deleted_at = CURRENT_TIMESTAMP, deleted_by = ? '
                         'WHERE id = ? AND deleted_at IS NULL', (person.username, row['id']))
        records._log(conn, log_kind, log_id, person.username, f'marked up {source["filename"]}'[:200])
        return next(a for a in listed(conn, row['record_kind'], row['record_id']) if a['id'] == att_id_new)
