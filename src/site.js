import 'leaflet/dist/leaflet.css'
import './site.css'
import L from 'leaflet'
import satLotto from './img/lotto-ferrara-satellite.webp'
import imgSanMartino from './img/mappa-sanmartino.webp'
import imgProvincia from './img/mappa-provincia.webp'
import imgRegione from './img/mappa-regione.webp'
import imgItalia from './img/mappa-italia.webp'
import { fn, esc, money, num, fmtDate, emailOk, errText, DEMO } from './shared/api.js'

const $ = s => document.querySelector(s)
const PILOT = { lat: 44.780351, lng: 11.586586 }
const MAX_ONLINE = 50
let price = 25, minYears = 3

if (DEMO) document.querySelectorAll('a[href^="/app/"]').forEach(a => { const u = new URL(a.href); u.searchParams.set('demo', '1'); a.href = u.pathname + u.search + u.hash })

// ---------------------------------------------------------------- mappa
// Livelli di zoom: dal lotto all'Italia. I confini servono sia ai pulsanti sia alle immagini statiche di ripiego.
const LEVELS = [
  { key: 'lotto', label: 'Lotto', bounds: [[44.7788, 11.5838], [44.7818, 11.5894]], img: satLotto },
  { key: 'sanmartino', label: 'San Martino', bounds: [[44.762, 11.548], [44.799, 11.626]], img: imgSanMartino },
  { key: 'provincia', label: 'Provincia di Ferrara', bounds: [[44.52, 11.15], [45.02, 12.45]], img: imgProvincia },
  { key: 'regione', label: 'Emilia-Romagna', bounds: [[43.6, 9.1], [45.25, 12.9]], img: imgRegione },
  { key: 'italia', label: 'Italia', bounds: [[36.2, 5.8], [47.4, 19.2]], img: imgItalia },
]
const PLACES = [
  { name: 'San Martino', at: [44.7872, 11.5936], maxZoom: 15, minZoom: 12 },
  { name: 'Ferrara', at: [44.8381, 11.6198], maxZoom: 13, minZoom: 8 },
  { name: 'Bologna', at: [44.4949, 11.3426], maxZoom: 11, minZoom: 7 },
  { name: 'Provincia di Ferrara', at: [44.77, 11.88], maxZoom: 10.5, minZoom: 8.5, cls: 'area' },
  { name: 'Emilia-Romagna', at: [44.45, 10.6], maxZoom: 8.5, minZoom: 6.5, cls: 'area' },
  { name: 'Italia', at: [42.6, 12.6], maxZoom: 6.5, minZoom: 0, cls: 'area' },
]
const map = L.map('sylverraMap', { center: [PILOT.lat, PILOT.lng], zoom: 17, minZoom: 5, maxZoom: 20, zoomSnap: 0.25, scrollWheelZoom: false })
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: 'Tiles © Esri — Esri, Maxar, Earthstar Geographics', maxZoom: 20 }).addTo(map)
// nomi di luoghi e confini amministrativi sopra il satellite
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 20, pane: 'overlayPane', opacity: .9 }).addTo(map)
map.on('click', () => map.scrollWheelZoom.enable())

// etichette Sylverra, visibili solo alla scala giusta
const placeLayer = L.layerGroup().addTo(map)
function drawPlaces() {
  placeLayer.clearLayers()
  const z = map.getZoom()
  for (const p of PLACES) if (z >= p.minZoom && z <= p.maxZoom) L.marker(p.at, { interactive: false, icon: L.divIcon({ className: 'placeLabel ' + (p.cls || ''), html: esc(p.name), iconSize: null }) }).addTo(placeLayer)
}
map.on('zoomend', drawPlaces); drawPlaces()

