import { createPack } from './pack3d.js';

const KEY = 'cardmasters_v1';
const RAR = { commune: { w: 60, s: '★' }, rare: { w: 25, s: '★★' }, epique: { w: 11, s: '★★★' }, legendaire: { w: 4, s: '★★★★' } };
const FALLBACK = [
    { id: 'd1', name: 'Chat', category: 'Animaux', rarity: 'commune', description: 'Petit félin domestique.' },
    { id: 'd2', name: 'Tigre', category: 'Animaux', rarity: 'epique', description: 'Plus grand félin du monde.' },
    { id: 'd3', name: 'Trou noir', category: 'Science', rarity: 'legendaire', description: 'Rien ne s\'en échappe.' },
    { id: 'd4', name: 'ADN', category: 'Science', rarity: 'rare', description: 'Support de l\'hérédité.' },
    { id: 'd5', name: 'Rome', category: 'Histoire', rarity: 'commune', description: 'Cité devenue empire.' }
];
/* Boosters : ajoutez-en ici, puis un <div class="pack3d" id="..."> dans index.html */
const PACKS = [
    { id: 'pack5', n: 5, title: 'Booster', sub: '5 cartes · illimité', colors: ['#4f46e5', '#c026d3', '#f59e0b'] },
    { id: 'pack4', n: 4, title: 'Booster classique', sub: '4 cartes · illimité', colors: ['#0f766e', '#0ea5e9', '#6366f1'] },
    { id: 'packAccessoire', n: 4, title: 'Accessoire', sub: '4 Cartes · illimité', categories: ['Accessoires'], colors: ['#0f172a', '#4338ca', '#c084fc'] }
];
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const nr = r => { r = String(r || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return RAR[r] ? r : 'commune' };
const hue = s => { let n = 0; for (const c of String(s)) n = (n * 31 + c.charCodeAt(0)) % 360; return n };
let CARDS = [], state = { packs: 0, col: {} }, busy = false, filter = 'all';

function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.col) state = s } catch (e) { } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch (e) { } }
function stats() {
    const own = CARDS.filter(c => state.col[c.id]).length;
    $('#stats').textContent = `${state.packs} paquet${state.packs > 1 ? 's' : ''} ouvert${state.packs > 1 ? 's' : ''} · ${own}/${CARDS.length} cartes`;
}

function cardEl(c, faceDown) {
    const el = document.createElement('div');
    el.className = 'card r-' + c.rarity + (faceDown ? '' : ' up');
    el.style.setProperty('--h', hue(c.category));
    el.innerHTML = `<div class="tilt"><div class="flip">
    <div class="face front">
      <div class="top"><span>${esc(c.category)}</span><span>${RAR[c.rarity].s}</span></div>
      <div class="art">${c.image ? `<img src="${esc(c.image)}" alt="" loading="lazy" onerror="this.remove()">` : ''}<b>${esc([...String(c.name)][0] || '?')}</b></div>
      <h3>${esc(c.name)}</h3><p>${esc(c.description)}</p><div class="foil"></div>
    </div>
    <div class="face back"></div></div></div>`;
    const set = (rx, ry, mx, my) => { const s = el.style; s.setProperty('--rx', rx + 'deg'); s.setProperty('--ry', ry + 'deg'); s.setProperty('--mx', mx + '%'); s.setProperty('--my', my + '%') };
    el.addEventListener('pointermove', e => {
        const b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
        set(((.5 - y) * 30).toFixed(1), ((x - .5) * 30).toFixed(1), (x * 100).toFixed(0), (y * 100).toFixed(0));
        el.classList.add('hot');
    });
    el.addEventListener('pointerleave', () => { set(0, 0, 50, 50); el.classList.remove('hot') });
    return el;
}

function drawCard(cats) {
    const filtered = cats?.length ? CARDS.filter(c => cats.includes(c.category)) : CARDS;
    const src = filtered.length ? filtered : CARDS;   // sécurité si une catégorie est mal orthographiée
    const present = [...new Set(src.map(c => c.rarity))];
    let x = Math.random() * present.reduce((a, r) => a + RAR[r].w, 0), pick = present[0];
    for (const r of present) { x -= RAR[r].w; if (x < 0) { pick = r; break } }
    const pool = src.filter(c => c.rarity === pick);
    return pool[Math.floor(Math.random() * pool.length)];
}

/* ---------- boosters 3D ---------- */
const packs = new Map();   // id -> { tear, reset }

