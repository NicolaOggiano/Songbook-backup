const KEY = 'songbook:v3';
const STAGES = [['idea','Idea'],['demo','Demo'],['final','Finale']];
const NAV = [['board','▦','Board'],['lyrics','✎','Testi'],['concept','✺','Concept']];
const uid = () => Math.random().toString(36).slice(2, 9);
const fillRange = el => el.style.setProperty('--p', ((el.value - el.min) / ((el.max - el.min) || 1) * 100) + '%');
document.addEventListener('input', e => { if (e.target.type === 'range') fillRange(e.target); });
const STOP = new Set('che non per con una uno gli del dei della nel sul mia mio tua tuo sei sono poi più the and you for that with this are was but your'.split(' '));
const fresh = () => ({ albums: [], album: null, view: 'picker', song: null, cref: null, rn: 4, showR: true, showS: true, split: 0.5, deleted: [], g: null, cid: '', skip: false });

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.albums)) return Object.assign(fresh(), d);
  } catch (e) {}
  try {
    const o = JSON.parse(localStorage.getItem('songbook:v2'));
    if (o && Array.isArray(o.albums)) {
      const s = fresh();
      s.albums = o.albums.map(a => Object.assign({}, a, { pages: a.concept ? [{ id: uid(), title: 'Concept', body: a.concept }] : [] }));
      return s;
    }
  } catch (e) {}
  return fresh();
}
let S = load();

S.album = null;
S.view = 'picker';
S.song = null;
S.cref = null;
let editing = true;
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} schedSync(); }
const cur = () => S.albums.find(a => a.id === S.album);
const go = v => { S.view = v; render(); };

function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) e.append(c);
  return e;
}

function cover(a, size) {
  const hue = [...a.name].reduce((n, c) => n + c.charCodeAt(0), 0) * 7 % 360;
  const bg = a.cover ? 'url(' + a.cover + ')' : 'linear-gradient(135deg,hsl(' + hue + ' 60% 50%),hsl(' + ((hue + 50) % 360) + ' 60% 28%))';
  return h('div', { class: 'cover', style: 'width:' + size + 'px;height:' + size + 'px;font-size:' + size / 2.4 + 'px;background-image:' + bg }, a.cover ? null : a.name[0].toUpperCase());
}

function pickCover(a) {
  const f = h('input', { type: 'file', accept: 'image/*' });
  f.addEventListener('change', () => {
    const file = f.files[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      const m = Math.min(img.width, img.height);
      c.width = c.height = 360;
      c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, 360, 360);
      a.cover = c.toDataURL('image/jpeg', 0.82);
      URL.revokeObjectURL(img.src);
      render();
    };
    img.src = URL.createObjectURL(file);
  });
  f.click();
}

function exportData() {
  const b = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
  const l = h('a', { href: URL.createObjectURL(b), download: 'songbook-backup.json' });
  l.click();
}


function render() {
  const app = document.getElementById('app');

  if (!cur()) S.view = 'picker';

  if (S.view !== 'lyrics' && curAudio) curAudio.pause();

  const gate = cidNow() && !(S.g && S.g.signed) && !S.skip;

  app.replaceChildren(
    ...(gate ? [loginScreen()] : S.view === 'picker' ? [picker()] : shell())
  );

window.updateSongbookInstallBanner?.(!!gate);

  document.querySelectorAll('input[type=range]').forEach(fillRange);

  save();
}
/* ---------- conferma personalizzata ---------- */
function customConfirm(message, title = 'Conferma', confirmText = 'Conferma') {
  return new Promise(resolve => {
    const overlay = h('div', { class: 'ov' },
      h('div', { class: 'mdl' },
        h('h3', {}, title),
        h('p', {}, message),
        h('div', { class: 'mdl-actions' },
          h('button', {
            onclick: () => {
              overlay.remove();
              resolve(false);
            }
          }, 'Annulla'),
          h('button', {
            class: 'danger',
            onclick: () => {
              overlay.remove();
              resolve(true);
            }
          }, confirmText)
        )
      )
    );

    document.body.append(overlay);
  });
}

/* ---------- scelta album ---------- */
async function menu(t, a) {
  document.querySelectorAll('.pop').forEach(p => p.remove());
  const close = () => pop.remove();
  const pop = h('div', { class: 'pop' },
    h('button', { onclick: async () => { close(); const n = prompt('Nuovo nome', a.name); if (n && n.trim()) { a.name = n.trim(); render(); } } }, 'Rinomina'),
    h('button', { onclick: async () => { close(); pickCover(a); } }, 'Cambia copertina'),
    h('button', { onclick: async () => {
      close();
      if (await customConfirm('Eliminare l’album “' + a.name + '” e tutte le sue canzoni?', 'Elimina album', 'Elimina')) {
        S.albums = S.albums.filter(x => x.id !== a.id);
        S.deleted.push(a.id);
        if (S.album === a.id) S.album = null;
        render();
      }
    } }, 'Elimina'));
  t.append(pop);
  setTimeout(() => document.addEventListener('click', close, { once: true }), 0);
}

function picker() {
  const open = a => { S.album = a.id; S.view = 'home'; S.song = null; render(); };
  const tiles = S.albums.map(a => {
    const t = h('div', { class: 'tile' },
      h('button', { class: 'tb', onclick: () => open(a) }, cover(a, 148), h('span', { class: 'tn' }, a.name)),
      h('button', { class: 'dots', 'aria-label': 'Opzioni di ' + a.name, onclick: e => { e.stopPropagation(); menu(t, a); } }, '···'));
    return t;
  });
  const nt = h('div', { class: 'tile new' }, h('button', { class: 'tb' }, h('div', { class: 'cover plus' }), h('span', { class: 'tn' }, 'Nuovo album')));
  nt.firstChild.addEventListener('click', () => {
    const inp = h('input', { placeholder: 'Nome album', 'aria-label': 'Nome del nuovo album', maxlength: 60 });
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter' && inp.value.trim()) {
        const a = { id: uid(), name: inp.value.trim(), pages: [], songs: [] };
        S.albums.push(a); open(a);
      }
      if (e.key === 'Escape') render();
    });
    inp.addEventListener('blur', () => { if (!inp.value.trim()) render(); });
    nt.replaceChildren(h('div', { class: 'cover plus', style: 'width:148px;height:148px;background:var(--panel);border:1px solid var(--border);margin-bottom:10px' }), inp);
    inp.focus();
  }, { once: true });
  return h('div', { class: 'pick' },
    h('div', { class: 'ptop' }, authBtn()),
    h('div', {}, h('small', {}, h('span', { class: 'lg' }, 'S'), 'Songbook'),
      h('h1', {}, S.albums.length ? 'Quale album apri?' : 'Crea il tuo primo album'),
      h('div', { class: 'tiles' }, tiles, nt)));
}

/* ---------- struttura ---------- */
const stageLabel = s => STAGES.find(x => x[0] === s.stage)[1];


function shell() {
  const a = cur();
  const song = a.songs.find(s => s.id === S.song);

  const side = h('nav', { class: 'side' },
    h('button', { class: 'logo' + (S.view === 'home' ? ' on' : ''), onclick: () => go('home') }, cover(a, 28), a.name),
    h('button', { class: 'ni mob' + (S.view === 'home' ? ' on' : ''), onclick: () => go('home') }, h('span', { class: 'ic' }, '⌂'), 'Album'),
    NAV.map(([k, ic, l]) => h('button', { class: 'ni' + (S.view === k ? ' on' : ''), onclick: () => go(k) }, h('span', { class: 'ic' }, ic), l)),
  );

  const sel = h('button', {
    class: 'asel',
    type: 'button',
    'aria-label': 'Tutti gli album',
    style: 'width:' + (a.name.length + 4) + 'ch;min-width:90px;appearance:none;text-align:left;cursor:pointer',
    onclick: () => go('picker')
  }, a.name);

  const top = h('div', { class: 'top' },
    h('button', { class: 'ib', 'aria-label': 'Tutti gli album', onclick: () => go('picker') }, '‹'),
    sel,





h('span', { class: 'sp' }),

!window.songbookIsInstalled?.() ? h('button', {
    class: 'ib install-app-btn',
    title: 'Installa Songbook',
    'aria-label': 'Installa Songbook',
    onclick: () => window.installSongbook?.()
}, 'Installa') : null,

authBtn()
);

  const body = { home, board, lyrics, concept }[S.view](a);

  return [side, top, h('div', { class: 'main' }, body)];
}


const count = (a, k) => a.songs.filter(s => s.stage === k).length;
const sec = (title, label, fn) => h('div', { class: 'sec' }, h('h3', {}, title), label ? h('button', { class: 'ghost', onclick: fn }, label) : null);

