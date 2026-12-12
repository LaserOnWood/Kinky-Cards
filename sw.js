/* Service worker de Kinky-Cards : fonctionnement hors ligne et chargements plus rapides.

   Stratégies :
   - code et données du site (html, js, css, json) : le réseau d'abord (toujours à jour), le cache en secours
     si on est hors ligne, si le serveur plante ou si le réseau met plus de NETWORK_TIMEOUT ms à répondre ;
   - images : on affiche tout de suite la copie en cache, et on la met à jour en arrière-plan ;
   - three.js (CDN, version épinglée dans index.html) : cache d'abord, il ne change jamais ;
   - tout le reste (autres sites, requêtes non GET) : le navigateur s'en occupe seul.

   Pour vider le cache de tous les visiteurs : changez VERSION. */
const VERSION = 'v2';
const SHELL = `kinky-shell-${VERSION}`;       // code, données, three.js
const RUNTIME = `kinky-images-${VERSION}`;    // images, ajoutées au fil de la navigation
const MAX_IMAGES = 200;                       // nombre maximal d'images conservées
const NETWORK_TIMEOUT = 4000;                 // ms avant de se rabattre sur le cache

const url = (p) => new URL(p, self.registration.scope).href;

/* Fichiers mis en cache dès l'installation (un fichier absent n'empêche pas l'installation) */
const PRECACHE = [
    './', 'index.html', 'css/style.css', 'css/icons.css',
    'js/main.js', 'js/pack3d-pocket.js', 'js/icons.js', 'cartes/index.json', 'favicon.svg',
    'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'
].map(url).concat([
    // doivent correspondre à l'importmap de index.html
    'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
    'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/environments/RoomEnvironment.js'
]);

self.addEventListener('install', (e) => {
    e.waitUntil((async () => {
        const cache = await caches.open(SHELL);
        const add = (u) => cache.add(new Request(u, { cache: 'reload' }));
        await Promise.allSettled(PRECACHE.map(add));
        // fichiers de cartes listés dans cartes/index.json
        try {
            const res = await cache.match(url('cartes/index.json'));
            const files = res ? await res.json() : [];
            await Promise.allSettled(files.map((f) => add(url('cartes/' + f))));
        } catch (err) { /* index absent ou illisible : les cartes seront mises en cache à la première visite */ }
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', (e) => {
    e.waitUntil((async () => {
        for (const k of await caches.keys()) {
            if (k.startsWith('kinky-') && k !== SHELL && k !== RUNTIME) await caches.delete(k);
        }
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', (e) => {
    const req = e.request;
    if (req.method !== 'GET' || req.headers.has('range')) return;
    const u = new URL(req.url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return;

    if (u.origin === location.origin) {
        if (!u.href.startsWith(self.registration.scope) || u.pathname.endsWith('/sw.js')) return;
        const isImage = req.destination === 'image' || /\.(png|jpe?g|webp|avif|gif|svg|ico)$/i.test(u.pathname);
        e.respondWith(isImage ? staleWhileRevalidate(e) : networkFirst(e));
    } else if (u.hostname === 'cdn.jsdelivr.net') {
        e.respondWith(cacheFirst(req));
    }
});

async function networkFirst(e) {
    const req = e.request;
    const cache = await caches.open(SHELL);
    // no-cache : on revalide auprès du serveur (réponse 304 légère) au lieu de réutiliser le cache HTTP du navigateur
    const net = fetch(req, { cache: 'no-cache' }).then((res) => {
        if (res.ok) cache.put(req, res.clone());
        return res;
    });
    e.waitUntil(net.catch(() => { }));
    const hit = await cache.match(req) || (req.mode === 'navigate' ? await cache.match(url('index.html')) : undefined);
    if (!hit) return net;                                       // rien en cache : on attend le réseau
    const fresh = net.then((res) => (res.ok || res.type === 'opaqueredirect' ? res : hit)).catch(() => hit);
    const slow = new Promise((resolve) => setTimeout(() => resolve(hit), NETWORK_TIMEOUT));
    return Promise.race([fresh, slow]);
}

async function staleWhileRevalidate(e) {
    const req = e.request;
    const cache = await caches.open(RUNTIME);
    const hit = await cache.match(req);
    const refresh = fetch(req).then(async (res) => {
        if (res.ok) { await cache.put(req, res.clone()); await trim(cache, MAX_IMAGES); }
        return res;
    });
    e.waitUntil(refresh.catch(() => { }));
    return hit || refresh;
}

async function cacheFirst(req) {
    const cache = await caches.open(SHELL);
    const hit = await cache.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
}

async function trim(cache, max) {                              // supprime les plus anciennes au-delà de `max`
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}
