import { createPack } from './pack3d-pocket.js';
import { categoryIcon, iconSvg } from './icons.js';
import { initSkins } from './skins.js';

const KEY = 'cardmasters_v1';
const RAR = { commune: { w: 60, s: '★' }, rare: { w: 25, s: '★★' }, epique: { w: 11, s: '★★★' }, legendaire: { w: 4, s: '★★★★' }, mythique: { w: 0, s: '★★★★★' } };
const RAR_ALIAS = { common: 'commune', uncommon: 'rare', epic: 'epique', legendary: 'legendaire', mythic: 'mythique' };
/* Anciens codes conservés pour les joueurs qui les connaissent déjà.
   Les nouveaux codes et leurs cartes sont définis directement sur chaque booster. */
const LEGACY_CODES = { 'KINKY666': 'mythique-1', 'KINKY': 'mythique-2', 'POUVOIR': 'mythique-3', 'HDL': 'mythique-4' };
const visible = c => !c.secret || state.col[c.id];
const FALLBACK = [
    { id: 'd1', name: 'Chat', category: 'Animaux', rarity: 'commune', description: 'Petit félin domestique.' },
    { id: 'd2', name: 'Tigre', category: 'Animaux', rarity: 'epique', description: 'Plus grand félin du monde.' },
    { id: 'd3', name: 'Trou noir', category: 'Science', rarity: 'legendaire', description: 'Rien ne s\'en échappe.' },
    { id: 'd4', name: 'ADN', category: 'Science', rarity: 'rare', description: 'Support de l\'hérédité.' },
    { id: 'd5', name: 'Rome', category: 'Histoire', rarity: 'commune', description: 'Cité devenue empire.' }
];

/* Boosters : pour en ajouter un, ajoutez simplement une ligne ici (le carrousel est généré automatiquement).
   - id         : identifiant unique
   - n          : nombre de cartes
   - title, sub : textes dessinés sur le paquet
   - categories : si présent, une carte de CHAQUE catégorie sort (puis des cartes en plus si n > nb de catégories).
                  Sans "categories", le tirage se fait dans toutes les cartes.
   - icon       : (option) nom d'une icône de js/icons.js, ou liste de noms. Par défaut : l'icône de la catégorie
                  (une seule catégorie) ou les icônes de toutes les catégories du booster.
   - description: (option) petite phrase affichée au dos du booster
   - secretCode : réponse à l'énigme ; secretCard est l'id de la carte débloquée
   - secrets    : indices codés propres à l'énigme ; le suivant apparaît à chaque retournement
   - colors     : 3 couleurs du dégradé du paquet */
const PACKS = [
    {
        id: 'Fakir',
        n: 4, title: 'Booster classique',
        sub: '4 cartes · illimité',
        categories: ['Accessoires', 'Coups', 'Zone du corps', 'Bonus Malus'],
        secretCode: 'HDL', secretCard: 'mythique-5',
        secrets: ["Temps de s'attacher", "Groupe de personnes", "Commence par H"],
        colors: ['#0f766e', '#0ea5e9', '#6366f1']
    },
    {
        id: 'Accessoire',
        n: 1,
        title: 'Accessoire',
        sub: '1 cartes',
        categories: ['Accessoires'],
        secretCode: 'PLUME', secretCard: 'mythique-6',
        secrets: ['Je tombe des ailes d’un oiseau', 'Douce, fine, parfois colorée', 'On m’utilise pour chatouiller'],
        colors: ['#0f172a', '#4338ca', '#c084fc']
    },
    {
        id: 'BonusMalus',
        n: 1, title: 'Bonus Malus',
        sub: '1 cartes', categories: ['Bonus Malus'],
        secretCode: 'JOKER', secretCard: 'mythique-7',
        secrets: ['Je peux changer la donne', 'Au jeu, je remplace une carte', 'Mon habit est souvent multicolore'],
        colors: ['#b91c1c', '#f97316', '#fde047']
    },
    {
        id: 'Coups',
        n: 1,
        title: 'Coups',
        sub: '1 cartes',
        categories: ['Coups'],
        secretCode: 'IMPACT', secretCard: 'mythique-8',
        secrets: ['Je laisse une marque', 'Une collision peut me produire', ''],
        colors: ['#14532d', '#16a34a', '#bef264']
    },
    {
        id: 'Mobilier',
        n: 1,
        title: 'Mobilier',
        sub: '1 cartes',
        code: 'K2',
        categories: ['Mobilier'],
        secretCode: 'TRONE', secretCard: 'mythique-9',
        secrets: ['Je suis le siège d’un roi', 'Mes accoudoirs peuvent être dorés', 'Qui s’assied sur moi porte parfois une couronne'],
        colors: ['#1528', '#1528', '#1528']
    },
    {
        id: 'ZoneDuCorps',
        n: 1,
        title: 'Zone Corporelle',
        sub: '1 cartes',
        categories: ['Zone du corps'],
        secretCode: 'FESSES', secretCard: 'mythique-10',
        secrets: ['On s’assied sur moi', 'Deux joues, loin du visage', 'J’appartiens au bas du dos'],
        colors: ['#491f07', '#ff8b07', '#65f088']
    },
    {
        id: 'Fakir+Mobilier',
        n: 5,
        title: 'Booster',
        sub: '5 cartes · illimité',
        code: 'K2',
        categories: ['Accessoires', 'Coups', 'Zone du corps', 'Bonus Malus', 'Mobilier'],
        secretCode: 'ALCOVE', secretCard: 'mythique-11',
        secrets: ['Je suis une niche dans un mur', 'Un petit espace en retrait', 'Six lettres, avec un accent circonflexe'],
        colors: ['#4f46e5', '#c026d3', '#f59e0b']
    }
];

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const nr = r => { r = norm(r); r = RAR_ALIAS[r] || r; return RAR[r] ? r : 'commune' };
const hue = s => { let n = 0; for (const c of String(s)) n = (n * 31 + c.charCodeAt(0)) % 360; return n };
const clamp = (v, m) => Math.max(-m, Math.min(m, v));
let CARDS = [], state = { packs: 0, col: {}, history: [] }, busy = false, filter = 'all';
const gyro = { on: false, base: null, ev: null, raf: 0 };

