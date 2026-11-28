// Service worker dell'app Sylverra: app installabile e aggiornabile.
// - Ogni pubblicazione cambia VERSION (lo scrive la build): il telefono scarica la nuova versione in background
//   e l'app mostra "Nuova versione disponibile · Aggiorna".
// - Mette in cache solo l'app (pagina, script, stili, icone): i dati (Supabase, Stripe) arrivano sempre freschi dalla rete.
const VERSION = '__BUILD__'
const CACHE = 'sylverra-app-' + VERSION
const PRECACHE = self.__PRECACHE__ || ['/app/']

self.addEventListener('install', (e) => {
  // niente skipWaiting automatico: la nuova versione parte quando l'utente tocca "Aggiorna" (o alla prossima apertura)
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).catch(() => {}))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('sylverra-app-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting() })

self.addEventListener('fetch', (e) => {
  const r = e.request
  if (r.method !== 'GET') return
  const u = new URL(r.url)
  if (u.origin !== self.location.origin) return // API e servizi esterni: mai in cache
  if (r.mode === 'navigate' && u.pathname.startsWith('/app')) {
    // pagina dell'app: prima la rete (versione aggiornata), se manca il segnale la copia salvata
    e.respondWith(
      fetch(r).then((res) => {
        if (res.ok) { const c = res.clone(); caches.open(CACHE).then((x) => x.put('/app/', c)) }
        return res
      }).catch(() => caches.match('/app/', { ignoreSearch: true })),
    )
    return
  }
  if (u.pathname.startsWith('/assets/') || u.pathname.startsWith('/app/icons/')) {
    // file con nome versionato: se ci sono in cache si usano, altrimenti si scaricano e si salvano
    e.respondWith(
      caches.match(r).then((m) => m || fetch(r).then((res) => {
        if (res.ok) { const c = res.clone(); caches.open(CACHE).then((x) => x.put(r, c)) }
        return res
      })),
    )
  }
})
