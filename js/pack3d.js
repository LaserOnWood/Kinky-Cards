import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* Dimensions du paquet (unités three.js) */
const W = 2.2, H = 3.5, D = 0.5, STRIP = 0.32;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Épaisseur selon la hauteur : le paquet est pincé (soudé) en haut et en bas */
function profile(y) {
    const t = Math.abs(y) / (H / 2);              // 0 = centre, 1 = bord
    const k = Math.min(1, Math.max(0, (1 - t) / 0.2));
    const smooth = k * k * (3 - 2 * k);
    return 0.07 + 0.93 * smooth * (1 - 0.2 * t * t);
}

function makeGeometry(height, centerY, hSeg) {
    const g = new THREE.BoxGeometry(W, height, D, 1, hSeg, 1);
    g.translate(0, centerY, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * profile(p.getY(i)));
    g.computeVertexNormals();
    return g;
}

/* Texture dessinée en canvas */
function drawFace(title, sub, [c1, c2, c3], back) {
    const cw = 512, ch = Math.round(cw * H / W);
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    const x = cv.getContext('2d');

    const g = x.createLinearGradient(0, 0, cw, ch);
    g.addColorStop(0, c1); g.addColorStop(0.58, c2); g.addColorStop(1, c3);
    x.fillStyle = g; x.fillRect(0, 0, cw, ch);

    // rayons lumineux
    x.save(); x.globalAlpha = 0.13; x.fillStyle = '#fff';
    for (let i = -2; i < 8; i++) {
        x.beginPath();
        x.moveTo(i * 90, 0); x.lineTo(i * 90 + 40, 0);
        x.lineTo(i * 90 + 340, ch); x.lineTo(i * 90 + 260, ch);
        x.fill();
    }
    x.restore();

    // emblème
    x.textAlign = 'center'; x.fillStyle = '#fff';
    x.shadowColor = '#0008'; x.shadowBlur = 14;
    x.font = '230px Georgia, serif'; x.globalAlpha = 0.9;
    x.fillText('✦', cw / 2, ch * 0.47);
    x.globalAlpha = 1;

    if (!back) {
        x.font = '800 60px Georgia, serif';
        const words = title.trim().split(/\s+/);
        words.forEach((w, i) => x.fillText(w, cw / 2, ch * 0.64 + i * 66));
        x.shadowBlur = 6;
        x.font = '28px "Trebuchet MS", sans-serif'; x.globalAlpha = 0.9;
        x.fillText(sub, cw / 2, ch * 0.64 + words.length * 66 + 22);
    }

    // cadre
    x.shadowBlur = 0; x.globalAlpha = 0.5; x.strokeStyle = '#fff'; x.lineWidth = 4;
    x.strokeRect(26, ch * 0.09, cw - 52, ch * 0.82);
    x.globalAlpha = 1;

    // soudures crantées haut et bas
    const band = ch * 0.05;
    for (const y0 of [0, ch - band]) {
        x.fillStyle = '#c9ccd6'; x.fillRect(0, y0, cw, band);
        x.fillStyle = '#7d8294';
        for (let i = 0; i < cw; i += 10) x.fillRect(i, y0, 5, band);
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
}

function slice(tex, from, to) {            // portion verticale de la texture (0 = bas, 1 = haut)
    const t = tex.clone();
    t.needsUpdate = true;
    t.repeat.set(1, to - from);
    t.offset.set(0, from);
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
 * @returns {{ tear: () => Promise<void>, reset: () => void }}
 */
export function createPack(container, { title, sub, colors }) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.append(renderer.domElement);
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.9;

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 0, 9.5);

    const key = new THREE.PointLight(0xffffff, 40, 20);
    key.position.set(2, 2, 5);
    const burst = new THREE.PointLight(0xffe9a8, 0, 14);
    burst.position.set(0, 1.6, 2.5);
    scene.add(key, burst);

    // matériaux
    const front = drawFace(title, sub, colors, false);
    const back = drawFace(title, sub, colors, true);
    const mats = [];
    const faceMat = (map) => {
        const m = new THREE.MeshPhysicalMaterial({
            map, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.18, transparent: true
        });
        mats.push(m); return m;
    };
    const sideMat = () => {
        const m = new THREE.MeshStandardMaterial({ color: 0xb9bccb, metalness: 0.9, roughness: 0.35, transparent: true });
        mats.push(m); return m;
    };
    const build = (from, to) => [
        sideMat(), sideMat(), sideMat(), sideMat(),
        faceMat(slice(front, from, to)), faceMat(slice(back, from, to))
    ];

    const bodyH = H - STRIP;
    const body = new THREE.Mesh(makeGeometry(bodyH, -STRIP / 2, 48), build(0, bodyH / H));
    const strip = new THREE.Mesh(makeGeometry(STRIP, H / 2 - STRIP / 2, 8), build(bodyH / H, 1));
    // le haut du paquet pivote autour de sa soudure basse lors de la déchirure
    const stripPivot = new THREE.Group();
    stripPivot.position.y = H / 2 - STRIP;
    strip.position.y = -(H / 2 - STRIP);
    stripPivot.add(strip);

    const root = new THREE.Group();
    root.add(body, stripPivot);
    scene.add(root);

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
        cur.x += (aim.x - cur.x) * 0.1;
        cur.y += (aim.y - cur.y) * 0.1;

        if (!anim) {
            const idle = REDUCED ? 0 : 1;
            root.position.set(0, Math.sin(t * 1.4) * 0.09 * idle, 0);
            root.rotation.set(
                cur.y * 0.45 + Math.sin(t * 0.9) * 0.04 * idle,
                cur.x * 0.7 + Math.sin(t * 0.7) * 0.25 * idle,
                Math.sin(t * 1.1) * 0.02 * idle
            );
            key.position.set(cur.x * 4 + (hover ? 0 : Math.sin(t) * 2.5), -cur.y * 4 + 1.5, 4.5);
        } else {
            const e = t - anim.t0;
            if (e < SHAKE) {
                const k = e / SHAKE;
                root.rotation.z = Math.sin(e * 55) * 0.09 * k;
                root.rotation.y = cur.x * 0.3;
                root.position.x = Math.sin(e * 70) * 0.05 * k;
                burst.intensity = 30 * k;
            } else if (e < SHAKE + RIP) {
                const k = ease((e - SHAKE) / RIP);
                root.rotation.z = 0; root.position.x = 0;
                stripPivot.rotation.z = -0.9 * k;
                stripPivot.rotation.x = -0.5 * k;
                stripPivot.position.set(0.6 * k, H / 2 - STRIP + 1.4 * k, 0.8 * k);
                burst.intensity = 30 + 160 * k;
            } else {
                const k = ease((e - SHAKE - RIP) / OUT);
                root.position.z = 2.2 * k;
                root.scale.setScalar(1 + 0.25 * k);
                stripPivot.position.y += 0.05;
                setOpacity(1 - k);
                burst.intensity = 190 * (1 - k);
                if (e >= SHAKE + RIP + OUT && resolveTear) {
                    const r = resolveTear; resolveTear = null; r();
                }
            }
        }
        renderer.render(scene, camera);
    }
    const run = (t) => frame(t);
    loops.add(run);
    if (!rafId) rafId = requestAnimationFrame(loop);

    return {
        setActive(v) { active = v; },
        tear() {
            return new Promise((res) => {
                if (REDUCED) { setOpacity(0); res(); return; }
                resolveTear = res;
                anim = { t0: performance.now() / 1000 };
            });
        },
        reset() {
            anim = null; resolveTear = null;
            setOpacity(1);
            root.scale.setScalar(1); root.position.set(0, 0, 0); root.rotation.set(0, 0, 0);
            stripPivot.rotation.set(0, 0, 0);
            stripPivot.position.set(0, H / 2 - STRIP, 0);
            burst.intensity = 0;
        }
    };
}