// pulsanti di scala
const levelBar = L.control({ position: 'topright' })
levelBar.onAdd = () => {
  const d = L.DomUtil.create('div', 'levelBar')
  d.innerHTML = LEVELS.map(l => `<button type="button" data-level="${l.key}">${esc(l.label)}</button>`).join('')
  L.DomEvent.disableClickPropagation(d)
  d.addEventListener('click', e => { const b = e.target.closest('[data-level]'); if (!b) return; const l = LEVELS.find(x => x.key === b.dataset.level); map.flyTo(levelCenter(l), levelZoom(l), { duration: 1.2 }) })
  return d
}
levelBar.addTo(map)
function levelZoom(l) { return l.key === 'regione' ? map.getBoundsZoom(l.bounds, false) : map.getBoundsZoom(l.bounds, true) + 0.25 }
function levelCenter(l) { return ['regione', 'italia'].includes(l.key) ? L.latLngBounds(l.bounds).getCenter() : L.latLng(PILOT.lat, PILOT.lng) }
const markLevel = () => {
  const z = map.getZoom()
  const k = LEVELS.reduce((best, l) => Math.abs(levelZoom(l) - z) < Math.abs(levelZoom(best) - z) ? l : best).key
  document.querySelectorAll('.levelBar button').forEach(b => b.classList.toggle('on', b.dataset.level === k))
}
map.on('zoomend', markLevel); markLevel()

// Ripiego se i tasselli satellitari non arrivano (rete o anteprima): immagini satellitari REALI e statiche
// (Esri World Imagery + nomi/confini), una per livello, georeferenziate sui loro confini.
let tileFails = 0, tilesOk = 0, fellBack = false
const fallback = () => {
  if (fellBack || tilesOk) return
  fellBack = true
  const el = document.getElementById('sylverraMap'); el.classList.add('mapFallback')
  map.createPane('staticSat').style.zIndex = 250 // sotto cerchio e marker
  for (const l of [...LEVELS].reverse()) L.imageOverlay(l.img, l.bounds, { interactive: false, pane: 'staticSat' }).addTo(map)
  map.setMaxBounds(LEVELS.at(-1).bounds)
  map.setMinZoom(Math.max(5, map.getBoundsZoom(LEVELS.at(-1).bounds, true)))
  el.insertAdjacentHTML('beforeend', '<div class="mapNote">Vista satellitare statica · Esri World Imagery</div>')
}
map.on('tileload', () => { tilesOk++ })
map.on('tileerror', () => { if (++tileFails >= 4) fallback() })
setTimeout(fallback, 4000)
const pin = L.divIcon({ className: '', html: '<div style="width:18px;height:18px;border-radius:50%;background:#6ee7b7;border:3px solid #08110D;box-shadow:0 0 0 6px rgba(110,231,183,.25)"></div>', iconSize: [18, 18], iconAnchor: [9, 9] })
function drawPlots(plots, trees) {
  const pts = []
  for (const p of plots) {
    if (p.latitude == null || p.longitude == null) continue
    pts.push([p.latitude, p.longitude])
    L.marker([p.latitude, p.longitude], { icon: pin, title: p.name || 'Lotto Sylverra', alt: p.name || 'Lotto Sylverra', keyboard: true }).addTo(map).bindPopup(`<b>${esc(p.name || 'Lotto Sylverra')}</b><br>${esc([p.city, p.country].filter(Boolean).join(', '))}<br>${num(p.tree_count || 0)} alberi · ${num(p.trees_available || 0)} disponibili`)
    if (p.area_sqm) { const c = L.circle([p.latitude, p.longitude], { radius: Math.sqrt(p.area_sqm / Math.PI), color: '#6ee7b7', weight: 2, fillColor: '#6ee7b7', fillOpacity: .1 }); const t = () => map.getZoom() >= 14 ? c.addTo(map) : c.remove(); map.on('zoomend', t); t() }
    L.marker([p.latitude, p.longitude], { interactive: false, icon: L.divIcon({ className: 'placeLabel plot', html: 'Lotto pilota Sylverra', iconSize: null, iconAnchor: [-14, 10] }) }).addTo(map)
  }
  const geo = (trees || []).filter(t => t.latitude != null && t.longitude != null)
  if (geo.length && geo.length <= 3000) geo.forEach(t => L.circleMarker([t.latitude, t.longitude], { radius: 3, weight: 0, fillOpacity: .9, fillColor: t.status === 'adopted' ? '#6ee7b7' : '#fde68a' }).addTo(map).bindTooltip(`${esc(t.tree_code)} · ${esc(t.species || '')}`))
  if (pts.length > 1) map.fitBounds(pts, { padding: [40, 40], maxZoom: 17 })
  else if (pts.length === 1) map.setView(pts[0], 17)
}
setTimeout(() => map.invalidateSize(), 400)

