'use strict';
/*
 * The Lab Stocks page: glycerol stocks, primers, chemicals and antibodies, a list
 * of each and a page for each record. Addresses: #glycerol, #primers, #chemicals,
 * #antibodies, #glycerol=GL-G-0001, #primer=GL-O-0001, #chemical=GL-C-0001,
 * #antibody=GL-A-0001; and the order list, #orders.
 */

const ST = window.ST;
const url = (path) => `${ST.base}${path}`;
/** One of Trellis Tools' small icons (static/trellis/glyphs/), in place of an emoji. */
const glyph = (name) => el('img', { class: 'tt-glyph', src: url(`/static/trellis/glyphs/${name}.svg`), alt: '' });

/* --- helpers (as in the Seed Bank) ----------------------------------------------- */

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'style') node.setAttribute('style', value);
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (key in node && typeof value !== 'string') node[key] = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function put(node, ...children) {
  node.replaceChildren(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false)
    .map((c) => (c instanceof Node ? c : document.createTextNode(String(c)))));
  return node;
}

async function api(method, path, body, form) {
  const res = await fetch(url(`/api${path}`), {
    method, credentials: 'same-origin',
    headers: form || body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: form || (body === undefined ? undefined : JSON.stringify(body)),
  });
  let data = {};
  try { data = await res.json(); } catch (e) { /* not JSON */ }
  if (!res.ok) {
    const err = new Error(data.error || (res.status === 413 ? 'Too large to send at once' : `${res.status} ${res.statusText}`));
    err.status = res.status;
    throw err;
  }
  return data;
}

/**
 * Copy text to the clipboard; resolves true when it was copied. Browsers give
 * pages the clipboard API only over https (or on localhost), so elsewhere, a
 * suite reached over plain http say, it copies a selected text field with the
 * copy command instead, which still works while handling a click.
 */
async function copyText(text) {
  if (window.isSecureContext && navigator.clipboard) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* refused: try the other way */ }
  }
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);
  field.select();
  let copied = false;
  try { copied = document.execCommand('copy'); } catch (e) { copied = false; }
  field.remove();
  return copied;
}

function toast(message, kind = 'info', ms = 3500) {
  const box = el('div', { class: `toast toast-${kind}` }, message);
  document.getElementById('toasts').append(box);
  setTimeout(() => box.remove(), ms);
}

function modal({ title, build, buttons = [{ label: 'Close', kind: 'secondary' }], wide = false, onClose }) {
  const body = el('div', { class: 'modal-body' });
  const backdrop = el('div', { class: 'modal-backdrop' });
  let closed = false;
  const close = () => { if (closed) return; closed = true; backdrop.remove(); onClose?.(); };
  const foot = el('div', { class: 'modal-foot' }, buttons.map((b) => el('button', {
    class: `btn ${b.kind === 'secondary' ? 'btn-secondary' : b.kind === 'danger' ? 'btn-danger' : 'btn-primary'}`,
    type: 'button',
    onclick: async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      try {
        const keep = await b.onClick?.({ close, body });
        if (keep !== false) close();
      } catch (err) {
        toast(err.message, 'error', 6000);
      } finally {
        btn.disabled = false;
      }
    },
  }, b.label)));
  backdrop.append(el('div', { class: `modal ${wide ? 'modal-wide' : ''}`, role: 'dialog' },
    el('div', { class: 'modal-head' }, el('span', { class: 'modal-title', text: title }),
      el('button', { class: 'icon-btn', title: 'Close', onclick: close }, glyph('close'))),
    body, foot));
  backdrop.addEventListener('mousedown', (e) => { if (e.target === backdrop) close(); });
  document.body.append(backdrop);
  build?.(body, close);
  return { close, body };
}

/**
 * A dialog with a form. fields: [{name, label, type, value, options, placeholder, hint}].
 * submit(values) runs on the main button; returning false keeps the dialog open.
 */
function formModal({ title, intro, fields, submit, label = 'Save', wide = false }) {
  const inputs = {};
  modal({
    title, wide,
    build: (body) => {
      if (intro) body.append(el('p', { class: 'hint' }, intro));
      for (const f of fields) {
        let input;
        if (f.type === 'select') {
          input = el('select', {}, f.options.map((o) => {
            const [value, text] = Array.isArray(o) ? o : [o, o || '—'];
            return el('option', { value, selected: String(f.value ?? '') === String(value) }, text);
          }));
        } else if (f.type === 'textarea') {
          input = el('textarea', { rows: 3, placeholder: f.placeholder || '' });
          input.value = f.value ?? '';
        } else if (f.type === 'checkbox') {
          input = el('input', { type: 'checkbox', checked: !!f.value });
        } else if (f.type === 'custom') {
          const made = f.build();
          inputs[f.name] = { custom: made.get };
          body.append(el('div', { class: 'field' }, el('span', { class: 'field-label' }, f.label), made.node,
            f.hint ? el('span', { class: 'hint' }, f.hint) : null));
          continue;
        } else {
          input = el('input', { type: f.type || 'text', placeholder: f.placeholder || '', list: f.list || null });
          input.value = f.value ?? '';
          if (f.min !== undefined) input.min = f.min;
          if (f.max !== undefined) input.max = f.max;
          if (f.step !== undefined) input.step = f.step;
        }
        inputs[f.name] = input;
        body.append(el('label', { class: `field ${f.type === 'checkbox' ? 'field-check' : ''}` },
          el('span', { class: 'field-label' }, f.label), input, f.hint ? el('span', { class: 'hint' }, f.hint) : null));
      }
      setTimeout(() => body.querySelector('input, select, textarea')?.focus(), 0);
    },
    buttons: [{ label: 'Cancel', kind: 'secondary' }, {
      label,
      onClick: async () => {
        const values = {};
        for (const [k, input] of Object.entries(inputs)) {
          if (input.custom) Object.assign(values, input.custom());
          else values[k] = input.type === 'checkbox' ? input.checked : input.value.trim();
        }
        return submit(values);
      },
    }],
  });
}

/** Search-as-you-type list in a dialog; resolves with the item chosen, or null. */
function picker({ title, placeholder, search, describe, skip }) {
  return new Promise((resolve) => {
    let chosen = null;
    modal({
      title,
      onClose: () => resolve(chosen),
      build: (body, close) => {
        const input = el('input', { type: 'search', class: 'picker-input', placeholder });
        const list = el('ul', { class: 'picker-list' });
        let ticket = 0;
        const run = async () => {
          const mine = ++ticket;
          let items = [];
          try { items = await search(input.value.trim()); } catch (err) { toast(err.message, 'error'); }
          if (mine !== ticket) return;
          put(list, items.length ? items.map((item) => el('li', {
            class: 'picker-item', tabindex: '0',
            onclick: () => { chosen = item; close(); },
            onkeydown: (e) => { if (e.key === 'Enter') { chosen = item; close(); } },
          }, describe(item))) : el('li', { class: 'hint' }, 'Nothing found'));
        };
        input.addEventListener('input', run);
        body.append(input, list);
        setTimeout(() => input.focus(), 0);
        run();
      },
      // skip: a way on without choosing, e.g. { label: 'Without a plasmid', value: { none: true } }.
      buttons: [...(skip ? [{ label: skip.label, kind: 'secondary', onClick: () => { chosen = skip.value; } }] : []),
        { label: 'Cancel', kind: 'secondary' }],
    });
  });
}

function localTime(stamp) {
  if (!stamp) return '';
  const d = new Date(String(stamp).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(stamp) ? '' : 'Z'));
  if (Number.isNaN(d.getTime())) return String(stamp).slice(0, 16);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** A stored date (2026-10-30) as the lab writes it: 30-10-2026. Anything else as it is. */
const euDate = (iso) => (/^\d{4}-\d\d-\d\d$/.test(String(iso || '')) ? String(iso).split('-').reverse().join('-') : (iso || ''));



