/* Sorting a listing by its column headers.
 *
 * Shared, identical, between Seed Bank and Lab Stocks, the way dymo.js is: one
 * behaviour, two tools, no room for them to drift apart.
 *
 * Click a header to order the rows by that column; click again to reverse. The
 * rows are reordered in the table already on screen, so nothing is re-fetched
 * and the ticks people have put in the first column stay where they are.
 *
 * Ordering is the browser's own natural compare (`numeric: true`), which is
 * what makes a column of codes read the way a person expects: SB1, SB2, SB10,
 * not SB1, SB10, SB2. It carries numbers with units too - 9 °C before 55 °C,
 * 85% before 100% - because it compares the digit runs as numbers.
 *
 * The one thing it cannot do is a date. These tables show dates as DD-MM-YYYY,
 * which orders by day before year and would put 02-11-2026 after 01-12-2026,
 * so a date is turned back into YYYY-MM-DD before comparing.
 *
 * Blank cells sort last whichever way round the column is. A column of empties
 * at the top is never what the person clicking for it wanted.
 */

/** A date shown as DD-MM-YYYY, back to a form that orders; null if it is not one. */
const sortableDate = (s) => {
  const eu = /^(\d\d)-(\d\d)-(\d{4})$/.exec(s);
  if (eu) return `${eu[3]}-${eu[2]}-${eu[1]}`;
  return /^\d{4}-\d\d-\d\d/.test(s) ? s.slice(0, 10) : null;
};

const cellText = (row, index) => (row.cells[index]?.textContent || '').trim();

function compareCells(a, b) {
  const da = sortableDate(a);
  const db = sortableDate(b);
  if (da && db) return da < db ? -1 : da > db ? 1 : 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * Make every headed column of `table` sortable. Columns with no heading (the
 * tick box, a row of buttons) are left alone: there is nothing to order them by.
 */
function makeSortable(table) {
  const headRow = table.tHead && table.tHead.rows[0];
  const body = table.tBodies[0];
  if (!headRow || !body) return table;
  let sorted = { index: -1, dir: 1 };

  [...headRow.cells].forEach((th, index) => {
    // A column that brought its own sort control keeps it: Lab Stocks sorts
    // Place by map, then room, then freezer, which is a better order than its
    // text, and two arrows in one header would be two promises.
    if (th.classList.contains('pick') || !th.textContent.trim()) return;
    if (th.querySelector && th.querySelector('.th-sort')) return;
    th.classList.add('sortable');
    th.tabIndex = 0;
    th.setAttribute('role', 'button');
    th.title = `Sort by ${th.textContent.trim()}`;

    const sort = () => {
      const dir = sorted.index === index && sorted.dir === 1 ? -1 : 1;
      const rows = [...body.rows];
      rows.sort((ra, rb) => {
        const a = cellText(ra, index);
        const b = cellText(rb, index);
        // Blanks last in BOTH directions, so reversing does not bring a block
        // of empty cells to the top.
        if (!a !== !b) return a ? -1 : 1;
        if (!a) return 0;
        return dir * compareCells(a, b);
      });
      for (const row of rows) body.appendChild(row);
      sorted = { index, dir };
      for (const other of headRow.cells) {
        other.classList.remove('sorted-up', 'sorted-down');
        other.removeAttribute('aria-sort');
      }
      th.classList.add(dir === 1 ? 'sorted-up' : 'sorted-down');
      th.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending');
    };

    th.addEventListener('click', sort);
    th.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sort(); }
    });
  });
  return table;
}

if (typeof module !== 'undefined') module.exports = { makeSortable, compareCells, sortableDate };