// ---------------------------------------------------------------- dati pubblici
async function loadPublic() {
  try {
    const d = await fn('public-site-data')
    const i = d.impact || {}
    // Se la statistica aggregata non risponde (es. public_site_stats in errore) si usano i conteggi dei lotti.
    const lp = (d.plots || []).reduce((a, x) => ({ t: a.t + (x.tree_count || 0), ad: a.ad + (x.trees_adopted || 0) }), { t: 0, ad: 0 })
    const total = i.trees_total || lp.t, adopted = i.trees_total ? i.trees_adopted : lp.ad
    if (total) { $('#mTrees').textContent = num(total); $('#mAdopted').textContent = num(adopted) }
    else $('#metricsNote').textContent = 'Il registro pubblico sarà aggiornato con la prima messa a dimora.'
    const plots = d.plots || []
    if (plots.length) {
      const p = plots[0]
      if (plots.length === 1) {
        $('#plotTitle').textContent = p.name || 'Lotto Sylverra'
        $('#plotText').textContent = `${[p.city, p.country === 'IT' ? 'Italia' : p.country].filter(Boolean).join(', ')} · ${Number(p.latitude).toFixed(6)}, ${Number(p.longitude).toFixed(6)}. La mappa è interattiva: puoi avvicinarti e osservare l'area.`
      } else { $('#plotTitle').textContent = `${plots.length} lotti Sylverra`; $('#plotText').textContent = 'Tocca un lotto sulla mappa per vederne i dettagli.' }
      const tot = plots.reduce((a, x) => ({ t: a.t + (x.tree_count || 0), av: a.av + (x.trees_available || 0), ha: a.ha + (x.area_sqm || 0) / 10000 }), { t: 0, av: 0, ha: 0 })
      $('#plotStats').innerHTML = `<div><b>${num(tot.t)}</b><span>alberi registrati</span></div><div><b>${num(tot.av)}</b><span>disponibili</span></div><div><b>${tot.ha.toLocaleString('it-IT', { maximumFractionDigits: 2 })}</b><span>ettari</span></div>`
      drawPlots(plots, d.trees)
    } else drawPlots([{ name: 'First Sylverra Land Plot', city: 'Ferrara', country: 'Italia', latitude: PILOT.lat, longitude: PILOT.lng, area_sqm: 9200 }])
  } catch {
    $('#metricsNote').textContent = 'Dati in tempo reale momentaneamente non disponibili.'
    drawPlots([{ name: 'First Sylverra Land Plot', city: 'Ferrara', country: 'Italia', latitude: PILOT.lat, longitude: PILOT.lng, area_sqm: 9200 }])
  }
}
async function loadPrice() {
  try {
    const c = await fn('commerce-catalog')
    const sp = (c.plots || []).flatMap(p => p.species || [])
    if (sp.length) {
      price = Math.min(...sp.map(s => Number(s.annual_price) || Infinity)); minYears = Math.min(...sp.map(s => Number(s.min_years) || 3))
      const pfx = sp.some(s => Number(s.annual_price) !== price) ? 'da ' : ''
      $('#mPrice').textContent = pfx + money(price); $('#calcPriceText').textContent = pfx + money(price)
      updateCalc()
    }
  } catch { /* prezzo di listino storico */ }
}

