/* Checks sorting.js, the column-header sorting shared by Seed Bank and Lab Stocks. */
const assert = require('assert');
const path = require('path');

const { makeSortable, compareCells, sortableDate } = require(path.join(__dirname, '..', '..', 'app', 'static', 'js', 'sorting.js'));

/* --- what the ordering has to get right ------------------------------------ */

// Codes are the whole point of the request: a lab reads SB2 before SB10.
const codes = ['SB10', 'SB2', 'SB1', 'SB20', 'SB3'];
assert.deepStrictEqual([...codes].sort(compareCells), ['SB1', 'SB2', 'SB3', 'SB10', 'SB20']);

// Plain alphabetical where there are no numbers, and case does not split a column.
assert.deepStrictEqual(['pNOS', 'Cas9', 'ampR'].sort(compareCells), ['ampR', 'Cas9', 'pNOS']);

// Numbers with the units these tables actually print.
assert.deepStrictEqual(['55 °C', '9 °C', '112 °C'].sort(compareCells), ['9 °C', '55 °C', '112 °C']);
assert.deepStrictEqual(['85%', '100%', '7%'].sort(compareCells), ['7%', '85%', '100%']);
assert.deepStrictEqual(['#12', '#2', '#100'].sort(compareCells), ['#2', '#12', '#100']);

// Dates. The tables show DD-MM-YYYY, which sorts by DAY first if left alone -
// this is the case that would quietly mis-order "the latest thing added".
assert.strictEqual(sortableDate('02-11-2026'), '2026-11-02');
assert.strictEqual(sortableDate('2026-11-02'), '2026-11-02');
assert.strictEqual(sortableDate('pICH47742'), null, 'a code is not a date');
assert.deepStrictEqual(
  ['01-12-2026', '02-11-2026', '15-01-2027'].sort(compareCells),
  ['02-11-2026', '01-12-2026', '15-01-2027'],
);

/* --- the table behaviour, on a stub DOM ------------------------------------ */

const listeners = new WeakMap();
const makeCell = (text, cls) => ({
  textContent: text,
  classList: { _s: new Set(cls ? [cls] : []), add(c) { this._s.add(c); }, remove(...c) { c.forEach((x) => this._s.delete(x)); }, contains(c) { return this._s.has(c); } },
  setAttribute(k, v) { this[k] = v; },
  removeAttribute(k) { delete this[k]; },
  addEventListener(name, fn) { (listeners.get(this) || listeners.set(this, {}).get(this))[name] = fn; },
});
const makeRow = (cells) => ({ cells: cells.map((c) => makeCell(c)) });

function table(head, rows) {
  const headCells = head.map((h, i) => makeCell(h, i === 0 ? 'pick' : null));
  const body = {
    _rows: rows.map(makeRow),
    get rows() { return this._rows; },
    appendChild(r) { this._rows = this._rows.filter((x) => x !== r).concat([r]); },
  };
  return { tHead: { rows: [{ cells: headCells }] }, tBodies: [body], _head: headCells, _body: body };
}

const click = (t, i) => listeners.get(t._head[i]).click();
const column = (t, i) => t._body.rows.map((r) => r.cells[i].textContent);

const t = table(['', 'Code', 'Sown', ''], [
  ['', 'SB10', '01-12-2026', 'x'],
  ['', 'SB2', '', 'x'],
  ['', 'SB1', '02-11-2026', 'x'],
]);
makeSortable(t);

// The tick column and an unheaded button column are not made sortable: there is
// nothing to order them by, and looking clickable would promise what will not happen.
assert.ok(!t._head[0].classList.contains('sortable'), 'the pick column stays alone');
assert.ok(!t._head[3].classList.contains('sortable'), 'an unheaded column stays alone');
assert.ok(t._head[1].classList.contains('sortable'));

click(t, 1);
assert.deepStrictEqual(column(t, 1), ['SB1', 'SB2', 'SB10'], 'natural order, not SB1 SB10 SB2');
assert.strictEqual(t._head[1]['aria-sort'], 'ascending');

click(t, 1);
assert.deepStrictEqual(column(t, 1), ['SB10', 'SB2', 'SB1'], 'clicking again reverses');
assert.strictEqual(t._head[1]['aria-sort'], 'descending');

// Blanks last BOTH ways round: reversing a column must not float the empties up.
click(t, 2);
assert.deepStrictEqual(column(t, 2), ['02-11-2026', '01-12-2026', ''], 'oldest first, blank last');
click(t, 2);
assert.deepStrictEqual(column(t, 2), ['01-12-2026', '02-11-2026', ''], 'newest first, blank STILL last');

// Sorting a second column clears the arrow from the first.
assert.ok(!t._head[1].classList.contains('sorted-up') && !t._head[1].classList.contains('sorted-down'),
  'only the column actually sorted shows an arrow');

console.log('sorting.js: ok');

/* A column that brought its own sort control keeps it: two arrows in one
   header would be two promises, and Lab Stocks sorts Place by map, room and
   freezer, which is a better order than its text. */
const own = table(['', 'Code', 'Place'], [['', 'B1', 'Tower 3'], ['', 'A2', 'Tower 1']]);
own._head[2].querySelector = (sel) => (sel === '.th-sort' ? {} : null);
makeSortable(own);
assert.ok(own._head[1].classList.contains('sortable'), 'an ordinary column is still sortable');
assert.ok(!own._head[2].classList.contains('sortable'), 'the column with its own control is left alone');

console.log('sorting.js: own-control column respected');
