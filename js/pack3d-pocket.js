import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { packIcons, loadIcon, categoryIcon } from './icons.js';

/* Dimensions du paquet (unités three.js) : proportions d'un booster de TCG, nettement plus haut que large */
const W = 2.0, H = 3.7, D = 0.3;
const HEAD = 0.165;                 // part de la hauteur occupée par l'en-tête (= la languette arrachée à l'ouverture)
const FOOT = 0.925;                 // début de la bande basse
const STRIP = H * HEAD;
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const BUMP = 1.5;                   // relief des petits plis du film : 0 = lisse, 4 = très froissé
const GLOSS = 0.45;                 // finition vernie : conserve l'aspect brillant
const LIGHT = 0.16;                  // intensité des lumières/reflets : réduire pour un effet plus discret
const IRIS = 0.35;                  // reflets irisés (holographiques) : 0 = aucun, 1 = très marqués

/* ---------- forme ---------- */

/* Épaisseur selon la hauteur : le paquet est pincé (soudé) en haut et en bas */
function profile(y) {
    const t = Math.abs(y) / (H / 2);              // 0 = centre, 1 = bord
    const k = Math.min(1, Math.max(0, (1 - t) / 0.2));
    const smooth = k * k * (3 - 2 * k);
    return 0.07 + 0.93 * smooth * (1 - 0.2 * t * t);
}

/* Sachet bombé : épais au centre, aminci sur les côtés comme sur la hauteur */
function makeGeometry(height, centerY, hSeg) {
    const g = new THREE.BoxGeometry(W, height, D, 16, hSeg, 1);
    g.translate(0, centerY, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const sx = Math.abs(p.getX(i)) / (W / 2);
        p.setZ(i, p.getZ(i) * profile(p.getY(i)) * (1 - 0.72 * sx * sx * sx));
    }
    g.computeVertexNormals();
    return g;
}

/* ---------- outils de dessin (canvas 2D) ---------- */

const rr = (x, px, py, w, h, r) => {
    x.beginPath();
    x.moveTo(px + r, py);
    x.arcTo(px + w, py, px + w, py + h, r);
    x.arcTo(px + w, py + h, px, py + h, r);
    x.arcTo(px, py + h, px, py, r);
    x.arcTo(px, py, px + w, py, r);
    x.closePath();
};
const rng = (seed) => () => {                     // petit générateur pseudo-aléatoire reproductible
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const hashStr = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };

function star(x, cx, cy, R, fill, glow) {
    x.save();
    x.shadowColor = glow; x.shadowBlur = R * 0.5;
    x.fillStyle = fill;
    x.beginPath();
    for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 - Math.PI / 2, rad = i % 2 ? R * 0.36 : R;
        x.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    }
    x.closePath(); x.fill();
    x.restore();
}

/* motif de petits médaillons en quinconce (en-tête et bande basse), avec les icônes du paquet */
function tiles(x, px, py, w, h, alpha, icons = []) {
    const s = 54;
    x.save();
    x.beginPath(); x.rect(px, py, w, h); x.clip();
    x.strokeStyle = `rgba(255,255,255,${alpha})`; x.lineWidth = 3;
    for (let r = 0, y = py - s / 2, k = 0; y < py + h + s; y += s * 0.9, r++) {
        for (let cx = px + (r % 2 ? s / 2 : 0) - s / 2; cx < px + w + s; cx += s, k++) {
            x.beginPath(); x.arc(cx, y, s * 0.32, 0, Math.PI * 2); x.stroke();
            if (icons.length) {
                const d = s * 0.42;
                x.globalAlpha = Math.min(1, alpha * 3.2);
                x.drawImage(icons[k % icons.length], cx - d / 2, y - d / 2, d, d);
                x.globalAlpha = 1;
            } else {
                star(x, cx, y, s * 0.2, `rgba(255,255,255,${alpha})`, 'transparent');
            }
        }
    }
    x.restore();
}

/* texte épais avec dégradé, contour sombre et liseré clair (effet biseauté) */
function bevelText(x, text, cx, cy, size, tpl, top, bottom, outline, lw) {
    x.save();
    x.font = tpl.replace('{s}', size);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = size * 0.12; x.shadowOffsetY = size * 0.06;
    x.lineWidth = lw; x.strokeStyle = outline; x.strokeText(text, cx, cy);
    x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0;
    const g = x.createLinearGradient(0, cy - size / 2, 0, cy + size / 2);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    x.fillStyle = g; x.fillText(text, cx, cy);
    x.lineWidth = Math.max(1.5, lw * 0.1); x.strokeStyle = 'rgba(255,255,255,.45)'; x.strokeText(text, cx, cy);
    x.restore();
}
const FONT = '900 {s}px "Arial Black", "Trebuchet MS", Impact, sans-serif';
function fitSize(x, text, tpl, maxW, maxSize) {
    x.save(); x.font = tpl.replace('{s}', 100);
    const w = x.measureText(text).width; x.restore();
    return Math.min(maxSize, 100 * maxW / w);
}
function splitTitle(t) {
    const w = String(t).trim().toUpperCase().split(/\s+/);
    if (w.length <= 2) return w;
    const m = Math.ceil(w.length / 2);
    return [w.slice(0, m).join(' '), w.slice(m).join(' ')];
}