// ---------------------------------------------------------------- calcolatore
const slider = $('#trees')
function updateCalc() {
  const n = +slider.value
  $('#treeCount').textContent = num(n)
  $('#yearly').textContent = money(n * price)
  $('#three').textContent = money(n * price * minYears)
  $('#three').previousElementSibling.textContent = `${minYears} anni`
  const cta = $('#adoptCta')
  if (n > MAX_ONLINE) { cta.textContent = 'Richiedi un progetto dedicato'; cta.href = '#contatti'; cta.dataset.lead = 'company'; cta.dataset.trees = n }
  else { cta.textContent = 'Continua nell’app'; cta.href = `/app/${DEMO ? '?demo=1' : ''}#adotta?qty=${n}`; delete cta.dataset.lead }
}
slider.addEventListener('input', updateCalc, { passive: true }); updateCalc()

// ---------------------------------------------------------------- lead
document.addEventListener('click', e => {
  const b = e.target.closest('[data-lead]'); if (!b) return
  e.preventDefault()
  const f = $('#leadForm')
  f.lead_type.value = b.dataset.lead
  if (b.dataset.trees) f.requested_trees.value = b.dataset.trees
  $('#contatti').scrollIntoView({ behavior: 'smooth' })
  setTimeout(() => f.name.focus({ preventScroll: true }), 500)
})
$('#leadForm').addEventListener('submit', async e => {
  e.preventDefault()
  const f = e.target, out = $('#leadResult'), btn = f.querySelector('button')
  const body = Object.fromEntries(new FormData(f).entries())
  if (!body.name?.trim() || !emailOk(body.email || '')) { out.innerHTML = '<div class="ko">Inserisci nome ed email valida.</div>'; return }
  if (!f.privacy.checked) { out.innerHTML = '<div class="ko">Serve il consenso per poterti ricontattare.</div>'; return }
  delete body.privacy
  body.requested_trees = body.requested_trees ? Number(body.requested_trees) : null
  body.language = 'it'
  btn.disabled = true
  try {
    const r = await fn('public-lead', { body })
    out.innerHTML = `<div class="ok"><b>Grazie, richiesta ricevuta.</b><br>Riferimento ${esc(r.reference || '')}. Ti ricontattiamo a breve.</div>`
    f.reset()
  } catch (err) { out.innerHTML = `<div class="ko">${esc(err.status === 400 ? 'Controlla i dati inseriti.' : errText(err))} In alternativa scrivi a <a href="mailto:hello@sylverra.com">hello@sylverra.com</a>.</div>` }
  finally { btn.disabled = false }
})

// ---------------------------------------------------------------- verifica
$('#certForm').addEventListener('submit', async e => {
  e.preventDefault()
  const code = e.target.code.value.trim(), out = $('#certResult')
  out.innerHTML = '<span class="muted">Verifica in corso…</span>'
  try {
    const r = await fn('public-certificate-verify', { query: { code } })
    const c = r.certificate || {}
    out.innerHTML = r.valid
      ? `<div class="ok"><b>✓ Certificato valido</b><br>${esc(c.certificate_code)} · intestato a <b>${esc(c.holder_name || '—')}</b><br>${num(c.trees_count)} alberi · valido dal ${fmtDate(c.valid_from)} al ${fmtDate(c.valid_until)}</div>`
      : `<div class="ko"><b>Certificato non valido</b><br>${esc(c.certificate_code || code)} · stato: ${esc({ expired: 'scaduto', revoked: 'revocato' }[c.status] || c.status || '—')}</div>`
  } catch (err) { out.innerHTML = `<div class="ko">${err.status === 404 ? `Nessun certificato con codice <b>${esc(code.toUpperCase())}</b>.` : esc(errText(err))}</div>` }
})
$('#treeForm').addEventListener('submit', e => { e.preventDefault(); location.href = '/tree.html?code=' + encodeURIComponent(e.target.code.value.trim()) })