function load() {
    try {
        const s = JSON.parse(localStorage.getItem(KEY));
        if (s && s.col) state = { packs: 0, col: {}, history: [], ...s };
        if (!Array.isArray(state.history)) state.history = [];
    } catch (e) { }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch (e) { } }
function stats() {
    const vis = CARDS.filter(visible), own = vis.filter(c => state.col[c.id]).length;
    $('#stats').textContent = `${state.packs} paquet${state.packs > 1 ? 's' : ''} ouvert${state.packs > 1 ? 's' : ''} · ${own}/${vis.length} cartes`;
    refreshBacks();
}

function cardEl(c, faceDown) {
    const el = document.createElement('div');
    el.className = 'card r-' + c.rarity + (faceDown ? '' : ' up');
    el.style.setProperty('--h', hue(c.category));
    el.innerHTML = `<div class="tilt"><div class="flip">
    <div class="face front">
      <div class="top"><span class="cat">${iconSvg(categoryIcon(c.category), { cls: 'ic' })}${esc(c.category)}</span><span>${RAR[c.rarity].s}</span></div>
      <div class="art">${c.image ? `<img src="${esc(c.image)}" alt="" loading="lazy">` : ''}<b>${esc([...String(c.name)][0] || '?')}</b></div>
      <h3>${esc(c.name)}</h3><p>${esc(c.description)}</p><div class="foil"></div>
    </div>
    <div class="face back"><span class="medal">${iconSvg(categoryIcon(c.category), { cls: 'ic' })}</span></div></div></div>`;
    const artImage = el.querySelector('.art img');
    const letterFallback = el.querySelector('.art b');
    if (artImage) {
        letterFallback.style.display = 'none';
        artImage.addEventListener('error', () => {
            letterFallback.style.display = '';
            artImage.remove();
        }, { once: true });
    }
    const set = (rx, ry, mx, my) => { const s = el.style; s.setProperty('--rx', rx + 'deg'); s.setProperty('--ry', ry + 'deg'); s.setProperty('--mx', mx + '%'); s.setProperty('--my', my + '%') };
    el.addEventListener('pointermove', e => {
        // carte face cachée, ou gyroscope actif (le toucher ne doit pas écraser l'effet) : on ignore
        if (!el.classList.contains('up') || (gyro.on && e.pointerType !== 'mouse')) return;
        const b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
        set(((.5 - y) * 30).toFixed(1), ((x - .5) * 30).toFixed(1), (x * 100).toFixed(0), (y * 100).toFixed(0));
        el.classList.add('hot');
    });
    el.addEventListener('pointerleave', e => {
        if (gyro.on && e.pointerType !== 'mouse') return;
        set(0, 0, 50, 50); el.classList.remove('hot');
    });
    return el;
}

/* ---------- tirage ---------- */