/* bandes d'en-tête et de pied : couleur du paquet, motif, soudure crantée */
function band(x, cw, y0, y1, colors, ridgeTop, icons) {
    const h = y1 - y0;
    x.fillStyle = '#241257'; x.fillRect(0, y0, cw, h);
    const g = x.createLinearGradient(0, y0, cw, y1);
    g.addColorStop(0, colors[0]); g.addColorStop(1, colors[1]);
    x.globalAlpha = 0.9; x.fillStyle = g; x.fillRect(0, y0, cw, h); x.globalAlpha = 1;
    tiles(x, 0, y0, cw, h, 0.13, icons);
    const sh = x.createLinearGradient(0, y0, 0, y1);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.28)');
    x.fillStyle = sh; x.fillRect(0, y0, cw, h);
    // fines stries verticales de la soudure
    const ry = ridgeTop ? y0 : y1 - 16;
    x.fillStyle = 'rgba(0,0,0,.22)';
    for (let i = 0; i < cw; i += 6) x.fillRect(i, ry, 2, 16);
    x.fillStyle = 'rgba(255,255,255,.14)';
    for (let i = 3; i < cw; i += 6) x.fillRect(i, ry, 1.5, 16);
}

/* emblème central : un grand médaillon (1 icône) ou une couronne de médaillons autour d'une étoile (plusieurs) */
function medal(x, mx, my, R, img, isz, glow) {
    const g = x.createRadialGradient(mx, my - R * 0.3, R * 0.1, mx, my, R);
    g.addColorStop(0, 'rgba(255,255,255,.38)'); g.addColorStop(1, 'rgba(255,255,255,.08)');
    x.save();
    x.shadowColor = glow; x.shadowBlur = R * 0.6;
    x.beginPath(); x.arc(mx, my, R, 0, Math.PI * 2); x.fillStyle = g; x.fill();
    x.restore();
    x.lineWidth = 4; x.strokeStyle = 'rgba(255,255,255,.75)';
    x.beginPath(); x.arc(mx, my, R, 0, Math.PI * 2); x.stroke();
    x.save();
    x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = R * 0.12; x.shadowOffsetY = R * 0.05;
    x.drawImage(img, mx - isz / 2, my - isz / 2, isz, isz);
    x.restore();
}
function emblem(x, cx, cy, icons, glow) {
    if (!icons.length) {                                      // icônes pas encore chargées : étoile
        const sg = x.createLinearGradient(0, cy - 150, 0, cy + 150);
        sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, '#ffe9a8');
        star(x, cx, cy, 150, sg, glow);
    } else if (icons.length === 1) {
        medal(x, cx, cy, 155, icons[0], 200, glow);
    } else {
        const ry = cy - 22;                                   // remonté : le bas reste au-dessus du titre
        star(x, cx, ry, 56, '#fff3c4', glow);
        const n = icons.length, R = n <= 3 ? 52 : 44;
        icons.forEach((im, i) => {
            const a = -Math.PI / 2 + i * 2 * Math.PI / n;
            medal(x, cx + Math.cos(a) * 118, ry + Math.sin(a) * 118, R, im, R * 1.3, glow);
        });
    }
}