// ---------------------------------------------------------------- custodi (elenco pubblico adottanti)
const PERIOD_TXT = { day: 'oggi', week: 'questa settimana', month: 'questo mese', year: 'quest’anno', all: 'finora' }
const CUST_PAGE = 24
let cust = { period: 'month', items: [], shown: CUST_PAGE }
const ago = at => {
  const m = Math.round((Date.now() - new Date(at).getTime()) / 60000)
  if (m < 60) return m <= 1 ? 'adesso' : `${m} minuti fa`
  const h = Math.round(m / 60); if (h < 24) return h === 1 ? '1 ora fa' : `${h} ore fa`
  const d = Math.round(h / 24); if (d < 7) return d === 1 ? 'ieri' : `${d} giorni fa`
  return fmtDate(at)
}
const initials = n => String(n || '').replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '·'
function renderCust() {
  const list = $('#custList'), items = cust.items.slice(0, cust.shown)
  list.innerHTML = items.length ? items.map(x => `<li class="cust ${x.anonymous ? 'anon' : ''}"><span class="av" aria-hidden="true">${x.anonymous ? '🌱' : esc(initials(x.name))}</span><div><b>${esc(x.name)}</b><small>${x.trees === 1 ? '1 albero' : `${num(x.trees)} alberi`} · ${esc((x.species || []).map(s => s.name).join(', '))}${x.city ? ` · ${esc(x.city)}` : ''}<br>${esc(ago(x.at))}</small></div></li>`).join('')
    : `<li class="custempty">Nessuna nuova adozione ${PERIOD_TXT[cust.period]}. <a href="/app/#adotta">Il prossimo nome può essere il tuo →</a></li>`
  $('#custMore').classList.toggle('hidden', cust.items.length <= cust.shown)
}
async function loadCust(period) {
  cust = { period, items: [], shown: CUST_PAGE }
  document.querySelectorAll('#custodi .chip').forEach(c => { const on = c.dataset.period === period; c.classList.toggle('on', on); c.setAttribute('aria-selected', String(on)) })
  $('#custSum').textContent = ''
  try {
    const d = await fn('public-adopters', { query: { period } })
    if (period !== cust.period) return
    cust.items = d.items || []
    $('#custSum').innerHTML = d.adopters ? `<b>${num(d.adopters)}</b> ${d.adopters === 1 ? 'custode' : 'custodi'} · <b>${num(d.trees)}</b> ${d.trees === 1 ? 'albero adottato' : 'alberi adottati'} ${PERIOD_TXT[period]}` : ''
    renderCust()
  } catch { $('#custList').innerHTML = '<li class="custempty">Elenco momentaneamente non disponibile. Riprova tra poco.</li>' }
}
document.querySelectorAll('#custodi .chip').forEach(c => c.addEventListener('click', () => loadCust(c.dataset.period)))
$('#custMore')?.addEventListener('click', () => { cust.shown += CUST_PAGE; renderCust() })