/* Tire une carte dans la liste `src` (tirage pondéré par rareté). */
function drawCard(src) {
    const present = [...new Set(src.map(c => c.rarity))];
    let x = Math.random() * present.reduce((a, r) => a + RAR[r].w, 0), pick = present[0];
    for (const r of present) { x -= RAR[r].w; if (x < 0) { pick = r; break } }
    const pool = src.filter(c => c.rarity === pick);
    return pool[Math.floor(Math.random() * pool.length)];
}

/* Toutes les cartes des catégories données (insensible à la casse et aux accents). */
function poolFor(cats) {
    const base = CARDS.filter(c => !c.secret);                 // les cartes secrètes ne sortent jamais des boosters
    if (!cats?.length) return base;
    const want = cats.map(norm);
    return base.filter(c => want.includes(norm(c.category)));
}

/* Tire les n cartes d'un booster : une par catégorie, puis des cartes en plus si besoin. */
function drawPack(p, pool) {
    if (!p.categories?.length) return Array.from({ length: p.n }, () => drawCard(pool));

    const groups = p.categories.map(c => {
        const g = CARDS.filter(card => norm(card.category) === norm(c));
        if (!g.length) console.warn(`Catégorie introuvable pour ${p.id} : ${c}`);
        return g;
    }).filter(g => g.length);

    // s'il y a plus de catégories que de cartes, on en choisit n au hasard
    const picked = groups.length > p.n
        ? groups.map(g => [Math.random(), g]).sort((a, b) => a[0] - b[0]).slice(0, p.n).map(x => x[1])
        : groups;

    const cards = picked.map(g => drawCard(g));
    while (cards.length < p.n) cards.push(drawCard(pool));   // cartes en plus
    return cards;
}

/* ---------- carrousel de boosters 3D ---------- */
const packs = new Map();   // id -> { tear, reset, setActive }
const packEls = [];
let cur = 0;               // index du booster central
const drag = { id: null, x0: 0, dx: 0, moved: false };

/* ---------- dos des boosters : progression, rareté, message codé, série, mentions ---------- */
const RATE_COL = { commune: '#9aa7c7', rare: '#38bdf8', epique: '#c084fc', legendaire: '#fbbf24', mythique: '#f472b6' };
const DEFAULT_SECRETS = ['Devine le code', 'Le dos cache un indice', 'Retourne-moi encore', 'Tout vient à point à qui sait ouvrir'];
// décalage de lettres (type César) : chaque booster a le sien
const caesar = (t, k) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
    .replace(/[A-Z]/g, c => String.fromCharCode((c.charCodeAt(0) - 65 + k) % 26 + 65));

function backInfo(p) {
    const cats = p.categories || [];
    const rows = cats.map(name => {
        const l = poolFor([name]);
        return { name, n: l.length, own: l.filter(c => state.col[c.id]).length, col: `hsl(${hue(name)} 70% 65%)` };
    });
    const present = Object.keys(RAR).filter(r => poolFor(cats).some(c => c.rarity === r));
    const tot = present.reduce((a, r) => a + RAR[r].w, 0) || 1;
    const rates = present.map(r => ({ s: RAR[r].s, p: Math.round(RAR[r].w * 100 / tot), col: RATE_COL[r] }));
    if (rates.length) rates.reduce((a, b) => (b.p > a.p ? b : a)).p += 100 - rates.reduce((a, r) => a + r.p, 0);   // total = 100 %
    const secrets = p.secrets?.length ? p.secrets : DEFAULT_SECRETS;
    const seen = state.flips?.[p.id] || 0, last = state.last?.[p.id];
    return {
        lore: p.description || `${p.n} cartes tirées au sort parmi : ${cats.join(', ').toLowerCase()}.`,
        rows, rates,
        owned: rows.reduce((a, r) => a + r.own, 0), total: rows.reduce((a, r) => a + r.n, 0),
        holdSec: HOLD_MS / 1000,
        secret: caesar(secrets[Math.max(0, seen - 1) % secrets.length], 1 + hue(p.id) % 25),
        serial: `PAQUET N° ${state.packs + 1}  ·  dernière ouverture : ${last ? new Date(last).toLocaleDateString('fr-FR') : 'jamais'}`,
        lot: `${p.code ?? 'K1'}-${1000 + (hue(p.id + p.title) * 13) % 9000}`,
        cards: p.n
    };
}
function refreshBack(p) { packs.get(p.id)?.setBack?.(backInfo(p)); }
function refreshBacks() { if (CARDS.length) PACKS.forEach(refreshBack); }
function flipPack(p) {                       // retourne le booster ; chaque retournement vers le dos affiche le message suivant
    if (!packs.get(p.id).flip()) return;
    (state.flips ||= {})[p.id] = (state.flips[p.id] || 0) + 1;
    save(); refreshBack(p);
}