/* grande illustration centrale : image du paquet si fournie, sinon scène lumineuse générée */
function scene(x, cw, y0, y1, colors, seed, img, icons, soft) {
    const h = y1 - y0, r = rng(seed), k = soft ? 0.55 : 1;   // centre moins lumineux pour certains skins
    x.save();
    x.beginPath(); x.rect(0, y0, cw, h); x.clip();
    x.fillStyle = '#140a33'; x.fillRect(0, y0, cw, h);
    if (img && img.complete && img.naturalWidth) {
        const s = Math.max(cw / img.naturalWidth, h / img.naturalHeight);
        const iw = img.naturalWidth * s, ih = img.naturalHeight * s;
        x.drawImage(img, (cw - iw) / 2, y0 + (h - ih) / 2, iw, ih);
    } else {
        const g = x.createLinearGradient(0, y0, 0, y1);
        g.addColorStop(0, colors[2]); g.addColorStop(0.55, colors[1]); g.addColorStop(1, colors[0]);
        x.globalAlpha = 0.95; x.fillStyle = g; x.fillRect(0, y0, cw, h); x.globalAlpha = 1;
        const cx = cw / 2, cy = y0 + h * 0.4;
        // rayons de lumière
        x.save(); x.translate(cx, cy); x.globalAlpha = 0.13 * k; x.fillStyle = '#fff';
        for (let i = 0; i < 14; i++) {
            const a = i * Math.PI * 2 / 14 + r() * 0.1;
            x.beginPath(); x.moveTo(0, 0);
            x.lineTo(Math.cos(a) * h, Math.sin(a) * h);
            x.lineTo(Math.cos(a + 0.1) * h, Math.sin(a + 0.1) * h);
            x.fill();
        }
        x.restore();
        const rg = x.createRadialGradient(cx, cy, 0, cx, cy, h * 0.5);
        rg.addColorStop(0, `rgba(255,255,255,${0.75 * k})`); rg.addColorStop(0.35, `rgba(255,255,255,${0.22 * k})`); rg.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = rg; x.fillRect(0, y0, cw, h);
        // bokeh
        x.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 46; i++) {
            const bx = r() * cw, by = y0 + r() * h, br = 5 + r() * 24;
            const bg = x.createRadialGradient(bx, by, 0, bx, by, br);
            bg.addColorStop(0, `rgba(255,240,200,${0.25 + r() * 0.3})`); bg.addColorStop(1, 'rgba(255,240,200,0)');
            x.fillStyle = bg; x.fillRect(bx - br, by - br, br * 2, br * 2);
        }
        x.globalCompositeOperation = 'source-over';
        emblem(x, cx, cy, icons, colors[2]);
    }
    // assombrit le bas pour que le titre reste lisible
    const v = x.createLinearGradient(0, y0 + h * 0.5, 0, y1);
    v.addColorStop(0, 'rgba(10,4,30,0)'); v.addColorStop(1, 'rgba(10,4,30,.6)');
    x.fillStyle = v; x.fillRect(0, y0, cw, h);
    x.restore();
}

/* liseré blanc / cyan lumineux le long de la ligne de déchirure */
function tearLine(x, cw, y) {
    x.save();
    x.fillStyle = '#fff'; x.fillRect(0, y, cw, 3);
    const cg = x.createLinearGradient(0, 0, cw, 0);
    cg.addColorStop(0, '#2bb8ff'); cg.addColorStop(0.5, '#a6ecff'); cg.addColorStop(1, '#2bb8ff');
    x.shadowColor = '#4fd3ff'; x.shadowBlur = 12;
    x.fillStyle = cg; x.fillRect(0, y + 3, cw, 8);
    x.shadowBlur = 0;
    x.fillStyle = '#fff'; x.fillRect(0, y + 11, cw, 3);
    x.restore();
}

