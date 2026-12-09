/* Skins saisonniers : thème de la page + couleurs des boosters + petite animation de fond.
   Le skin se choisit depuis le titre « Kinky-Cards » (menu déroulant) ; par défaut il suit la date.
   Pour ajouter un skin, ajoutez un objet dans SKINS :
   - id, label, emoji : identité du skin (emoji affiché dans le menu)
   - from, to         : période au format MMJJ (ex. 1201 = 1er décembre) ; si from > to, la période passe l'année (27 déc. → 5 janv.)
   - vars             : variables CSS à remplacer (--bg, --bg-top, --ac, --fg, --mut)
   - colors           : 3 couleurs du dégradé de tous les boosters (sinon celles de chaque booster)
   - soft             : true = centre des boosters moins lumineux (utile avec des couleurs claires)
   - badge            : texte de la pastille en haut à droite des boosters (sinon K1/K2)
   - fx, dir          : emojis qui tombent (dir: 'fall') ou montent (dir: 'rise') en fond de page */
import { iconSvg } from './icons.js';

export const SKINS = [
    { id: 'default', label: 'Classique', emoji: '🃏', vars: {} },
    {
        id: 'noel', label: 'Noël', emoji: '🎄', from: 1201, to: 1226,
        vars: { '--bg': '#0e2a1d', '--bg-top': '#1d6a46', '--ac': '#ff6b6b' },
        colors: ['#14532d', '#b91c1c', '#fecdd3'], soft: true, badge: '🎄',
        fx: ['❄', '❅', '❆'], dir: 'fall'
    },
    {
        id: 'nouvelan', label: 'Nouvel An', emoji: '🥂', from: 1227, to: 105,
        vars: { '--bg': '#10122e', '--bg-top': '#3b2f8f', '--ac': '#ffd54a' },
        colors: ['#1e1b4b', '#7c3aed', '#fbbf24'], badge: '🥂',
        fx: ['✨', '🎉', '🎊', '⭐'], dir: 'fall'
    },
    {
        id: 'valentin', label: 'Saint-Valentin', emoji: '💘', from: 207, to: 214,
        vars: { '--bg': '#3a0a1e', '--bg-top': '#a3204f', '--ac': '#ff8fb1' },
        colors: ['#7f1d1d', '#e11d48', '#fb7185'], soft: true, badge: '❤',
        fx: ['❤', '💗', '💖', '💕'], dir: 'rise'
    },
    {
        id: 'halloween', label: 'Halloween', emoji: '🎃', from: 1025, to: 1101,
        vars: { '--bg': '#140a05', '--bg-top': '#7c3a0a', '--ac': '#ff8a1f' },
        colors: ['#1f1033', '#c2410c', '#fb923c'], soft: true, badge: '🎃',
        fx: ['🎃', '👻', '🦇', '🕷️'], dir: 'fall'
    },
    {
        id: 'pride', label: 'Pride', emoji: '🏳️‍🌈', from: 601, to: 630,
        vars: { '--bg': '#800080', '--bg-top': '#9932cc', '--ac': '#ff69b4' },
        colors: ['#4b0082', '#da70d6', '#ff69b4'], soft: true, badge: '🏳️‍🌈',
        fx: ['🏳️‍🌈', '', ' 🌈'], dir: 'fall'
    },
    {
        id: 'angeDemons', label: 'Anges & Démons', emoji: '⚖️',
        vars: { '--bg': '#0a0a0a', '--bg-top': '#1a1a1a', '--ac': '#ff6b6b' },
        colors: ['#1a1a1a', '#ff0000', '#00ffff'], soft: true, badge: '😇😈',
        fx: ['😇', '😈', '👼', '👹'], dir: 'fall'
    },
    {
        id: 'velours', label: 'Nuit de velours', emoji: '🌹',
        vars: { '--bg': '#1a0510', '--bg-top': '#5c1230', '--ac': '#f43f5e' },
        colors: ['#4c0519', '#be123c', '#fb7185'], soft: true, badge: '🌹',
        fx: ['🌹', '🕯️', '💋', '🍷'], dir: 'rise'
    },
    {
        id: 'cuir', label: 'Cuir & chaînes', emoji: '⛓️',
        vars: { '--bg': '#0c0a09', '--bg-top': '#3a2f22', '--ac': '#d6a35c' },
        colors: ['#1c1917', '#78716c', '#d6a35c'], badge: '⛓️',
        fx: ['⛓️', '🔗', '🗝️', '🖤'], dir: 'fall'
    },
    {
        id: 'boudoir', label: 'Boudoir satin', emoji: '🎀',
        vars: { '--bg': '#1f1020', '--bg-top': '#6b2a7a', '--ac': '#f0abfc' },
        colors: ['#581c87', '#c026d3', '#fbcfe8'], soft: true, badge: '🎀',
        fx: ['🎀', '💄', '🪭', '🩷'], dir: 'rise'
    },
    {
        id: 'cosmos', label: 'Cosmos', emoji: '🪐',
        vars: { '--bg': '#05030f', '--bg-top': '#2a1b6e', '--ac': '#a78bfa' },
        colors: ['#1e1b4b', '#6d28d9', '#f0abfc'], badge: '🪐',
        fx: ['🪐', '🌙', '⭐', '☄️'], dir: 'fall'
    }
];
const AUTO = { id: 'auto', label: 'Auto', emoji: '🗓️' };