/* ---------- gestes : maintenir pour ouvrir, double toucher pour retourner ---------- */
const HOLD_MS = 1000;         // durée de l'appui nécessaire pour ouvrir un booster
const DOUBLE_TAP_MS = 320;    // délai maximal entre deux toucher pour retourner le booster
let hold = null;              // appui en cours : { el, p, t0, raf }
let lastTap = { el: null, t: 0 };

function startHold(el, p) {
    if (busy || hold) return;
    hold = { el, p, t0: performance.now(), raf: 0 };
    el.classList.add('holding');
    const tick = () => {
        if (!hold) return;
        if (drag.moved) return cancelHold();                  // le doigt a bougé : c'est un balayage
        const k = Math.min(1, (performance.now() - hold.t0) / HOLD_MS);
        el.style.setProperty('--k', k);                       // anneau de progression
        packs.get(p.id).charge(k);                            // le paquet tremble de plus en plus fort
        if (k >= 1) return finishHold();
        hold.raf = requestAnimationFrame(tick);
    };
    hold.raf = requestAnimationFrame(tick);
}
function cancelHold() {
    if (!hold) return;
    cancelAnimationFrame(hold.raf);
    const { el, p } = hold;
    hold = null;
    el.classList.remove('holding');
    el.style.setProperty('--k', 0);
    packs.get(p.id).charge(0);
}
function finishHold() {
    const { p } = hold;
    cancelHold();
    openPack(p);              // s'il était retourné, le paquet se remet d'abord à l'endroit
}

/* position du booster i par rapport au central, en tenant compte de la boucle */
function offsetOf(i) {
    const n = PACKS.length;
    let o = ((i - cur) % n + n) % n;
    if (o > n / 2) o -= n;
    return o;
}

function layout() {
    packEls.forEach((el, i) => {
        const o = offsetOf(i), a = Math.abs(o);
        el.style.setProperty('--o', o);
        el.dataset.pos = a === 0 ? 'main' : a === 1 ? 'side' : 'far';
        el.tabIndex = a === 0 ? 0 : -1;
        el.setAttribute('aria-hidden', a > 1 ? 'true' : 'false');
        packs.get(PACKS[i].id).setActive(a <= 1);       // seuls le central et ses voisins sont dessinés
        if (a !== 0) packs.get(PACKS[i].id).setFlipped(false);   // un booster retourné se remet à l'endroit en quittant le centre
    });
    const p = PACKS[cur];
    $('#packLabel').innerHTML =
        `<strong>${esc(p.title)}</strong><span>${p.n} cartes · ${p.categories?.length ? esc(p.categories.join(', ')) : 'Toutes catégories'}</span>`;
    document.querySelectorAll('#dots .dot').forEach((d, i) => d.classList.toggle('on', i === cur));
}
function go(d) {
    if (busy || PACKS.length < 2) return;
    cur = (cur + d + PACKS.length) % PACKS.length;
    layout();
}
function goTo(i) {
    if (busy || i === cur) return;
    cur = i;
    layout();
}

