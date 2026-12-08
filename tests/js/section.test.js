/* The page opens on the section this tab was last in: route() from stocks.js, run against a stand-in tab. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'static', 'js', 'stocks.js'), 'utf8').split('\r\n').join('\n');
const consts = src.match(/^const PLURAL = .*$/m)[0] + '\n' + src.match(/^const SINGULAR = .*$/m)[0];
const route = src.match(/\n {2}route\(\) \{\n[\s\S]*?\n {2}\},\n/)[0].trim().replace(/,$/, '');

function tab(hash, stored = {}) {
  const store = { ...stored };
  const shown = [];
  const env = {
    location: { hash: hash ? `#${hash}` : '' },
    sessionStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    history: { state: null, replaceState(state, title, url) { env.location.hash = url; } },
    document: { querySelectorAll: () => [] },
  };
  const page = new Function('location', 'sessionStorage', 'history', 'document',
    `${consts}\nreturn { ${route},
      showRecord(kind, code) { this.shown.push('record ' + kind + ' ' + code); },
      showOrders() { this.shown.push('orders'); },
      showList(kind) { this.shown.push('list ' + kind); }, shown: [] };`)(
    env.location, env.sessionStorage, env.history, env.document);
  page.shown = shown;
  page.route();
  return { shown, store, hash: env.location.hash };
}

// A first visit: glycerol stocks, as before.
assert.deepStrictEqual(tab('').shown, ['list glycerol']);

// Working in primers, then away and back with no section in the address: primers again.
const primers = tab('primers');
assert.strictEqual(primers.store['stocks.section'], 'primers');
const back = tab('', primers.store);
assert.deepStrictEqual(back.shown, ['list primer']);
assert.strictEqual(back.hash, '#primers', 'the address says where it is, so the tab is highlighted and Back works');

// A record counts as its section; orders are a section too.
assert.strictEqual(tab('antibody=XX-A0003').store['stocks.section'], 'antibodies');
assert.deepStrictEqual(tab('', tab('orders').store).shown, ['orders']);

// An address that names a section wins over the remembered one; nonsense kept is ignored.
assert.deepStrictEqual(tab('chemicals', { 'stocks.section': 'primers' }).shown, ['list chemical']);
assert.deepStrictEqual(tab('', { 'stocks.section': 'nonsense' }).shown, ['list glycerol']);

console.log('section.test.js: ok');
