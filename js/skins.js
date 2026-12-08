/* Skins saisonniers : thème de la page + couleurs des boosters + petite animation de fond.
   Pour ajouter un skin, ajoutez un objet dans SKINS :
   - id, label, emoji : identité du skin (emoji affiché dans le sélecteur)
   - from, to         : période au format MMJJ (ex. 1201 = 1er décembre) ; si from > to, la période passe l'année (27 déc. → 5 janv.)
   - vars             : variables CSS à remplacer (--bg, --bg-top, --ac, --fg, --mut)
   - colors           : 3 couleurs du dégradé de tous les boosters (sinon celles de chaque booster)
   - badge            : texte de la pastille en haut à droite des boosters (sinon K1/K2)
   - fx, dir          : emojis qui tombent (dir: 'fall') ou montent (dir: 'rise') en fond de page */
export const SKINS = [
    { id: 'default', label: 'Classique', emoji: '🃏', vars: {} },
    {
        id: 'noel', label: 'Noël', emoji: '🎄', from: 1201, to: 1226,
        vars: { '--bg': '#0e2a1d', '--bg-top': '#1d6a46', '--ac': '#ff6b6b' },
        colors: ['#14532d', '#dc2626', '#f8fafc'], badge: '🎄',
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
        colors: ['#7f1d1d', '#e11d48', '#fda4af'], badge: '❤',
        fx: ['❤', '💗', '💖', '💕'], dir: 'rise'
    }
];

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

/* Remplit le sélecteur #skinSel, applique le skin (saison ou choix manuel) et appelle onChange(skin) à chaque changement. */
export function initSkins(onChange) {
    const sel = document.getElementById('skinSel');
    let saved = 'auto';
    try { saved = localStorage.getItem(KEY) || 'auto'; } catch (e) { }
    if (sel) {
        sel.innerHTML = '<option value="auto">🗓️ Auto</option>' +
            SKINS.map(s => `<option value="${s.id}">${s.emoji} ${s.label}</option>`).join('');
        sel.value = [...sel.options].some(o => o.value === saved) ? saved : 'auto';
    }
    const run = () => {
        const choice = sel ? sel.value : 'auto';
        const skin = choice === 'auto' ? seasonSkin() : SKINS.find(s => s.id === choice) || SKINS[0];
        applySkin(skin);
        onChange?.(skin);
    };
    if (sel) sel.onchange = () => { try { localStorage.setItem(KEY, sel.value); } catch (e) { } run(); };
    run();
}