function setupPacks() {
    const carousel = $('#carousel'), dots = $('#dots');
    PACKS.forEach((p, i) => {
        const el = document.createElement('div');
        el.className = 'pack3d';
        el.id = p.id;
        el.setAttribute('role', 'button');
        el.setAttribute('aria-label', `Booster ${p.title} : maintenir pour ouvrir, double-toucher pour retourner`);
        carousel.append(el);

        let api;
        try {
            api = createPack(el, p);
        } catch (e) {          // WebGL indisponible : paquet plat de secours
            el.classList.add('flat');
            el.innerHTML = `<b>${esc(p.title)}</b><small>${esc(p.sub)}</small>`;
            el.style.background = `linear-gradient(160deg, ${p.colors.join(',')})`;
            api = { tear: () => new Promise(r => setTimeout(r, 500)), reset() { }, setActive() { }, charge() { }, nudge() { }, flip() { }, setFlipped() { } };
        }
        packs.set(p.id, api);
        packEls.push(el);

        // booster central : on le maintient pour l'ouvrir, on le double-touche pour le retourner ; un voisin vient d'abord au centre
        el.insertAdjacentHTML('beforeend', '<i class="hold"></i>');
        el.addEventListener('contextmenu', e => e.preventDefault());
        el.addEventListener('pointerdown', e => {
            if (i !== cur || (e.pointerType === 'mouse' && e.button !== 0)) return;
            startHold(el, p);
        });
        el.addEventListener('pointerleave', cancelHold);
        el.addEventListener('click', () => {
            if (drag.moved || busy) return;       // balayage, ou ouverture déjà en cours
            if (i !== cur) return goTo(i);
            const now = performance.now();
            if (lastTap.el === el && now - lastTap.t < DOUBLE_TAP_MS) {
                lastTap = { el: null, t: 0 };
                flipPack(p);                      // double toucher : on retourne le booster
            } else {
                lastTap = { el, t: now };
                packs.get(p.id).nudge();          // simple toucher : petit sursaut, il faut maintenir pour ouvrir
            }
        });
        el.addEventListener('keydown', e => {
            if (i !== cur) return;
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) startHold(el, p); }
            else if (e.key === 'f' || e.key === 'F') flipPack(p);
        });
        el.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') cancelHold(); });
        el.addEventListener('blur', cancelHold);

        const d = document.createElement('button');
        d.className = 'dot';
        d.setAttribute('aria-label', `Booster ${p.title}`);
        d.onclick = () => goTo(i);
        dots.append(d);
    });

    $('#carPrev').onclick = () => go(-1);
    $('#carNext').onclick = () => go(1);
    if (PACKS.length < 2) { carousel.classList.add('single'); dots.hidden = true }

    /* balayage au doigt ou à la souris */
    carousel.addEventListener('pointerdown', e => {
        if (busy || e.target.closest('.car-btn') || (e.pointerType === 'mouse' && e.button !== 0)) return;
        drag.id = e.pointerId; drag.x0 = e.clientX; drag.dx = 0; drag.moved = false;
        carousel.classList.add('dragging');
    });
    window.addEventListener('pointermove', e => {
        if (drag.id !== e.pointerId) return;
        drag.dx = e.clientX - drag.x0;
        if (Math.abs(drag.dx) > 8) drag.moved = true;
        if (drag.moved) carousel.style.setProperty('--dx', clamp(drag.dx, 240) + 'px');
    });
    const endDrag = e => {
        if (drag.id !== e.pointerId) return;
        drag.id = null;
        carousel.classList.remove('dragging');
        carousel.style.setProperty('--dx', '0px');
        if (drag.moved && Math.abs(drag.dx) > 40) go(drag.dx < 0 ? 1 : -1);
        // drag.moved reste vrai jusqu'au prochain toucher : il annule le clic qui suit le balayage
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    window.addEventListener('pointerup', cancelHold);
    window.addEventListener('pointercancel', cancelHold);

    // le carrousel occupe tout l'espace disponible : on donne sa taille au CSS pour dimensionner les boosters
    new ResizeObserver(([e]) => {
        carousel.style.setProperty('--car-w', e.contentRect.width + 'px');
        carousel.style.setProperty('--car-h', e.contentRect.height + 'px');
    }).observe(carousel);

    layout();
}

