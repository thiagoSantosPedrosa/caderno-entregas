"""Gera manifest, service worker e ícones do Caderno de Entregas."""
import json, pathlib
from PIL import Image, ImageDraw

RAIZ = pathlib.Path(__file__).resolve().parent.parent
FUNDO, AMBAR, BRANCO = (21, 32, 27), (224, 170, 62), (243, 245, 242)


def icone(tam, arquivo, margem=0.0):
    k = 4  # desenha grande e reduz (borda lisa)
    T = tam * k
    im = Image.new("RGB", (T, T), FUNDO)
    d = ImageDraw.Draw(im)
    m = T * margem
    w = T - 2 * m
    # faixa tracejada da estrada embaixo
    y = m + w * 0.80
    traco, vao = w * 0.13, w * 0.07
    x = m + w * 0.06
    while x < m + w * 0.94:
        d.rounded_rectangle([x, y, min(x + traco, m + w * 0.94), y + w * 0.05], radius=w * 0.02, fill=AMBAR)
        x += traco + vao
    # alfinete do mapa
    cx, cy, r = T / 2, m + w * 0.38, w * 0.22
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=AMBAR)
    d.polygon([(cx - r * 0.86, cy + r * 0.5), (cx + r * 0.86, cy + r * 0.5), (cx, cy + r * 1.75)], fill=AMBAR)
    r2 = r * 0.42
    d.ellipse([cx - r2, cy - r2, cx + r2, cy + r2], fill=FUNDO)
    im.resize((tam, tam), Image.LANCZOS).save(RAIZ / arquivo, optimize=True)


icone(180, "apple-touch-icon.png")
icone(192, "icone-192.png")
icone(512, "icone-512.png")
icone(512, "icone-mascara-512.png", margem=0.12)

(RAIZ / "manifest.webmanifest").write_text(json.dumps({
    "name": "Caderno de Entregas",
    "short_name": "Entregas",
    "description": "Anote as entregas falando, monte a rota no Maps e mande o relatório do acerto no WhatsApp.",
    "lang": "pt-BR",
    "start_url": "./",
    "scope": "./",
    "display": "standalone",
    "background_color": "#f3f5f2",
    "theme_color": "#15201b",
    "icons": [
        {"src": "icone-192.png", "sizes": "192x192", "type": "image/png"},
        {"src": "icone-512.png", "sizes": "512x512", "type": "image/png"},
        {"src": "icone-mascara-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ],
}, ensure_ascii=False, indent=2), encoding="utf-8")

# service worker: abre sem internet (usa a última versão guardada); com internet, sempre pega a versão nova
(RAIZ / "sw.js").write_text("""const CACHE = 'caderno-entregas-v1';
const ARQUIVOS = ['./', 'index.html', 'manifest.webmanifest', 'icone-192.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // Google/Drive passam direto
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request.mode === 'navigate' ? './' : e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })));
});
""", encoding="utf-8")
print("ok")