const KEY = 'kinky_skin';          // 'auto' ou l'id d'un skin forcé
let applied = [];                  // variables CSS posées par le skin courant

const inRange = (v, a, b) => (a <= b ? v >= a && v <= b : v >= a || v <= b);

/* Skin correspondant à la date (par défaut : aujourd'hui). */
export function seasonSkin(date = new Date()) {
    const v = (date.getMonth() + 1) * 100 + date.getDate();
    return SKINS.find(s => s.from != null && inRange(v, s.from, s.to)) || SKINS[0];
}

function fallingEmojis(skin) {
    let fx = document.getElementById('skinFx');
    if (!fx) {
        fx = document.createElement('div');
        fx.id = 'skinFx';
        fx.setAttribute('aria-hidden', 'true');
        document.body.append(fx);
    }
    fx.replaceChildren();
    fx.className = skin.dir || '';
    if (!skin.fx?.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const n = matchMedia('(pointer: coarse)').matches ? 14 : 26;      // moins de particules sur téléphone
    for (let i = 0; i < n; i++) {
        const e = document.createElement('i'), d = 8 + Math.random() * 10;
        e.textContent = skin.fx[i % skin.fx.length];
        e.style.cssText = `--l:${(Math.random() * 100).toFixed(1)}vw;--sz:${(12 + Math.random() * 16).toFixed(0)}px;` +
            `--d:${d.toFixed(1)}s;--dl:${(-Math.random() * d).toFixed(1)}s;--dx:${(Math.random() * 80 - 40).toFixed(0)}px`;
        fx.append(e);
    }
}

function applySkin(skin) {
    const root = document.documentElement;
    applied.forEach(k => root.style.removeProperty(k));
    applied = Object.keys(skin.vars || {});
    applied.forEach(k => root.style.setProperty(k, skin.vars[k]));
    root.dataset.skin = skin.id;
    fallingEmojis(skin);
}

/* Branche le menu du titre (#skinBtn + #skinMenu), applique le skin et appelle onChange(skin). */
export function initSkins(onChange) {
    const btn = document.getElementById('skinBtn'), menu = document.getElementById('skinMenu');
    let choice = 'auto';
    try { choice = localStorage.getItem(KEY) || 'auto'; } catch (e) { }
    if (choice !== 'auto' && !SKINS.some(s => s.id === choice)) choice = 'auto';

    const run = () => {
        const skin = choice === 'auto' ? seasonSkin() : SKINS.find(s => s.id === choice) || SKINS[0];
        applySkin(skin);
        onChange?.(skin);
    };
    if (!btn || !menu) return run();

    btn.insertAdjacentHTML('beforeend', iconSvg('paintbrush', { cls: 'ic' }));
    menu.innerHTML = [AUTO, ...SKINS].map(s =>
        `<button type="button" role="menuitemradio" aria-checked="false" data-skin="${s.id}">` +
        `<span aria-hidden="true">${s.emoji}</span>${s.label}<i class="tick" aria-hidden="true">✓</i></button>`).join('');
    const items = () => [...menu.querySelectorAll('button')];
    const mark = () => items().forEach(b => b.setAttribute('aria-checked', String(b.dataset.skin === choice)));
    const setOpen = open => { menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };

    btn.addEventListener('click', e => {
        setOpen(menu.hidden);
        if (!menu.hidden && e.detail === 0) menu.querySelector('[aria-checked="true"]')?.focus();
    });
    menu.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        choice = b.dataset.skin;
        try { localStorage.setItem(KEY, choice); } catch (err) { }
        mark(); run(); setOpen(false); btn.focus({ preventScroll: true });
    });
    menu.addEventListener('keydown', e => {
        const l = items(), i = l.indexOf(document.activeElement);
        if (e.key === 'ArrowDown') l[(i + 1) % l.length].focus();
        else if (e.key === 'ArrowUp') l[(i - 1 + l.length) % l.length].focus();
        else if (e.key === 'Home') l[0].focus();
        else if (e.key === 'End') l[l.length - 1].focus();
        else return;
        e.preventDefault();
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !menu.hidden) { setOpen(false); btn.focus({ preventScroll: true }); }
    });
    document.addEventListener('pointerdown', e => {
        if (!menu.hidden && !btn.closest('.brand')?.contains(e.target)) setOpen(false);
    });
    mark(); run();
}