async function openPack(p) {
    if (busy || !CARDS.length) return;
    const pool = poolFor(p.categories);
    if (!pool.length) {
        console.warn(`Aucune carte pour ${p.id} (${p.categories}). Catégories disponibles :`, [...new Set(CARDS.map(c => c.category))]);
        return;
    }
    busy = true;
    try {
        await packs.get(p.id).tear();
        const row = $('#row'); row.innerHTML = '';
        const drawnCards = drawPack(p, pool);
        row.className = 'row deck';                       // mode « une carte à la fois »
        deck = { cards: [], data: drawnCards, i: -1, lock: false };
        drawnCards.forEach(c => {
            const isNew = !state.col[c.id];
            state.col[c.id] = (state.col[c.id] || 0) + 1;
            const el = cardEl(c, true);
            if (isNew) el.insertAdjacentHTML('beforeend', '<span class="new">NEW</span>');
            el.classList.add('pending');                  // cachée en attendant son tour
            deck.cards.push(el);
            row.append(el);
        });
        state.history.unshift({
            id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            date: new Date().toISOString(),
            packId: p.id,
            packName: p.title,
            packDescription: p.sub,
            packCategories: [...(p.categories || [])],
            cards: drawnCards.map(c => ({ ...c }))
        });
        (state.last ||= {})[p.id] = Date.now(); state.packs++; save(); stats();
        $('#packStage').hidden = true; $('#reveal').hidden = false;
        $('#next').hidden = true; $('#step').hidden = false; $('#all').hidden = false;
        deckShow(0);
    } catch (e) {          // en cas d'erreur, on remet le paquet pour pouvoir réessayer
        console.error(e);
        packs.get(p.id).reset();
        busy = false;
    }
}
function nextPack() {
    $('#reveal').hidden = true; $('#packStage').hidden = false;
    packs.forEach(a => a.reset());
    busy = false;
}
/* ---------- tirage carte par carte : la carte sort du paquet, dos visible ; un toucher la retourne, un second passe à la suivante ---------- */
let deck = { cards: [], data: [], i: -1, lock: false };
function deckLabel() {
    const el = deck.cards[deck.i];
    if (!el) return;
    const last = deck.i === deck.cards.length - 1, up = el.classList.contains('up');
    $('#deckCount').textContent = `Carte ${deck.i + 1} / ${deck.cards.length}`;
    $('#step').textContent = !up ? 'Retourner la carte' : last ? 'Terminer' : 'Carte suivante';
}
function deckShow(i) {
    const el = deck.cards[i];
    if (!el) return;
    deck.i = i; deck.lock = false;
    el.classList.remove('pending'); el.classList.add('enter');
    el.addEventListener('animationend', () => el.classList.remove('enter'), { once: true });
    el.onclick = deckAdvance;
    deckLabel();
}
function deckAdvance() {
    const el = deck.cards[deck.i];
    if (!el || deck.lock) return;
    if (!el.classList.contains('up')) { el.classList.add('up'); deckLabel(); return }   // 1er toucher : on retourne
    deck.lock = true; el.onclick = null;                                               // 2e toucher : la carte repart
    el.classList.add('leave');
    setTimeout(() => {
        el.classList.remove('leave'); el.classList.add('pending');
        deck.i === deck.cards.length - 1 ? deckRecap() : deckShow(deck.i + 1);
    }, 420);
}
function deckRecap() {                                // toutes les cartes tirées, face visible
    const row = $('#row');
    row.className = 'row';
    deck.cards.forEach((el, i) => {
        el.classList.remove('pending', 'enter', 'leave'); el.classList.add('up');
        el.onclick = () => zoom(deck.data[i]);
    });
    deck.lock = false;
    $('#deckCount').textContent = '';
    $('#step').hidden = true; $('#all').hidden = true; $('#next').hidden = false;
}
$('#step').onclick = deckAdvance;

function revealAll() {
    if ($('#row').classList.contains('deck')) return deckRecap();
    [...document.querySelectorAll('#row .card:not(.up)')].forEach((el, i) => setTimeout(() => el.classList.add('up'), i * 220));
}