/* ---------- home ---------- */
function home(a) {
  return h('div', { class: 'pad' },
    h('div', { class: 'hero' },
      h('button', { class: 'cb', title: 'Cambia copertina', 'aria-label': 'Cambia copertina', onclick: () => pickCover(a) }, cover(a, 108)),
      h('div', {}, h('h1', {}, a.name),
        h('p', { class: 'stats' },
          h('span', {}, h('b', {}, a.songs.length), ' canzoni'),
          h('span', {}, h('b', {}, count(a, 'idea')), ' idee'),
          h('span', {}, h('b', {}, count(a, 'demo')), ' demo'),
          h('span', {}, h('b', {}, count(a, 'final')), ' finali')),
        h('div', { class: 'hb' },
          h('button', { class: 'ghost', onclick: () => { const n = prompt('Nuovo nome dell’album', a.name); if (n && n.trim()) { a.name = n.trim(); render(); } } }, 'Rinomina')))),
    h('div', { class: 'two' },
      h('section', {}, sec('Tracklist', 'Apri board', () => go('board')),
        a.songs.length ? a.songs.map((s, i) => h('button', { class: 'row ' + s.stage, onclick: () => { S.song = s.id; go('lyrics'); } },
          h('span', { class: 'i' }, i + 1), h('span', { class: 'tt' }, s.title),
          h('span', { class: 'pill ' + s.stage }, stageLabel(s)),
          h('span', { class: 'pen' + (s.lyrics ? ' on' : '') }, '✎')))
          : h('p', { class: 'empty' }, 'Ancora nessuna canzone. Aggiungile dalla board.')),
      h('section', {}, sec('Storia dell’album', 'Apri concept', () => go('concept')),
        a.pages.length ? a.pages.slice(0, 3).map(p => h('button', { class: 'pc', onclick: () => { S.cref = { k: 'page', id: p.id }; go('concept'); } },
          h('b', {}, p.title), h('span', {}, p.body || 'Pagina vuota')))
          : h('p', { class: 'empty', style: 'margin-bottom:10px' }, 'Nessuna pagina ancora.'),
        h('div', { style: 'height:16px' }),
        sec('Board', 'Apri board', () => go('board')),
        h('div', { class: 'cnt' }, STAGES.map(([k, l]) => h('div', {}, h('span', { class: 'pill ' + k }, l), h('strong', {}, count(a, k))))))));
}

/* ---------- board ---------- */
function board(a) {
  const cols = STAGES.map(([key, label]) => {
    const items = a.songs.filter(s => s.stage === key);
    const inp = h('input', { class: 'cadd', placeholder: 'Titolo della nuova canzone', 'aria-label': 'Nuova canzone in ' + label, maxlength: 80 });
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter' && inp.value.trim()) {
        a.songs.push({ id: uid(), title: inp.value.trim(), stage: key, lyrics: '' });
        render();
        document.querySelector('[data-col="' + key + '"] .cadd').focus();
      }
    });
    const col = h('div', { class: 'col', 'data-col': key },
      h('div', { class: 'ch' }, label, h('i', {}, items.length)),
      h('div', { class: 'cl' }, items.map(card)), inp);
    let before = null;
    const mark = () => document.querySelectorAll('.ins,.insend').forEach(x => x.classList.remove('ins', 'insend'));
    col.addEventListener('dragover', e => {
      e.preventDefault(); col.classList.add('over'); mark();
      const t = [...col.querySelectorAll('.card:not(.dragging)')].find(c => { const r = c.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
      before = t ? t.dataset.id : null;
      (t || col.querySelector('.cl')).classList.add(t ? 'ins' : 'insend');
    });
    col.addEventListener('dragleave', e => { if (!col.contains(e.relatedTarget)) { mark(); col.classList.remove('over'); } });
    col.addEventListener('drop', e => {
      e.preventDefault(); mark(); col.classList.remove('over');
      const s = a.songs.find(x => x.id === e.dataTransfer.getData('text/plain'));
      if (!s || s.id === before) return;
      a.songs.splice(a.songs.indexOf(s), 1);
      s.stage = key;
      let idx;
      if (before) idx = a.songs.findIndex(x => x.id === before);
      else { let last = -1; a.songs.forEach((x, i) => { if (x.stage === key) last = i; }); idx = last < 0 ? a.songs.length : last + 1; }
      a.songs.splice(idx, 0, s);
      render();
    });
    return col;
  });
  return h('div', { class: 'board' },
    h('div', { class: 'bhead' },
      h('button', { class: 'btn', onclick: () => document.querySelector('[data-col="idea"] .cadd').focus() }, '+ Nuova canzone'),
      h('span', { class: 'meta' }, count(a, 'final') + ' di ' + a.songs.length + ' finite · trascina per ordinare, doppio clic per rinominare')),
    h('div', { class: 'bcols' }, cols));
}

function card(s) {
  const a = cur();
  const i = STAGES.findIndex(x => x[0] === s.stage);
  const move = d => {
    const j = i + d;
    if (j < 0 || j >= STAGES.length) return false;
    s.stage = STAGES[j][0]; render(); return true;
  };
  const same = () => a.songs.filter(x => x.stage === s.stage);
  const nb = d => same()[same().indexOf(s) + d];
  const reorder = d => {
    const t = nb(d);
    if (!t) return false;
    const x = a.songs.indexOf(s), y = a.songs.indexOf(t);
    a.songs[x] = t; a.songs[y] = s; render(); return true;
  };
  const c = h('div', { class: 'card', tabindex: '0', draggable: 'true', 'data-id': s.id },
    h('span', { class: 'dot', style: 'background:var(--' + s.stage + ')' }),
    h('span', { class: 'tt', title: s.title }, s.title),
    h('span', { class: 'acts' },
      h('button', { 'aria-label': 'Elimina canzone', onclick: async () => {
  if (await customConfirm('Eliminare la canzone “' + s.title + '”?', 'Elimina canzone', 'Elimina')) {
    a.songs = a.songs.filter(x => x.id !== s.id);
    idb.del('a:' + ((s.audio && s.audio.rev) || s.id)).catch(() => {});
    render();
  }
} }, '×'),
      h('button', { class: 'lk' + (s.lyrics ? ' on' : ''), 'aria-label': 'Apri il testo', onclick: () => { S.song = s.id; go('lyrics'); } }, '✎')));
  c.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', s.id); setTimeout(() => c.classList.add('dragging'), 0); });
  c.addEventListener('dragend', () => c.classList.remove('dragging'));
  c.addEventListener('dblclick', e => {
    if (e.target.closest('.acts')) return;
    const t = prompt('Nuovo titolo', s.title);
    if (t && t.trim()) { s.title = t.trim(); render(); }
  });
  c.addEventListener('keydown', e => {
    if (e.target !== c) return;
    const v = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if ((v && reorder(v)) || (d && move(d))) { e.preventDefault(); const n = document.querySelector('[data-id="' + s.id + '"]'); if (n) n.focus(); }
  });
  return c;
}

/* ---------- rime (euristica per l’italiano) ---------- */
function rkey(w) {
  w = w.toLowerCase();
  if (w.length < 3 || STOP.has(w)) return null;
  const last = w[w.length - 1];
  if ('àèéìòóù'.includes(last)) return last;
  const g = [...w.matchAll(/[aeiouàèéìòóùáíúîôâ]+/g)];
  if (!g.length) return null;
  const m = g.length >= 2 ? g[g.length - 2] : g[g.length - 1];
  const k = w.slice(m.index);
  return k.length >= 2 ? k : null;
}
function words(text) {
  return [...text.matchAll(/\p{L}+/gu)].map(m => ({ w: m[0], s: m.index, e: m.index + m[0].length, k: rkey(m[0]) }));
}
function groups(text, n) {
  const cnt = new Map();
  for (const x of words(text)) if (x.k) cnt.set(x.k, (cnt.get(x.k) || 0) + 1);
  const ranked = [...cnt].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]);
  const map = new Map();
  ranked.slice(0, n).forEach(([k], i) => map.set(k, i % 6));
  return { map, shown: Math.min(n, ranked.length), total: ranked.length };
}
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function hl(text, g) {
  if (!g) return esc(text);
  let out = '', p = 0;
  for (const x of words(text)) {
    out += esc(text.slice(p, x.s));
    out += x.k && g.map.has(x.k) ? '<mark class="m' + g.map.get(x.k) + '">' + esc(x.w) + '</mark>' : esc(x.w);
    p = x.e;
  }
  return out + esc(text.slice(p));
}

/* ---------- sillabe (italiano, senza sinalefe) ---------- */
const VOW = 'aeiouàèéìíòóùúâêîôû', STRONG = 'aeoàèéòóâêô', ACC = 'ìíùúîû';
function syl(w) {
  if (/^(ciao|miao)$/i.test(w)) return 1;
  let n = 0, prev = null;
  for (const c of w.toLowerCase()) {
    if (!VOW.includes(c)) { prev = null; continue; }
    if (prev === null) n++;
    else if ((STRONG.includes(prev) && (STRONG.includes(c) || ACC.includes(c))) || ACC.includes(prev)) n++;
    prev = c;
  }
  return n;
}
function sylLine(l) {
  if (/^\s*[\[(].*[\])]\s*$/.test(l)) return '';
  const n = (l.match(/\p{L}+/gu) || []).reduce((t, w) => t + syl(w), 0);
  return n || '';
}