/* effet « sachet gonflé » : bords sombres, reflet diagonal, liseré brillant */
function puff(x, cw, ch, R) {
    const g = x.createLinearGradient(0, 0, cw, 0);
    g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(0.045, 'rgba(0,0,0,.18)'); g.addColorStop(0.12, 'rgba(0,0,0,0)');
    g.addColorStop(0.88, 'rgba(0,0,0,0)'); g.addColorStop(0.955, 'rgba(0,0,0,.2)'); g.addColorStop(1, 'rgba(0,0,0,.6)');
    x.fillStyle = g; x.fillRect(0, 0, cw, ch);
    const s = x.createLinearGradient(0, 0, cw, ch * 0.5);
    s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(0.38, 'rgba(255,255,255,0)');
    s.addColorStop(0.46, `rgba(255,255,255,${0.16 * LIGHT})`); s.addColorStop(0.54, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = s; x.fillRect(0, 0, cw, ch);
    rr(x, 3, 3, cw - 6, ch - 6, R - 3);
    x.lineWidth = 3; x.strokeStyle = `rgba(255,255,255,${0.3 * LIGHT})`; x.stroke();
}

const CW = 512, CH = Math.round(CW * H / W);
const TEX = typeof devicePixelRatio === 'number' && devicePixelRatio >= 1.5 ? 1.5 : 1;   // netteté des textures (écrans haute densité)
const RAD = CW * 0.065;                           // rayon des coins arrondis

/* Dos du booster : infos fournies par main.js via setBack() (progression, rareté, message codé, série, mentions) */
const SANS = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
function drawBackInfo(x, o, artY, footY) {
    const b = o.back, L = 34, W = 444;
    x.fillStyle = 'rgba(10,5,30,.5)'; x.fillRect(0, artY, CW, footY - artY);        // assombrit le fond de scène
    if (!b) return;
    const txt = (t, px, py, size, color = '#fff', align = 'left', weight = 700, italic = false) => {
        x.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${SANS}`; x.fillStyle = color;
        x.textAlign = align; x.textBaseline = 'middle'; x.fillText(t, px, py);
    };
    const fit = (t, size, weight, maxW) => {                                         // réduit la taille si le texte est trop large
        x.font = `${weight} ${size}px ${SANS}`;
        return Math.min(size, size * maxW / x.measureText(t).width);
    };
    const panel = (py, h) => {
        rr(x, L, py, W, h, 14); x.fillStyle = 'rgba(12,6,34,.62)'; x.fill();
        x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.28)'; x.stroke();
    };
    x.font = `italic 400 20px ${SANS}`;
    const lore = []; let line = '';
    for (const w of String(b.lore).split(' ')) {
        const t = line ? line + ' ' + w : w;
        if (x.measureText(t).width > W - 10 && line) { lore.push(line); line = w; } else line = t;
    }
    lore.push(line);
    const loreLines = lore.slice(0, 2), rows = b.rows || [], rates = b.rates || [];

    // ---- bas du dos, toujours ancré en bas : consigne, message codé, série, mentions ----
    const GAP = 12, bottomH = 40 + 26 + 26 + 76 + GAP * 3;
    let by = footY - 14 - bottomH;
    const bottomTop = by;
    rr(x, L + 40, by, W - 80, 40, 20); x.fillStyle = 'rgba(245,185,66,.95)'; x.fill();            // consigne d'ouverture
    x.lineWidth = 3; x.strokeStyle = 'rgba(42,22,4,.3)'; x.beginPath(); x.arc(L + 72, by + 20, 10, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = '#2a1604'; x.beginPath(); x.arc(L + 72, by + 20, 10, -Math.PI / 2, Math.PI * 0.6); x.stroke();
    txt(`Maintenez ${b.holdSec} s pour ouvrir`, CW / 2 + 14, by + 20, 17, '#2a1604', 'center', 800);
    by += 40 + GAP;
    txt(b.secret, CW / 2, by + 13, fit(b.secret, 15, 700, W), 'rgba(255,255,255,.6)', 'center', 700);   // message codé
    by += 26 + GAP;
    txt(b.serial, CW / 2, by + 13, fit(b.serial, 15, 700, W), '#ffffffdd', 'center', 700);              // numéro de série + date
    by += 26 + GAP;
    rr(x, L, by, 136, 76, 6); x.fillStyle = '#f4f1ff'; x.fill();                                         // mentions de fabrication
    const r = rng(hashStr(b.lot)); x.fillStyle = '#14102c';
    for (let bx = L + 10; bx < L + 126;) { const w = 1 + Math.floor(r() * 3.5); x.fillRect(bx, by + 8, w, 40); bx += w + 1 + Math.floor(r() * 2.5); }
    txt(b.lot.replace('-', ' '), L + 68, by + 62, 13, '#14102c', 'center', 800);
    [`LOT ${b.lot}  ·  À conserver au sec`, `Contient ${b.cards} cartes  ·  Ne pas avaler`, 'Tenir hors de portée des enfants', '© Kinky Cards  ·  Fabriqué avec malice']
        .forEach((t, i) => txt(t, L + 152, by + 10 + i * 19, fit(t, 14, 600, W - 152), i === 3 ? '#ffffffaa' : '#ffffffe0', 'left', 600));

    // ---- haut du dos : histoire, progression, rareté (centrés dans la place restante) ----
    const blocks = [loreLines.length * 22 + 4, rows.length ? 62 + rows.length * 40 : 0, rates.length ? 88 : 0].filter(Boolean);
    const zoneTop = artY + 14, zoneH = bottomTop - 14 - zoneTop, sum = blocks.reduce((a, h) => a + h, 0);
    const gap = blocks.length > 1 ? Math.max(10, Math.min(30, (zoneH - sum) / (blocks.length - 1))) : 0;
    let y = zoneTop + Math.max(0, (zoneH - sum - gap * (blocks.length - 1)) / 2);

    loreLines.forEach((l, i) => txt(l, CW / 2, y + 12 + i * 22, 16, '#efe9ff', 'center', 400, true));
    y += loreLines.length * 22 + 4 + gap;
    if (rows.length) {                                                                                   // progression par catégorie
        const h = 62 + rows.length * 40; panel(y, h);
        txt('TA PROGRESSION', L + 16, y + 22, 15, '#c9bdff', 'left', 800);
        txt(`${b.owned}/${b.total}`, L + W - 16, y + 22, 28, '#ffd66b', 'right', 800);
        rows.forEach((rw, i) => {
            const cy = y + 64 + i * 40, im = o.catIcons?.[rw.name];
            x.beginPath(); x.arc(L + 32, cy, 16, 0, Math.PI * 2); x.fillStyle = 'rgba(255,255,255,.14)'; x.fill();
            x.lineWidth = 2; x.strokeStyle = rw.col; x.stroke();
            if (im) x.drawImage(im, L + 22, cy - 10, 20, 20);
            txt(rw.name, L + 58, cy, fit(rw.name, 16, 700, 124), '#fff', 'left', 700);
            const bx = L + 190, bw = 150;
            rr(x, bx, cy - 6, bw, 12, 6); x.fillStyle = 'rgba(255,255,255,.16)'; x.fill();
            if (rw.own) { rr(x, bx, cy - 6, Math.max(12, bw * rw.own / rw.n), 12, 6); x.fillStyle = rw.col; x.fill(); }
            txt(`${rw.own}/${rw.n}`, L + W - 16, cy, 16, '#fff', 'right', 800);
        });
        y += h + gap;
    }
    if (rates.length) {                                                                                  // taux de rareté
        panel(y, 88);
        txt('TAUX DE RARETÉ', L + 16, y + 20, 14, '#c9bdff', 'left', 800);
        let bx = L + 16; const bw = W - 32;
        rates.forEach((rt) => { const w = bw * rt.p / 100; rr(x, bx, y + 34, Math.max(w - 2, 4), 12, 3); x.fillStyle = rt.col; x.fill(); bx += w; });
        rates.forEach((rt, i) => {
            const cx = L + 16 + (bw / rates.length) * (i + 0.5);
            txt(rt.s, cx, y + 58, 14, rt.col, 'center', 800); txt(rt.p + ' %', cx, y + 76, 16, '#fff', 'center', 800);
        });
    }
}

/* Dessine une face du paquet dans un canvas (face avant ou dos) */
function paintFace(cv, o, back) {
    const cw = CW, ch = CH, x = cv.getContext('2d');
    const { title, sub, colors, code, img, icons = [], soft } = o;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
    x.setTransform(cv.width / cw, 0, 0, cv.height / ch, 0, 0);       // on dessine toujours en 512 px de large
    x.save();

    const headH = ch * HEAD, footY = ch * FOOT, artY = headH + 14;
    scene(x, cw, artY, footY, colors, hashStr(title), img, icons, soft);
    band(x, cw, 0, headH, colors, true, icons);
    band(x, cw, footY, ch, colors, false, icons);
    tearLine(x, cw, headH);
    x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(0, footY - 1, cw, 2);

    // logo du jeu + pastille
    bevelText(x, 'KINKY', cw / 2 - 8, headH * 0.42, 64, FONT, '#fff6b0', '#ffb300', '#1a2a8a', 12);
    rr(x, cw / 2 - 62, headH * 0.66, 108, 26, 13);
    x.fillStyle = '#d92b3a'; x.fill(); x.lineWidth = 3; x.strokeStyle = '#fff'; x.stroke();
    x.fillStyle = '#fff'; x.font = '800 17px "Trebuchet MS", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('CARDS', cw / 2 - 8, headH * 0.66 + 14);
    rr(x, cw - 94, 24, 70, 34, 7);
    x.fillStyle = '#0b0b10'; x.fill(); x.lineWidth = 2; x.strokeStyle = 'rgba(255,255,255,.35)'; x.stroke();
    x.fillStyle = '#fff';
    x.font = /[^\x00-\x7F]/.test(code) ? '26px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif' : '800 20px "Trebuchet MS", sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(code, cw - 59, 42);

    if (!back) {
        // titre en lettres biseautées
        const lines = splitTitle(title);
        const size = Math.min(...lines.map((l) => fitSize(x, l, FONT, cw * 0.84, 84)));
        const last = ch * 0.775;
        lines.forEach((l, i) => {
            const cy = last - (lines.length - 1 - i) * size * 0.98;
            bevelText(x, l, cw / 2, cy, size, FONT, '#ffffff', '#b9a6ff', '#1d0a4a', size * 0.2);
        });
        // bandeau du nom
        const txt = String(sub).toUpperCase();
        let ts = 30;
        x.font = FONT.replace('{s}', ts);
        while (x.measureText(txt).width + 100 > cw * 0.86 && ts > 14) { ts -= 1; x.font = FONT.replace('{s}', ts); }
        const bh = 52, bw = Math.min(cw * 0.86, x.measureText(txt).width + 100), cy = ch * 0.872, cx = cw / 2, k = bh * 0.6;
        const poly = (inset) => {
            x.beginPath();
            x.moveTo(cx - bw / 2 + inset, cy);
            x.lineTo(cx - bw / 2 + k, cy - bh / 2 + inset); x.lineTo(cx + bw / 2 - k, cy - bh / 2 + inset);
            x.lineTo(cx + bw / 2 - inset, cy);
            x.lineTo(cx + bw / 2 - k, cy + bh / 2 - inset); x.lineTo(cx - bw / 2 + k, cy + bh / 2 - inset);
            x.closePath();
        };
        x.save();
        x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 12; x.shadowOffsetY = 5;
        poly(0); x.fillStyle = '#3b1206'; x.fill();
        x.restore();
        poly(4);
        const bg = x.createLinearGradient(0, cy - bh / 2, 0, cy + bh / 2);
        bg.addColorStop(0, '#ffd98a'); bg.addColorStop(0.5, '#f59a2c'); bg.addColorStop(1, '#d9601a');
        x.fillStyle = bg; x.fill(); x.lineWidth = 2; x.strokeStyle = 'rgba(255,255,255,.7)'; x.stroke();
        bevelText(x, txt, cx, cy + 1, ts, FONT, '#ffffff', '#ffe7c2', '#4a1a06', ts * 0.3);
    } else {
        drawBackInfo(x, o, artY, footY);
    }

    puff(x, cw, ch, RAD);
    x.restore();
}

/* Petit relief : plis doux du film plastique */
function paintBump(cv) {
    const cw = cv.width, ch = cv.height, x = cv.getContext('2d');
    x.fillStyle = '#808080'; x.fillRect(0, 0, cw, ch);
    const r = rng(42);
    for (let i = 0; i < 40; i++) {
        const px = r() * cw, w = 3 + r() * 12;
        const a = (0.08 + r() * 0.17) * (r() < 0.5 ? -1 : 1);
        const g = x.createLinearGradient(px - w, 0, px + w, 0);
        g.addColorStop(0, 'rgba(128,128,128,0)');
        g.addColorStop(0.5, a > 0 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${-a})`);
        g.addColorStop(1, 'rgba(128,128,128,0)');
        x.fillStyle = g;
        x.fillRect(px - w, r() * ch * 0.2, w * 2, ch * (0.5 + r() * 0.4));
    }
    // stries des soudures
    for (const y0 of [0, ch * HEAD - 4, ch * FOOT, ch - ch * 0.02]) {
        for (let i = 0; i < cw; i += 3) { x.fillStyle = i % 6 ? '#a0a0a0' : '#606060'; x.fillRect(i, y0, 1.5, ch * 0.02); }
    }
}