const today = () => new Date().toISOString().slice(0, 10);
const ICON = { glycerol: 'stocks', primer: 'primer', chemical: 'protocol', antibody: 'antibody', material: 'leaf' };   // glyphs
const NAME = { glycerol: 'glycerol stock', primer: 'primer', chemical: 'chemical', antibody: 'antibody', material: 'plant material' };
const NAMES = { glycerol: 'glycerol stocks', primer: 'primers', chemical: 'chemicals', antibody: 'antibodies', material: 'plant material' };
const PLURAL = { glycerol: 'glycerol', primer: 'primers', chemical: 'chemicals', antibody: 'antibodies', material: 'material' };
const SINGULAR = { glycerol: 'glycerol', primers: 'primer', chemicals: 'chemical', antibodies: 'antibody', material: 'material' };
const TITLE = { glycerol: 'Glycerol stocks', primer: 'Primers', chemical: 'Chemicals', antibody: 'Antibodies', material: 'Plant material' };
const SDS = 'SDS';
const FILE_ICONS = { pdf: 'pdf', word: 'doc', powerpoint: 'slides', excel: 'sheet', archive: 'archive', sequence: 'line', text: 'text', image: 'image', file: 'attach' };
const fileUrl = (id, download = false) => url(`/api/attachments/${encodeURIComponent(id)}${download ? '?download' : ''}`);
// Office and text files open in the browser (an office file as a PDF); the original still downloads.
const viewUrl = (id) => url(`/api/attachments/${encodeURIComponent(id)}?view`);
// For the PDF mark-up editor (markup.js, as in the lab notebook).
const attachmentUrl = fileUrl;
const newId = () => Math.random().toString(16).slice(2, 14);
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(`st:${key}`)) ?? fallback; } catch (e) { return fallback; } },
  set(key, value) { try { localStorage.setItem(`st:${key}`, JSON.stringify(value)); } catch (e) { /* private window */ } },
};
const sizeLabel = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} kB`);
const editorOpen = (id) => `${ST.editor}/editor?open=${encodeURIComponent(id)}`;
const COMPLEMENT = { A: 'T', T: 'A', G: 'C', C: 'G', R: 'Y', Y: 'R', S: 'S', W: 'W', K: 'M', M: 'K', B: 'V', V: 'B', D: 'H', H: 'D', N: 'N' };
const revcomp = (s) => [...s].reverse().map((c) => COMPLEMENT[c] || c).join('');
const HOSTS = ['DH5α', 'DH10B', 'TOP10', 'DB3.1', 'ccdB Survival 2', 'BL21(DE3)', 'Agrobacterium GV3101', 'Agrobacterium AGL1', 'Agrobacterium C58C1'];

const App = {
  selected: new Set(),

  async init() {
    try {
      this.meta = await api('GET', '/me');
      this.labPicker(this.meta.lab.labs);
      await this.loadLab();
      await this.loadPlaces();
      this.showWaiting(this.meta.orders.waiting);
    } catch (err) {
      put(document.getElementById('main'), el('p', { class: 'empty' }, err.message));
      return;
    }
    document.body.append(el('datalist', { id: 'hosts' }, HOSTS.map((h) => el('option', { value: h }))));
    const g = this.meta.glycerol;
    for (const [id, list] of [['permits', g.permits], ['plant-markers', g.plant_markers], ['yeast-markers', g.yeast_markers],
      ['mods-5', this.meta.mods['5']], ['mods-3', this.meta.mods['3']]]) {
      document.body.append(el('datalist', { id }, list.map((v) => el('option', { value: v }))));
    }
    window.addEventListener('hashchange', () => this.route());
    this.route();
  },

  /**
   * Someone in several labs chooses which one new records go to (their first,
   * until they choose; remembered on this computer). They see all their labs' records.
   */
  chosenLab: null,
  labPicker(labs) {
    if (!labs || labs.length < 2) return;
    let kept = null;
    try { kept = localStorage.getItem('labChoice'); } catch (e) { /* private window */ }
    this.chosenLab = labs.includes(kept) ? kept : labs[0];
    const picker = el('select', { class: 'lab-picker', title: 'New records go to this lab; you see the records of all your labs',
      'aria-label': 'Lab for new records', onchange: async (e) => {
        this.chosenLab = e.target.value;
        try { localStorage.setItem('labChoice', this.chosenLab); } catch (e) { /* private window */ }
        await this.loadLab();
        this.route();
      } }, labs.map((l) => el('option', { value: l, selected: l === this.chosenLab }, l)));
    document.querySelector('.topbar-user')?.before(el('label', { class: 'lab-pick' }, 'New in ', picker));
  },

  /** The chosen lab's code, for the line above the lists. */
  async loadLab() {
    if (this.chosenLab) this.meta.lab = await api('GET', `/lab?lab=${encodeURIComponent(this.chosenLab)}`);
  },

  route() {
    // The page with no section asked for opens the one this tab was last in (primers, say), not glycerol
    // stocks every time. sessionStorage is the tab's own, kept while the suite's other pages are visited.
    const known = (s) => Boolean(SINGULAR[s]) || s === 'orders';
    let hash = location.hash.slice(1);
    if (!hash) {
      let kept = null;
      try { kept = sessionStorage.getItem('stocks.section'); } catch (e) { /* private window */ }
      if (known(kept)) { history.replaceState(history.state, '', `#${kept}`); hash = kept; }
    }
    hash = hash || 'glycerol';
    const record = hash.match(/^(glycerol|primer|chemical|antibody|material)=(.+)$/);
    const section = record ? PLURAL[record[1]] : hash;
    if (known(section)) { try { sessionStorage.setItem('stocks.section', section); } catch (e) { /* not kept */ } }
    for (const tab of document.querySelectorAll('.view-tab')) {
      tab.classList.toggle('active', tab.dataset.view === (record ? PLURAL[record[1]] : hash));
    }
    if (record) this.showRecord(record[1], decodeURIComponent(record[2]));
    else if (hash === 'orders') this.showOrders();
    else this.showList(SINGULAR[hash] || 'glycerol');
  },

  /* lists -------------------------------------------------------------------------- */

  labCodeLine() {
    const lab = this.meta.lab;
    return el('p', { class: 'lab-code-line' },
      'Codes in ', el('b', {}, lab.lab.startsWith('user:') ? 'your own stocks' : lab.lab), ' start with ',
      el('span', { class: 'code-badge' }, `${lab.code}-`), ` (${lab.code}-G glycerol stocks, ${lab.code}-O primers, ${lab.code}-C chemicals, ${lab.code}-A antibodies, ${lab.code}-M plant material)`,
      lab.can_change ? el('button', { class: 'btn btn-secondary btn-sm', style: 'margin-left:.6rem', onclick: () => formModal({
        title: 'Choose the lab code',
        intro: 'Every code your lab makes starts with it. Keep it the same as in the Seed Bank. It can be chosen until the lab\'s first stock; after that it is fixed, as codes on labels never change.',
        fields: [{ name: 'code', label: 'Lab code', value: lab.code }],
        submit: async (v) => { this.meta.lab = await api('PUT', '/lab', { ...v, lab: lab.lab }); this.route(); },
      }) }, 'Change…') : null);
  },

  // The lab's chair group: the labs that see each other's stocks. An administrator chooses it, on the suite's dashboard.
  chairLine() {
    const line = el('p', { class: 'lab-code-line chair-line' });
    const lab = this.meta.lab.lab;
    (async () => {
      let c;
      try { c = await api('GET', `/chair?lab=${encodeURIComponent(lab)}`); } catch (e) { return; }
      this.chair = c.group;
      if (c.group) {
        const others = c.group.labs.filter((l) => l.toLowerCase() !== lab.toLowerCase());
        put(line, 'Chair group ', el('b', {}, c.group.name),
          others.length ? `: sees the stocks of ${others.join(', ')}, and they see this lab's` : ': no other lab in it yet');
      }
      if (this.onChair) this.onChair();
    })();
    return line;
  },

  /** Does this person share the chosen lab's stocks (its lead or lab admin; being an administrator is no part of it)? */
  canShareLab() {
    const lab = this.meta.lab.lab;
    if (lab.startsWith('user:')) return false;              // own stocks, no lab to share with
    return (this.meta.person.labs || []).some((m) => m.lab && m.lab.toLowerCase() === lab.toLowerCase()
      && (m.role === 'lab_lead' || m.lab_admin));
  },

  // Sharing the lab's stocks with another lab or its chair group, for its lead or lab admin.
  shareLine() {
    if (!this.canShareLab()) return null;
    const lab = this.meta.lab.lab;
    const line = el('p', { class: 'lab-code-line share-line' });
    const draw = async () => {
      let s;
      try { s = await api('GET', `/shares?lab=${encodeURIComponent(lab)}`); } catch (e) { return; }
      const n = s.shares.length;
      const chairOn = s.chair_sharing && s.chair_sharing.on;
      put(line,
        chairOn
          ? `Your chair group shares all its stocks${s.chair_sharing.can_edit ? ', to change' : ''}. `
          : (n ? `Sharing ${n} ${n === 1 ? 'list' : 'lists'} with other labs. ` : 'The lab\'s stocks are its own. '),
        el('button', { class: 'btn btn-secondary btn-sm', onclick: () => this.manageShares(lab, draw) },
          glyph('link'), ' Share stocks…'));
    };
    draw();
    return line;
  },

  /** The dialog for sharing a lab's lists, removing shares, and (for its lab admin) the chair-group-wide switch. */
  async manageShares(lab, after) {
    let s;
    try { s = await api('GET', `/shares?lab=${encodeURIComponent(lab)}`); } catch (e) { toast(e.message, 'error'); return; }
    const kindName = { glycerol: 'Glycerol stocks', primer: 'Primers', chemical: 'Chemicals',
      antibody: 'Antibodies', material: 'Plant material', all: 'Everything' };
    const targetName = (sh) => (sh.target_kind === 'chair' ? `your chair group${s.group ? ` (${s.group.name})` : ''}`
      : sh.target_kind === 'group' ? `the chair group ${sh.target_name || sh.target}` : sh.target);

    modal({
      title: `Share ${lab}'s stocks`, wide: true,
      build: (body, close) => {
        const list = el('div', { class: 'share-list' });
        const paint = () => {
          put(list, s.shares.length ? s.shares.map((sh) => el('div', { class: 'share-row' },
            el('span', {}, el('b', {}, kindName[sh.kind] || sh.kind), ' → ', targetName(sh),
              el('span', { class: `lab-tag ${sh.can_edit ? 'lab-tag-edit' : ''}`, style: 'margin-left:.5rem' },
                sh.can_edit ? 'to change' : 'to see')),
            el('button', { class: 'btn btn-secondary btn-sm', onclick: async (e) => {
              e.currentTarget.disabled = true;
              try { s = await api('DELETE', `/shares/${sh.id}?lab=${encodeURIComponent(lab)}`); } catch (err) { toast(err.message, 'error'); return; }
              paint(); after?.();
            } }, 'Stop'))) : el('p', { class: 'hint' }, 'Nothing shared yet.'));
        };
        paint();

        // Whom to share with: a lab, or the chair group.
        const groups = s.other_groups || [];
        const targetKind = el('select', {}, el('option', { value: 'lab' }, 'another lab'),
          s.group ? el('option', { value: 'chair' }, `your chair group (${s.group.name})`) : null,
          groups.length ? el('option', { value: 'group' }, 'another chair group') : null);
        const labSel = el('select', {}, (s.other_labs || []).map((l) => el('option', { value: l }, l)));
        const labField = el('label', { class: 'field' }, el('span', { class: 'field-label' }, 'Lab'), labSel);
        const groupSel = el('select', {}, groups.map((g) => el('option', { value: g.id },
          `${g.name} (${g.labs.length ? g.labs.join(', ') : 'no labs yet'})`)));
        const groupField = el('label', { class: 'field', hidden: true }, el('span', { class: 'field-label' }, 'Chair group'), groupSel);
        targetKind.addEventListener('change', () => {
          labField.hidden = targetKind.value !== 'lab';
          groupField.hidden = targetKind.value !== 'group';
        });
        const kindSel = el('select', {}, el('option', { value: 'all' }, 'Everything'),
          s.kinds.map((k) => el('option', { value: k }, kindName[k])));
        const editSel = el('select', {}, el('option', { value: '' }, 'to see only'), el('option', { value: '1' }, 'to see and change'));

        body.append(
          el('p', { class: 'hint' }, 'Share a list — or everything — so another lab, or your whole chair group, can see it, or change it too. A shared stock still belongs to this lab; every change is kept in its history.'),
          el('h3', {}, 'Shared now'), list,
          el('h3', {}, 'Share a list'),
          el('div', { class: 'share-form' },
            el('label', { class: 'field' }, el('span', { class: 'field-label' }, 'List'), kindSel),
            el('label', { class: 'field' }, el('span', { class: 'field-label' }, 'With'), targetKind),
            labField, groupField,
            el('label', { class: 'field' }, el('span', { class: 'field-label' }, 'They may'), editSel),
            el('button', { class: 'btn btn-primary', onclick: async (e) => {
              e.currentTarget.disabled = true;
              try {
                s = await api('POST', '/shares', { lab, kind: kindSel.value, target_kind: targetKind.value,
                  target: targetKind.value === 'lab' ? labSel.value : targetKind.value === 'group' ? groupSel.value : '',
                  can_edit: !!editSel.value });
              } catch (err) { toast(err.message, 'error'); e.currentTarget.disabled = false; return; }
              paint(); after?.();
              e.currentTarget.disabled = false;
              toast('Shared');
            } }, 'Share')),

          // The whole chair group sharing everything: a lab admin of one of its labs.
          s.group && s.can_set_chair ? el('div', { class: 'chair-share' },
            el('h3', {}, `Share everything across ${s.group.name}`),
            el('p', { class: 'hint' }, 'Every lab of the chair group sees each other\'s stocks. As a lab admin in the group you can let them change each other\'s too: agree it with the other labs first.'),
            (() => {
              const on = s.chair_sharing.on;
              const canEdit = s.chair_sharing.can_edit;
              const row = el('div', { class: 'share-form' });
              const mode = el('select', {}, el('option', { value: 'off', selected: !on }, 'off (seen only within the group, if grouped)'),
                el('option', { value: 'see', selected: on && !canEdit }, 'on — labs see each other\'s'),
                el('option', { value: 'edit', selected: on && canEdit }, 'on — labs change each other\'s'));
              return put(row, el('label', { class: 'field' }, el('span', { class: 'field-label' }, 'Chair group sharing'), mode),
                el('button', { class: 'btn btn-primary', onclick: async (e) => {
                  e.currentTarget.disabled = true;
                  try {
                    s = await api('PUT', '/shares/chair', { lab, on: mode.value !== 'off', can_edit: mode.value === 'edit' });
                  } catch (err) { toast(err.message, 'error'); e.currentTarget.disabled = false; return; }
                  after?.();
                  e.currentTarget.disabled = false;
                  toast('Saved');
                } }, 'Apply'));
            })()) : null);
      },
      buttons: [{ label: 'Done', kind: 'secondary' }],
      onClose: () => after?.(),
    });
  },

  // The copy in eLabJournal's inventory: how far it is, and for the lab admin, connecting it.
  elabLine() {
    const line = el('p', { class: 'lab-code-line elab-line' });
    const lab = this.meta.lab.lab;
    const draw = async () => {
      let s;
      try { s = await api('GET', `/elab?lab=${encodeURIComponent(lab)}`); } catch (e) { return; }
      const settings = s.can_set && s.source !== 'settings' ? el('button', { class: 'btn btn-secondary btn-sm', style: 'margin-left:.6rem',
        onclick: () => this.connectElab(s, draw) }, s.connected ? 'eLab settings…' : [glyph('link'), ' Connect to eLabJournal…']) : null;
      if (!s.connected) {
        if (settings) put(line, 'Keep the lab\'s glycerol stocks and seed lots in eLabJournal\'s inventory too:', settings);
        else put(line);
        return;
      }
      const failed = s.failed.length;
      put(line,
        'Copied to ', el('a', { href: s.url, target: '_blank', rel: 'noopener' }, 'eLabJournal'), ': ',
        `${s.synced} sent`, s.waiting ? `, ${s.waiting} waiting` : '',
        s.held ? el('span', { title: 'Archived in eLab (by someone there): no longer sent, and not made again' }, `, ${s.held} archived in eLab`) : '',
        failed ? el('a', { href: '#', class: 'elab-failed', onclick: (e) => {
          e.preventDefault();
          modal({ title: 'Not copied to eLabJournal', build: (body, close) => body.append(el('ul', {},
            ...s.failed.map((f) => el('li', {}, f.kind === 'seed' ? el('b', {}, f.code)
              : el('a', { href: `#${f.kind}=${f.code}`, onclick: close }, f.code), ` ${f.error}`)))) });
        } }, `, ${failed} failed`) : '',
        s.last_error ? el('span', { class: 'elab-failed' }, ` — ${s.last_error}`) : '',
        s.can_set ? el('button', { class: 'btn btn-secondary btn-sm', style: 'margin-left:.6rem', onclick: async () => {
          try { await api('POST', '/elab/sync', { lab }); } catch (e) { toast(e.message, 'error', 6000); return; }
          toast('Sending to eLabJournal');
          setTimeout(draw, 8000);
        } }, 'Send now') : null,
        s.can_set ? el('button', { class: 'btn btn-secondary btn-sm', style: 'margin-left:.4rem',
          title: 'Take what was changed in eLab since it was last sent: fields, places in storage, names of those brought over. Where both were changed, eLab is right.',
          onclick: async (e) => {
            const button = e.currentTarget;
            button.disabled = true;
            try {
              const res = await api('POST', '/elab/pull', { lab });
              toast(res.changed ? `Took eLab's changes to ${res.changed} of ${res.looked} linked, as eLab has them` : `Nothing changed in eLab (${res.looked} linked)`, 'success', 6000);
              draw();
              this.route();
            } catch (err) { toast(err.message, 'error', 6000); } finally { button.disabled = false; }
          } }, '⇧ Update from eLab') : null,
        s.can_set ? el('button', { class: 'btn btn-secondary btn-sm', style: 'margin-left:.4rem', title: 'Bring over what eLab already has: glycerol stocks, plant material, and seed samples to the Seed Bank',
          onclick: () => this.importElab(s, draw) }, '⇩ Bring over from eLab…') : null,
        settings);
    };
    draw();
    return line;
  },

  // Connecting the lab to eLabJournal, step by step: make a token there, paste it, choose what is copied.
  connectElab(current, done) {
    const lab = current.lab;
    const address = el('input', { type: 'url', value: current.url || current.default_url });
    const token = el('input', { type: 'password', autocomplete: 'off', spellcheck: 'false',
      placeholder: current.connected ? 'Leave empty to keep the token in use' : 'Paste the token here' });
    let found = { sample_types: [], fields: {} };
    const { body, close } = modal({ title: 'Connect to eLabJournal', wide: true, buttons: [], onClose: done });
    const steps = el('div', { class: 'elab-steps' });
    const step = (n, title, ...content) => put(steps,
      el('p', { class: 'elab-step-count' }, `Step ${n} of 3`), el('h3', {}, title), ...content);
    const nav = (...buttons) => el('div', { class: 'elab-nav' }, ...buttons);
    const button = (label, onclick, kind = 'primary') => el('button', { class: `btn btn-${kind}`, type: 'button', onclick: async (ev) => {
      const b = ev.currentTarget;
      b.disabled = true;
      try { await onclick(); } catch (e) { toast(e.message, 'error', 7000); } finally { b.disabled = false; }
    } }, label);
    const where = lab.startsWith('user:') ? 'your own stocks' : `the stocks of ${lab}`;

    const one = () => step(1, 'Make a token in eLab',
      el('p', {}, `Lab Stocks adds the glycerol stocks and seed lots of ${where.replace(/^the stocks of /, '')} to eLab with a token, which you make there once.`),
      el('label', { class: 'field' }, el('span', {}, 'eLab address'), address),
      el('ol', { class: 'elab-howto' },
        el('li', {}, button([glyph('external'), ' Open eLabJournal'], () => window.open(address.value.trim() || current.default_url, '_blank', 'noopener'), 'secondary'),
          ' and sign in, in the eLab ', el('b', {}, 'group whose inventory should hold the stocks'), ' (a token works in the group it was made in).'),
        el('li', {}, 'Open ', el('b', {}, 'Apps & Connections'), ' (in your account menu at the top right).'),
        el('li', {}, 'On the ', el('b', {}, 'eLab Mobile App'), ' card, click ', el('b', {}, 'Manage Authentication'),
          '. (The one on the eLabSync card works as well.)'),
        el('li', {}, 'Make a new token, named for example ', el('code', {}, 'Lab Stocks'), ', and copy it. It may be shown only once.')),
      el('p', { class: 'hint' }, 'The token adds and changes samples in eLab as you. You can take it back there at any time, under Manage Authentication.'),
      nav(current.connected ? button('Stop copying…', disconnect, 'danger') : null, el('span', { style: 'flex:1' }),
        button('Cancel', close, 'secondary'), button(['I have the token ', glyph('arrow-right')], two)));

    const two = () => step(2, 'Paste the token',
      el('label', { class: 'field' }, el('span', {}, 'Token'), token),
      el('p', { class: 'hint' }, 'It is tried at once, and kept only in Lab Stocks (and its backups).'),
      nav(button([glyph('arrow-left'), ' Back'], one, 'secondary'), el('span', { style: 'flex:1' }), button(['Check the token ', glyph('arrow-right')], async () => {
        found = await api('POST', '/elab/check', { lab, url: address.value, token: token.value });
        toast('eLab accepted the token', 'success');
        three();
      })));

    const three = () => {
      const types = found.sample_types;
      const has = (name) => types.find((t) => t.toLowerCase() === name.toLowerCase());
      const rows = current.all_kinds.map(([kind, standard, title]) => {
        // A kind may be kept in several of eLab's sample types, named one after another; the first is
        // where new samples are made, the rest are only read.
        const named = String((current.sample_types && current.sample_types[kind]) || standard)
          .split(',').map((n) => n.trim()).filter(Boolean);
        const chosen = has(named[0] || standard) || '';
        const alsoNow = new Set(named.slice(1).map((n) => has(n)).filter(Boolean));
        const tick = el('input', { type: 'checkbox' });
        tick.checked = current.connected ? current.kinds.includes(kind) : !!chosen;
        const select = el('select', {}, el('option', { value: '' }, '— choose —'), ...types.map((n) => el('option', { value: n }, n)));
        select.value = chosen;
        // The lab's permit and biosafety level for them, from the options of the sample type chosen.
        const own = (current.defaults && current.defaults[kind]) || {};
        const picks = {};
        const extra = el('div', { class: 'elab-lab-fields' });
        const drawExtra = () => {
          const fields = found.fields[select.value] || {};
          put(extra, current.lab_fields.filter((f) => f in fields).map((f) => {
            const options = fields[f];
            const input = options.length
              ? el('select', {}, el('option', { value: '' }, '— not set —'), ...options.map((o) => el('option', { value: o }, o)))
              : el('input', { type: 'text' });
            input.value = picks[f] ? picks[f].value : (own[f] || '');
            picks[f] = input;
            return el('label', {}, `${f} `, input);
          }));
        };
        // The other types this kind is also kept in: read as well, so tubes a lab files elsewhere -
        // a MoClo kit under its own type, say - are brought over too. Nothing is ever made in them.
        const also = el('div', { class: 'elab-also' });
        const boxes = {};
        const drawAlso = () => {
          put(also, [
            el('div', { class: 'hint' }, 'Also bring over from, without ever adding to:'),
            ...types.filter((n) => n !== select.value).map((n) => {
              const b = el('input', { type: 'checkbox' });
              b.checked = boxes[n] ? boxes[n].checked : alsoNow.has(n);
              boxes[n] = b;
              return el('label', { class: 'elab-also-one' }, b, ` ${n}`);
            })]);
        };
        select.addEventListener('change', () => { tick.checked = !!select.value; drawExtra(); drawAlso(); });
        drawExtra();
        drawAlso();
        const names = () => [select.value, ...types.filter((n) => n !== select.value && boxes[n] && boxes[n].checked)];
        return { kind, tick, select, picks, names,
                 row: el('tr', {}, el('td', {}, el('label', {}, tick, ` ${title}`)), el('td', {}, select, extra, also)) };
      });
      step(3, 'Choose what to copy',
        el('p', {}, 'eLab accepted the token. Each ticked goes to one of the group\'s sample types, in the fields it has: ',
          'nothing is added to them. Choose the permit and biosafety level the lab\'s samples are kept under.'),
        el('table', { class: 'data elab-kinds' }, el('thead', {}, el('tr', {}, el('th', {}, 'Copy'), el('th', {}, 'To sample type in eLab'))),
          el('tbody', {}, ...rows.map((r) => r.row))),
        el('p', { class: 'hint' }, 'Copying goes one way: change glycerol stocks here and seed lots in the Seed Bank, and eLab follows. ',
          'What is used up, discarded or deleted is archived there; changes made in eLab are overwritten by the next change here.'),
        nav(button([glyph('arrow-left'), ' Back'], two, 'secondary'), el('span', { style: 'flex:1' }), button(current.connected ? 'Save' : 'Connect and copy', async () => {
          const ticked = rows.filter((r) => r.tick.checked);
          const missing = ticked.find((r) => !r.select.value);
          if (missing) throw new Error('Choose the sample type for each thing ticked');
          const s = await api('PUT', '/elab', { lab, url: address.value, token: token.value, kinds: ticked.map((r) => r.kind),
            sample_types: Object.fromEntries(ticked.map((r) => [r.kind, r.names()])),
            defaults: Object.fromEntries(ticked.map((r) => [r.kind, Object.fromEntries(Object.entries(r.picks).map(([f, i]) => [f, i.value]))])) });
          put(steps, el('h3', {}, glyph('check'), ' Connected to eLabJournal'),
            el('p', {}, `The first copy starts now: ${s.waiting} to send. The line above the list says how far it is; `,
              'anything eLab refuses is listed there with the reason.'),
            nav(el('span', { style: 'flex:1' }), button('Close', close)));
        })));
    };

    async function disconnect() {
      if (!steps.querySelector('.elab-confirm')) {
        steps.append(el('p', { class: 'elab-confirm elab-failed' },
          'Stop copying? What is already in eLab stays there, but no longer follows changes here. ',
          button('Yes, stop copying', async () => { await api('DELETE', '/elab', { lab }); toast('No longer copied to eLabJournal'); close(); }, 'danger')));
      }
    }

    body.append(steps);
    one();
  },

  async showList(kind) {
    const main = document.getElementById('main');
    const query = el('input', { type: 'search', class: 'list-search', value: this[`q_${kind}`] || '',
      placeholder: {
        glycerol: 'Search by code, plasmid, clone, strain, selection or place',
        primer: 'Search by code, name, target, place, or a piece of the sequence (e.g. GGCCAGT)',
        chemical: 'Search by code, name, CAS number, room or size',
        antibody: 'Search by code, short code, description, producer, animal, product number or notes',
        material: 'Search by code, name, tissue, species, plant, experiment, who collected it, or where it is',
      }[kind] });
    const table = el('div', { class: 'list' });
    const labelBtn = el('button', { class: 'btn btn-secondary', onclick: () => this.openLabels([...this.selected]) }, glyph('label'), ' Labels for selected');
    // Primers: the ones ticked go on the order list together.
    const tickedPrimers = () => [...this.selected].filter((c) => /-O-\d+$/.test(c));
    const orderBtn = kind === 'primer' ? el('button', { class: 'btn btn-secondary', title: 'Put the ticked primers on the order list, one order each',
      onclick: () => this.orderPrimers(tickedPrimers(), draw) }, glyph('cart'), ' Add selected to order') : null;
    this.onSelection = () => {
      labelBtn.disabled = !this.selected.size;
      // Disabled with nothing to say why, it read as broken rather than as waiting for a choice.
      labelBtn.title = this.selected.size
        ? `Print labels for the ${this.selected.size} chosen`
        : 'Tick rows in the first column to print labels for them';
      labelBtn.replaceChildren(glyph('label'), ` Labels for selected${this.selected.size ? ` (${this.selected.size})` : ''}`);
      if (orderBtn) {
        const n = tickedPrimers().length;
        orderBtn.disabled = !n;
        orderBtn.replaceChildren(glyph('cart'), ` Add selected to order${n ? ` (${n})` : ''}`);
      }
    };
    // The other labs of the chair group: shown on request, remembered.
    let wide = false;
    try { wide = localStorage.getItem('stocks.chairWide') === '1'; } catch (e) { /* no storage */ }
    const wideBox = el('input', { type: 'checkbox', onchange: () => {
      wide = wideBox.checked;
      try { localStorage.setItem('stocks.chairWide', wide ? '1' : '0'); } catch (e) { /* no storage */ }
      draw();
    } });
    wideBox.checked = wide;
    const wideToggle = el('label', { class: 'chair-toggle', hidden: true }, wideBox, ' ');
    this.onChair = () => {
      if (!this.chair || this.chair.labs.length < 2) return;
      put(wideToggle, wideBox, ` Show the stocks of the other labs of ${this.chair.name}`);
      wideToggle.hidden = false;
    };
    const draw = async () => {
      this[`q_${kind}`] = query.value;
      const data = await api('GET', `/${PLURAL[kind]}?q=${encodeURIComponent(query.value)}`);
      // Own and deliberately shared stocks always show; a chair group's other stocks on request.
      const all = data[PLURAL[kind]];
      const shown = all.filter((r) => r.mine || r.shared || wide);
      // What that leaves out, so an empty list can say it is only empty for want of asking.
      const hidden = {
        count: all.length - shown.length,
        group: this.chair?.name,
        show: () => { wideBox.checked = true; wideBox.dispatchEvent(new Event('change')); },
      };
      put(table, this.listTable(kind, shown,
        query.value.trim(), () => { query.value = ''; draw(); query.focus(); }, hidden));
    };
    this.redrawList = draw;
    let timer;
    query.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(draw, 250); });
    put(main,
      el('div', { class: 'page-head' }, el('h1', {}, glyph(ICON[kind]), ' ', TITLE[kind]),
        el('span', { class: 'actions' },
          el('button', { class: 'btn btn-primary', onclick: () => ({ glycerol: () => this.newGlycerol(), primer: () => this.editPrimer(),
            chemical: () => this.editChemical(), antibody: () => this.editAntibody(), material: () => this.editMaterial() })[kind]() },
          glyph('add'), { glycerol: ' Glycerol stock', primer: ' Primer', chemical: ' Chemical', antibody: ' Antibody', material: ' Tube' }[kind]),
          kind === 'material' ? el('button', { class: 'btn btn-primary', title: 'Many tubes at once: numbered, or a pasted list, and their places in a box',
            onclick: () => this.boxOfTubes() }, glyph('box'), ' Box of tubes…') : null,
          kind === 'chemical' && this.meta.orders.handles.length ? el('button', { class: 'btn btn-secondary',
            title: 'The ways the lab gets rid of chemicals, offered as a list on each chemical’s form', onclick: () => this.editDisposalRoutes() },
          glyph('hazard'), ' Disposal routes…') : null, orderBtn, labelBtn)),
      this.labCodeLine(),
      this.chairLine(),
      this.shareLine(),
      this.elabLine(),
      el('p', { class: 'hint' }, {
        glycerol: 'Frozen cultures of the lab\'s plasmids. Confirming a plasmid by sequencing in the Sequence Editor makes its glycerol stock here, with the next number.',
        primer: 'The lab\'s oligos, with where each tube is. Primers designed in the Sequence Editor can be saved here, and the editor shows which of them bind a plasmid.',
        chemical: 'The lab\'s chemicals, with the room each is kept in. Open one to add its safety data sheet (SDS).',
        antibody: 'The lab\'s antibodies: primary and secondary, who makes each, the animal it is raised in, and how to use it.',
        material: 'Plant material kept for later processing: a tube each, often a box of them. Link a tube from the notebook by its code; add a whole box at once with Box of tubes.',
      }[kind], kind === 'chemical' ? this.safetyLinks() : null),
      el('div', { class: 'list-tools' }, query, wideToggle), table);
    await draw();
    this.onSelection();
    query.focus();
  },

  /* the Lab Map ------------------------------------------------------------------------
   * Where a stock is kept, as a place on the lab's floor plan: a fridge, a freezer, a cabinet. The places
   * come from the map (the ones this person can see); a stock keeps the place's id. Clicking a place
   * opens the map on it. Without a map in the suite, none of this shows. */

  places: [],
  placeById: new Map(),

  async loadPlaces() {
    if (!ST.map) return;
    try {
      const res = await fetch(`${ST.map}/api/places?storage=1`, { credentials: 'same-origin', cache: 'no-store' });
      if (!res.ok) return;
      this.places = (await res.json()).places || [];
      this.placeById = new Map(this.places.map((p) => [p.id, p]));
    } catch (err) { /* no map in this suite */ }
  },

  hasMap() { return this.places.length > 0; },

  /**
   * The way down to a place, as the map nests them: the floor it is on, then each thing it is
   * inside. "Second floor › −80 °C freezer 1 › Tower 3". Older maps have no nesting and give
   * just the floor plan's name.
   */
  placeTrail(p) {
    return [p.floor || p.map, ...(p.path || [])].filter(Boolean).join(' › ');
  },

  /**
   * A link that opens the map on a stock's place — the deepest one it is in, a box rather than the
   * freezer round it — so someone who does not know where that is can follow the way back out.
   */
  placeLink(id, long = false) {
    if (!id) return null;
    const p = this.placeById.get(id);
    const trail = p ? this.placeTrail(p) : '';
    const text = !p ? 'on the map' : long ? `${p.name} (${trail})` : [p.name, p.room].filter(Boolean).join(' · ');
    return el('a', { class: 'place-link', href: `${ST.map}/#place=${encodeURIComponent(id)}`, target: window.top !== window ? '_top' : '_self',
      title: p ? `Show it on the map: ${trail} › ${p.name}` : 'Show it on the Lab Map', onclick: (e) => e.stopPropagation() }, '📍 ', text);
  },

  /** Sorting by place: down the way to it, then by name; stocks with no place last. */
  placeKey(r) {
    const p = this.placeById.get(r.place_id);
    return p ? `${this.placeTrail(p)}\u0001${p.room}\u0001${p.name}\u0001${p.id}` : '￿';
  },

  /** The form's place on the map: the map's places by map and room, or none. */
  placeFields(rec) {
    if (!this.hasMap() && !rec?.place_id) return [];
    return [{ name: 'place_id', label: 'Place on the Lab Map', type: 'custom', build: () => {
      // Grouped by the way down to them, so "Box 3" in one tower is not confused with
      // "Box 3" in the next: each group is named for the thing they are all inside.
      const groups = new Map();
      for (const p of this.places) {
        const key = (p.path || []).length ? this.placeTrail(p) : `${p.map} · ${p.room || 'no room'}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(p);
      }
      const choice = el('select', { 'aria-label': 'Place on the Lab Map' },
        el('option', { value: '' }, '— not on the map —'),
        rec?.place_id && !this.placeById.has(rec.place_id)
          // Not in the map's list for this person: on another lab's map, or taken off the map. Stocks
          // cannot tell which, so it says both; the map says which when its link is followed.
          ? el('option', { value: rec.place_id, selected: true }, '(not on a map you can see: removed, or another lab\'s)') : null,
        [...groups].map(([key, list]) => el('optgroup', { label: key },
          list.map((p) => el('option', { value: p.id, selected: rec?.place_id === p.id }, p.name)))));
      return { node: el('div', { class: 'place-field' }, choice,
        el('a', { href: `${ST.map}/`, target: '_blank', rel: 'noopener', class: 'hint' }, 'Open the map ', glyph('external'))),
      get: () => ({ place_id: choice.value }) };
    }, hint: 'Where this is kept on the lab\'s map. Choose the smallest thing that holds it — the box or '
             + 'tower inside the freezer, not just the freezer — and the link opens the map right there.' }];
  },

  sortByPlace: (() => { try { return localStorage.getItem('stocks.sortByPlace') === '1'; } catch (e) { return false; } })(),

  placeHeader() {
    return el('button', { class: 'th-sort', type: 'button', title: this.sortByPlace ? 'Back to newest first' : 'Sort by place: map, room, then fridge or freezer',
      onclick: (e) => {
        e.stopPropagation();
        this.sortByPlace = !this.sortByPlace;
        try { localStorage.setItem('stocks.sortByPlace', this.sortByPlace ? '1' : '0'); } catch (err) { /* no storage */ }
        this.redrawList?.();
      } }, 'Place ', this.sortByPlace ? '▲' : '⇅');
  },

  pick(code) {
    return el('input', { type: 'checkbox', checked: this.selected.has(code), title: 'Choose for labels',
      'aria-label': `Choose ${code} for labels`,
      onclick: (e) => e.stopPropagation(),
      onchange: (e) => { if (e.target.checked) this.selected.add(code); else this.selected.delete(code); this.onSelection?.(); } });
  },

  /**
   * The header tick of a table's "Choose for labels" boxes: chooses every row the table shows (what
   * a search has left), or none; ticked when all are chosen, half-ticked when some are. It follows
   * the rows' own boxes as they change.
   */
  pickAll(codes) {
    const box = el('input', { type: 'checkbox', title: 'Choose every row shown for labels', 'aria-label': 'Choose every row shown for labels' });
    box.sync = () => {
      const chosen = codes.filter((c) => this.selected.has(c)).length;
      box.checked = chosen > 0 && chosen === codes.length;
      box.indeterminate = chosen > 0 && chosen < codes.length;
    };
    box.addEventListener('click', (e) => e.stopPropagation());
    box.addEventListener('change', () => {
      for (const c of codes) { if (box.checked) this.selected.add(c); else this.selected.delete(c); }
      for (const row of box.closest('table').querySelectorAll('tbody td.pick input')) row.checked = box.checked;
      this.onSelection?.();
    });
    box.sync();
    return box;
  },

  /** A table whose first column chooses rows for labels, with the select-all tick in that column's header. */
  pickTable(head, codes, body) {
    const all = this.pickAll(codes);
    const table = el('table', { class: 'data' },
      el('thead', {}, el('tr', {}, head.map((h, i) => (i === 0 ? el('th', { class: 'pick' }, all) : el('th', {}, h))))),
      body);
    table.addEventListener('change', (e) => { if (e.target !== all && e.target.closest('td.pick')) all.sync(); });
    return makeSortable(table);
  },

  /**
   * The badge on another lab's stock: nothing for your own; for a stock shared
   * with you, who owns it and whether you may change it; for a chair group's
   * other stock seen without a share, that it is seen only.
   */
  labTag(r) {
    if (r.mine && !r.shared) return null;                       // your own
    const owner = r.owner_lab || r.lab;
    if (r.shared) {
      return el('span', { class: `lab-tag ${r.mine ? 'lab-tag-edit' : ''}`,
        title: r.mine ? `${owner}'s, shared with your lab to change` : `${owner}'s, shared with your lab to see` },
      owner, r.mine ? [' ', glyph('pencil')] : '');
    }
    return el('span', { class: 'lab-tag', title: `${owner}'s, in your chair group: you see it, ${owner} changes it` }, owner);
  },

  /**
   * Who entered the record. Their own name is marked, because the question
   * this column answers is nearly always "which of these are mine".
   */
  whoAdded(r) {
    const who = r.created_by || '';
    if (!who) return el('span', { class: 'hint', title: 'Not recorded' }, '—');
    if (who === ST.person.username) return el('span', { class: 'by-me', title: 'You added this' }, who);
    return who;
  },

  listTable(kind, rows, q = '', clearSearch = null, hidden = null) {
    // An empty list may only be empty because the other labs of the chair group are not being shown:
    // say so, and how many there are, with a way to show them.
    const hiddenHint = !rows.length && hidden && hidden.count > 0
      ? el('p', { class: 'hint' },
        `${hidden.count} ${hidden.count === 1 ? 'is' : 'are'} kept by the other labs of ${hidden.group || 'your chair group'}, which are not shown. `,
        el('button', { class: 'btn btn-secondary btn-sm', onclick: hidden.show }, 'Show them'))
      : null;
    if (!rows.length && q) {
      // A search that matched nothing used to say "Nothing here yet. New here?", as though the lab had
      // no stocks of the kind at all, and pointed at the guide for getting started.
      const what = { glycerol: 'glycerol stocks match', primer: 'primers match', chemical: 'chemicals match',
        antibody: 'antibodies match', material: 'plant material matches' }[kind] || 'stocks match';
      return el('div', { class: 'empty' }, el('p', {}, `No ${what} “${q}”.`), hiddenHint,
        clearSearch ? el('p', {}, el('button', { class: 'btn btn-secondary', onclick: clearSearch }, 'Clear the search')) : null);
    }
    if (!rows.length) {
      // With the other labs' stocks only hidden, this is not a lab starting out, so the guide for one
      // gives way to saying where the stocks are.
      return el('div', { class: 'empty' }, el('p', {}, 'Nothing here yet.'),
        hiddenHint || el('p', { class: 'hint' }, 'New here? ', el('a', { href: url('/help') }, 'How to use Lab Stocks'),
          ' — codes, boxes and places, labels, and the order list.'));
    }
    let head = {
      // 'Added by' on glycerol stocks and primers: with the headers sortable,
      // one click groups a person's own records, which is the quickest way to
      // find your own among a shared lab's.
      glycerol: ['', 'Code', 'Plasmid', 'Clone', 'Strain', 'Selection', 'Kept in', 'Made', 'Status', 'Added by'],
      primer: ['', 'Code', 'Name', 'Sequence (5′→3′)', 'nt', 'Tm', 'Kept in', 'Status', 'Added by'],
      chemical: ['', 'Code', 'Name', 'CAS number', 'Room', 'Size', 'SDS', 'Out'],
      antibody: ['', 'Code', 'Short code', 'Description', 'Type', 'Producer', 'Source animal', 'Product number', 'Notes about the use', 'Status'],
      material: ['', 'Code', 'Name', 'Tissue', 'Species / plant', 'Collected', 'Experiment', 'Kept in', 'Status'],
    }[kind];
    let cells = {
      glycerol: (r) => [r.plasmid_name, r.clone, r.host, r.selection, r.location, euDate(r.made_on) || localTime(r.created_at).slice(0, 10),
        r.source === 'sequencing' ? [r.status, ' ', glyph('check')] : r.status, this.whoAdded(r)],
      primer: (r) => [r.name, el('span', { class: 'mono' }, r.mod5 ? el('span', { class: 'mod-tag' }, r.mod5) : null, r.sequence,
        r.mod3 ? el('span', { class: 'mod-tag' }, r.mod3) : null), r.length, r.tm !== null ? `${r.tm} °C` : '', r.location, [r.status, this.onOrderMark(r)], this.whoAdded(r)],
      chemical: (r) => [r.name, el('span', { class: 'mono' }, r.cas), r.room, r.size,
        r.has_sds ? el('span', { title: 'Has its safety data sheet' }, glyph('pdf')) : el('span', { class: 'hint', title: 'No safety data sheet yet' }, '—'),
        [r.status === 'discarded' || !r.mine ? r.status : this.outToggle(r), this.onOrderMark(r)]],
      antibody: (r) => [el('b', {}, r.short_code), r.description, r.type, r.producer, r.host, el('span', { class: 'mono' }, r.product_number),
        el('span', { class: 'clip', title: r.notes }, r.notes), [r.status, this.onOrderMark(r)]],
      material: (r) => [el('b', {}, r.name), r.tissue, [r.species, r.from_plant].filter(Boolean).join(' · '),
        [euDate(r.collected_on), r.collected_by].filter(Boolean).join(' · '), r.experiment,
        r.elab_layer_path ? `${r.elab_layer_path.split(' / ').slice(-2).join(' / ')}${r.elab_position ? ` · ${r.elab_position}` : ''}` : r.location, r.status],
    }[kind];
    if (this.hasMap()) {
      head = [...head, this.placeHeader()];
      const plain = cells;
      cells = (r) => [...plain(r), this.placeLink(r.place_id) || ''];
      if (this.sortByPlace) {
        rows = [...rows].sort((a, b) => this.placeKey(a).localeCompare(this.placeKey(b)) || a.code.localeCompare(b.code, undefined, { numeric: true }));
      }
    }
    return this.pickTable(head, rows.map((r) => r.code),
      el('tbody', {}, rows.map((r) => el('tr', { class: `clickable ${r.status !== 'in stock' ? 'faded' : ''}`, onclick: () => { location.hash = `${kind}=${r.code}`; } },
        el('td', { class: 'pick' }, this.pick(r.code)),
        el('td', { class: 'code' }, r.code, this.labTag(r)),
        cells(r).map((c) => el('td', {}, c))))));
  },

  openLabels(codes) {
    if (!codes.length) { toast('Tick the stocks to print labels for', 'error'); return; }
    window.open(url(`/labels?codes=${encodeURIComponent(codes.join(','))}`), '_blank', 'noopener');
  },

  /* records ------------------------------------------------------------------------ */

  async showRecord(kind, code) {
    const main = document.getElementById('main');
    let rec;
    try {
      rec = (await api('GET', `/${PLURAL[kind]}/${encodeURIComponent(code)}`)).record;
    } catch (err) {
      put(main, el('p', { class: 'empty' }, err.message), el('a', { href: `#${PLURAL[kind]}` }, `All ${NAME[kind]}s`));
      return;
    }
    this.rec = rec;
    put(main, { glycerol: () => this.glycerolView(rec), primer: () => this.primerView(rec), chemical: () => this.chemicalView(rec),
      antibody: () => this.antibodyView(rec), material: () => this.materialView(rec) }[kind](), this.elabFact(rec),
      this.files(rec), this.mentions(rec), this.history(rec));
  },

  reload() { this.showRecord(this.rec.kind, this.rec.code); },

  /** Where the record is in eLab: a link to its sample there, and how it stands. */
  elabFact(rec) {
    const e = rec.elab;
    if (!e) return null;
    const link = e.url ? el('a', { href: e.url, target: '_blank', rel: 'noopener', title: 'Open its sample in eLab' }, `sample ${e.sample_id} `, glyph('external')) : null;
    const again = e.state === 'archived in eLab' ? el('button', { class: 'btn btn-secondary btn-sm', style: 'margin-left:.5rem',
      title: 'If it was restored in eLab, it goes on following changes there; if not, a new sample is made',
      onclick: async () => {
        try {
          const res = await api('POST', `/${PLURAL[rec.kind]}/${rec.code}/elab-again`);
          toast(res.restored ? 'Restored in eLab: changes go to it again' : 'A new sample is being made in eLab', 'success', 5000);
          setTimeout(() => this.reload(), 4000);
        } catch (err) { toast(err.message, 'error', 6000); }
      } }, 'Send to eLab again') : null;
    const said = {
      sent: [[glyph('check'), ' sent'], ''], waiting: ['waiting to be sent', ''], 'not sent': ['not in eLab yet', ''],
      failed: ['not sent', ` (${e.error || 'eLab refused it'})`], archived: ['archived there', ' (used up, discarded or deleted here)'],
      'archived in eLab': ['archived in eLab', ' (by someone there): no longer sent. Restore it there (open it, then Restore), or send it again'],
    }[e.state] || [e.state, ''];
    return el('p', { class: `elab-fact ${e.state === 'failed' ? 'elab-failed' : ''}` }, glyph('link'), ' In eLabJournal: ', link, link ? ' · ' : '', el('b', {}, said[0]), said[1], again);
  },

  head(rec, title, subtitle, actions) {
    return el('div', { class: 'record-head' },
      el('div', {}, el('div', { class: 'crumbs' }, el('a', { href: `#${PLURAL[rec.kind]}` }, glyph(ICON[rec.kind]), ` All ${NAMES[rec.kind]}`)),
        el('h1', {}, el('span', { class: 'code-badge' }, rec.code), ' ', title),
        subtitle ? el('div', { class: 'hint' }, subtitle) : null, this.onOrder(rec)),
      rec.mine ? (rec.shared ? el('p', { class: 'not-mine' }, `${rec.owner_lab || rec.lab}'s, shared with your lab to change: your edits are kept in its history.`) : null)
        : el('p', { class: 'not-mine' }, rec.shared
          ? `${rec.owner_lab || rec.lab}'s, shared with your lab to see: only ${rec.owner_lab || rec.lab} changes it.`
          : `${rec.lab}'s, in your chair group: you see it, only ${rec.lab} changes it.`),
      !rec.mine ? el('span', { class: 'actions' }, el('button', { class: 'btn btn-secondary', onclick: () => this.openLabels([rec.code]) }, glyph('label'), ' Label')) :
      el('span', { class: 'actions' }, actions,
        ['glycerol', 'material'].includes(rec.kind) ? null : el('button', { class: 'btn btn-secondary', title: 'Put it on the lab\'s order list, with its details',
          onclick: () => this.orderStock(rec) }, glyph('cart'), ' Add to order'),
        el('button', { class: 'btn btn-secondary', onclick: () => this.openLabels([rec.code]) }, glyph('label'), ' Label'),
        el('button', { class: 'btn btn-secondary', title: 'Delete', onclick: () => modal({
          title: `Delete ${rec.code}?`,
          build: (b) => b.append(el('p', {}, 'Better: set its status to used up or discarded, so its history stays. Deleting removes it from the lists; the code is not given out again.')),
          buttons: [{ label: 'Cancel', kind: 'secondary' }, { label: 'Delete', kind: 'danger', onClick: async () => {
            await api('DELETE', `/${PLURAL[rec.kind]}/${rec.code}`);
            location.hash = PLURAL[rec.kind];
          } }],
        }) }, glyph('trash'))));
  },

  facts(pairs) {
    return el('dl', { class: 'facts' }, pairs.filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));
  },

  section(title, ...content) { return el('section', { class: 'section' }, el('h2', {}, title), content); },

  /** What a stock not linked to the editor's library holds, in words (a linked one is named as the editor has it). */
  heldField(rec) {
    return { name: 'plasmid_name', label: 'What it holds', value: rec?.plasmid_name,
      placeholder: 'e.g. pSoup, or empty GV3101 — or leave empty' };
  },

  glycerolFields(rec) {
    return [
      { name: 'clone', label: 'Clone', value: rec?.clone, placeholder: 'e.g. 4, B2' },
      { name: 'host', label: 'Strain', value: rec?.host, list: 'hosts', placeholder: 'e.g. DH5α, GV3101' },
      { name: 'selection', label: 'Selection', value: rec?.selection, placeholder: 'e.g. kanamycin 50 µg/mL' },
      { name: 'location', label: 'Kept in', value: rec?.location, placeholder: 'e.g. −80 °C freezer 1 / box 3 / B4' },
      ...this.placeFields(rec),
      { name: 'elab_storage', label: 'Storage location (eLab)', type: 'custom', build: () => this.storagePicker(rec) },
      { name: 'made_on', label: 'Made on', type: 'date', value: rec?.made_on || today() },
      { name: 'status', label: 'Status', type: 'select', options: this.meta.status, value: rec?.status || 'in stock' },
      { name: 'notes', label: 'Notes', type: 'textarea', value: rec?.notes },
      // Biosafety, for the GMO register (and eLab's Glycerol Stock): empty is the lab's, or from the strain.
      { name: 'permit', label: 'Permit', value: rec?.permit, list: 'permits', placeholder: 'empty: the lab\'s (chosen with eLab)' },
      { name: 'biosafety', label: 'Biosafety level', type: 'select', value: rec?.biosafety,
        options: this.meta.glycerol.biosafety.map((v) => [v, v || '— the lab\'s —']) },
      { name: 'host_system', label: 'Host system', type: 'select', value: rec?.host_system,
        options: this.meta.glycerol.host_systems.map((v) => [v, v || '— from the strain —']) },
      { name: 'plant_markers', label: 'Plant markers', value: rec?.plant_markers, list: 'plant-markers', placeholder: 'e.g. BASTA, Hygromycin' },
      { name: 'yeast_markers', label: 'Yeast markers', value: rec?.yeast_markers, list: 'yeast-markers', placeholder: 'e.g. Ura-, Leu-' },
      { name: 'inserts', label: 'Insert(s)?', type: 'select', value: rec?.inserts, options: this.meta.glycerol.yes_no },
      { name: 'gene_ids', label: 'Gene ID(s)', value: rec?.gene_ids, placeholder: 'e.g. AT1G01060' },
      { name: 'donor', label: 'Donor organism(s)', value: rec?.donor, placeholder: 'e.g. Arabidopsis thaliana' },
      { name: 'harmful', label: 'Harmful gene product?', type: 'select', value: rec?.harmful, options: this.meta.glycerol.harmful },
      { name: 'harmful_notes', label: 'Remarks on harmful effects', type: 'textarea', value: rec?.harmful_notes,
        placeholder: 'e.g. toxic, transposase activity' },
    ];
  },

  /** Choose a plasmid from the Sequence Editor's library (the ones this person may open). */
  pickPlasmid(title = 'Which plasmid is in it?', skip = null) {
    return picker({ title, skip, placeholder: 'Search the Sequence Editor\'s library',
      search: async (q) => (await api('GET', `/plasmids?q=${encodeURIComponent(q)}`)).plasmids,
      describe: (p) => [el('b', { text: p.name }), el('span', { class: 'hint' }, ` · ${p.length.toLocaleString()} bp${p.owner ? ` · ${p.owner}` : ''}`, p.confirmed ? [' · ', glyph('check'), ' sequenced'] : null)] });
  },

  /** Link a glycerol stock to the plasmid it holds, or to another one. */
  async linkPlasmid(rec) {
    const plasmid = await this.pickPlasmid(rec.plasmid_id ? `Which plasmid is in ${rec.code}?` : `Link ${rec.code} to its plasmid`);
    if (!plasmid) return;
    try {
      await api('PUT', `/glycerol/${rec.code}`, { plasmid_id: plasmid.id });
      toast(`${rec.code} is linked to ${plasmid.name}`, 'success');
      this.reload();
    } catch (err) { toast(err.message, 'error', 6000); }
  },

  async newGlycerol() {
    const plasmid = await this.pickPlasmid('Which plasmid is in it?',
      { label: 'Without a plasmid of the library', value: { none: true } });
    if (!plasmid) return;
    // Not every stock holds a plasmid of the editor's library: an empty strain, or a plasmid kept elsewhere.
    const none = plasmid.none;
    formModal({
      title: none ? 'New glycerol stock' : `Glycerol stock of ${plasmid.name}`,
      intro: none
        ? 'Not linked to a plasmid in the Sequence Editor. Say what it holds, if anything; you can link a plasmid later.'
        : 'Usually made for you on confirming a plasmid by sequencing in the Sequence Editor; add one here for stocks made otherwise.',
      fields: [...(none ? [this.heldField(null)] : []), ...this.glycerolFields(null)],
      wide: true,
      submit: async (v) => {
        const { record } = await api('POST', '/glycerol', none ? { ...v, lab: this.chosenLab }
          : { ...v, plasmid_id: plasmid.id, plasmid_name: plasmid.name, lab: this.chosenLab });
        location.hash = `glycerol=${record.code}`;
        toast(`Made ${record.code}`, 'success');
      },
    });
  },

  glycerolView(rec) {
    const linked = rec.plasmid || { state: rec.plasmid_id ? 'open' : 'unlinked' };
    const open = linked.state === 'open';
    // The plasmid it holds: a link to it in the editor, or why there is none.
    const plasmidFact = open
      ? el('a', { href: editorOpen(rec.plasmid_id), target: '_blank', rel: 'noopener', title: 'Open in the Sequence Editor' }, glyph('plasmid'), ` ${linked.name || rec.plasmid_name}`)
      : el('span', {}, rec.plasmid_name || '—', ' ', el('span', { class: 'hint warn-text' }, {
        unlinked: rec.plasmid_name ? '(not linked to a plasmid in the editor)' : '(no plasmid linked)',
        missing: '(no longer in the Sequence Editor\'s library)',
        other_lab: `(${linked.owner || 'someone'}'s, in another lab, and not public)`,
      }[linked.state] || ''));
    return el('div', {},
      this.head(rec, (linked.name || rec.plasmid_name || rec.host || 'Glycerol stock') + (rec.clone ? ` clone ${rec.clone}` : ''),
        [rec.status, rec.host, rec.location && `kept in ${rec.location}`].filter(Boolean).join(' · '), [
          open ? el('a', { class: 'btn btn-primary', href: editorOpen(rec.plasmid_id), target: '_blank', rel: 'noopener',
            title: 'Open the plasmid in this stock in the Sequence Editor' }, glyph('plasmid'), ' Open in the Sequence Editor') : null,
          rec.plasmid_id ? el('a', { class: 'btn btn-secondary', href: `${ST.seeds}/#tree=plasmid:${encodeURIComponent(rec.plasmid_id)}`,
            target: '_blank', rel: 'noopener', title: 'In the Seed Bank: the lines made with this plasmid, their seeds and plants, and the notebook pages about each' },
          glyph('link'), ' Family tree') : null,
          el('button', { class: `btn ${open ? 'btn-secondary' : 'btn-primary'}`, onclick: () => this.linkPlasmid(rec),
            title: open ? 'Link this stock to another plasmid of the editor\'s library' : 'Link this stock to its plasmid in the editor\'s library' },
          glyph('plasmid'), open ? ' Change plasmid…' : ' Link a plasmid…'),
          el('button', { class: 'btn btn-secondary', onclick: () => formModal({
            title: `Edit ${rec.code}`, fields: [...(rec.plasmid_id ? [] : [this.heldField(rec)]), ...this.glycerolFields(rec)], wide: true,
            submit: async (v) => { await api('PUT', `/glycerol/${rec.code}`, v); this.reload(); },
          }) }, glyph('pencil'), ' Edit')]),
      this.facts([
        ['Plasmid', plasmidFact],
        ['Sequencing', open ? el('a', { href: `${ST.editor}/sequencing?sequence=${encodeURIComponent(rec.plasmid_id)}`, target: '_blank', rel: 'noopener' },
          rec.source === 'sequencing' ? [glyph('check'), ' confirmed by sequencing: see the reads'] : 'see the reads') : null],
        ['Clone', rec.clone], ['Strain', rec.host], ['Selection', rec.selection], ['Kept in', rec.location], ['On the map', this.placeLink(rec.place_id, true)],
        ['In eLab\'s storage', rec.elab_layer_path ? `${rec.elab_layer_path}${rec.elab_position ? `, place ${rec.elab_position}` : ''}` : null],
        ['Made on', euDate(rec.made_on)], ['Status', rec.status], ['Made by', `${rec.created_by || '—'} · ${localTime(rec.created_at)}`],
        ['Owner in eLab', rec.elab_owner && rec.elab_owner !== rec.created_by ? rec.elab_owner : null]]),
      rec.notes ? el('p', { class: 'description' }, rec.notes) : null,
      this.section('Biosafety', this.facts([
        ['Permit', rec.permit || el('span', { class: 'hint' }, 'the lab\'s')],
        ['Biosafety level', rec.biosafety || el('span', { class: 'hint' }, 'the lab\'s')],
        ['Host system', rec.host_system || el('span', { class: 'hint' }, 'from the strain')],
        ['Plant markers', rec.plant_markers], ['Yeast markers', rec.yeast_markers],
        ['Insert(s)?', rec.inserts], ['Gene ID(s)', rec.gene_ids], ['Donor organism(s)', rec.donor],
        ['Harmful gene product?', rec.harmful], ['Remarks on harmful effects', rec.harmful_notes]])),
      rec.same_plasmid?.length ? this.section('Other stocks of this plasmid', el('div', { class: 'chips' },
        rec.same_plasmid.map((s) => el('a', { class: 'chip', href: `#glycerol=${s.code}` }, glyph('stocks'), ` ${s.code}${s.clone ? ` clone ${s.clone}` : ''} · ${s.status}`)))) : null);
  },

  /**
   * Where a glycerol stock is kept in eLab's storage: one of the group's locations (a freezer's tower, a
   * box, a place in a box), or a new one added there. Gives {node, get}; get() the stock's fields.
   */
  storagePicker(rec) {
    const lab = rec?.lab || this.meta.lab.lab;
    const chosen = { id: rec?.elab_layer_id || '', path: rec?.elab_layer_path || '', position: rec?.elab_position || '' };
    let places = [];
    let kinds = {};
    const node = el('div', { class: 'storage-picker' }, el('span', { class: 'hint' }, 'Asking eLab for its storage…'));
    const filter = el('input', { type: 'search', placeholder: 'Find a location: freezer, tower, box…' });
    const select = el('select', { size: 6 });
    const place = el('input', { type: 'text', placeholder: 'e.g. B3 or 12' });
    const placeRow = el('label', { class: 'storage-place' }, 'Place in the box ', place);
    const label = (p) => p.path.slice(p.unit.length + 3) || '(the whole unit)';
    const at = (id) => places.find((p) => String(p.id) === String(id));
    const draw = () => {
      const q = filter.value.trim().toLowerCase();
      const units = [...new Set(places.map((p) => p.unit))];
      put(select, el('option', { value: '' }, '— none —'), units.map((u) => {
        const shown = places.filter((p) => p.unit === u && (!q || p.path.toLowerCase().includes(q) || String(p.id) === String(chosen.id)));
        return shown.length ? el('optgroup', { label: u }, shown.map((p) => el('option', { value: p.id }, `${p.grid ? '▦ ' : ''}${label(p)}`))) : null;
      }));
      select.value = chosen.id;
      const p = at(chosen.id);
      placeRow.hidden = !(p && p.grid);
      if (p && p.grid) place.placeholder = `1–${p.rows * p.columns}` + (p.lettered ? `, or A1–${String.fromCharCode(64 + p.rows)}${p.columns}` : '');
    };
    filter.addEventListener('input', draw);
    select.addEventListener('change', () => {
      const p = at(select.value);
      chosen.id = select.value;
      chosen.path = p ? p.path : '';
      if (!p || !p.grid) place.value = '';
      draw();
    });
    place.value = chosen.position;

    // A new location in eLab, under the one chosen.
    const name = el('input', { type: 'text', placeholder: 'e.g. Box 12 glycerol stocks' });
    const kind = el('select', {});
    const under = el('span', { class: 'hint' });
    const adder = el('div', { class: 'storage-new', hidden: true }, el('div', {}, 'New location in eLab, under ', under),
      el('label', {}, 'Name ', name), el('label', {}, 'Kind ', kind),
      el('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: async (ev) => {
        const b = ev.currentTarget;
        b.disabled = true;
        try {
          const { location: made } = await api('POST', '/elab/locations', { lab, parent: chosen.id, name: name.value, kind: kind.value });
          ({ locations: places, kinds } = await api('GET', `/elab/locations?lab=${encodeURIComponent(lab)}`));
          chosen.id = String(made.id);
          chosen.path = made.path;
          adder.hidden = true;
          name.value = '';
          filter.value = '';
          draw();
          toast(`Added ${made.path} in eLab`, 'success', 4000);
        } catch (e) { toast(e.message, 'error', 7000); } finally { b.disabled = false; }
      } }, 'Add it in eLab'));
    const openAdder = () => {
      const p = at(chosen.id);
      if (!p) { toast('First choose where in eLab the new location goes: a freezer, a tower, a shelf…', 'error', 5000); return; }
      if (p.grid) { toast(`${p.path} is a box with places: choose the tower or shelf it is in`, 'error', 5000); return; }
      const fits = (kinds[p.storage_id] || []).filter((k) => k.level === p.level + 1);
      if (!fits.length) { toast(`${p.unit} has no kind of location under ${label(p)}`, 'error', 5000); return; }
      put(under, p.path);
      put(kind, fits.map((k) => el('option', { value: k.id }, `${k.name}${k.grid ? ` (box, ${k.rows} × ${k.columns})` : ''}`)));
      adder.hidden = false;
      name.focus();
    };

    (async () => {
      let found;
      try { found = await api('GET', `/elab/locations?lab=${encodeURIComponent(lab)}`); } catch (e) {
        put(node, el('span', { class: 'hint' }, `eLab's storage could not be read: ${e.message}`));
        return;
      }
      if (!found.connected) {
        put(node, el('span', { class: 'hint' }, 'Connect the lab to eLabJournal to choose where it is kept there.'));
        return;
      }
      ({ locations: places, kinds } = found);
      if (chosen.id && !at(chosen.id)) places.unshift({ id: chosen.id, path: chosen.path || `eLab location ${chosen.id}`, unit: '(no longer in eLab)', level: 0 });
      draw();
      put(node, filter, select, placeRow,
        el('div', { class: 'storage-actions' },
          el('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: openAdder }, glyph('add'), ' New location under the one chosen…'),
          el('button', { class: 'btn btn-secondary btn-sm', type: 'button', title: 'Read eLab\'s storage again', onclick: async () => {
            ({ locations: places, kinds } = await api('GET', `/elab/locations?lab=${encodeURIComponent(lab)}&refresh=1`));
            draw();
          } }, glyph('refresh'))),
        adder);
    })();

    return {
      node,
      current: () => at(chosen.id),
      get: () => {
        const p = at(chosen.id);
        let n = '';
        if (p && p.grid && place.value.trim()) {
          const v = place.value.trim().toUpperCase();
          // A place is its number in eLab, counted along the rows; a box with lettered rows also takes B3.
          const m = p.lettered && v.match(/^([A-Z])\s*(\d+)$/);
          n = m ? (m[1].charCodeAt(0) - 65) * p.columns + Number(m[2]) : /^\d+$/.test(v) ? Number(v) : 0;
          if (!(n >= 1 && n <= p.rows * p.columns) || (m && Number(m[2]) > p.columns)) {
            throw new Error(`A place in ${label(p)} is 1 to ${p.rows * p.columns}` + (p.lettered ? `, or A1 to ${String.fromCharCode(64 + p.rows)}${p.columns}` : ''));
          }
        }
        // Not read from eLab (not connected, or eLab away): left as it was.
        if (!places.length) return {};
        return { elab_layer_id: chosen.id, elab_layer_path: chosen.id ? chosen.path : '', elab_position: n ? String(n) : '' };
      },
    };
  },

  /* plant material ------------------------------------------------------------------ */

  materialFields(rec, many = false) {
    if (!document.getElementById('tissues')) {
      document.body.append(el('datalist', { id: 'tissues' }, this.meta.tissues.map((t) => el('option', { value: t }))));
    }
    return [
      ...(many ? [] : [{ name: 'name', label: 'Name (on the tube)', value: rec?.name, placeholder: 'e.g. P130-34 F3' }]),
      { name: 'tissue', label: 'Tissue', value: rec?.tissue, list: 'tissues', placeholder: 'e.g. leaf, flower' },
      { name: 'species', label: 'Species', value: rec?.species, placeholder: 'e.g. Petunia W138' },
      { name: 'from_plant', label: 'From plant', value: rec?.from_plant, placeholder: 'e.g. a Seed Bank plant code, GARD-P-0012' },
      { name: 'description', label: 'Description', value: rec?.description, placeholder: 'e.g. Petunia W138 flower tissue' },
      { name: 'collected_on', label: 'Collected on', type: 'date', value: rec ? rec.collected_on : today() },
      { name: 'collected_by', label: 'Collected by', value: rec ? rec.collected_by : ST.person.username },
      { name: 'experiment', label: 'Experiment', value: rec?.experiment, placeholder: 'e.g. scent time course, day 3' },
      { name: 'location', label: 'Kept in', value: rec?.location, placeholder: 'e.g. −80 °C freezer 1 / box 3' },
      ...this.placeFields(rec),
      ...(many ? [] : [{ name: 'elab_storage', label: 'Storage location (eLab)', type: 'custom', build: () => this.storagePicker(rec) },
        { name: 'status', label: 'Status', type: 'select', options: this.meta.status, value: rec?.status || 'in stock' }]),
      { name: 'notes', label: 'Notes', type: 'textarea', value: rec?.notes },
    ];
  },

  editMaterial(rec) {
    formModal({
      title: rec ? `Edit ${rec.code}` : 'New tube of plant material', wide: true,
      intro: rec ? null : 'One tube. For a box of them at once, use Box of tubes.',
      fields: this.materialFields(rec),
      submit: async (v) => {
        const res = rec ? await api('PUT', `/material/${rec.code}`, v) : await api('POST', '/material', { ...v, lab: this.chosenLab });
        if (rec) this.reload(); else location.hash = `material=${res.record.code}`;
        toast(rec ? 'Saved' : `Made ${res.record.code}`, 'success');
      },
    });
  },

  materialView(rec) {
    return el('div', {},
      this.head(rec, rec.name, [rec.tissue, rec.species, rec.status].filter(Boolean).join(' · '), [
        el('button', { class: 'btn btn-secondary', onclick: () => this.editMaterial(rec) }, glyph('pencil'), ' Edit')]),
      this.facts([['Name on the tube', rec.name], ['Tissue', rec.tissue], ['Species', rec.species], ['From plant', rec.from_plant],
        ['Description', rec.description], ['Collected', [euDate(rec.collected_on), rec.collected_by && `by ${rec.collected_by}`].filter(Boolean).join(' ')],
        ['Experiment', rec.experiment], ['Kept in', rec.location], ['On the map', this.placeLink(rec.place_id, true)],
        ['In eLab\'s storage', rec.elab_layer_path ? `${rec.elab_layer_path}${rec.elab_position ? `, place ${rec.elab_position}` : ''}` : null],
        ['Status', rec.status], ['Added by', `${rec.created_by || '—'} · ${localTime(rec.created_at)}`],
        ['Owner in eLab', rec.elab_owner && rec.elab_owner !== rec.created_by ? rec.elab_owner : null]]),
      rec.notes ? el('p', { class: 'description' }, rec.notes) : null);
  },

  /** A box of tubes at once: named in a row (L2201-1 … L2201-81) or pasted as a list, filling a box's places in order. */
  boxOfTubes() {
    let picker;
    const tubes = () => {
      const prefix = el('input', { type: 'text', placeholder: 'e.g. L2201-' });
      const from = el('input', { type: 'number', value: 1, min: 0, style: 'width:6rem' });
      const to = el('input', { type: 'number', value: 81, min: 0, style: 'width:6rem' });
      const suffix = el('input', { type: 'text', placeholder: 'e.g. L1', style: 'width:8rem' });
      const pad = el('input', { type: 'number', value: 0, min: 0, max: 6, style: 'width:4rem', title: 'Digits, padded with zeros (0: as they are)' });
      const list = el('textarea', { rows: 6, placeholder: 'One tube a line, e.g. pasted from a spreadsheet:\nP130-34 F3\nP130-34 F4\n… (a second column, after a tab, is its description)' });
      const preview = el('p', { class: 'hint' });
      const mode = { value: 'row' };
      const rowBox = el('div', { class: 'tube-row' }, 'Named ', prefix, el('span', {}, 'number from '), from, el('span', {}, 'to '), to,
        el('span', {}, 'then '), suffix, el('span', {}, 'digits '), pad);
      const listBox = el('div', { hidden: true }, list);
      const names = () => {
        if (mode.value === 'list') {
          return list.value.split('\n').map((l) => l.split('\t')).filter((c) => c[0].trim())
            .map((c) => ({ name: c[0].trim(), ...(c[1] && c[1].trim() ? { description: c[1].trim() } : {}) }));
        }
        const a = Number(from.value), b = Number(to.value), d = Number(pad.value) || 0;
        if (!Number.isFinite(a) || !Number.isFinite(b) || b < a || b - a >= 500) return [];
        return Array.from({ length: b - a + 1 }, (_, i) => ({ name: `${prefix.value}${String(a + i).padStart(d, '0')}${suffix.value}` }));
      };
      const show = () => {
        const n = names();
        put(preview, n.length ? `${n.length} tube${n.length === 1 ? '' : 's'}: ${n.slice(0, 3).map((t) => t.name).join(', ')}${n.length > 3 ? ` … ${n[n.length - 1].name}` : ''}` : 'No tubes yet');
      };
      for (const i of [prefix, from, to, suffix, pad, list]) i.addEventListener('input', show);
      const pick = (m) => { mode.value = m; rowBox.hidden = m !== 'row'; listBox.hidden = m !== 'list'; show(); };
      show();
      return {
        node: el('div', { class: 'tubes' },
          el('div', { class: 'tube-modes' },
            el('label', {}, el('input', { type: 'radio', name: 'tube-mode', checked: true, onchange: () => pick('row') }), ' Numbered'),
            el('label', {}, el('input', { type: 'radio', name: 'tube-mode', onchange: () => pick('list') }), ' Paste a list')),
          rowBox, listBox, preview),
        get: () => ({ _tubes: names() }),
      };
    };
    formModal({
      title: 'A box of tubes', wide: true,
      intro: 'Many tubes of plant material at once. What is filled in below goes on every tube; in a box with places in eLab, they fill its places in order from the one given (or 1).',
      fields: [{ name: 'tubes', label: 'Tubes', type: 'custom', build: tubes }, ...this.materialFields(null, true),
        { name: 'elab_storage', label: 'Storage location (eLab): the box', type: 'custom', build: () => { picker = this.storagePicker(null); return picker; } }],
      label: 'Make the tubes',
      submit: async (v) => {
        const { _tubes: list, elab_layer_id: layer, elab_layer_path: path, elab_position: start, ...shared } = v;
        if (!list.length) throw new Error('Name the tubes: numbered, or a pasted list');
        const box = picker.current();
        const first = Number(start) || 1;
        if (box && box.grid && first + list.length - 1 > box.rows * box.columns) {
          throw new Error(`${list.length} tubes from place ${first} do not fit in ${box.path} (${box.rows * box.columns} places)`);
        }
        const items = list.map((t, i) => ({ ...t, ...(layer ? { elab_layer_id: layer, elab_layer_path: path,
          elab_position: box && box.grid ? String(first + i) : '' } : {}) }));
        const res = await api('POST', '/material/many', { items, shared, lab: this.chosenLab });
        toast(`Made ${res.material.length} tubes: ${res.material[0].code} to ${res.material[res.material.length - 1].code}`, 'success', 5000);
        location.hash = 'material';
        this.route();
      },
    });
  },

  /* bringing over from eLab ----------------------------------------------------------- */

  /** What eLab already has, brought over and linked: its plant material here, its seed samples to the Seed Bank. */
  importElab(status, done) {
    const lab = status.lab;
    const seedsApi = async (method, path, body) => {
      const res = await fetch(`${ST.seeds}/api${path}`, { method, credentials: 'same-origin',
        headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(`Seed Bank: ${data.error || res.status}`);
      return data;
    };
    let kind = 'glycerol';
    let samples = [];
    const owners = el('div', { class: 'import-owners' });
    // The lab's own people among eLab's owners: theirs credited to them, everyone else's to the administrator.
    const peopleBox = el('div', { class: 'import-people' });
    let found = { owners: [], people: {}, accounts: [], others_by: 'admin' };
    const drawPeople = (open = false) => {
      const chosen = Object.keys(found.people);
      const said = chosen.length
        ? `Credited to the lab's own people: ${chosen.join(', ')}; everyone else's to ${found.others_by}, their owner in eLab kept.`
        : 'Each is credited to its owner in eLab.';
      if (!open) {
        put(peopleBox, el('span', { class: 'hint' }, said, ' '),
          el('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => drawPeople(true) }, 'The lab\'s own people…'));
        return;
      }
      const rows = found.owners.map(([o]) => o).filter(Boolean).map((o) => {
        const tick = el('input', { type: 'checkbox', checked: o in found.people });
        const account = el('select', {}, el('option', { value: '' }, '— no account here —'),
          ...found.accounts.map((u) => el('option', { value: u }, u)));
        account.value = found.people[o] || '';
        return { o, tick, account, row: el('tr', {}, el('td', {}, el('label', {}, tick, ` ${o}`)), el('td', {}, account)) };
      });
      const save = el('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: async () => {
        save.disabled = true;
        try {
          const res = await api('PUT', '/elab/people', { lab,
            people: Object.fromEntries(rows.filter((r) => r.tick.checked).map((r) => [r.o, r.account.value])) });
          found = { ...found, people: res.people };
          toast(`Saved${res.credited ? `: ${res.credited} credited again` : ''}`, 'success', 6000);
          drawPeople();
        } catch (e) { toast(e.message, 'error', 7000); } finally { save.disabled = false; }
      } }, 'Save');
      put(peopleBox,
        el('p', { class: 'hint' }, `Tick the lab's own people among eLab's owners, and their account here: what they own is credited `,
          `to them. Everyone else's is credited to ${found.others_by}, its owner in eLab kept. None ticked: each is credited to its owner.`),
        el('table', { class: 'data' }, el('thead', {}, el('tr', {}, el('th', {}, 'Owner in eLab'), el('th', {}, 'Account here'))),
          el('tbody', {}, rows.map((r) => r.row))),
        el('div', { class: 'elab-nav' }, el('span', { style: 'flex:1' }),
          el('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => drawPeople() }, 'Cancel'), save));
    };
    const where = el('input', { type: 'search', placeholder: 'Only those kept in… e.g. Tower N, Gardiner Lab' });
    const summary = el('p', {});
    const table = el('div', { class: 'import-preview' });
    const progress = el('div', { class: 'hint' });
    const bar = (done, total, what) => put(progress, el('div', { class: 'import-progress' },
      el('progress', { max: total, value: done }), el('span', {}, `${done} of ${total} ${what}`)));
    const ticked = new Set();
    const chosen = () => samples.filter((s) => ticked.has(s.owner) && (!where.value.trim() || s.path.toLowerCase().includes(where.value.trim().toLowerCase())));
    const groups = (list) => {
      const by = new Map();
      for (const s of list) {
        const key = (s.note || s.name).slice(0, 200);
        if (!by.has(key)) by.set(key, []);
        by.get(key).push(s);
      }
      return by;
    };
    const draw = () => {
      const list = chosen();
      put(summary, {
        seed: `${list.length} seed samples → ${groups(list).size} lines in the Seed Bank (one per cross or note), each sample a seed lot`,
        material: `${list.length} samples → ${list.length} tubes of plant material here, in their places in eLab's storage`,
        glycerol: `${list.length} samples → ${list.length} glycerol stocks here, in their places in eLab's storage, each linked to the plasmid of its name in the Sequence Editor when there is one`,
      }[kind]);
      const cols = { seed: ['Note (the line)', 'Species', (s) => s.note, (s) => s.species],
        material: ['Description', 'Note', (s) => s.description, (s) => s.note],
        glycerol: ['Strain', 'Selection', (s) => s.strain, (s) => s.selection] }[kind];
      put(table, list.length ? el('table', { class: 'data' },
        el('thead', {}, el('tr', {}, ['eLab name', 'Owner', cols[0], cols[1], 'Kept in'].map((h) => el('th', {}, h)))),
        el('tbody', {}, list.slice(0, 12).map((s) => el('tr', {}, el('td', { class: 'code' }, s.name), el('td', {}, s.owner),
          el('td', {}, cols[2](s)), el('td', {}, cols[3](s)),
          el('td', {}, `${s.path.split(' / ').slice(-2).join(' / ')}${s.position ? ` · ${s.position}` : ''}`)))),
        list.length > 12 ? el('tfoot', {}, el('tr', {}, el('td', { colspan: 5, class: 'hint' }, `… and ${list.length - 12} more`))) : null) : null);
    };
    where.addEventListener('input', draw);
    let asked = 0;
    const load = async (refresh = false) => {
      const mine = ++asked;          // only the latest answer counts, should the choice change meanwhile
      put(summary, 'Asking eLab… (with thousands of samples in the group, this can take a minute)');
      put(owners);
      put(table);
      const got = await api('GET', `/elab/import?lab=${encodeURIComponent(lab)}&kind=${kind}${refresh ? '&refresh=1' : ''}`);
      if (mine !== asked) return;
      found = got;
      samples = found.samples;
      drawPeople();
      ticked.clear();
      // Everyone owning any there, also those whose samples are all here already (nothing to tick).
      put(owners, el('span', { class: 'hint' }, 'Owned in eLab by: '), found.owners.map(([o, n, here]) => el('label', {
        class: `chip ${n ? '' : 'chip-done'}`, title: n ? `${n} not here yet${here ? `, ${here} brought over already` : ''}` : `All ${here} brought over already: nothing to bring` },
        el('input', { type: 'checkbox', disabled: !n, checked: ticked.has(o), onchange: (e) => { if (e.target.checked) ticked.add(o); else ticked.delete(o); draw(); } }),
        ` ${o || '(nobody)'} (${n ? n : `all ${here} here`}${n && here ? `, ${here} here` : ''})`)));
      draw();
    };
    const run = async () => {
      const list = chosen();
      if (!list.length) throw new Error('Choose whose samples to bring over');
      if (kind === 'glycerol' || kind === 'material') {
        // A few at a time, for the bar to move; what is brought over stays, should a later batch fail.
        const what = kind === 'glycerol' ? 'glycerol stocks' : 'tubes';
        const sum = { made: 0, plasmids: 0 };
        bar(0, list.length, what);
        for (let start = 0; start < list.length; start += 25) {
          const res = await api('POST', `/elab/import/${kind}`, { lab, ids: list.slice(start, start + 25).map((s) => s.id) });
          sum.made += res.linked;          // made here, or already here from a bringing over that stopped
          sum.plasmids += res.plasmids || 0;
          bar(Math.min(start + 25, list.length), list.length, what);
        }
        toast(kind === 'glycerol'
          ? `Brought over ${sum.made} glycerol stocks, linked to eLab${sum.plasmids ? `; ${sum.plasmids} linked to their plasmid` : ''}`
          : `Brought over ${sum.made} tubes of plant material, linked to eLab`, 'success', 6000);
      } else {
        const existing = new Map((await seedsApi('GET', '/lines')).lines.filter((l) => l.lab === lab).map((l) => [l.name, l]));
        let lots = 0;
        let n = 0;
        let started = 0;
        bar(0, list.length, 'seed samples');
        for (const [name, members] of groups(list)) {
          n += 1;
          let line = existing.get(name);
          if (!line) {
            line = (await seedsApi('POST', '/lines', { name, lab, species: members[0].species || '',
              kind: /\bx\b/i.test(name) ? 'cross' : 'other', description: `Brought over from eLab (${members.length} seed samples).` })).record;
            existing.set(name, line);
          }
          const pairs = [];
          for (const s of members) {
            const lot = (await seedsApi('POST', '/lots', { line: line.code, source: `eLab ${s.name}`, location: s.path,
              notes: [s.description, s.note !== name ? s.note : ''].filter(Boolean).join('\n') })).record;
            pairs.push({ code: lot.code, sample_id: s.id, name: s.name });
            bar(++started, list.length, `seed samples · line ${n} of ${groups(list).size}`);
          }
          lots += (await api('POST', '/elab/adopt', { lab, pairs })).linked;
        }
        toast(`Brought over ${lots} seed lots in ${n} lines to the Seed Bank, linked to eLab`, 'success', 6000);
      }
      put(progress);
      await load(true);
    };
    const kindPick = el('select', { onchange: (e) => { kind = e.target.value; load().catch((err) => put(summary, err.message)); } },
      el('option', { value: 'glycerol' }, 'Glycerol stocks → Lab Stocks'), el('option', { value: 'material' }, 'Plant material → Lab Stocks'),
      el('option', { value: 'seed' }, 'Seed samples → the Seed Bank'));
    const go = el('button', { class: 'btn btn-primary', type: 'button', onclick: async () => {
      go.disabled = true;
      try { await run(); } catch (e) {
        // What came over before it stopped is here: the list shows what is left.
        toast(e.message, 'error', 8000);
        put(progress);
        load(true).catch((err) => put(summary, err.message));
      } finally { go.disabled = false; }
    } }, 'Bring them over');
    modal({ title: 'Bring over from eLabJournal', wide: true, onClose: done, buttons: [{ label: 'Close', kind: 'secondary' }],
      build: (body) => body.append(
        el('p', { class: 'hint' }, 'eLab\'s samples not yet linked to a record here. Each one brought over is linked to its sample in eLab, ',
          'which keeps its name; after that it follows changes made here, as other stocks do.'),
        el('label', { class: 'field' }, el('span', { class: 'field-label' }, 'What'), kindPick),
        owners, peopleBox, el('label', { class: 'field' }, where), summary, table, progress, el('div', { class: 'elab-nav' }, el('span', { style: 'flex:1' }), go)) });
    load().catch((err) => put(summary, err.message));
  },

  editPrimer(rec) {
    let preview;
    formModal({
      title: rec ? `Edit ${rec.code}` : 'New primer',
      fields: [
        { name: 'name', label: 'Name', value: rec?.name, placeholder: 'e.g. GFP-F, M13 fwd' },
        { name: 'sequence', label: 'Sequence (5′→3′)', value: rec?.sequence, placeholder: 'ACGT…; IUPAC codes allowed' },
        { name: 'direction', label: 'Direction', type: 'select', options: [['', '—'], ['forward', 'forward'], ['reverse', 'reverse']], value: rec?.direction || '' },
        { name: 'target', label: 'Target', value: rec?.target, placeholder: 'the gene or plasmid it is for' },
        { name: 'purpose', label: 'Purpose', value: rec?.purpose, placeholder: 'e.g. sequencing, colony PCR, cloning' },
        { name: 'mod5', label: '5′ modification', value: rec?.mod5, list: 'mods-5', placeholder: 'none; e.g. Phosphate, 6-FAM, Biotin' },
        { name: 'mod3', label: '3′ modification', value: rec?.mod3, list: 'mods-3', placeholder: 'none; e.g. BHQ-1, Phosphate, Inverted dT' },
        { name: 'modifications', label: 'Other modifications', value: rec?.modifications, placeholder: 'e.g. internal dT-FAM at 12, phosphorothioate bonds' },
        { name: 'supplier', label: 'Supplier', value: rec?.supplier },
        { name: 'ordered_on', label: 'Ordered on', type: 'date', value: rec?.ordered_on },
        { name: 'concentration', label: 'Concentration', value: rec?.concentration, placeholder: 'e.g. 100 µM stock' },
        { name: 'location', label: 'Kept in', value: rec?.location, placeholder: 'e.g. Primer box 2 / C5' },
        ...this.placeFields(rec),
        { name: 'status', label: 'Status', type: 'select', options: this.meta.status, value: rec?.status || 'in stock' },
        { name: 'notes', label: 'Notes', type: 'textarea', value: rec?.notes },
      ],
      submit: async (v) => {
        const res = rec ? await api('PUT', `/primers/${rec.code}`, v) : await api('POST', '/primers', { ...v, lab: this.chosenLab });
        if (rec) this.reload(); else location.hash = `primer=${res.record.code}`;
      },
    });
    // Length, GC and Tm as the sequence is typed.
    setTimeout(() => {
      const field = [...document.querySelectorAll('.modal-body .field')].find((f) => f.textContent.startsWith('Sequence'));
      if (!field) return;
      preview = el('span', { class: 'hint' });
      field.append(preview);
      const input = field.querySelector('input');
      let ticket = 0;
      const calc = async () => {
        const mine = ++ticket;
        if (!input.value.trim()) { put(preview, ''); return; }
        try {
          const d = await api('GET', `/oligo?sequence=${encodeURIComponent(input.value)}`);
          if (mine === ticket) put(preview, `${d.length} nt · GC ${d.gc}%${d.tm !== null ? ` · Tm ${d.tm} °C` : ''}`);
        } catch (err) { if (mine === ticket) put(preview, err.message); }
      };
      input.addEventListener('input', calc);
      calc();
    }, 0);
  },

  primerView(rec) {
    return el('div', {},
      this.head(rec, rec.name, [rec.direction, rec.target, rec.status, rec.location && `kept in ${rec.location}`].filter(Boolean).join(' · '), [
        el('button', { class: 'btn btn-secondary', onclick: () => this.editPrimer(rec) }, glyph('pencil'), ' Edit')]),
      el('div', { class: 'primer-seq' },
        el('div', {}, el('span', { class: 'hint' }, "5′ "), rec.mod5 ? el('span', { class: 'mod-tag', title: '5′ modification' }, rec.mod5) : null,
          el('span', { class: 'mono big' }, rec.sequence), rec.mod3 ? el('span', { class: 'mod-tag', title: '3′ modification' }, rec.mod3) : null,
          el('span', { class: 'hint' }, " 3′"),
          el('button', { class: 'btn btn-secondary btn-sm', onclick: async () => {
            if (await copyText(rec.sequence)) toast('Copied', 'success', 1500);
            else toast('Copying is blocked here: select the sequence and copy it', 'error', 4000);
          } }, 'Copy')),
        el('div', { class: 'hint' }, 'Reverse complement: ', el('span', { class: 'mono' }, revcomp(rec.sequence)))),
      this.facts([['Length', `${rec.length} nt`], ['GC', `${rec.gc}%`], ['Tm', rec.tm !== null ? `${rec.tm} °C (${rec.tm_method})` : null],
        ['Direction', rec.direction], ['Target', rec.target], ['Purpose', rec.purpose],
        ['5′ modification', rec.mod5], ['3′ modification', rec.mod3], ['Other modifications', rec.modifications],
        ['Supplier', rec.supplier], ['Ordered on', euDate(rec.ordered_on)], ['Concentration', rec.concentration], ['Kept in', rec.location], ['On the map', this.placeLink(rec.place_id, true)],
        ['Status', rec.status], ['Made by', `${rec.created_by || '—'} · ${localTime(rec.created_at)}`]]),
      rec.notes ? el('p', { class: 'description' }, rec.notes) : null);
  },

  /* chemicals ---------------------------------------------------------------------- */

  /** A lab admin's list of the lab's ways of getting rid of chemicals: one per line. */
  async editDisposalRoutes() {
    const labs = this.meta.orders.handles;
    let lab = labs.includes(this.chosenLab) ? this.chosenLab : labs[0];
    let current;
    try { current = await api('GET', `/disposal?lab=${encodeURIComponent(lab)}`); } catch (err) { toast(err.message, 'error'); return; }
    formModal({
      title: `Disposal routes${labs.length > 1 ? `: ${current.lab}` : ''}`,
      intro: 'One per line: what kind of waste, and where it goes. People choose one of these on a chemical’s form '
        + '(or type their own), and it shows on the chemical’s page and at the foot of a notebook page the chemical is '
        + 'added to. Changing this list leaves what chemicals already say as it is.',
      fields: [{ name: 'routes', label: 'Disposal routes', type: 'textarea', value: current.routes.join('\n'),
        placeholder: 'Halogenated organic waste: the yellow can in the fume hood of O.703\n'
          + 'Non-halogenated solvents: the white can, O.703\n'
          + 'Heavy metals: collected by the waste service, ask the lab manager\n'
          + 'Dilute, harmless: down the sink with plenty of water' }],
      wide: true,
      submit: async (v) => {
        const res = await api('PUT', '/disposal', { lab: current.lab, routes: v.routes.split('\n') });
        toast(`${res.routes.length} disposal route${res.routes.length === 1 ? '' : 's'} kept for ${res.lab}`, 'success');
      },
    });
  },

  /** The Disposal field of a chemical's form: the lab's routes to choose from, or words of one's own. */
  disposalField(routes, value, canSet) {
    const OTHER = '__other__';
    const own = el('textarea', { rows: 2, placeholder: 'How and where to get rid of it, e.g. Halogenated organic waste: '
      + 'the yellow can in the fume hood of O.703. Never down the sink.' });
    own.value = value || '';
    if (!routes.length) {
      return { node: el('div', {}, own, el('span', { class: 'hint' }, canSet
        ? 'Set the lab’s disposal routes with Disposal routes… on the Chemicals page, to choose from a list here.'
        : 'Your lab admin can set the lab’s disposal routes, to choose from a list here.')),
      get: () => ({ disposal: own.value.trim() }) };
    }
    const known = routes.includes(value);
    const choice = el('select', { 'aria-label': 'Disposal route' },
      el('option', { value: '', selected: !value }, '— not recorded —'),
      routes.map((r) => el('option', { value: r, selected: r === value }, r)),
      el('option', { value: OTHER, selected: !!value && !known }, 'Other: type it…'));
    const show = () => { own.hidden = choice.value !== OTHER; };
    choice.addEventListener('change', () => { show(); if (!own.hidden) own.focus(); });
    if (known) own.value = '';
    show();
    return { node: el('div', { class: 'disposal-field' }, choice, own),
      get: () => ({ disposal: choice.value === OTHER ? own.value.trim() : choice.value }) };
  },

  async editChemical(rec) {
    const lab = rec?.lab || this.chosenLab;
    let disposal = { routes: [], can_set: false };
    try { disposal = await api('GET', `/disposal?lab=${encodeURIComponent(lab)}`); } catch { /* not one of theirs: words only */ }
    formModal({
      title: rec ? `Edit ${rec.code}` : 'New chemical',
      fields: [
        { name: 'name', label: 'Name', value: rec?.name, placeholder: 'e.g. Ethanol absolute, Kanamycin sulfate' },
        { name: 'cas', label: 'CAS number', value: rec?.cas, placeholder: 'e.g. 64-17-5', hint: 'The check digit is checked, to catch typing errors.' },
        { name: 'room', label: 'Room', value: rec?.room, placeholder: 'e.g. Kruyt O.703, flammables cabinet' },
        ...this.placeFields(rec),
        { name: 'size', label: 'Size', value: rec?.size, placeholder: 'e.g. 500 mL, 25 g' },
        { name: 'status', label: 'Status', type: 'select', options: this.meta.chemical_status, value: rec?.status || 'in stock' },
        { name: 'disposal', label: 'Disposal: how and where', type: 'custom',
          build: () => this.disposalField(disposal.routes, rec?.disposal, disposal.can_set),
          hint: 'Shown on its page, and at the foot of a notebook page it is added to. Left empty for a new bottle, it '
            + 'is taken from another bottle of the lab with the same CAS number.' },
        { name: 'notes', label: 'Notes', type: 'textarea', value: rec?.notes },
      ],
      submit: async (v) => {
        const res = rec ? await api('PUT', `/chemicals/${rec.code}`, v) : await api('POST', '/chemicals', { ...v, lab: this.chosenLab });
        if (res.ordered) { toast(`${res.record.name}: ${res.ordered}`, 'success', 3500); this.refreshWaiting(); }
        if (rec) this.reload(); else location.hash = `chemical=${res.record.code}`;
      },
    });
  },

  /** A switch: the chemical has run out (on), or is in stock (off). In the list it does not open the chemical. */
  outToggle(rec) {
    const box = el('input', { type: 'checkbox', checked: rec.status === 'out', onchange: async () => {
      const status = box.checked ? 'out' : 'in stock';
      let res;
      try {
        res = await api('PUT', `/chemicals/${rec.code}`, { status });
      } catch (err) { box.checked = !box.checked; toast(`Not changed: ${err.message}`, 'error', 6000); return; }
      rec.status = status;
      toast(`${rec.name}: ${status === 'out' ? 'marked as out' : 'back in stock'}${res.ordered ? `, and ${res.ordered}` : ''}`, 'success', 3500);
      this.refreshWaiting();
      // In the list: grey its row; on its page: show it again.
      const row = box.closest('tr');
      if (row) row.classList.toggle('faded', status !== 'in stock');
      else this.reload();
    } });
    return el('label', { class: 'switch', title: 'Out: it has run out and needs ordering (it goes on the order list)', onclick: (e) => e.stopPropagation() },
      box, el('span', { class: 'slider' }), el('span', { class: 'switch-label' }, 'Out'));
  },

  /** Where to look a chemical up: the university's hazardous substances register (SOFOS), and Chemwatch. */
  safetyLinks(cas) {
    return el('span', { class: 'safety-links' },
      el('a', { class: 'btn btn-secondary btn-sm', href: ST.sofos, target: '_blank', rel: 'noopener',
        title: 'Utrecht University\'s register of hazardous substances (SOFOS)' }, glyph('shield'), ' SOFOS'),
      el('a', { class: 'btn btn-secondary btn-sm', href: ST.chemwatch, target: '_blank', rel: 'noopener',
        title: cas ? `Chemwatch: search it for CAS ${cas}` : 'Chemwatch' }, glyph('hazard'), ' Chemwatch'));
  },

  chemicalView(rec) {
    const sds = rec.sds;
    const copyCas = el('button', { class: 'btn btn-secondary btn-sm', onclick: async () => {
      if (await copyText(rec.cas)) toast('CAS number copied: paste it into the search', 'success', 2500);
      else toast('Copying is blocked here: select the CAS number and copy it', 'error', 4000);
    } }, 'Copy');
    const sdsInput = el('input', { type: 'file', hidden: true, accept: 'application/pdf,.pdf',
      onchange: (e) => { if (e.target.files.length) this.upload(rec, [e.target.files[0]], SDS); } });
    return el('div', {},
      this.head(rec, rec.name, [rec.cas && `CAS ${rec.cas}`, rec.size, rec.room && `in ${rec.room}`, rec.status].filter(Boolean).join(' · '), [
        rec.status === 'discarded' ? null : this.outToggle(rec),
        el('button', { class: 'btn btn-secondary', onclick: () => this.editChemical(rec) }, glyph('pencil'), ' Edit')]),
      this.facts([['Name', rec.name], ['CAS number', rec.cas ? el('span', {}, el('span', { class: 'mono' }, rec.cas), ' ', copyCas) : null],
        ['Room', rec.room], ['On the map', this.placeLink(rec.place_id, true)], ['Size', rec.size], ['Status', rec.status], ['Added by', `${rec.created_by || '—'} · ${localTime(rec.created_at)}`]]),
      rec.notes ? el('p', { class: 'description' }, rec.notes) : null,
      this.section('Disposal',
        rec.disposal ? el('p', { class: 'description disposal' }, rec.disposal)
          : el('p', { class: 'hint' }, 'How and where to get rid of it is not recorded yet. ',
            rec.mine ? el('a', { href: '#', onclick: (e) => { e.preventDefault(); this.editChemical(rec); } }, 'Add it') : 'Ask whoever added it.',
            ' The safety data sheet (section 13) says how.')),
      this.section('Safety data sheet',
        el('div', { class: 'sds' },
          sds ? el('span', {}, el('a', { class: 'btn btn-primary', href: fileUrl(sds.id), target: '_blank', rel: 'noopener' }, glyph('pdf'), ' Open the SDS'),
            el('span', { class: 'hint' }, ` ${sds.filename} · ${sizeLabel(sds.size)} · added by ${sds.created_by || '—'} ${localTime(sds.created_at)}`))
            : el('span', { class: 'hint' }, 'No safety data sheet yet. '),
          !rec.mine ? null : el('label', { class: `btn ${sds ? 'btn-secondary' : 'btn-primary'} btn-sm` }, sds ? 'Replace the SDS…' : [glyph('pdf'), ' Add the SDS (PDF)…'], sdsInput)),
        el('p', { class: 'hint' }, rec.cas ? `Look it up by its CAS number, ${rec.cas}:` : 'Look it up:', ' ', this.safetyLinks(rec.cas))));
  },

  /* antibodies --------------------------------------------------------------------- */

  editAntibody(rec) {
    formModal({
      title: rec ? `Edit ${rec.code}` : 'New antibody',
      fields: [
        { name: 'short_code', label: 'Short code in lab', value: rec?.short_code, placeholder: 'e.g. αGFP-m, αRb-HRP' },
        { name: 'description', label: 'Description', value: rec?.description, placeholder: 'e.g. Anti-GFP, monoclonal (clone B-2)' },
        { name: 'type', label: 'Primary / secondary / other', type: 'select', value: rec?.type || 'primary',
          options: this.meta.antibody_types.map((t) => [t, t[0].toUpperCase() + t.slice(1)]) },
        { name: 'producer', label: 'Producer', value: rec?.producer, placeholder: 'e.g. Santa Cruz, Abcam, Agrisera' },
        { name: 'host', label: 'Source animal', value: rec?.host, placeholder: 'e.g. mouse, rabbit, goat' },
        { name: 'product_number', label: 'Product number', value: rec?.product_number, placeholder: 'e.g. sc-9996' },
        ...this.placeFields(rec),
        { name: 'notes', label: 'Notes about the use', type: 'textarea', value: rec?.notes,
          placeholder: 'e.g. 1:5000 in 5% milk TBS-T for western blots; 1:200 for immunostaining' },
        { name: 'status', label: 'Status', type: 'select', options: this.meta.status, value: rec?.status || 'in stock' },
      ],
      submit: async (v) => {
        const res = rec ? await api('PUT', `/antibodies/${rec.code}`, v) : await api('POST', '/antibodies', { ...v, lab: this.chosenLab });
        if (rec) this.reload(); else location.hash = `antibody=${res.record.code}`;
      },
    });
  },

  antibodyView(rec) {
    const kindLabel = rec.type ? rec.type[0].toUpperCase() + rec.type.slice(1) : '';
    return el('div', {},
      this.head(rec, rec.short_code || rec.description,
        [kindLabel && `${kindLabel} antibody`, rec.host && `raised in ${rec.host}`, rec.producer, rec.status].filter(Boolean).join(' · '), [
          el('button', { class: 'btn btn-secondary', onclick: () => this.editAntibody(rec) }, glyph('pencil'), ' Edit')]),
      this.facts([['Short code in lab', rec.short_code], ['Description', rec.description], ['Primary / secondary / other', kindLabel],
        ['Producer', rec.producer], ['Source animal', rec.host], ['Product number', rec.product_number ? el('span', { class: 'mono' }, rec.product_number) : null],
        ['On the map', this.placeLink(rec.place_id, true)],
        ['Status', rec.status], ['Added by', `${rec.created_by || '—'} · ${localTime(rec.created_at)}`]]),
      rec.notes ? this.section('Notes about the use', el('p', { class: 'description' }, rec.notes)) : null);
  },

  /* orders ------------------------------------------------------------------------- */

  /** The number on the Orders tab: requests waiting to be ordered, for a lab admin. */
  showWaiting(n) {
    const badge = document.getElementById('orders-waiting');
    if (!badge) return;
    badge.hidden = !n;
    badge.textContent = n || '';
    badge.title = n ? `${n} request${n === 1 ? '' : 's'} waiting to be ordered` : '';
  },

  async refreshWaiting() {
    if (!this.meta.orders.handles.length) return;
    try { this.showWaiting((await api('GET', '/orders/waiting')).waiting); } catch (e) { /* shown next time */ }
  },

  /** On a stock's page: the line saying it is on the order list. */
  onOrder(rec) {
    const o = rec.order;
    if (!o) return null;
    return el('div', { class: 'on-order' }, el('a', { href: '#orders' }, glyph('cart'), ' On the order list'), ': ',
      o.status === 'ordered' ? `ordered ${localTime(o.ordered_at).slice(0, 10)}, waiting for it to arrive`
        : `asked for by ${o.requested_by || '—'} ${localTime(o.requested_at).slice(0, 10)}${o.auto ? ' (marked out)' : ''}, not ordered yet`);
  },

  onOrderMark(r) {
    return r.on_order ? el('span', { class: 'on-order-mark', title: 'On the order list' }, ' ', glyph('cart')) : null;
  },

  /** The primers ticked in the list, on the order list at once: one order each, with the same amount and note. */
  orderPrimers(codes, redraw) {
    if (!codes.length) { toast('Tick the primers to order', 'error'); return; }
    formModal({
      title: `Order ${codes.length} primer${codes.length === 1 ? '' : 's'}`,
      intro: `${codes.join(', ')} go on the lab's order list, each with its sequence; the lab admin orders them. Primers on the list already are not added again.`,
      fields: [
        { name: 'quantity', label: 'How much of each', placeholder: 'e.g. 25 nmol, desalted' },
        { name: 'notes', label: 'Note for the lab admin', type: 'textarea', placeholder: 'e.g. for the Golden Gate assembly' },
        { name: 'urgent', label: 'Urgent', type: 'checkbox' },
      ],
      label: [glyph('cart'), ' Add to order'],
      submit: async (v) => {
        const res = await api('POST', '/orders/many', { ...v, records: codes });
        const n = res.made.length;
        toast(`${n} primer${n === 1 ? '' : 's'} on the order list${res.already.length ? `; ${res.already.length} already ${res.already.length === 1 ? 'was' : 'were'}` : ''}`, 'success', 4000);
        for (const c of codes) this.selected.delete(c);
        this.refreshWaiting();
        await redraw();
        this.onSelection?.();
      },
    });
  },

  /** Put a chemical, primer or antibody on the order list: its details go along. */
  orderStock(rec) {
    if (rec.order) { toast('It is on the order list already', 'info', 3000); return; }
    formModal({
      title: `Order ${rec.name || rec.short_code || rec.description || rec.code}`,
      intro: `${rec.code} goes on the lab's order list with its details${rec.kind === 'antibody' ? ' (producer and product number)' : rec.kind === 'primer' ? ' (its sequence)' : ''}; the lab admin orders it.`,
      fields: [
        { name: 'quantity', label: 'How much', value: rec.kind === 'chemical' ? rec.size : '', placeholder: rec.kind === 'primer' ? 'e.g. 25 nmol, desalted' : 'e.g. 2 × 500 mL' },
        { name: 'notes', label: 'Note for the lab admin', type: 'textarea', placeholder: 'e.g. needed for Friday\'s westerns' },
        { name: 'urgent', label: 'Urgent', type: 'checkbox' },
      ],
      label: [glyph('cart'), ' Add to order'],
      submit: async (v) => {
        const res = await api('POST', '/orders', { ...v, record: rec.code });
        toast(res.already ? 'It was on the order list already' : 'On the order list', 'success', 3000);
        this.refreshWaiting();
        this.reload();
      },
    });
  },

  orderFields(o) {
    const cats = this.meta.orders.categories;
    return [
      { name: 'item', label: 'What', value: o?.item, placeholder: 'e.g. Phusion polymerase, 1000 µL tips, agarose' },
      { name: 'category', label: 'Kind', type: 'select', value: o?.category || 'other', options: cats.map((c) => [c, c[0].toUpperCase() + c.slice(1)]) },
      { name: 'quantity', label: 'How much', value: o?.quantity, placeholder: 'e.g. 2 × 100 U, 10 racks' },
      { name: 'supplier', label: 'Supplier', value: o?.supplier, placeholder: 'e.g. NEB, Merck, Thermo Fisher' },
      { name: 'product_number', label: 'Product number', value: o?.product_number, placeholder: 'e.g. M0530S' },
      { name: 'link', label: 'Link', type: 'url', value: o?.link, placeholder: 'https://… the product page' },
      { name: 'notes', label: 'Notes', type: 'textarea', value: o?.notes },
      { name: 'urgent', label: 'Urgent', type: 'checkbox', value: o?.urgent },
    ];
  },

  orderRequest() {
    const labs = this.meta.lab.labs;
    formModal({
      title: 'Order request',
      intro: `Ask for anything the lab needs: enzymes, kits, consumables, chemicals.${labs.length > 1 ? ` It goes to ${this.meta.lab.lab}'s lab admin (choose another lab at the top).` : ' The lab admin orders it.'} For a chemical, primer or antibody the lab already has, use Add to order on its page instead: its details come along.`,
      fields: this.orderFields(null),
      label: [glyph('cart'), ' Send the request'],
      submit: async (v) => {
        await api('POST', '/orders', { ...v, lab: this.chosenLab });
        toast('Request sent to the lab admin', 'success', 3000);
        this.refreshWaiting();
        this.showOrders();
      },
    });
  },

  async setOrder(o, change, done) {
    try {
      await api('PUT', `/orders/${o.id}`, change);
      if (done) toast(done, 'success', 2500);
    } catch (err) { toast(err.message, 'error', 6000); }
    // From an order's dialog: close it; the list shows the change.
    document.querySelectorAll('.modal-backdrop').forEach((b) => b.remove());
    this.refreshWaiting();
    this.showOrders();
  },

  /** What a lab admin (or the one who asked) can do with an order, as buttons. */
  orderActions(o) {
    const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
    const cancel = () => modal({
      title: `Cancel the order of ${o.item}?`,
      build: (b) => b.append(el('p', {}, 'It stays in the list of done orders, marked cancelled.')),
      buttons: [{ label: 'Keep it', kind: 'secondary' }, { label: 'Cancel the order', kind: 'danger', onClick: () => this.setOrder(o, { status: 'cancelled' }, 'Cancelled') }],
    });
    const out = [];
    if (o.can_handle && o.status === 'requested') out.push(el('button', { class: 'btn btn-primary btn-sm', onclick: stop(() => this.setOrder(o, { status: 'ordered' }, `${o.item}: ordered`)),
      title: 'Mark it ordered, once you have placed the order' }, glyph('check'), ' Ordered'));
    if (o.can_handle && o.status === 'ordered') out.push(el('button', { class: 'btn btn-primary btn-sm', onclick: stop(() => this.setOrder(o, { status: 'received' }, `${o.item}: received${o.record_code ? `; ${o.record_code} is in stock` : ''}`)),
      title: 'Mark it received, once it has arrived' + (o.record_code ? `: ${o.record_code} is then back in stock` : '') }, glyph('box'), ' Received'));
    if ((o.can_handle && ['requested', 'ordered'].includes(o.status)) || (o.can_change && o.status === 'requested')) {
      out.push(el('button', { class: 'btn btn-secondary btn-sm', title: 'Cancel', onclick: stop(cancel) }, glyph('close')));
    }
    if (o.can_handle && ['received', 'cancelled'].includes(o.status)) out.push(el('button', { class: 'btn btn-secondary btn-sm', title: 'Put it back on the list, to be ordered', onclick: stop(() => this.setOrder(o, { status: 'requested' }, 'Back on the list')) }, glyph('undo')));
    return el('span', { class: 'row-actions' }, out);
  },

  async showOrders() {
    const main = document.getElementById('main');
    const handles = this.meta.orders.handles;
    const filter = el('select', { class: 'order-filter', 'aria-label': 'Which orders' },
      [['open', 'Open: to order and on their way'], ['requested', 'To order'], ['ordered', 'Ordered, on their way'],
        ['closed', 'Done: received or cancelled'], ['', 'All']].map(([v, t]) => el('option', { value: v, selected: (this.orderFilter ?? 'open') === v }, t)));
    const query = el('input', { type: 'search', class: 'list-search', value: this.q_orders || '',
      placeholder: 'Search by item, supplier, product number, who asked, or a stock\'s code' });
    const sheet = el('a', { class: 'btn btn-secondary', title: 'The orders shown, as a spreadsheet: for filling in a supplier\'s order form' }, glyph('save'), ' Spreadsheet');
    const table = el('div', { class: 'list' });
    const draw = async () => {
      this.orderFilter = filter.value;
      this.q_orders = query.value;
      const qs = `?status=${encodeURIComponent(filter.value)}&q=${encodeURIComponent(query.value)}`;
      sheet.href = url(`/api/orders.csv${qs}`);
      let data;
      try { data = await api('GET', `/orders${qs}`); } catch (err) { put(table, el('p', { class: 'empty' }, err.message)); return; }
      this.showWaiting(data.waiting);
      put(table, this.ordersTable(data.orders));
    };
    let timer;
    query.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(draw, 250); });
    filter.addEventListener('change', draw);
    put(main,
      el('div', { class: 'page-head' }, el('h1', {}, glyph('cart'), ' Orders'),
        el('span', { class: 'actions' }, el('button', { class: 'btn btn-primary', onclick: () => this.orderRequest() }, glyph('add'), ' Order request'),
          handles.length ? sheet : null)),
      el('p', { class: 'hint' }, handles.length
        ? [`You order for ${handles.join(', ')}: these are the lab's requests, from the request form, Add to order on a chemical, primer or antibody, and chemicals switched to Out. Mark each `, glyph('check'), ' Ordered when you have ordered it, and Received when it arrives; a stock that had run out is then back in stock. Orders of the other labs of your chair group are shown too, marked with their lab; their own lab admins order them.']
        : ['Ask for what the lab needs with ', glyph('add'), ' Order request, or Add to order on a chemical, primer or antibody; a chemical switched to Out is added by itself. Your lab admin orders it. These are the orders of your lab, and of the other labs of its chair group (marked with their lab), and how far each has got.']),
      el('div', { class: 'list-tools' }, filter, query), table);
    await draw();
  },

  ordersTable(rows) {
    if (!rows.length) return el('p', { class: 'empty' }, 'No orders here.');
    const STATUS_LABEL = { requested: 'to order', ordered: 'ordered', received: 'received', cancelled: 'cancelled' };
    return el('table', { class: 'data orders' },
      el('thead', {}, el('tr', {}, ['#', 'What', 'Kind', 'How much', 'Supplier', 'Product number', 'Asked by', 'Status', ''].map((h) => el('th', {}, h)))),
      el('tbody', {}, rows.map((o) => el('tr', { class: `clickable ${['received', 'cancelled'].includes(o.status) ? 'faded' : ''}`, onclick: () => this.openOrder(o) },
        el('td', { class: 'code' }, o.id),
        el('td', {}, o.urgent ? el('span', { class: 'urgent', title: 'Urgent' }, glyph('alert'), ' ') : null, el('b', {}, o.item),
          o.own_lab ? null : el('span', { class: 'lab-tag', title: `${o.lab}'s order, in your chair group: ${o.lab}'s lab admin orders it` }, o.lab),
          o.record_code ? [' ', el('a', { class: 'code-badge', href: `#${o.record_kind}=${o.record_code}`, onclick: (e) => e.stopPropagation() }, o.record_code)] : null,
          o.details ? el('div', { class: 'hint clip' }, o.details) : null,
          o.notes ? el('div', { class: 'hint clip', title: o.notes }, `“${o.notes}”`) : null),
        el('td', {}, o.category), el('td', {}, o.quantity),
        el('td', {}, o.link ? el('a', { href: o.link, target: '_blank', rel: 'noopener noreferrer', onclick: (e) => e.stopPropagation() }, `${o.supplier || 'link'} `, glyph('external')) : o.supplier),
        el('td', {}, el('span', { class: 'mono' }, o.product_number)),
        el('td', {}, `${o.requested_by || '—'} · `, localTime(o.requested_at).slice(0, 10), o.auto ? el('span', { class: 'hint', title: 'Added on marking the chemical out' }, ' (out)') : null,
          this.meta.orders.handles.length > 1 && o.own_lab ? el('div', { class: 'hint' }, o.lab) : null),
        el('td', {}, el('span', { class: `status-pill status-${o.status}` }, STATUS_LABEL[o.status] || o.status),
          o.status === 'ordered' && o.ordered_at ? el('div', { class: 'hint' }, localTime(o.ordered_at).slice(0, 10)) : null),
        el('td', {}, this.orderActions(o))))));
  },

  /** An order: everything about it, its history, and changing it (the lab admin, or the one who asked until it is ordered). */
  async openOrder(o) {
    let full;
    try { full = (await api('GET', `/orders/${o.id}`)).order; } catch (err) { toast(err.message, 'error'); return; }
    const when = (at, by) => (at ? `${localTime(at)}${by ? ` · ${by}` : ''}` : null);
    modal({
      title: `Order ${full.id}: ${full.item}`, wide: true,
      build: (body) => body.append(
        this.facts([['What', full.item], ['Stock', full.record_code ? el('a', { href: `#${full.record_kind}=${full.record_code}`, onclick: () => document.querySelector('.modal-backdrop')?.remove() }, full.record_code) : null],
          ['Kind', full.category], ['How much', full.quantity], ['Supplier', full.supplier], ['Product number', full.product_number],
          ['Details', full.details], ['Link', full.link ? el('a', { href: full.link, target: '_blank', rel: 'noopener noreferrer' }, full.link) : null],
          ['Notes', full.notes], ['Urgent', full.urgent ? 'yes' : null], ['Lab', full.lab],
          ['Asked', when(full.requested_at, full.requested_by) + (full.auto ? ' (on marking the chemical out)' : '')],
          ['Ordered', when(full.ordered_at, full.ordered_by)], ['Received', when(full.received_at, full.received_by)],
          ['Cancelled', full.status === 'cancelled' ? when(full.closed_at, full.closed_by) : null], ['Status', full.status]]),
        el('div', { class: 'actions' }, this.orderActions(full)),
        el('details', { class: 'history' }, el('summary', {}, `History (${full.changes.length})`),
          el('ul', { class: 'plain' }, full.changes.map((c) => el('li', {}, el('span', { class: 'hint' }, `${localTime(c.changed_at)} · ${c.changed_by || '—'}: `), c.what))))),
      buttons: full.can_change ? [{ label: 'Close', kind: 'secondary' }, { label: [glyph('pencil'), ' Edit'], onClick: () => formModal({
        title: `Edit order ${full.id}`, fields: this.orderFields(full),
        submit: async (v) => { await api('PUT', `/orders/${full.id}`, v); this.showOrders(); },
      }) }] : [{ label: 'Close', kind: 'secondary' }],
    });
  },

  async upload(rec, files, caption) {
    const form = new FormData();
    for (const f of files) form.append('file', f, f.name || 'photo.png');
    if (caption) form.append('caption', caption);
    try {
      await api('POST', `/${PLURAL[rec.kind]}/${rec.code}/attachments`, undefined, form);
      if (caption === SDS) toast('Safety data sheet added', 'success', 2500);
      this.reload();
    } catch (err) { toast(`Not attached: ${err.message}`, 'error', 7000); }
  },

  files(rec) {
    // A chemical's safety data sheets are shown in their own section.
    const list = (rec.attachments || []).filter((a) => a.caption !== SDS);
    const zone = el('div', { class: 'files' },
      list.filter((a) => a.image).length ? el('div', { class: 'gallery' }, list.filter((a) => a.image).map((a) => el('figure', {},
        el('img', { src: fileUrl(a.id), loading: 'lazy', alt: a.filename, onclick: () => window.open(fileUrl(a.id), '_blank', 'noopener') }),
        el('figcaption', {}, a.filename)))) : null,
      list.filter((a) => !a.image).length ? el('ul', { class: 'file-list' }, list.filter((a) => !a.image).map((a) => el('li', {},
        el('span', { class: 'file-icon' }, glyph(FILE_ICONS[a.kind] || 'attach')), el('a', { href: a.view ? viewUrl(a.id) : fileUrl(a.id), target: '_blank', rel: 'noopener',
          title: a.view || a.preview ? 'Open it in a new tab' : 'Download, to open in its program' }, a.filename),
        el('span', { class: 'hint' }, ` ${sizeLabel(a.size)} · ${a.created_by || ''}`),
        a.view || a.preview ? el('a', { class: 'hint', href: fileUrl(a.id, true) }, 'download') : null,
        rec.mine && a.mime === 'application/pdf' ? el('button', { class: 'btn btn-secondary btn-sm', title: 'Mark up: draw and write on it (the PDF is kept as it is)', onclick: () => this.markUp(a) }, glyph('pencil'), ' Mark up') : null))) : null,
      rec.mine ? el('label', { class: 'btn btn-secondary btn-sm' }, glyph('attach'), ' Add photos or files…',
        el('input', { type: 'file', multiple: true, hidden: true, onchange: (e) => this.upload(rec, [...e.target.files]) })) : null);
    zone.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); zone.classList.add('drop'); } });
    zone.addEventListener('dragleave', () => zone.classList.remove('drop'));
    zone.addEventListener('drop', (e) => { e.preventDefault(); zone.classList.remove('drop'); if (rec.mine) this.upload(rec, [...e.dataTransfer.files]); });
    return this.section(`Photos and files (${list.length})`, zone);
  },

  /** Mark up a PDF: draw and write on it; the marked-up copy is a new file beside it. */
  markUp(a) {
    Markup.open({
      attachmentId: a.id,
      onSaved: (att) => {
        if (!att) return;
        toast('Marked up. The original PDF is kept, beside the marked-up copy.', 'success', 5000);
        this.reload();
      },
    });
  },

  mentions(rec) {
    if (!rec.mentions?.length) return null;
    return this.section('In the lab notebook', el('ul', { class: 'plain' }, rec.mentions.map((m) => el('li', {},
      el('a', { href: `${ST.notebook}/#note=${m.id}`, target: '_blank', rel: 'noopener' }, glyph('notebook'), ` ${m.title}`),
      el('span', { class: 'hint' }, m.owner ? ` · ${m.owner}` : ' · protocol library')))));
  },

  history(rec) {
    return el('details', { class: 'history' }, el('summary', {}, `History (${rec.changes.length})`),
      el('ul', { class: 'plain' }, rec.changes.map((c) => el('li', {}, el('span', { class: 'hint' }, `${localTime(c.changed_at)} · ${c.changed_by || '—'}: `), c.what))));
  },
};

/*
 * A click in a row's tick column ticks the box there, instead of opening the record as clicking the
 * row does. Only the 13px box used to tick, so a near miss while choosing rows for labels took you out
 * of the list. Caught on the way down, so the row's own click never sees it; a click on the box
 * itself, and a tick cell with no box in it, are left to behave as before.
 */
document.addEventListener('click', (e) => {
  const cell = e.target.closest?.('td.pick');
  if (!cell || e.target.matches('input')) return;
  const box = cell.querySelector('input[type=checkbox]:not(:disabled)');
  if (!box) return;
  e.stopPropagation();
  e.preventDefault();
  box.click();
}, true);

document.addEventListener('DOMContentLoaded', () => App.init());