/* ---------- sinonimi e rime dal web (Wiktionary, nessun proxy) ---------- */
const webCache = new Map();
const WC = 'songbook:wc';
let wc = {};
try { wc = JSON.parse(localStorage.getItem(WC)) || {}; } catch (e) {}
function wcSet(k, v) {
  wc[k] = v;
  const ks = Object.keys(wc);
  if (ks.length > 150) delete wc[ks[0]];
  try { localStorage.setItem(WC, JSON.stringify(wc)); } catch (e) {}
}
async function WIKI(host, params) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
  try {
    const q = new URLSearchParams(Object.assign({ format: 'json', origin: '*', redirects: '1' }, params));
    const r = await fetch('https://' + host + '/w/api.php?' + q, { signal: c.signal });
    if (!r.ok) throw new Error(host + ': HTTP ' + r.status);
    return await r.json();
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? host + ': timeout' : (e.message.startsWith(host) ? e.message : host + ': ' + e.message));
  } finally { clearTimeout(t); }
}
const wikitext = async (host, title) => { const j = await WIKI(host, { action: 'parse', page: title, prop: 'wikitext' }); return j.parse ? j.parse.wikitext['*'] : null; };
function lemmas(w) {
  const g = [w], r = w.slice(0, -1), t = w.slice(0, -3);
  if (/at[oaie]$/.test(w)) g.push(t + 'are');
  else if (/ut[oaie]$/.test(w)) g.push(t + 'ere');
  else if (/it[oaie]$/.test(w)) g.push(t + 'ire');
  else if (/i$/.test(w)) g.push(r + 'o', r + 'e', r + 'a');
  else if (/e$/.test(w)) g.push(r + 'a');
  return [...new Set(g)].slice(0, 4);
}
function wikiWords(block) {
  const out = [];
  for (const m of block.matchAll(/\{\{(?:l|link|m)\|it\|([^|}]+)/g)) out.push(m[1]);
  for (const m of block.matchAll(/\{\{(?:syn|ant)\|it\|([^}]*)\}\}/g)) m[1].split('|').forEach(x => { if (x && !x.includes('=')) out.push(x); });
  for (const m of block.matchAll(/\[\[([^\]|#]+)/g)) out.push(m[1]);
  return out.map(x => x.trim().toLowerCase()).filter(x => x && /^[\p{L}' -]+$/u.test(x));
}
async function synonyms(w) {
  const [en, it] = await Promise.allSettled([wikitext('en.wiktionary.org', w), wikitext('it.wiktionary.org', w)]);
  if (en.status === 'rejected' && it.status === 'rejected') throw en.reason;
  const syn = [], con = [];
  const T = it.status === 'fulfilled' ? it.value : null;
  if (T) {
    const grab = tag => { const m = T.match(new RegExp('\\{\\{-' + tag + '-\\}\\}([\\s\\S]*?)(?=\\n\\{\\{-|$)')); return m ? wikiWords(m[1]) : []; };
    syn.push(...grab('sin')); con.push(...grab('ant'));
  }
  const E = en.status === 'fulfilled' ? en.value : null;
  const i = E ? E.indexOf('==Italian==') : -1;
  if (i >= 0) {
    let sec = E.slice(i + 11);
    const j = sec.search(/\n==[^=]/);
    if (j >= 0) sec = sec.slice(0, j);
    const grab = hd => { const m = sec.match(new RegExp('={3,5}\\s*' + hd + '\\s*={3,5}\\n([\\s\\S]*?)(?=\\n={2,5}[^=]|$)')); return m ? wikiWords(m[1]) : []; };
    syn.push(...grab('Synonyms')); con.push(...grab('Antonyms'));
  }
  const u = a => [...new Set(a)].filter(x => x !== w);
  return { syn: u(syn), con: u(con) };
}
function guessKeys(w) {
  const k = rkey(w);
  if (!k) return [];
  const m = { 'à': 'a', 'è': 'ɛ', 'é': 'e', 'ì': 'i', 'ò': 'ɔ', 'ó': 'o', 'ù': 'u' };
  if (m[k[0]]) return [m[k[0]] + k.slice(1)];
  if (k[0] === 'e') return [k, 'ɛ' + k.slice(1)];
  if (k[0] === 'o') return [k, 'ɔ' + k.slice(1)];
  return [k];
}
async function rhymeWords(w) {
  let keys = [], guess = false;
  const j = await WIKI('en.wiktionary.org', { action: 'parse', page: w, prop: 'categories' });
  if (j.parse) keys = [...new Set(j.parse.categories.map(c => (c['*'].match(/^Rhymes:Italian\/([^\/]+)$/) || [])[1]).filter(Boolean))].map(k => k.replace(/_/g, ' ')).slice(0, 2);
  if (!keys.length) { keys = guessKeys(w); guess = true; }
  const lists = await Promise.allSettled(keys.map(k => WIKI('en.wiktionary.org', { action: 'parse', page: 'Rhymes:Italian/' + k, prop: 'links' })));
  const out = [];
  for (const r of lists) if (r.status === 'fulfilled' && r.value.parse) for (const l of r.value.parse.links) if (l.ns === 0 && 'exists' in l && /^[a-zà-ú]+$/.test(l['*'])) out.push(l['*']);
  return { list: [...new Set(out)].filter(x => x !== w), keys, guess };
}
function rankSyn(list, w) {
  const n = syl(w);
  return list.map(x => ({ w: x, sc: (syl(x) === n ? 3 : Math.abs(syl(x) - n) === 1 ? 1 : 0) + (x.length <= 9 ? 1 : 0) - (x.includes(' ') ? 3 : 0) }))
    .sort((p, q) => q.sc - p.sc).map(x => x.w);
}
function rankRhy(list, w, used) {
  const n = syl(w);
  const suf = x => { let k = 0; while (k < x.length && k < w.length && x[x.length - 1 - k] === w[w.length - 1 - k]) k++; return k; };
  return list.filter(x => x !== w).map(x => ({ w: x, sc: suf(x) * 2 + (syl(x) === n ? 3 : 0) + (x.length <= 9 ? 1 : 0) - (used.has(x) ? 4 : 0) }))
    .sort((p, q) => q.sc - p.sc).map(x => x.w);
}
function chip(w, cls) {
  const b = h('button', { class: 'chip ' + (cls || ''), title: 'Clic per copiare' }, w, h('small', {}, syl(w)));
  b.addEventListener('click', () => {
    try { navigator.clipboard.writeText(w); } catch (e) {}
    b.classList.add('ok'); setTimeout(() => b.classList.remove('ok'), 700);
  });
  return b;
}
async function lookup(kind, word, out, a, s, text) {
  word = word.trim().toLowerCase();
  const tok = out._t = (out._t || 0) + 1;
  const say = (...n) => { if (out._t === tok) out.replaceChildren(...n.flat(Infinity).filter(Boolean)); };
  if (!word) return say(h('p', { class: 'rh' }, 'Scrivi una parola o mettila sotto il cursore.'));
  const grp = (label, arr, cls) => arr.length ? [h('div', { class: 'lab sub' }, label), h('div', { class: 'chips' }, arr.map(x => chip(x, cls)))] : null;
  const urlFor = c => 'https://sapere.virgilio.it/parole/' + (kind === 'syn' ? 'sinonimi-e-contrari/' : 'rimario/') + encodeURIComponent(c);
  const link = h('a', { class: 'xl', href: urlFor(word), target: '_blank', rel: 'noopener' }, 'Cerca su Virgilio ↗');
  const k = rkey(word);
  const mine = kind === 'rim' && k ? [...new Set(a.songs.flatMap(so => words(so.id === s.id ? text : (so.lyrics || '')).filter(x => x.k === k).map(x => x.w.toLowerCase())))].filter(x => x !== word).slice(0, 20) : [];
  const note = h('p', { class: 'rh', style: 'margin-top:12px' }, 'Clic su una parola per copiarla. Il numero piccolo sono le sillabe; i bordi viola sono i consigli. Fonte: Wiktionary.');
  const show = (data, c) => {
    let body;
    if (kind === 'syn') {
      const all = rankSyn(data.syn, word);
      body = data.syn.length || data.con.length ? [grp('Consigliati', all.slice(0, 10), 'rec'), grp('Altri sinonimi', all.slice(10, 70)), grp('Contrari', data.con.slice(0, 30))] : null;
    } else {
      const used = new Set(words(text).map(x => x.w.toLowerCase())), all = rankRhy(data.list, word, used);
      body = data.list.length || mine.length ? [data.keys && data.keys.length ? h('p', { class: 'rh' }, (data.guess ? 'Rima stimata in ' : 'Rima in ') + data.keys.map(x => '-' + x).join(', ')) : null, grp('Nei tuoi testi', mine, 'mine'), grp('Consigliate', all.slice(0, 12), 'rec'), grp('Altre rime', all.slice(12, 80))] : null;
    }
    say(body ? [c !== word ? h('p', { class: 'rh' }, 'Risultati per “' + c + '”') : null, body, note] : [h('p', { class: 'rh' }, 'Nessun risultato per “' + word + '”.'), link]);
  };
  const cands = kind === 'syn' ? lemmas(word) : [word];
  const hit = cands.find(c => wc[kind + ':' + c]);
  if (hit) return show(wc[kind + ':' + hit], hit);
  say(grp('Nei tuoi testi', mine, 'mine'), h('p', { class: 'rh' }, 'Cerco “' + word + '” sul web…'));
  const res = await Promise.allSettled(cands.map(async c => {
    const d = kind === 'syn' ? await synonyms(c) : await rhymeWords(c);
    const full = (d.syn || []).length || (d.con || []).length || (d.list || []).length;
    if (full) wcSet(kind + ':' + c, d);
    return full ? d : null;
  }));
  const i = res.findIndex(r => r.status === 'fulfilled' && r.value);
  if (i >= 0) return show(res[i].value, cands[i]);
  if (res.some(r => r.status === 'fulfilled')) return show({ syn: [], con: [], list: [] }, word);
  const r0 = res[0].reason;
  const why = r0 && r0.message ? r0.message : String(r0);
  say(grp('Nei tuoi testi', mine, 'mine'), h('p', { class: 'rh' }, 'Non riesco a collegarmi a Wiktionary.'), h('p', { class: 'rh' }, 'Dettagli: ' + why), link);
}

/* ---------- player ---------- */
let curAudio = null;
function playerBar(s) {
  const au = new Audio();
  au.preload = 'metadata';
  if (curAudio) curAudio.pause();
  curAudio = au;
  let url = null, drag = false;
  const akey = () => 'a:' + ((s.audio && s.audio.rev) || s.id);
  const fmt = t => isFinite(t) ? Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') : '0:00';
  const pp = h('button', { class: 'pp', 'aria-label': 'Riproduci', disabled: 'disabled' }, '▶');
  const seek = h('input', { class: 'seek', type: 'range', min: 0, max: 1000, value: 0, step: 1, 'aria-label': 'Posizione', disabled: 'disabled' });
  const tm = h('span', { class: 'ptime' }, '0:00 / 0:00');
  const vol = h('input', { class: 'pvol', type: 'range', min: 0, max: 100, value: 80, 'aria-label': 'Volume' });
  const nm = h('span', { class: 'pname' });
  const up = h('button', { class: 'track-action' }, 'Carica traccia');
  const rm = h('button', { class: 'track-action danger', 'aria-label': 'Rimuovi la traccia', title: 'Rimuovi la traccia' }, 'Rimuovi traccia');
  const note = h('button', { class: 'track-note', 'aria-label': 'Opzioni traccia', title: 'Opzioni traccia' }, '♫');
  const actions = h('div', { class: 'track-actions' }, note, h('div', { class: 'track-menu' }, up, rm));
  note.addEventListener('click', () => actions.classList.toggle('open'));
  const ui = () => {
    const has = !!url;
    pp.disabled = !has; seek.disabled = !has; rm.style.display = has ? '' : 'none';
    nm.textContent = has ? ((s.audio && s.audio.name) || 'Traccia') : 'Nessuna traccia caricata';
    up.textContent = has ? 'Sostituisci' : 'Carica traccia';
    pp.textContent = au.paused ? '▶' : '⏸';
    pp.setAttribute('aria-label', au.paused ? 'Riproduci' : 'Pausa');
    tm.textContent = fmt(au.currentTime) + ' / ' + fmt(au.duration);
    if (!drag) seek.value = au.duration ? au.currentTime / au.duration * 1000 : 0;
    fillRange(seek);
  };
  const setBlob = b => {
    if (url) URL.revokeObjectURL(url);
    url = b ? URL.createObjectURL(b) : null;
    if (url) au.src = url; else { au.pause(); au.removeAttribute('src'); au.load(); }
    ui();
  };
  ['timeupdate', 'play', 'pause', 'ended', 'loadedmetadata', 'durationchange'].forEach(e => au.addEventListener(e, ui));
  pp.addEventListener('click', () => { if (au.paused) au.play().catch(() => {}); else au.pause(); });
  seek.addEventListener('input', () => { drag = true; if (au.duration) au.currentTime = seek.value / 1000 * au.duration; });
  seek.addEventListener('change', () => { drag = false; });
  vol.addEventListener('input', () => { au.volume = vol.value / 100; });
  au.volume = 0.8;
  up.addEventListener('click', () => {
    actions.classList.remove('open');
    const f = h('input', {
      type: 'file',
      accept: '.mp3,.wav,.m4a,.aac,.flac,.ogg,.opus,.aiff,.aif,.wma'
    });
    f.addEventListener('change', async () => {
      const file = f.files && f.files[0];
      if (!file) return;

      const ext = (file.name.split('.').pop() || '').toLowerCase();
      const allowed = ['mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg', 'opus', 'aiff', 'aif', 'wma'];
      if (!allowed.includes(ext) || (file.type && file.type.startsWith('video/'))) {
        alert('Seleziona un file audio (MP3, WAV, M4A, AAC, FLAC, OGG, OPUS, AIFF o WMA). I video non sono supportati.');
        return;
      }

      try {
        const rev = uid() + uid();
        const old = s.audio && s.audio.rev;
        await idb.put('a:' + rev, file);
        s.audio = { name: file.name, rev };
        if (old) idb.del('a:' + old).catch(() => {});
        save();
        setBlob(file);
      } catch (e) {
        console.error('Errore caricamento audio:', e);
        alert('Non riesco a salvare questa traccia. Controlla lo spazio disponibile sul dispositivo e riprova.');
      }
    });
    f.click();
  });
rm.addEventListener('click', async () => {
  actions.classList.remove('open');
  if (!await customConfirm('Rimuovere la traccia audio da “' + s.title + '”?', 'Rimuovi audio', 'Rimuovi')) return;
  try { await idb.del(akey()); } catch (e) {}
  delete s.audio;
  save();
  setBlob(null);
});
  idb.get(akey()).then(b => { if (b) setBlob(b); }).catch(() => {});
  ui();
  return h('div', { class: 'plr' }, pp, tm, seek, vol, nm, actions);
}

/* ---------- menu versioni nel titolo ---------- */
function openVersionMenu(song, songs = [song]) {
  if (!song.vs) {
    song.vn = song.vn || 0;
    song.vs = (song.versions || []).map(v => ({ n: v.n || ++song.vn, name: v.name || '', text: v.text }));
    song.vs.push({ n: ++song.vn, name: '', text: song.lyrics || '' });
    song.vcur = song.vs[song.vs.length - 1].n;
    delete song.versions;
  }
  const label = v => v.name || 'Versione ' + v.n;
  const overlay = h('div', { class: 'version-sheet-overlay', onclick: e => { if (e.target === overlay) overlay.remove(); } });
  const sheet = h('div', { class: 'version-sheet' });
  const close = () => overlay.remove();
  const heading = h('div', { class: 'version-sheet-title' }, song.title);
  const row = (txt, fn, cls = '') => h('button', { class: 'version-sheet-row ' + cls, onclick: fn }, txt);
  const change = () => {
    sheet.replaceChildren(heading,
      h('div', { class: 'version-sheet-subtitle' }, 'Cambia versione'),
      ...song.vs.map(v => row(label(v) + (v.n === song.vcur ? '  ✓' : ''), () => {
        song.vcur = v.n;
        S.song = song.id;
        close();
        render();
      }, v.n === song.vcur ? 'selected' : '')));
  };
  const changeSong = () => {
    sheet.replaceChildren(heading,
      h('div', { class: 'version-sheet-subtitle' }, 'Cambia canzone'),
      ...songs.map(item => row(item.title + (item.id === song.id ? '  ✓' : ''), () => {
        S.song = item.id;
        close();
        render();
      }, item.id === song.id ? 'selected' : '')));
  };
  const showMain = () => {
    sheet.replaceChildren(heading,
      row('Cambia canzone', changeSong),
      row('+ Nuova versione', () => {
        const current = song.vs.find(v => v.n === song.vcur) || song.vs[0];
        const v = { n: ++song.vn, name: '', text: current ? current.text : song.lyrics || '' };
        song.vs.push(v); song.vcur = v.n; close(); render();
      }, 'accent'),
      row('Cambia versione', change),
      row('Rinomina', () => {
        const v = song.vs.find(x => x.n === song.vcur) || song.vs[0];
        const n = prompt('Nome della versione', label(v));
        if (n !== null) { v.name = n.trim(); close(); render(); }
      }),
      row('Elimina versione', async () => {
        if (song.vs.length < 2) { close(); alert('Deve rimanere almeno una versione.'); return; }
        const v = song.vs.find(x => x.n === song.vcur) || song.vs[0];
        close();
        if (await customConfirm('Eliminare la versione “' + label(v) + '”? Il suo testo andrà perso.', 'Elimina versione', 'Elimina')) {
          song.vs.splice(song.vs.indexOf(v), 1);
          song.vcur = song.vs[song.vs.length - 1].n;
          render();
        }
      }, 'danger'));
  };
  showMain();
  overlay.append(sheet);
  document.body.append(overlay);
}

/* ---------- testi ---------- */
function lyrics(a) {
  if (!a.songs.length) return h('div', { class: 'pad' }, h('p', { class: 'empty' }, 'Aggiungi una canzone dalla board per scrivere il suo testo.'));
  const s = a.songs.find(x => x.id === S.song) || a.songs[0];
  S.song = s.id;
  if (!s.vs) {
    s.vn = s.vn || 0;
    s.vs = (s.versions || []).map(v => ({ n: v.n || ++s.vn, name: v.name || '', text: v.text }));
    s.vs.push({ n: ++s.vn, name: '', text: s.lyrics || '' });
    s.vcur = s.vs[s.vs.length - 1].n;
    delete s.versions;
  }
  const cv = () => s.vs.find(v => v.n === s.vcur) || s.vs[0];
  const pre = h('pre', { class: 'hl', 'aria-hidden': 'true' });
  const gut = h('div', { class: 'gut', 'aria-hidden': 'true' });
  const ta = h('textarea', { class: 'ed', wrap: 'off', spellcheck: 'false', placeholder: 'Scrivi qui il testo…', 'aria-label': 'Testo di ' + s.title });
  ta.value = cv().text; s.lyrics = ta.value;
  const side = h('aside', { class: 'rp' });
  const sn = h('span', { class: 'sn' });
  const paint = () => {
    const g = S.showR ? groups(ta.value, S.rn) : null;
    pre.innerHTML = hl(ta.value, g) + '\n';
    sn.textContent = g ? g.shown + '/' + g.total : '';
    if (S.showS) gut.innerHTML = ta.value.split('\n').map(l => '<div>' + sylLine(l) + '</div>').join('');
    pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; gut.scrollTop = ta.scrollTop;
  };
  const box = (title, kind) => {
    const inp = h('input', { placeholder: 'Scrivi una parola…', 'aria-label': title, maxlength: 40 });
    const out = h('div', { class: 'bx' }, h('p', { class: 'rh' }, 'Metti il cursore su una parola del testo o scrivila qui.'));
    const run = () => lookup(kind, inp.value, out, a, s, ta.value);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    return { inp, run, el: h('section', { class: 'rbox' }, h('div', { class: 'lab' }, title),
      h('div', { class: 'npr' }, inp, h('button', { class: 'btn sq', 'aria-label': 'Cerca ' + title, onclick: run }, h('span', { class: 'search-icon' }, '⌕'))), out) };
  };
  const bs = box('Sinonimi', 'syn'), br = box('Rime', 'rim');
  const grip = h('div', { class: 'grip', role: 'separator', 'aria-orientation': 'horizontal', 'aria-label': 'Ridimensiona i riquadri', tabindex: '0' });
  const apply = f => { bs.el.style.flex = f + ' 1 0'; br.el.style.flex = (1 - f) + ' 1 0'; };
  const setSplit = f => {
    const tot = (bs.el.offsetHeight + br.el.offsetHeight) || 1, lo = Math.min(110 / tot, 0.5);
    S.split = Math.max(lo, Math.min(1 - lo, f));
    apply(S.split);
  };
  apply(S.split || 0.5);
  grip.addEventListener('pointerdown', e => {
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    const y0 = e.clientY, h0 = bs.el.offsetHeight, tot = (h0 + br.el.offsetHeight) || 1;
    const move = ev => setSplit((h0 + ev.clientY - y0) / tot);
    const up = () => { grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); save(); };
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
  });
  grip.addEventListener('keydown', e => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault(); setSplit((S.split || 0.5) + (e.key === 'ArrowUp' ? -0.05 : 0.05)); save();
  });
  side.append(bs.el, grip, br.el);
  let tm, lastW = '';
  const rhymes = () => {
    const pos = ta.selectionStart;
    const w = words(ta.value).find(x => pos >= x.s && pos <= x.e);
    if (!w || w.w.length < 3 || w.w.toLowerCase() === lastW) return;
    lastW = w.w.toLowerCase();
    bs.inp.value = br.inp.value = lastW;
    clearTimeout(tm);
    tm = setTimeout(() => { bs.run(); br.run(); }, 350);
  };
  ta.addEventListener('input', () => { s.lyrics = ta.value; cv().text = ta.value; save(); paint(); });
  ta.addEventListener('scroll', () => { pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; gut.scrollTop = ta.scrollTop; });
  ['keyup', 'click', 'focus'].forEach(ev => ta.addEventListener(ev, rhymes));

  const songSel = h('select', { 'aria-label': 'Canzone', onchange: e => { S.song = e.target.value; render(); } },
    a.songs.map(x => h('option', { value: x.id, selected: x.id === s.id }, x.title)));
  const vname = v => v.name || 'Versione ' + v.n;
  const vers = h('select', { 'aria-label': 'Versioni' });
  const vedit = h('button', { class: 'ib', title: 'Rinomina la versione', 'aria-label': 'Rinomina la versione' }, '✎');
  const vdel = h('button', { class: 'ib', title: 'Elimina la versione', 'aria-label': 'Elimina la versione' }, '🗑');
  const fillVers = () => {
    vers.replaceChildren(...s.vs.map(v => h('option', { value: v.n }, vname(v))));
    vers.value = String(cv().n);
    vdel.disabled = s.vs.length < 2;
  };
  const loadV = () => { ta.value = cv().text; s.lyrics = ta.value; save(); paint(); fillVers(); };
  vers.addEventListener('change', () => { s.vcur = +vers.value; loadV(); });
  const dup = () => { const v = { n: ++s.vn, name: '', text: ta.value }; s.vs.push(v); s.vcur = v.n; loadV(); };
  vedit.addEventListener('click', () => {
    const v = cv(), n = prompt('Nome della versione', vname(v));
    if (n !== null) { v.name = n.trim(); save(); fillVers(); }
  });
vdel.addEventListener('click', async () => {
  if (s.vs.length < 2) return;
  const v = cv();
  if (await customConfirm('Eliminare la versione “' + vname(v) + '”? Il suo testo andrà perso.', 'Elimina versione', 'Elimina')) {
    s.vs.splice(s.vs.indexOf(v), 1);
    s.vcur = s.vs[s.vs.length - 1].n;
    loadV();
  }
});
  fillVers();
  ta.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); } });
  const rb = h('button', { class: 'ghost' + (S.showR ? ' on' : ''), onclick: () => { S.showR = !S.showR; rb.classList.toggle('on', S.showR); rimeControls.hidden = !S.showR; paint(); save(); } }, 'Evidenzia rime');
  const range = h('input', { type: 'range', min: 1, max: 8, value: S.rn, 'aria-label': 'Gruppi di rime mostrati' });
  const rimeControls = h('div', { class: 'rime-controls' }, h('span', { class: 'lab' }, 'Gruppi'), range, sn);
  rimeControls.hidden = !S.showR;
  range.addEventListener('input', () => { S.rn = +range.value; paint(); save(); });
  const ew = h('div', { class: 'edwrap' + (S.showS ? ' g' : '') }, gut, pre, ta);
  const sb = h('button', { class: 'ghost' + (S.showS ? ' on' : ''), onclick: () => { S.showS = !S.showS; sb.classList.toggle('on', S.showS); ew.classList.toggle('g', S.showS); paint(); save(); } }, 'Sillabe');
  paint();
  const lyr = h('div', { class: 'lyr' });
  const dictTitle = h('strong', {}, 'Sinonimi');
  const closeDict = () => {
    // A chiusura completata, azzera sempre la posizione del pannello:
    // alla prossima apertura deve ripartire dal bordo superiore.
    side.style.setProperty('--dict-drag-y', '0px');
    side.classList.remove('dict-dragging');
    draggingDict = false;
    dragCurrentY = 0;
    lyr.classList.remove('dict-open', 'dict-syn', 'dict-rim');
  };
  const dictHandle = h('div', { class: 'dict-handle', 'aria-hidden': 'true' });
  const dictHeadRow = h('div', { class: 'dict-head-row' },
    h('button', { class: 'ib', 'aria-label': 'Torna al testo', onclick: closeDict }, '‹'),
    dictTitle);
  const dictHead = h('div', { class: 'dict-head' }, dictHandle, dictHeadRow);
  side.prepend(dictHead);
  const dictScrim = h('div', { class: 'dict-scrim', onclick: closeDict });

  // Trascinamento reale del bottom sheet: segue il dito e si chiude superata la soglia.
  let dragStartY = 0, dragCurrentY = 0, draggingDict = false;
  const startDictDrag = e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    draggingDict = true;
    dragStartY = e.clientY;
    dragCurrentY = 0;
    side.classList.add('dict-dragging');
    side.style.setProperty('--dict-drag-y', '0px');
    try { dictHead.setPointerCapture(e.pointerId); } catch (_) {}
    e.preventDefault();
  };
  const moveDictDrag = e => {
    if (!draggingDict) return;
    dragCurrentY = Math.max(0, e.clientY - dragStartY);
    side.style.setProperty('--dict-drag-y', dragCurrentY + 'px');
  };
  const finishDictDrag = () => {
    if (!draggingDict) return;
    draggingDict = false;
    if (dragCurrentY > 85) {
      closeDict();
    } else {
      side.style.setProperty('--dict-drag-y', '0px');
    }
    dragCurrentY = 0;
    side.classList.remove('dict-dragging');
  };
  dictHead.addEventListener('pointerdown', startDictDrag);
  dictHead.addEventListener('pointermove', moveDictDrag);
  dictHead.addEventListener('pointerup', finishDictDrag);
  dictHead.addEventListener('pointercancel', finishDictDrag);
  const dictButton = (label, tab) => h('button', {
    class: 'dict-btn',
    onclick: () => {
      const same = lyr.classList.contains('dict-open') && lyr.classList.contains('dict-' + tab);
      if (!same) {
        // Reset prima di rendere visibile il bottom sheet: non riutilizzare
        // l'ultima coordinata con cui era stato trascinato in chiusura.
        side.style.setProperty('--dict-drag-y', '0px');
        side.classList.remove('dict-dragging');
        draggingDict = false;
        dragCurrentY = 0;
      }
      lyr.classList.toggle('dict-open', !same);
      lyr.classList.toggle('dict-syn', !same && tab === 'syn');
      lyr.classList.toggle('dict-rim', !same && tab === 'rim');
      if (!same) {
        dictTitle.textContent = tab === 'syn' ? 'Sinonimi' : 'Rime';
        (tab === 'syn' ? bs.inp : br.inp).focus({ preventScroll: true });
      }
    }
  }, label);
  const dictBar = h('div', { class: 'dict-bar' }, dictButton('Sinonimi', 'syn'), dictButton('Rime', 'rim'));
  lyr.append(
    h('div', { class: 'tb2' },
      h('button', { class: 'song-version-trigger', onclick: () => openVersionMenu(s, a.songs), 'aria-label': 'Cambia canzone o gestisci versioni di ' + s.title },
        h('strong', {}, s.title),
        h('span', { class: 'song-version-caret' }, '▾'),
        h('small', {}, vname(cv())))),
    h('div', { class: 'sch' }, rb, sb, rimeControls),
    h('div', { class: 'lbody' }, ew, side),
    dictBar,
    playerBar(s),
    dictScrim
  );
  return lyr;
}