function setupPacks() {
    for (const p of PACKS) {
        const el = document.getElementById(p.id);
        if (!el) continue;
        let api;
        try {
            api = createPack(el, p);
        } catch (e) {          // WebGL indisponible : paquet plat de secours
            el.classList.add('flat');
            el.innerHTML = `<b>${esc(p.title)}</b><small>${esc(p.sub)}</small>`;
            el.style.background = `linear-gradient(160deg, ${p.colors.join(',')})`;
            api = { tear: () => new Promise(r => setTimeout(r, 500)), reset() { } };
        }
        packs.set(p.id, api);
        const go = () => openPack(p);
        el.addEventListener('click', go);
        el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go() } });
    }
}

async function openPack(p) {
    if (busy || !CARDS.length) return;
    busy = true;
    await packs.get(p.id).tear();
    const row = $('#row'); row.innerHTML = '';
    Array.from({ length: p.n }, () => drawCard(p.categories)).forEach((c, i) => {
        const isNew = !state.col[c.id];
        state.col[c.id] = (state.col[c.id] || 0) + 1;
        const el = cardEl(c, true);
        el.style.animation = `deal .5s ${i * .1}s backwards`;
        if (isNew) el.insertAdjacentHTML('beforeend', '<span class="new">NEW</span>');
        el.onclick = () => el.classList.toggle('up');
        row.append(el);
    });
    state.packs++; save(); stats();
    $('#packStage').hidden = true; $('#reveal').hidden = false;
}
function nextPack() {
    $('#reveal').hidden = true; $('#packStage').hidden = false;
    packs.forEach(a => a.reset());
    busy = false;
}
function revealAll() {
    [...document.querySelectorAll('#row .card:not(.up)')].forEach((el, i) => setTimeout(() => el.classList.add('up'), i * 220));
}

function renderCol() {
    const cats = ['all', ...new Set(CARDS.map(c => c.category))];
    $('#chips').innerHTML = cats.map(c => `<button class="btn${c === filter ? ' on' : ''}" data-f="${esc(c)}">${c === 'all' ? 'Toutes' : esc(c)}</button>`).join('');
    const g = $('#grid'); g.innerHTML = '';
    CARDS.filter(c => filter === 'all' || c.category === filter).forEach(c => {
        const n = state.col[c.id] || 0, el = cardEl(c, !n);
        el.style.setProperty('--w', '150px');
        if (!n) el.classList.add('ghost');
        else {
            if (n > 1) el.insertAdjacentHTML('beforeend', `<span class="cnt">×${n}</span>`);
            el.onclick = () => zoom(c);
        }
        g.append(el);
    });
}
function zoom(c) {
    const m = $('#modal'), el = cardEl(c, false);
    el.style.setProperty('--w', 'min(80vw,340px)');
    m.replaceChildren(el); m.hidden = false;
}

function tab(t) {
    $('#tPacks').hidden = t !== 'packs'; $('#tCol').hidden = t !== 'col';
    document.querySelectorAll('nav .btn').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    if (t === 'col') renderCol();
}
async function loadCards() {
    const base = './cartes/';
    const files = await (await fetch(base + 'index.json', { cache: 'no-cache' })).json();
    const res = await Promise.allSettled(files.map(f =>
        fetch(base + f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json() })
    ));
    return res.flatMap((r, i) => {
        if (r.status !== 'fulfilled') { console.warn('Fichier ignoré :', files[i]); return [] }
        const list = Array.isArray(r.value) ? r.value : r.value.cards || [];
        return list.map(c => ({ category: r.value.category, ...c }));
    });
}

async function init() {
    load();
    try {
        CARDS = await loadCards();
        if (!CARDS.length) throw 0;
    } catch (e) { CARDS = FALLBACK; $('#warn').hidden = false }
    CARDS = CARDS.map((c, i) => ({ ...c, id: String(c.id ?? c.name ?? i), name: c.name ?? '?', category: c.category || 'Divers', rarity: nr(c.rarity), description: c.description || '' }));
    stats();
}

$('#next').onclick = nextPack;
$('#all').onclick = revealAll;
$('#reset').onclick = () => { if (confirm('Effacer toute la collection ?')) { state = { packs: 0, col: {} }; save(); stats(); renderCol() } };
$('#chips').onclick = e => { const f = e.target.dataset.f; if (f) { filter = f; renderCol() } };
document.querySelector('nav').onclick = e => { if (e.target.dataset.t) tab(e.target.dataset.t) };
$('#modal').onclick = e => { if (e.target.id === 'modal') e.currentTarget.hidden = true };
document.onkeydown = e => { if (e.key === 'Escape') $('#modal').hidden = true };
setupPacks();
init();