/* Petite tache lumineuse ronde pour les étincelles */
function sparkTexture() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    const x = cv.getContext('2d');
    const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, '#ffe9a8cc'); g.addColorStop(1, '#ffe9a800');
    x.fillStyle = g; x.fillRect(0, 0, 32, 32);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

/* portion verticale d'une texture (0 = bas, 1 = haut) ; le clone est mémorisé pour pouvoir le rafraîchir */
function slice(tex, from, to, track) {
    const t = tex.clone();
    t.needsUpdate = true;
    t.repeat.set(1, to - from);
    t.offset.set(0, from);
    track.push(t);
    return t;
}

const loops = new Set();
let rafId = 0;
function loop(now) {
    for (const fn of loops) fn(now / 1000);
    rafId = loops.size ? requestAnimationFrame(loop) : 0;
}

/**
 * Crée un booster 3D dans `container`.
 * Champs lus dans l'objet du paquet : title, sub, colors, et en option
 *   code  : texte de la pastille en haut à droite (défaut « K1 »)
 *   image : chemin d'une illustration (jpg/png/webp, même domaine) qui remplace la scène générée
 *   icon  : nom d'une icône Lucide (ou liste de noms) ; sinon on prend celles des catégories (voir icons.js)
 * @returns {{ tear: () => Promise<void>, reset: () => void }}
 */