/* ---------- immagini (salvate nel browser, in IndexedDB) ---------- */
const idb = {
  db: null,
  open() {
    return this.db || (this.db = new Promise((res, rej) => {
      const r = indexedDB.open('songbook', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('img');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
  },
  async run(mode, fn) {
    const d = await this.open();
    return new Promise((res, rej) => {
      const t = d.transaction('img', mode), q = fn(t.objectStore('img'));
      t.oncomplete = () => res(q && q.result);
      t.onerror = () => rej(t.error);
    });
  },
  put(k, v) { return this.run('readwrite', s => s.put(v, k)); },
  get(k) { return this.run('readonly', s => s.get(k)); },
  del(k) { return this.run('readwrite', s => s.delete(k)); }
};
function shrink(file) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const x = c.getContext('2d');
      x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      c.toBlob(b => b ? res(b) : rej(new Error('img')), 'image/jpeg', 0.85);
    };
    img.onerror = () => rej(new Error('img'));
    img.src = URL.createObjectURL(file);
  });
}
function addImages(item) {
  const f = h('input', { type: 'file', accept: 'image/*', multiple: 'multiple' });
  f.addEventListener('change', async () => {
    for (const file of f.files) {
      try { const id = uid() + uid(); await idb.put(id, await shrink(file)); item.imgs.push({ id }); }
      catch (e) { alert('Non riesco a salvare “' + file.name + '”.'); }
    }
    render();
  });
  f.click();
}
function zoom(url) {
  const o = h('div', { style: 'position:fixed;inset:0;z-index:20;background:rgba(0,0,0,.88);display:grid;place-items:center;cursor:zoom-out', onclick: () => o.remove() },
    h('img', { src: url, alt: 'Immagine ingrandita', style: 'max-width:92vw;max-height:92vh;border-radius:8px' }));
  document.body.append(o);
}
function gallery(item) {
  if (!item.imgs.length) return null;
  return h('div', { class: 'gal' }, item.imgs.map(im => {
    const img = h('img', { alt: 'Immagine del concept' });
    idb.get(im.id).then(b => { if (b) img.src = URL.createObjectURL(b); });
    img.addEventListener('click', () => { if (img.src) zoom(img.src); });
    const del = h('button', { class: 'gx', 'aria-label': 'Rimuovi immagine', onclick: e => { e.stopPropagation(); item.imgs.splice(item.imgs.indexOf(im), 1); idb.del(im.id); render(); } }, '×');
    return h('div', { class: 'gi' }, img, editing ? del : null);
  }));
}