// ---------------------------------------------------------------- registro pubblico delle entrate
// Finché non ci sono pagamenti reali mostriamo un esempio, dichiarato come tale.
const L_TXT = { day: 'oggi', week: 'questa settimana', month: 'questo mese', year: 'quest’anno', all: 'da sempre' }
const SAMPLE = [[0.3, 'Benefattore anonimo', 135], [1.5, 'Giulia Ferri', 25], [3, 'Benefattore anonimo', 290], [5, 'Famiglia Rossi', 75], [20, 'Verdi Industrie S.r.l.', 1282.5], [26, 'Benefattore anonimo', 25], [50, 'Marco83', 128.25], [80, 'Gli amici del Po', 675], [130, 'Benefattore anonimo', 2900], [240, 'Studio Bianchi', 540], [24 * 12, 'Benefattore anonimo', 50], [24 * 20, 'Anna Conti', 290], [24 * 45, 'Benefattore anonimo', 135], [24 * 90, 'Luca Moretti', 25], [24 * 200, 'Cooperativa Il Ponte', 1350], [24 * 400, 'Benefattore anonimo', 290]]
const LPAGE = 20
let led = { period: 'month', items: [], shown: LPAGE, sample: false }
const lsince = period => { const d = new Date(); d.setHours(0, 0, 0, 0); if (period === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); else if (period === 'month') d.setDate(1); else if (period === 'year') d.setMonth(0, 1); else if (period !== 'day') return 0; return d.getTime() }
const sampleFor = period => { const from = lsince(period); return SAMPLE.map(([h, name, amount]) => ({ at: new Date(Date.now() - h * 3600000).toISOString(), name, amount, anonymous: name === 'Benefattore anonimo', kind: 'adozione' })).filter(x => new Date(x.at).getTime() >= from) }
const eur2 = v => money(v, 'EUR', Number.isInteger(Math.round(v * 100) / 100) ? 0 : 2)
function renderLedger() {
  const items = led.items.slice(0, led.shown), total = led.items.reduce((t, x) => t + Number(x.amount || 0), 0)
  $('#ledgerTotals').innerHTML = `<div><b>${eur2(total)}</b><span>entrati ${L_TXT[led.period]}</span></div><div><b>${num(led.items.length)}</b><span>${led.items.length === 1 ? 'pagamento' : 'pagamenti'} ${L_TXT[led.period]}</span></div>`
  $('#ledgerSample').classList.toggle('hidden', !led.sample)
  $('#ledgerList').innerHTML = items.length ? items.map(x => `<li class="lrow ${x.anonymous ? 'anon' : ''} ${led.sample ? 'sample' : ''}"><span class="av" aria-hidden="true">${x.anonymous ? '♡' : esc(initials(x.name))}</span><div><b>${esc(x.name)}</b><small>${esc(ago(x.at))} · ${x.kind === 'rinnovo' ? 'rinnovo adozione' : 'adozione'}</small></div><span class="amt">${eur2(x.amount)}</span></li>`).join('')
    : `<li class="custempty">Nessun pagamento ${L_TXT[led.period]}. <a href="/app/#adotta">Il prossimo può essere il tuo →</a></li>`
  $('#ledgerMore').classList.toggle('hidden', led.items.length <= led.shown)
}
async function loadLedger(period) {
  led = { period, items: [], shown: LPAGE, sample: false }
  document.querySelectorAll('[data-lperiod]').forEach(c => { const on = c.dataset.lperiod === period; c.classList.toggle('on', on); c.setAttribute('aria-selected', String(on)) })
  try {
    const all = await fn('public-ledger', { query: { period: 'all' } }).catch(() => null)
    const d = all && all.count ? await fn('public-ledger', { query: { period } }) : null
    if (period !== led.period) return
    if (d) led.items = d.items || []
    else { led.sample = true; led.items = sampleFor(period) } // registro ancora vuoto: esempio dichiarato
    renderLedger()
  } catch { $('#ledgerList').innerHTML = '<li class="custempty">Registro momentaneamente non disponibile. Riprova tra poco.</li>' }
}
document.querySelectorAll('[data-lperiod]').forEach(c => c.addEventListener('click', () => loadLedger(c.dataset.lperiod)))
$('#ledgerMore')?.addEventListener('click', () => { led.shown += LPAGE; renderLedger() })

// ---------------------------------------------------------------- calcolatore ambasciatori
function ambCalc() {
  const n = Number($('#ambPeople').value), price = Number($('#ambPlan').value)
  const paid = Math.round(price * 0.95 * 100) / 100, earn = Math.round(paid * 0.05 * 100) / 100 * n, save = Math.round(price * 0.05 * 100) / 100 * n
  $('#ambPeopleV').textContent = n; $('#ambEarn').textContent = eur2(earn); $('#ambSave').textContent = eur2(save)
}
$('#ambPeople')?.addEventListener('input', ambCalc); $('#ambPlan')?.addEventListener('change', ambCalc)
if ($('#ambPeople')) ambCalc()

loadPublic(); loadPrice(); loadCust('month'); loadLedger('month')