export function createPack(container, { title, sub, colors, code = 'K1', image, icon, categories }) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.append(renderer.domElement);
    renderer.domElement.style.display = 'block';

    const scene3 = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene3.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene3.environmentIntensity = 0.3 + 0.4 * LIGHT;

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 0, 7.4);                     // caméra proche : le paquet remplit presque toute sa zone

    const key = new THREE.PointLight(0xffffff, 8 + 24 * LIGHT, 20);
    key.position.set(2, 2, 5);
    const burst = new THREE.PointLight(0xffe9a8, 0, 14);
    burst.position.set(0, 1.6, 2.5);
    scene3.add(key, burst);

    // textures : face avant, dos et relief sont dessinés dans des canvas qu'on peut redessiner (image chargée en retard)
    const opts = { title, sub, colors, code, img: null, icons: [], back: null, catIcons: {} };
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const cvFront = mk(Math.round(CW * TEX), Math.round(CH * TEX)), cvBack = mk(Math.round(CW * TEX), Math.round(CH * TEX)), cvBump = mk(256, Math.round(256 * H / W));
    const front = new THREE.CanvasTexture(cvFront), back = new THREE.CanvasTexture(cvBack), relief = new THREE.CanvasTexture(cvBump);
    for (const t of [front, back]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
    const clones = [];
    const repaint = () => {
        paintFace(cvFront, opts, false); paintFace(cvBack, opts, true);
        [front, back, ...clones].forEach((t) => { t.needsUpdate = true; });
    };
    paintBump(cvBump);
    paintFace(cvFront, opts, false); paintFace(cvBack, opts, true);
    if (image) {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => { opts.img = im; repaint(); };
        im.src = image;
    }
    // icônes des catégories pour la progression au dos
    Promise.all((categories || []).map((n) => loadIcon(categoryIcon(n), '#ffffff', 2.2, 128).then((im) => [n, im]))).then((l) => {
        opts.catIcons = Object.fromEntries(l.filter(([, im]) => im));
        repaint();
    });
    // icônes du paquet (chargées en images, puis la texture est redessinée)
    Promise.all(packIcons({ icon, categories }).map((n) => loadIcon(n, '#fff6d6'))).then((list) => {
        opts.icons = list.filter(Boolean);
        repaint();
    });

    // matériaux
    const mats = [];
    const faceMat = (map, bump) => {
        const m = new THREE.MeshPhysicalMaterial({
            map, bumpMap: bump, bumpScale: BUMP,
            emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.22 + 0.18 * (1 - GLOSS),      // garde les couleurs vives malgré l'éclairage
            metalness: 0.15, roughness: 0.28 + 0.3 * (1 - GLOSS), clearcoat: GLOSS, clearcoatRoughness: 0.08 + 0.4 * (1 - GLOSS),
            iridescence: IRIS * GLOSS, iridescenceIOR: 1.35, iridescenceThicknessRange: [120, 420],
            transparent: true, alphaTest: 0.02                                    // coins arrondis transparents
        });
        mats.push(m); return m;
    };
    const sideMat = () => {
        const m = new THREE.MeshStandardMaterial({ color: 0xb9bccb, metalness: 0.9, roughness: 0.35, transparent: true });
        mats.push(m); return m;
    };
    const build = (from, to) => [
        sideMat(), sideMat(), sideMat(), sideMat(),
        faceMat(slice(front, from, to, clones), slice(relief, from, to, clones)),
        faceMat(slice(back, from, to, clones), slice(relief, from, to, clones))
    ];

    const bodyH = H - STRIP;
    const body = new THREE.Mesh(makeGeometry(bodyH, -STRIP / 2, 48), build(0, bodyH / H));
    const strip = new THREE.Mesh(makeGeometry(STRIP, H / 2 - STRIP / 2, 8), build(bodyH / H, 1));
    // la languette pivote autour de son coin bas gauche : elle se décolle en partant de la droite
    const stripPivot = new THREE.Group();
    stripPivot.position.set(-W / 2, H / 2 - STRIP, 0);
    strip.position.set(W / 2, -(H / 2 - STRIP), 0);
    stripPivot.add(strip);

    const root = new THREE.Group();
    root.add(body, stripPivot);
    scene3.add(root);

    // étincelles qui jaillissent de la déchirure
    const SPARKS = 120;
    const sparkPos = new Float32Array(SPARKS * 3), sparkVel = new Float32Array(SPARKS * 3);
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
        map: sparkTexture(), size: 0.16, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending
    });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    sparks.frustumCulled = false;
    scene3.add(sparks);
    let sparked = false, lastT = 0;
    let flipAngle = 0, flipTarget = 0, chargeK = 0, nudgeT = -10;   // retournement, appui en cours, sursaut
    function spawnSparks() {
        for (let i = 0; i < SPARKS; i++) {
            sparkPos.set([(Math.random() - 0.5) * W, H / 2 - STRIP, 0.3], i * 3);
            sparkVel.set([(Math.random() - 0.5) * 1.6, 0.8 + Math.random() * 2.2, 0.4 + Math.random() * 1.4], i * 3);
        }
        sparkGeo.attributes.position.needsUpdate = true;
        sparked = true;
    }

    // taille
    let visible = false;
    const resize = () => {
        const w = container.clientWidth, h = container.clientHeight;
        visible = w > 0 && h > 0;
        if (!visible) return;
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    new ResizeObserver(resize).observe(container);
    resize();
    let onscreen = true;
    let active = true;
    new IntersectionObserver(([e]) => { onscreen = e.isIntersecting; }).observe(container);

    // pointeur
    const aim = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
    let hover = false;
    container.addEventListener('pointermove', (e) => {
        const b = container.getBoundingClientRect();
        aim.x = ((e.clientX - b.left) / b.width - 0.5) * 2;
        aim.y = ((e.clientY - b.top) / b.height - 0.5) * 2;
        hover = true;
    });
    container.addEventListener('pointerleave', () => { aim.x = aim.y = 0; hover = false; });

    // animation de déchirure
    let anim = null, resolveTear = null;
    const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
    const SHAKE = 0.55, RIP = 0.6, OUT = 0.4;

    const setOpacity = (o) => mats.forEach((m) => { m.opacity = o; });

    function frame(t) {
        if (!visible || !onscreen || !active) return;
        const dt = Math.min(0.05, t - (lastT || t)); lastT = t;
        cur.x += (aim.x - cur.x) * 0.1;
        cur.y += (aim.y - cur.y) * 0.1;

        if (!anim || t < anim.t0) {
            const idle = REDUCED ? 0 : 1;
            flipAngle += (flipTarget - flipAngle) * (1 - Math.exp(-dt * 9));
            const hop = Math.sin(Math.min(1, Math.abs(flipAngle) / Math.PI) * Math.PI) * 0.35 * idle;   // se soulève pendant le demi-tour
            const k2 = chargeK * chargeK * idle;                                                         // tremblement croissant pendant l'appui
            const pulse = Math.sin(Math.min(1, (t - nudgeT) / 0.3) * Math.PI) * 0.04 * idle;             // sursaut au toucher
            root.position.set(Math.sin(t * 60) * 0.035 * k2, Math.sin(t * 1.4) * 0.09 * idle, hop);
            root.rotation.set(
                cur.y * 0.45 + Math.sin(t * 0.9) * 0.04 * idle,
                flipAngle + cur.x * 0.7 + Math.sin(t * 0.7) * 0.25 * idle,
                Math.sin(t * 1.1) * 0.02 * idle + Math.sin(t * 45) * 0.05 * k2
            );
            root.scale.setScalar(1 + 0.05 * chargeK * idle + pulse);
            burst.intensity = 28 * chargeK * idle * LIGHT;
            key.position.set(cur.x * 4 + (hover ? 0 : Math.sin(t) * 2.5), -cur.y * 4 + 1.5, 4.5);
        } else {
            const e = t - anim.t0;
            if (e < SHAKE) {
                const k = e / SHAKE;
                root.rotation.z = Math.sin(e * 55) * 0.09 * k;
                root.rotation.y = cur.x * 0.3;
                root.position.x = Math.sin(e * 70) * 0.05 * k;
                burst.intensity = 30 * k * LIGHT;
            } else if (e < SHAKE + RIP) {
                const k = ease((e - SHAKE) / RIP);
                root.rotation.z = 0; root.position.x = 0;
                if (!sparked) spawnSparks();
                stripPivot.rotation.z = 0.75 * k;
                stripPivot.rotation.x = -0.35 * k;
                stripPivot.position.set(-W / 2 + 0.5 * k, H / 2 - STRIP + 0.25 * k, 0.5 * k);
                burst.intensity = (30 + 160 * k) * LIGHT;
            } else {
                const k = ease((e - SHAKE - RIP) / OUT);
                root.position.z = 1.2 * k;
                root.scale.setScalar(1 + 0.12 * k);
                stripPivot.rotation.z = 0.75 + 0.7 * k;
                stripPivot.position.set(-W / 2 + 0.5 + 1.2 * k, H / 2 - STRIP + 0.25 + 1.8 * k, 0.5 + 0.8 * k);
                setOpacity(1 - k);
                burst.intensity = 190 * (1 - k) * LIGHT;
                if (e >= SHAKE + RIP + OUT && resolveTear) {
                    const r = resolveTear; resolveTear = null; r();
                }
            }
        }
        if (sparked) {
            for (let i = 0; i < SPARKS * 3; i += 3) {
                sparkVel[i + 1] -= 2.5 * dt;                       // gravité
                sparkPos[i] += sparkVel[i] * dt;
                sparkPos[i + 1] += sparkVel[i + 1] * dt;
                sparkPos[i + 2] += sparkVel[i + 2] * dt;
            }
            sparkGeo.attributes.position.needsUpdate = true;
            const age = anim ? t - anim.t0 - SHAKE : 0;
            sparkMat.opacity = Math.max(0, 1 - age / (RIP + OUT));
        }
        renderer.render(scene3, camera);
    }
    const run = (t) => frame(t);
    loops.add(run);
    if (!rafId) rafId = requestAnimationFrame(loop);

    return {
        setActive(v) { active = v; },
        setBack(info) { opts.back = info; repaint(); },                // infos affichées au dos (voir main.js)
        charge(k) { chargeK = k; },                                   // progression de l'appui (0 à 1)
        nudge() { nudgeT = performance.now() / 1000; },               // petit sursaut
        flip() { flipTarget = flipTarget ? 0 : Math.PI; return !!flipTarget; },
        setFlipped(v) { flipTarget = v ? Math.PI : 0; },
        setTheme({ colors: c, code: k, soft }) { if (c) opts.colors = c; if (k) opts.code = k; opts.soft = !!soft; repaint(); },   // skin saisonnier (voir skins.js)
        tear() {
            return new Promise((res) => {
                if (REDUCED) { setOpacity(0); res(); return; }
                resolveTear = res;
                flipTarget = 0;                                           // un booster retourné se remet d'abord à l'endroit
                anim = { t0: performance.now() / 1000 + (flipAngle > 0.2 ? 0.45 : 0) };
            });
        },
        reset() {
            anim = null; resolveTear = null;
            flipAngle = flipTarget = 0; chargeK = 0; nudgeT = -10;
            setOpacity(1);
            root.scale.setScalar(1); root.position.set(0, 0, 0); root.rotation.set(0, 0, 0);
            stripPivot.rotation.set(0, 0, 0);
            stripPivot.position.set(-W / 2, H / 2 - STRIP, 0);
            burst.intensity = 0;
            sparked = false; sparkMat.opacity = 0;
        }
    };
}