/* ---------- concept ---------- */
function concept(a) {
  const sel = S.cref;
  let item = null;
  if (sel && sel.k === 'page') {
    const p = a.pages.find(x => x.id === sel.id);
    if (p) item = { t: p.title, b: p.body, page: true, imgs: p.imgs || (p.imgs = []), set: (t, b) => { p.title = t; p.body = b; },
      del: async () => {
  if (await customConfirm('Eliminare la pagina “' + p.title + '”?', 'Elimina concept', 'Elimina')) {
    p.imgs.forEach(i => idb.del(i.id));
    a.pages = a.pages.filter(x => x !== p);
    S.cref = null;
    render();
  }
} };
  } else if (sel && sel.k === 'song') {
    const so = a.songs.find(x => x.id === sel.id);
    if (so) item = { t: so.title, b: so.concept || '', imgs: so.cimgs || (so.cimgs = []), set: (t, b) => { so.concept = b; },
      del: async () => {
  if (await customConfirm('Svuotare il concept di “' + so.title + '”, immagini comprese?', 'Elimina concept', 'Elimina')) {
    so.cimgs.forEach(i => idb.del(i.id));
    so.cimgs = [];
    so.concept = '';
    render();
  }
} };
  }
  if (!item && a.pages.length && !(sel && sel.k) && !window.matchMedia('(max-width: 700px)').matches) { S.cref = { k: 'page', id: a.pages[0].id }; return concept(a); }
  const np = h('input', { placeholder: 'Titolo della nuova pagina…', 'aria-label': 'Titolo della nuova pagina', maxlength: 80 });
  const addp = () => {
    const t = np.value.trim();
    if (!t) return;
    const p = { id: uid(), title: t, body: '' };
    a.pages.push(p); S.cref = { k: 'page', id: p.id }; render(); setTimeout(() => { const t = document.querySelector('.crb input'); if (t) t.focus(); }, 0);
  };
  np.addEventListener('keydown', e => { if (e.key === 'Enter') addp(); });
  const pick = ref => () => { S.cref = ref; render(); };
  const left = h('aside', { class: 'cl2' },
    h('div', { class: 'lab' }, 'Storia dell’album'),
    h('div', { class: 'npr' }, np, h('button', { class: 'btn sq', 'aria-label': 'Aggiungi pagina', onclick: addp }, '+')),
    a.pages.map(p => h('button', { class: 'li' + (sel && sel.k === 'page' && sel.id === p.id ? ' on' : ''), 'data-pid': p.id, onclick: pick({ k: 'page', id: p.id }) }, p.title)),
    h('div', { class: 'lab', style: 'margin-top:24px;margin-bottom:8px' }, 'Concept delle canzoni'),
    a.songs.map(so => h('button', { class: 'li' + (sel && sel.k === 'song' && sel.id === so.id ? ' on' : ''), onclick: pick({ k: 'song', id: so.id }) },
      h('i', { class: 'd' + (so.concept ? ' on' : '') }), so.title)));
  let right;
  if (!item) {
    right = h('div', { class: 'crb' }, h('p', { class: 'empty', style: 'white-space:normal' }, 'Crea una pagina per la storia dell’album, oppure scegli una canzone per scrivere il suo concept.'));
  } else {
    let body;
    if (editing) {
      const ti = h('input', { value: item.t, 'aria-label': 'Titolo', style: 'width:100%;margin-bottom:12px;font-weight:600' });
      const ta = h('textarea', { placeholder: 'Scrivi liberamente: temi, transizioni, perché esiste questa traccia…' });
      ta.value = item.b;
      ta.addEventListener('input', () => { item.set(item.t, ta.value); save(); });
      ti.addEventListener('input', () => {
        item.t = ti.value; item.set(ti.value, ta.value); save();
        const b = document.querySelector('[data-pid="' + sel.id + '"]'); if (b) b.textContent = ti.value || 'Senza titolo';
        const hh = document.querySelector('.crh h2'); if (hh) hh.textContent = ti.value || 'Senza titolo';
      });

      body = h('div', { class: 'crb', style: 'display:flex;flex-direction:column;white-space:normal' }, item.page ? ti : null, ta, gallery(item));
    } else {
      body = h('div', { class: 'crb' }, item.b || h('span', { class: 'rh' }, 'Ancora vuota. Premi Modifica per scrivere.'), gallery(item));
    }
    right = h('div', { class: 'cr' },
      h('div', { class: 'crh' },
        h('button', { class: 'concept-back ib', 'aria-label': 'Torna ai concept', onclick: () => { S.cref = null; render(); } }, '‹'),
        h('h2', {}, item.t),
        h('button', { class: 'ghost', onclick: () => addImages(item) }, '+ Immagine'),

        h('button', { class: 'ghost', onclick: item.del }, item.page ? 'Elimina' : 'Svuota')),
      body);
  }
  return h('div', { class: 'conc' + (item ? ' concept-detail' : ' concept-list') }, left, right);
}