/* ---------- collection ---------- */
function renderCol() {
    const cats = ['all', ...new Set(CARDS.filter(visible).map(c => c.category))];
    if (!cats.includes(filter)) filter = 'all';
    $('#chips').innerHTML = cats.map(c => `<button class="btn${c === filter ? ' on' : ''}" data-f="${esc(c)}">${c === 'all' ? 'Toutes' : esc(c)}</button>`).join('');
    const g = $('#grid'); g.innerHTML = '';
    CARDS.filter(c => visible(c) && (filter === 'all' || c.category === filter)).forEach(c => {
        const n = state.col[c.id] || 0, el = cardEl(c, !n);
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
    el.style.setProperty('--w', 'min(80vw, 340px, 57vh)');
    const x = document.createElement('button');
    x.className = 'x'; x.textContent = '✕'; x.setAttribute('aria-label', 'Fermer');
    x.onclick = () => { m.hidden = true };
    m.replaceChildren(el, x); m.hidden = false;
}

/* ---------- historique des tirages ---------- */
function renderHistory() {
    const list = $('#historyList');
    list.replaceChildren();
    if (!state.history.length) {
        const empty = document.createElement('div');
        empty.className = 'history-empty';
        empty.innerHTML = '<i class="fa-regular fa-folder-open" aria-hidden="true"></i><h3>Aucun tirage pour le moment</h3><p>Ouvrez un booster pour retrouver ici les cartes de votre tirage.</p>';
        list.append(empty);
        return;
    }

    state.history.forEach(entry => {
        const details = document.createElement('details');
        details.className = 'history-entry';

        const summary = document.createElement('summary');
        summary.className = 'history-summary';
        const main = document.createElement('span');
        main.className = 'history-summary-main';
        main.innerHTML = '<span class="history-pack-icon" aria-hidden="true"><i class="fa-solid fa-box-open"></i></span>';

        const pack = document.createElement('span');
        pack.className = 'history-pack';
        const title = document.createElement('strong');
        title.textContent = entry.packName || entry.packId || 'Booster';
        const packId = document.createElement('span');
        packId.className = 'history-pack-id badge rounded-pill';
        packId.textContent = entry.packId || 'Booster';
        const count = document.createElement('span');
        count.className = 'history-card-count';
        const cardCount = Array.isArray(entry.cards) ? entry.cards.length : 0;
        count.textContent = `${cardCount} carte${cardCount > 1 ? 's' : ''}`;
        pack.append(title, packId, count);
        main.append(pack);

        const date = new Date(entry.date);
        const time = document.createElement('time');
        time.className = 'history-time';
        if (!Number.isNaN(date.getTime())) {
            time.dateTime = date.toISOString();
            time.textContent = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
        } else {
            time.textContent = 'Date inconnue';
        }
        summary.append(main, time);

        const content = document.createElement('div');
        content.className = 'history-content';
        const metadata = document.createElement('p');
        metadata.className = 'history-metadata';
        const categories = Array.isArray(entry.packCategories) ? entry.packCategories.join(', ') : '';
        metadata.textContent = `Booster choisi : ${entry.packName || 'Booster'} (${entry.packId || 'identifiant inconnu'})${categories ? ` · ${categories}` : ''}`;
        content.append(metadata);

        const cards = document.createElement('div');
        cards.className = 'history-cards';
        (Array.isArray(entry.cards) ? entry.cards : []).forEach(savedCard => {
            const card = {
                ...savedCard,
                id: String(savedCard.id ?? savedCard.name ?? '?'),
                name: savedCard.name || '?',
                category: savedCard.category || 'Divers',
                rarity: nr(savedCard.rarity),
                description: savedCard.description || ''
            };
            const el = cardEl(card, false);
            el.setAttribute('role', 'button');
            el.setAttribute('aria-label', `Consulter la carte ${card.name}`);
            el.tabIndex = 0;
            el.onclick = () => zoom(card);
            el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); zoom(card) } };
            cards.append(el);
        });
        content.append(cards);
        details.append(summary, content);
        list.append(details);
    });
}

/* ---------- gyroscope (téléphone) ---------- */
function gyroApply() {
    gyro.raf = 0;
    const e = gyro.ev;
    if (!e || !gyro.on) return;
    if (!gyro.base) gyro.base = { b: e.beta, g: e.gamma };
    gyro.base.b += (e.beta - gyro.base.b) * 0.02;      // recalage lent sur la position de repos
    gyro.base.g += (e.gamma - gyro.base.g) * 0.02;
    const dx = clamp((e.gamma - gyro.base.g) / 25, 1);  // -1 à 1
    const dy = clamp((e.beta - gyro.base.b) / 25, 1);
    document.querySelectorAll('#row .card.up, #modal .card').forEach(el => {
        const s = el.style;
        s.setProperty('--rx', (-dy * 15).toFixed(1) + 'deg');
        s.setProperty('--ry', (dx * 15).toFixed(1) + 'deg');
        s.setProperty('--mx', (50 + dx * 50).toFixed(0) + '%');
        s.setProperty('--my', (50 + dy * 50).toFixed(0) + '%');
        el.classList.add('hot');
    });
}
function onOrient(e) {
    if (e.beta == null || e.gamma == null) return;
    if (screen.orientation && screen.orientation.angle) return;   // portrait uniquement
    gyro.ev = e;
    if (!gyro.raf) gyro.raf = requestAnimationFrame(gyroApply);
}
async function setGyro(on) {
    if (on) {
        try {
            const D = window.DeviceOrientationEvent;
            if (D && typeof D.requestPermission === 'function' && await D.requestPermission() !== 'granted') return;
        } catch (e) { return }
        gyro.base = null; gyro.on = true;
        window.addEventListener('deviceorientation', onOrient);
    } else {
        gyro.on = false;
        window.removeEventListener('deviceorientation', onOrient);
        document.querySelectorAll('#row .card, #modal .card').forEach(el => {
            el.classList.remove('hot');
            const s = el.style;
            s.setProperty('--rx', '0deg'); s.setProperty('--ry', '0deg');
            s.setProperty('--mx', '50%'); s.setProperty('--my', '50%');
        });
    }
    document.querySelectorAll('.gyro-btn').forEach(b => {
        b.textContent = 'Gyroscope : ' + (gyro.on ? 'oui' : 'non');
        b.classList.toggle('on', gyro.on);
    });
}
function setupGyro() {
    if (!('DeviceOrientationEvent' in window)) return;
    if (!matchMedia('(pointer: coarse)').matches) return;          // écran tactile uniquement
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('.gyro-btn').forEach(b => { b.hidden = false; b.onclick = () => setGyro(!gyro.on) });
}