/* ---------- Google Drive: accesso e sincronizzazione ---------- */

const WORKER = 'https://songbook-backend.oggiano-nicola07.workers.dev';
const API = WORKER + '/api/drive/v3';
const UP = WORKER + '/api/upload/drive/v3';
const SESSION_KEY = 'songbook:session';

const cidNow = () => location.protocol === 'https:' && location.hostname === 'nicolaoggiano.github.io' ? 'github-pages' : '';

const G = {
  token: localStorage.getItem(SESSION_KEY) || null,
  state: S.g && S.g.signed ? 'sync' : 'out',
  msg: '',
  busy: false,
  t: null,
  quiet: 0,

  ws: null,
  wsRetry: null,
  wsPending: null,
  fromRealtime: 0
};

const LABEL = {
  sync: 'Sincronizzo…',
  ok: 'Sincronizzato',
  err: 'Errore'
};

const hashOf = o => {
  const t = JSON.stringify(o);
  let x = 5381;
  for (let i = 0; i < t.length; i++) x = ((x << 5) + x + t.charCodeAt(i)) | 0;
  return x + ':' + t.length;
};

const pack = a => {
  const r = Object.assign({}, a);
  delete r.sync;
  return r;
};

const canSync = () => !!(S.g && S.g.signed && G.token);

const GLOGO = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

function gBtn(big) {
  const b = h('button', {
    class: 'gbtn ' + (big ? 'big' : 'sm'),
    'aria-label': 'Accedi con Google',
    onclick: signIn
  });
  const ic = h('span', { style: 'display:inline-flex' });
  ic.innerHTML = GLOGO;
  b.append(ic, h('span', { class: 'gl' }, 'Accedi con Google'));
  return b;
}

function fillAuth(el) {
  const on = canSync() && G.state !== 'out' && G.state !== 'off';

  if (!on) {
    el.replaceChildren(gBtn(false));
    return;
  }

  el.replaceChildren(
    h('button', {
      class: 'ghost cloud',
      'data-st': G.state,
      title: 'Google Drive: ' + LABEL[G.state],
      'aria-label': 'Account Google e sincronizzazione',
      onclick: openSync
    },
      h('span', { class: 'av' }, (S.g.email || '?')[0]),
      h('i', { class: 'cd' }),
      h('span', { class: 'lb' }, LABEL[G.state])
    )
  );
}