function tab(t) {
    $('#tPacks').hidden = t !== 'packs'; $('#tCol').hidden = t !== 'col'; $('#tHistoric').hidden = t !== 'historic';
    document.querySelectorAll('nav .btn').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    if (t === 'col') renderCol();
    if (t === 'historic') renderHistory();
}

/* ---------- chargement des cartes (un JSON par catégorie, listés dans cartes/index.json) ---------- */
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
$('#reset').onclick = () => { if (confirm('Effacer toute la collection ?')) { state = { ...state, packs: 0, col: {}, history: state.history || [] }; save(); stats(); renderCol() } };
$('#chips').onclick = e => { const f = e.target.dataset.f; if (f) { filter = f; renderCol() } };
document.querySelector('nav').onclick = e => { if (e.target.dataset.t) tab(e.target.dataset.t) };
$('#modal').onclick = e => { if (e.target.id === 'modal') e.currentTarget.hidden = true };
document.onkeydown = e => {
    if (e.key === 'Escape') { $('#modal').hidden = true; $('#secret').hidden = true }
    else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.target.closest?.('#skinMenu') && !$('#tPacks').hidden && !$('#packStage').hidden && $('#modal').hidden)
        go(e.key === 'ArrowLeft' ? -1 : 1);
};
/* ---------- code secret : appui long sur le titre ---------- */
const SECRET_HOLD_MS = 800;
const secretModal = $('#secret'), codeInput = $('#code'), codeMsg = $('#msg');
const logo = $('#skinBtn') || document.querySelector('header h1');
let logoTimer = 0, logoFired = false, logoX = 0, logoY = 0;
const openSecret = () => { codeInput.value = ''; codeMsg.textContent = ''; secretModal.hidden = false; codeInput.focus() };
logo.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    clearTimeout(logoTimer);
    logoFired = false; logoX = e.clientX; logoY = e.clientY;
    logoTimer = setTimeout(() => { logoTimer = 0; logoFired = true; openSecret(); }, SECRET_HOLD_MS);
});
logo.addEventListener('pointermove', e => {
    if (logoTimer && Math.hypot(e.clientX - logoX, e.clientY - logoY) > 10) { clearTimeout(logoTimer); logoTimer = 0; }
});
['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => logo.addEventListener(ev, () => { clearTimeout(logoTimer); logoTimer = 0; }));
logo.addEventListener('contextmenu', e => e.preventDefault());
logo.addEventListener('click', e => {
    if (logoFired) { logoFired = false; e.preventDefault(); e.stopImmediatePropagation(); }
});
function tryCode() {
    const code = codeInput.value.trim().toUpperCase();
    const pack = PACKS.find(p => p.secretCode === code);
    const id = pack?.secretCard || LEGACY_CODES[code], c = CARDS.find(x => x.id === id);
    if (!c) { codeMsg.textContent = 'Code invalide.'; return }
    if (state.col[id]) { codeMsg.textContent = 'Carte déjà débloquée.'; return }
    state.col[id] = 1; save(); stats(); renderCol();
    secretModal.hidden = true; zoom(c);
}
$('#ok').onclick = tryCode;
codeInput.onkeydown = e => { if (e.key === 'Enter') tryCode() };
secretModal.onclick = e => { if (e.target.id === 'secret') secretModal.hidden = true };

setupPacks();
refreshBacks();
setupGyro();

/*--- Skins saisonniers : thème de la page + couleurs et pastille des boosters ---*/
initSkins(skin => PACKS.forEach(p =>
    packs.get(p.id)?.setTheme?.({ colors: skin.colors || p.colors, code: skin.badge || p.code || 'K1', soft: !!skin.soft })));

/*--- Icônes de navigation ---*/
const NAV_ICONS = { packs: ['playing-cards-fan', 'Paquets'], col: ['scan-eye', 'Collection'], historic: ['file-clock', 'Historique'] };
for (const [t, [icon, label]] of Object.entries(NAV_ICONS)) {
    const b = document.querySelector(`nav [data-t="${t}"]`);
    b.innerHTML = iconSvg(icon, { cls: 'ic' });
    b.setAttribute('aria-label', label);
    b.title = label;
}
init();