function authBtn() {
  const el = h('span', { class: 'auth' });
  fillAuth(el);
  return el;
}

function loginScreen() {
  return h('div', { class: 'login' },
    h('span', { class: 'lg' }, 'S'),
    h('h1', {}, 'Songbook'),
    h('p', {}, 'Accedi per ritrovare album, testi e tracce su tutti i tuoi dispositivi.'),
    gBtn(true)
  );
}

function setState(st, msg) {
  G.state = st;
  G.msg = msg || '';
  document.querySelectorAll('.auth').forEach(fillAuth);
  if (G.redraw) G.redraw();
}


async function connectRealtime() {
  if (!G.token) return;

  if (
    G.ws &&
    (G.ws.readyState === WebSocket.OPEN ||
     G.ws.readyState === WebSocket.CONNECTING)
  ) return;

  try {
    const response = await fetch(
      WORKER + '/api/realtime-ticket',
      {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + G.token
        }
      }
    );

    if (!response.ok) {
      throw new Error('Impossibile ottenere il ticket realtime');
    }

    const data = await response.json();

    const wsUrl = WORKER.replace(/^https:/, 'wss:')
      .replace(/^http:/, 'ws:') +
      '/realtime?ticket=' + encodeURIComponent(data.ticket);

    const ws = new WebSocket(wsUrl);
    G.ws = ws;

    ws.onopen = () => {
      console.log('Songbook realtime connesso');
    };

    ws.onmessage = async event => {
      let message;

      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }

      if (message.type !== 'sync') return;

if (G.busy) {
  clearTimeout(G.wsPending);

  const retryPending = () => {
    if (!G.token) {
      G.wsPending = null;
      return;
    }

    if (G.busy) {
      G.wsPending = setTimeout(retryPending, 1500);
      return;
    }

    G.wsPending = null;
    receiveRealtimeSync();
  };

  G.wsPending = setTimeout(retryPending, 1500);
  return;
}

      await receiveRealtimeSync();
    };

    ws.onclose = () => {
      if (G.ws === ws) G.ws = null;

      if (G.token) {
        clearTimeout(G.wsRetry);
        G.wsRetry = setTimeout(connectRealtime, 3000);
      }
    };

    ws.onerror = error => {
      console.error('Errore WebSocket Songbook:', error);
    };

  } catch (error) {
    console.error('Connessione realtime non riuscita:', error);

    if (G.token) {
      clearTimeout(G.wsRetry);
      G.wsRetry = setTimeout(connectRealtime, 5000);
    }
  }
}

async function receiveRealtimeSync() {
  if (!G.token || G.busy) return;

  G.fromRealtime++;

  try {
    await syncNow();
  } finally {
    G.fromRealtime--;
  }
}

function notifyRealtime() {
  if (
    G.ws &&
    G.ws.readyState === WebSocket.OPEN
  ) {
    G.ws.send(JSON.stringify({
      type: 'sync'
    }));
  }
}


function schedSync() {
  if (G.busy || Date.now() < G.quiet || !canSync()) return;
  clearTimeout(G.t);
  G.t = setTimeout(syncNow, 4000);
}

/* ---------- Comunicazione con il Worker ---------- */

async function gfetch(url, opt) {
  opt = opt || {};

  const headers = Object.assign(
    { Authorization: 'Bearer ' + G.token },
    opt.headers || {}
  );

  const r = await fetch(url, Object.assign({}, opt, { headers }));

  if (r.status === 401) {
    G.token = null;
    localStorage.removeItem(SESSION_KEY);
    throw new Error('auth');
  }

  if (!r.ok) {
    let detail = '';

    try {
      const j = await r.clone().json();
      const value = j.error ?? j.message ?? '';

      detail = typeof value === 'string'
        ? value
        : JSON.stringify(value);
    } catch (e) {}

    throw new Error(
      detail || 'Errore del servizio: ' + r.status
    );
  }

  return r;
}

/* ---------- Spazio privato Google Drive ---------- */

async function ensureFolder() {
  return 'appDataFolder';
}

async function listFolder(folder) {
  const out = [];
  let pt = '';

  do {
    const q = encodeURIComponent("'" + folder + "' in parents and trashed=false");

    const j = await (
      await gfetch(
        API + '/files?q=' + q +
        '&spaces=appDataFolder' +
        '&pageSize=1000&fields=nextPageToken,files(id,name,version)' +
        (pt ? '&pageToken=' + encodeURIComponent(pt) : '')
      )
    ).json();

    out.push(...(j.files || []));
    pt = j.nextPageToken || '';
  } while (pt);

  return out;
}

async function putJson(name, obj, fid, folder) {
  const meta = fid
    ? {}
    : {
        name,
        parents: [folder],
        mimeType: 'application/json'
      };

  const body =
    '--sbnd\r\n' +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(meta) + '\r\n' +
    '--sbnd\r\n' +
    'Content-Type: application/json\r\n\r\n' +
    JSON.stringify(obj) + '\r\n' +
    '--sbnd--';

  const r = await gfetch(
    UP + '/files' +
    (fid ? '/' + fid : '') +
    '?uploadType=multipart&fields=id,version',
    {
      method: fid ? 'PATCH' : 'POST',
      headers: {
        'Content-Type': 'multipart/related; boundary=sbnd'
      },
      body
    }
  );

  return r.json();
}

async function putBlob(name, blob, folder) {
  const meta = {
    name,
    parents: [folder]
  };

  const boundary = 'sbnd';

  const body = new Blob([
    '--' + boundary + '\r\n' +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(meta) + '\r\n' +
    '--' + boundary + '\r\n' +
    'Content-Type: ' + (blob.type || 'application/octet-stream') + '\r\n\r\n',
    blob,
    '\r\n--' + boundary + '--'
  ]);

  await gfetch(
    UP + '/files?uploadType=multipart&fields=id',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'multipart/related; boundary=' + boundary
      },
      body
    }
  );
}

const gjson = async f =>
  (await gfetch(API + '/files/' + f.id + '?alt=media')).json();

const gdel = f =>
  gfetch(API + '/files/' + f, { method: 'DELETE' });

/* ---------- Sincronizzazione album e file ---------- */

async function syncNow() {
  if (G.busy || (!cidNow() && !window.__TAURI__?.opener?.openUrl) || !canSync()) return;

  G.busy = true;
  clearTimeout(G.t);
  setState('sync');

  let applied = false;
  let fails = 0;
  let changedRemote = false;

  const typing = id => {
    const e = document.activeElement;
    return S.album === id &&
      !!(e && e.classList && e.classList.contains('ed'));
  };

  try {
    const folder = await ensureFolder();
    const files = await listFolder(folder);
    const byName = new Map(files.map(f => [f.name, f]));
    const seen = new Set();

    for (const f of files) {
      const m = /^album-(.+)\.json$/.exec(f.name);
      if (!m) continue;

      const id = m[1];
      seen.add(id);

      if (S.deleted.includes(id)) {
  await gdel(f.id);
  changedRemote = true;
  continue;
}

      const a = S.albums.find(x => x.id === id);

      if (!a) {
        const r = await gjson(f);
        r.sync = {
          fid: f.id,
          ver: f.version,
          hash: hashOf(pack(r))
        };
        S.albums.push(r);
        applied = true;
        continue;
      }

      const localHash = hashOf(pack(a));
      const baselineHash = a.sync && a.sync.hash;
      const localChanged = !baselineHash || localHash !== baselineHash;
      const remoteChanged = !a.sync || a.sync.ver !== f.version;

      if (!remoteChanged) {
        if (!localChanged) continue;

        const uploaded = await putJson(f.name, pack(a), f.id, folder);
		changedRemote = true;
        a.sync = {
          fid: f.id,
          ver: uploaded.version,
          hash: localHash
        };
        continue;
      }

      // Evita di sovrascrivere un testo mentre l'utente lo sta modificando.
      if (typing(id)) continue;

      const remote = await gjson(f);
      const remoteHash = hashOf(pack(remote));

      // Entrambi i dispositivi hanno già lo stesso contenuto.
      if (remoteHash === localHash) {
        a.sync = {
          fid: f.id,
          ver: f.version,
          hash: remoteHash
        };
        continue;
      }

      // Il contenuto remoto non è cambiato: è cambiata solo la versione
      // del file su Drive. Mantieni le modifiche locali.
      if (baselineHash && remoteHash === baselineHash) {
        const uploaded = await putJson(f.name, pack(a), f.id, folder);
		changedRemote = true;
        a.sync = {
          fid: f.id,
          ver: uploaded.version,
          hash: localHash
        };
        continue;
      }

      // Il dispositivo locale non ha modifiche: accetta la versione remota.
      if (baselineHash && localHash === baselineHash) {
        remote.sync = {
          fid: f.id,
          ver: f.version,
          hash: remoteHash
        };
        S.albums[S.albums.indexOf(a)] = remote;
        applied = true;
        continue;
      }


      remote.sync = {
        fid: f.id,
        ver: f.version,
        hash: remoteHash
      };
      S.albums[S.albums.indexOf(a)] = remote;
      applied = true;
    }

    for (const a of S.albums.slice()) {
      if (seen.has(a.id)) continue;

      const localHash = hashOf(pack(a));

      // Un album eliminato da remoto va rimosso solo se anche la copia
      // locale è ancora identica all'ultima versione sincronizzata.
      if (a.sync && a.sync.fid && localHash === a.sync.hash && !typing(a.id)) {
        S.albums = S.albums.filter(x => x !== a);
        if (S.album === a.id) S.album = null;
        applied = true;
        continue;
      }

      const uploaded = await putJson(
        'album-' + a.id + '.json',
        pack(a),
        null,
        folder
      );
	  changedRemote = true;

      a.sync = {
        fid: uploaded.id,
        ver: uploaded.version,
        hash: localHash
      };
    }

    // Le eliminazioni locali sono considerate completate solo se Drive
    // ha confermato tutte le richieste DELETE.
    S.deleted = [];

    const want = new Set();

    for (const a of S.albums) {
      for (const pg of a.pages || []) {
        for (const im of pg.imgs || []) {
          if (im && im.id) want.add(im.id);
        }
      }

      for (const so of a.songs || []) {
        for (const im of so.cimgs || []) {
          if (im && im.id) want.add(im.id);
        }
        if (so.audio) want.add('a:' + (so.audio.rev || so.id));
      }
    }

    for (const key of want) {
      const name = 'blob-' + key.replace(':', '_');
      const rf = byName.get(name);

      try {
        const local = await idb.get(key);

        if (local && !rf) {
          setState(
            'sync',
            key.startsWith('a:') ? 'Carico un audio…' : 'Carico un’immagine…'
          );
          await putBlob(name, local, folder);
		  changedRemote = true;
        } else if (!local && rf) {
          await idb.put(
            key,
            await (
              await gfetch(API + '/files/' + rf.id + '?alt=media')
            ).blob()
          );
          applied = true;
        }
      } catch (e) {
        if (e.message === 'auth') throw e;
        fails++;
      }
    }

    S.g.last = Date.now();
    G.quiet = Date.now() + 1500;

    save();
	
if (!G.fromRealtime && changedRemote) {
  notifyRealtime();
}
	
    setState('ok', fails ? fails + ' file non sincronizzati' : '');

    if (applied && !document.querySelector('.ed:focus')) render();

  } catch (e) {
    if (e.message === 'auth') {
  if (G.ws) {
    G.ws.onclose = null;
    G.ws.close();
    G.ws = null;
  }

  clearTimeout(G.wsRetry);

  G.token = null;
  localStorage.removeItem(SESSION_KEY);

  S.g = null;
  setState('out', 'Accedi di nuovo per sincronizzare.');
} else {
      setState('err', e.message);
    }
  } finally {
    G.busy = false;
	
	if (G.wsPending && G.token) {
  clearTimeout(G.wsPending);
  G.wsPending = null;
  receiveRealtimeSync();
}

    if (
      S.g &&
      S.g.signed &&
      S.albums.some(a => !a.sync || hashOf(pack(a)) !== a.sync.hash)
    ) {
      schedSync();
    }
  }
}

/* ---------- Login Google tramite Cloudflare Worker ---------- */

async function signIn() {
  try {
    // Versione desktop Windows
    if (window.__TAURI__?.opener?.openUrl) {
      await window.__TAURI__.opener.openUrl(
        WORKER + '/auth/google?desktop=1'
      );
      return;
    }

    // Versione web
    if (!cidNow()) return openSync();

    location.href = WORKER + '/auth/google';

  } catch (e) {
    console.error('Errore accesso Google:', e);
    setState('out', 'Accesso non disponibile: riprova.');
  }
}

async function restoreSession() {
  if (!G.token) return false;

  try {
    const r = await gfetch(WORKER + '/api/me');
    const j = await r.json();

    const email =
      j.email ||
      (j.user && j.user.email) ||
      (j.account && j.account.email) ||
      (j.account && j.account.user && j.account.user.email) ||
      '';

    S.g = Object.assign({}, S.g, {
      signed: true,
      email
    });

    save();
setState('ok');
render();

connectRealtime();

return true;

  } catch (e) {
    G.token = null;
    localStorage.removeItem(SESSION_KEY);
    S.g = null;
    save();
    setState('out');
    render();

    return false;
  }
}

async function finishLogin() {
  const hash = new URLSearchParams(location.hash.slice(1));
  const session = hash.get('session');

  if (!session) return false;

  history.replaceState(null, '', location.pathname + location.search);

  G.token = session;
  localStorage.setItem(SESSION_KEY, session);

  setState('sync', 'Accesso in corso…');

  const ok = await restoreSession();

  if (ok) await syncNow();

  return true;
}

/* ---------- Logout ---------- */

async function signOut() {
  const session = G.token;

  try {
    if (session) {
      await fetch(WORKER + '/api/logout', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + session
        }
      });
    }
  } catch (e) {}

if (G.ws) {
  G.ws.onclose = null;
  G.ws.close();
  G.ws = null;
}

clearTimeout(G.wsRetry);
clearTimeout(G.wsPending);

  G.token = null;
  localStorage.removeItem(SESSION_KEY);

  S.g = null;
  S.skip = false;

  S.albums.forEach(a => {
    delete a.sync;
  });

  save();
  setState('out');
  render();
}

/* ---------- Finestra sincronizzazione ---------- */

function openSync() {
  const ov = h('div', {
    class: 'ov',
    onclick: e => {
      if (e.target === ov) {
        ov.remove();
        G.redraw = null;
      }
    }
  });

  const close = () => {
    ov.remove();
    G.redraw = null;
  };

  const draw = () => {
    const signed = !!(S.g && S.g.signed);
    const kids = [
      h('div', { class: 'sync-head' },
        h('h2', {}, 'Sincronizzazione con Google Drive'),
        h('button', { class: 'sync-close', 'aria-label': 'Chiudi', onclick: close }, '×')
      )
    ];

    if (!cidNow() && !window.__TAURI__?.opener?.openUrl) {
      kids.push(
        h('p', {}, 'L’accesso con Google funziona dalla versione online dell’app, non dal file aperto sul computer.')
      );
    } else if (!signed) {
      kids.push(
        h('p', {}, 'Accedi con Google per salvare album, testi, versioni, concept, immagini e audio nel tuo spazio privato Songbook. I dati saranno disponibili sui tuoi dispositivi.'),
        h('div', { class: 'mrow' }, gBtn(true))
      );
    } else {
      kids.push(
        h('p', {}, 'Collegato' + (S.g.email ? ' come ' + S.g.email : '') + '. I tuoi dati sono salvati nello spazio privato di Songbook.'),
        h('p', {}, S.g.last
          ? 'Ultima sincronizzazione: ' + new Date(S.g.last).toLocaleString('it-IT', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit'
            })
          : 'Non ancora sincronizzato.'
        ),
        h('div', { class: 'mrow' },
          h('button', {
            class: 'btn',
            onclick: () => syncNow()
          }, 'Sincronizza ora'),
          h('button', {
            class: 'ghost danger',
            onclick: () => {
              if (confirm('Uscire da Google? I dati restano su questo dispositivo e nel tuo spazio privato.')) {
                close();
                signOut();
              }
            }
          }, 'Esci')
        )
      );
    }

    if (G.state === 'sync') {
      kids.push(h('p', {}, G.msg || 'Sincronizzo…'));
    } else if (G.msg) {
      kids.push(
        h('p', {
          class: G.state === 'err' ? 'err' : ''
        }, G.msg)
      );
    }

    ov.replaceChildren(
      h('div', {
        class: 'mdl sync-mdl',
        role: 'dialog',
        'aria-label': 'Sincronizzazione'
      }, kids)
    );
  };

  G.redraw = () => {
    if (ov.isConnected) draw();
  };

  draw();
  document.body.append(ov);
}

/* ---------- Sincronizzazione automatica ---------- */

const back = () => {
  if (canSync() && !G.busy) syncNow();
};

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') back();
});

window.addEventListener('online', back);

setInterval(() => {
  if (document.visibilityState === 'visible') back();
}, 60000);

// Gestione del ritorno dal login Google nell'app desktop
const handledDesktopCodes = new Set();

async function handleDesktopDeepLink(rawUrl) {
  try {
    const url = new URL(rawUrl);

    if (url.protocol !== 'songbook:' || url.hostname !== 'auth') {
      return;
    }

    const code = url.searchParams.get('code');

    if (!code || handledDesktopCodes.has(code)) return;

    handledDesktopCodes.add(code);

    setState('sync', 'Completamento accesso Google…');

    const response = await fetch(
      WORKER + '/api/desktop-auth/exchange',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ code })
      }
    );

    const data = await response.json();

    if (!response.ok || !data.session) {
      throw new Error(data.error || 'Impossibile completare il login');
    }

    G.token = data.session;
    localStorage.setItem(SESSION_KEY, data.session);

    const ok = await restoreSession();

    if (ok) {
      await syncNow();
    }

  } catch (e) {
    console.error('Errore login desktop:', e);
    setState('out', 'Accesso Google non riuscito. Riprova.');
  }
}

/* ---------- Avvio ---------- */

render();

finishLogin().then(async done => {
  if (!done) {
    const ok = await restoreSession();
    if (ok) await syncNow();
  }

  // Ricezione collegamenti Google dall'app desktop
  if (window.__TAURI__?.event?.listen) {
    try {
      await window.__TAURI__.event.listen(
        'desktop-deep-link',
        async event => {
          const args = event.payload;

          if (Array.isArray(args)) {
            for (const arg of args) {
              if (typeof arg === 'string' && arg.startsWith('songbook://')) {
                await handleDesktopDeepLink(arg);
              }
            }
          }
        }
      );

      console.log('Ascolto collegamenti desktop attivo');

    } catch (e) {
      console.error('Errore ascolto collegamenti desktop:', e);
    }
  }
});
