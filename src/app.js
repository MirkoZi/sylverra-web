// App adopter Sylverra: adozione con pagamento Stripe e area personale.
import './app.css'
import { createClient } from '@supabase/supabase-js'
import { fn, esc, money, fmtDate, num, store, errText, DEMO, SUPABASE_URL, SUPABASE_KEY } from './shared/api.js'
import { SPECIES, speciesInfo } from './shared/species.js'
import { MAX_QTY, MAX_YEARS, clampQty, clampYears, quote, validateCustomer, personalizationError, ORDER_STATUS, isPaid, planQuote, planLabel, planOf, cancellationEffective } from './shared/order.js'

const $ = s => document.querySelector(s)
const view = $('#view')
const sb = DEMO ? null : createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, detectSessionInUrl: true } })
const SITE = DEMO ? '/?demo=1' : '/'

const A = {
  catalog: null, catalogError: null,
  step: 1, sel: { plot: null, species: null, qty: 1, years: 3 },
  cust: store.get('customer', { billing_type: 'private', billing_country: 'Italia' }),
  session: null, portal: null, portalError: null, orders: null,
  ref: null, // codice ambasciatore applicato: { code, valid, discount_pct, invited_by }
}

// ---------------------------------------------------------------- programma ambasciatori
// Il link d'invito porta ?ref=CODICE (o #adotta?ref=CODICE): lo ricordiamo per 60 giorni su questo dispositivo.
const REF_DAYS = 60
function rememberRef(code) { code = String(code || '').trim().toUpperCase().replace(/\s+/g, ''); if (/^[A-Z0-9-]{4,24}$/.test(code)) store.set('ref', { code, at: Date.now() }) }
function savedRef() { const r = store.get('ref', null); return r && Date.now() - r.at < REF_DAYS * 86400000 ? r.code : null }
async function checkRef(code) {
  code = String(code || '').trim().toUpperCase().replace(/\s+/g, '')
  if (!code) { A.ref = null; return null }
  try { const r = await fn('ambassador-check', { query: { code } }); A.ref = r.valid ? { code: r.code, valid: true, discount_pct: r.discount_pct, invited_by: r.invited_by } : { code, valid: false } }
  catch { A.ref = { code, valid: false, offline: true } }
  return A.ref
}
const refDiscount = amount => A.ref?.valid ? Math.round(amount * A.ref.discount_pct) / 100 : 0
const SHARE_BASE = location.origin + '/app/'
const eur = v => money(v, 'EUR', Number.isInteger(Math.round(Number(v || 0) * 100) / 100) ? 0 : 2)

// ---------------------------------------------------------------- utilità
let toastT
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 2400) }
const spinner = () => '<div class="spinner" aria-label="Caricamento"></div>'
const pill = s => `<span class="pill ${['cancelled', 'expired', 'payment_failed', 'overdue', 'refunded'].includes(s) ? 'bad' : ['pending', 'pending_payment', 'draft'].includes(s) ? 'warn' : ''}">${esc(ORDER_STATUS[s] || { active: 'Attiva', pending: 'Da pagare', overdue: 'Scaduto', issued: 'Valido', revoked: 'Revocato' }[s] || s)}</span>`
const userToken = () => A.session?.access_token
const treeTitle = a => a.tree_name || `${a.trees?.common_name || 'Albero'} ${a.trees?.tree_code ? '#' + a.trees.tree_code.replace(/^SYL-/, '') : ''}`
// nome e dedica si possono cambiare fino alla scadenza dell'ordine, poi vanno in stampa sulla fascetta
const persLocked = a => !!a.personalization_locked_at || (!!a.personalization_deadline && new Date(a.personalization_deadline) <= new Date())
const persDone = a => !!(a.tree_name || a.dedication)
const nextDeadline = list => list.filter(a => !persLocked(a) && a.personalization_deadline).map(a => a.personalization_deadline).sort()[0]
const thumb = a => { const p = a.media?.[0]?.photo_url || a.trees?.photo_url; return p ? `<div class="thumb"><img src="${esc(p)}" alt=""></div>` : '<div class="thumb">♧</div>' }

function parseHash() {
  const h = location.hash.replace(/^#/, '')
  if (/access_token=|error_description=/.test(h)) return { route: 'auth', params: {} }
  const [path, qs] = h.split('?')
  const [route, id] = (path || 'home').split('/')
  return { route: route || 'home', id, params: Object.fromEntries(new URLSearchParams(qs || '')) }
}
const go = h => { if (location.hash === '#' + h) render(); else location.hash = h }

// ---------------------------------------------------------------- dati
async function loadCatalog() {
  if (A.catalog) return A.catalog
  try { A.catalog = await fn('commerce-catalog'); A.catalogError = null }
  catch (e) { A.catalogError = errText(e) }
  return A.catalog
}
async function loadPortal(force) {
  if (!A.session) return null
  if (A.portal && !force) return A.portal
  try { A.portal = await fn('customer-portal-data', { token: userToken() }); A.portalError = null }
  catch (e) { A.portal = null; A.portalError = e.status === 403 ? 'not_linked' : errText(e) }
  return A.portal
}
async function refreshSession() {
  if (DEMO) { A.session = store.get('demoSession', null); return }
  const { data } = await sb.auth.getSession(); A.session = data.session
}

// ---------------------------------------------------------------- viste
const V = {}

// ---- app installabile (Android/Chrome) e aggiornabile
const installCard = () => A.installPrompt && !A.installDismissed ? `<div class="card installcard"><div><b>Installa Sylverra sul telefono</b><p class="muted small" style="margin:4px 0 0">Un'icona tra le tue app, a schermo intero. Si aggiorna da sola.</p></div><div class="btnrow2"><button class="btn small" data-act="install-app">Installa</button><button class="btn link small" data-act="install-later">Più tardi</button></div></div>` : ''
V.home = async () => {
  const c = await loadCatalog()
  const plot = c?.plots?.[0], price = c ? Math.min(...c.plots.flatMap(p => p.species.map(s => Number(s.annual_price)))) : 25
  const name = A.portal?.adopter?.first_name || A.session?.user?.email?.[0]
  const trees = A.portal?.adoptions?.filter(a => a.status === 'active') || []
  return `<section class="hero ${plot?.photo_url ? 'photo' : ''}" ${plot?.photo_url ? `style="background-image:linear-gradient(180deg,#0000 25%,#07100ce8),url('${esc(plot.photo_url)}')"` : ''}>
    <div class="topbar"><a class="logo" href="${SITE}">SYLVERRA</a>${A.session ? `<a class="avatar" href="#profilo">${esc((name || '?').toUpperCase().slice(0, 1))}</a>` : '<a class="chip" href="#accedi">Accedi</a>'}</div>
    <div><div class="label">Sylverra · la tua natura</div><h1>Un luogo reale.<br>Una storia<br>che cresce.</h1><p>Adotta un albero vero, in Italia. Segui dove cresce, come sta e cosa gli succede, anno dopo anno.</p>
    <div class="chips">${plot ? `<span class="chip">${esc(plot.city || plot.name)}</span>` : ''}<span class="chip">${Number.isFinite(price) ? money(price) : '€25'}/anno</span><span class="chip">minimo 3 anni</span></div></div>
  </section>
  <div class="pad">
    ${installCard()}
    ${trees.length ? `<div class="card dark"><div class="label">La tua foresta</div><h2 style="color:#fff">${trees.length === 1 ? esc(treeTitle(trees[0])) : `${trees.length} alberi`}</h2><p class="muted">${esc(trees[0].trees?.land_plots?.city || '')}</p><div class="btnrow"><a class="btn lime" href="#alberi">Vai ai miei alberi →</a></div></div>` : ''}
    <div class="btnrow"><a class="btn" href="#adotta">Adotta un albero</a>${A.session ? '' : '<a class="btn light" href="#accedi">Ho già adottato: accedi</a>'}</div>
    <div class="grid2" style="margin-top:18px">
      <div class="card"><h3>⌖ Il suo luogo</h3><p class="muted small">Posizione nel lotto e indicazioni per raggiungerlo.</p></div>
      <div class="card"><h3>◷ La sua storia</h3><p class="muted small">Foto e interventi pubblicati dagli operatori.</p></div>
      <div class="card"><h3>✎ Il tuo nome</h3><p class="muted small">Nome e dedica sulla fascetta e sulla scheda.</p></div>
      <div class="card"><h3>▤ Attestazione</h3><p class="muted small">Certificato di adozione verificabile online.</p></div>
    </div>
    ${pendingBanner()}
  </div>`
}

function pendingBanner() {
  const p = store.get('pendingOrder')
  if (!p) return ''
  return `<div class="card"><div class="label">Ordine in sospeso</div><h3>${esc(p.order_code)} · ${money(p.total)}</h3><p class="muted small">Non hai completato il pagamento.</p><a class="btn light" href="#ordine?token=${encodeURIComponent(p.token)}">Riprendi</a></div>`
}

// ---- adozione (4 passi)
V.adotta = async ({ params }) => {
  if (params.ref) rememberRef(params.ref)
  if (params.qty || params.ref) { if (params.qty) A.sel.qty = clampQty(params.qty); history.replaceState(null, '', '#adotta') }
  if (!A.ref && savedRef()) await checkRef(savedRef())
  const c = await loadCatalog()
  if (!c) return `<div class="pad"><h2>Adotta</h2><div class="err">${esc(A.catalogError || 'Catalogo non disponibile')}</div><button class="btn light" data-act="retry-catalog">Riprova</button><p class="muted small center">Puoi anche scriverci dal <a href="${SITE}#contatti">modulo contatti</a>.</p></div>`
  const plots = (c.plots || []).filter(p => p.species?.length)
  if (!plots.length) return `<div class="pad"><h2>Al momento non ci sono alberi disponibili.</h2><p class="muted">I nuovi lotti vengono aperti stagionalmente. Lasciaci un contatto e ti avvisiamo.</p><a class="btn" href="${SITE}#contatti">Avvisami</a></div>`
  if (!A.sel.plot || !plots.some(p => p.id === A.sel.plot.id)) A.sel.plot = plots[0]
  if (plots.length === 1 && A.step === 1) A.step = 2
  const P = A.sel.plot
  if (!A.sel.species || !P.species.some(s => s.id === A.sel.species.id)) A.sel.species = [...P.species].sort((a, b) => planOf(a).billingYears - planOf(b).billingYears)[0]
  const q = planQuote(A.sel.species, A.sel.qty)
  const prog = `<div class="progress">${[1, 2, 3, 4].map(i => `<i class="${i <= A.step ? 'on' : ''}"></i>`).join('')}</div>`
  const back = A.step > (plots.length === 1 ? 2 : 1) ? '<button class="back" data-act="step-back">← Indietro</button>' : ''
  const maxQ = Math.min(MAX_QTY, P.available_trees ?? MAX_QTY)

  if (A.step === 1) return `<div class="pad">${prog}<div class="label">Passo 1 di 4</div><h2>Scegli dove far crescere il tuo albero.</h2><p class="muted">Parti dal territorio. Specie e quantità vengono dopo.</p>
    ${plots.map(p => `<div class="card select ${p.id === P.id ? 'on' : ''}" data-act="pick-plot" data-id="${esc(p.id)}"><div class="label">${esc([p.city, p.country].filter(Boolean).join(' · '))}</div><h3 class="serif" style="font-size:22px">${esc(p.name)}</h3><p class="muted small">${esc(p.headline || p.description || '')}</p><p class="small"><b>${num(p.available_trees)}</b> alberi disponibili</p></div>`).join('')}
    <button class="btn" data-act="step" data-to="2">Continua</button></div>`

  if (A.step === 2) return `<div class="pad">${back}${prog}<div class="label">Passo 2 di 4 · ${esc(P.name)}</div><h2>Specie e quantità.</h2>
    ${[...P.species].sort((a, b) => planOf(a).billingYears - planOf(b).billingYears || Number(a.annual_price) - Number(b.annual_price)).map(s => speciesCard(s, s.id === A.sel.species.id)).join('')}
    <label>Quanti alberi?</label><div class="qty">${[1, 3, 10, 25].filter(n => n <= maxQ).map(n => `<button data-act="qty" data-n="${n}" class="${q.qty === n ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="stepper"><button data-act="qty-dec" aria-label="Meno">−</button><input id="qtyInput" type="number" min="1" max="${maxQ}" value="${q.qty}" inputmode="numeric" aria-label="Quantità"><button data-act="qty-inc" aria-label="Più">＋</button></div>
    <p class="muted small">Online fino a ${maxQ} alberi per ordine. Per quantità maggiori <a href="${SITE}#aziende">richiedi un progetto dedicato</a>.</p>
    ${planBox(q, A.sel.species)}
    <button class="btn" data-act="step" data-to="3">Continua</button></div>`

  if (A.step === 3) {
    const c2 = A.cust, co = c2.billing_type === 'company'
    return `<div class="pad">${back}${prog}<div class="label">Passo 3 di 4</div><h2>I tuoi dati.</h2><p class="muted small">Servono per intestare l'adozione, inviarti la ricevuta e attivare l'area personale.</p>
    <form id="custForm" novalidate>
      <label>Intestatario</label><div class="seg"><button type="button" data-act="btype" data-v="private" class="${co ? '' : 'on'}">Privato</button><button type="button" data-act="btype" data-v="company" class="${co ? 'on' : ''}">Azienda</button></div>
      <label>Email*<input name="email" type="email" autocomplete="email" required value="${esc(c2.email || '')}"></label>
      <div class="grid2"><label>Nome*<input name="first_name" autocomplete="given-name" required value="${esc(c2.first_name || '')}"></label><label>Cognome*<input name="last_name" autocomplete="family-name" required value="${esc(c2.last_name || '')}"></label></div>
      <label>Telefono<input name="phone" type="tel" autocomplete="tel" value="${esc(c2.phone || '')}"></label>
      ${co ? `<label>Ragione sociale*<input name="company_name" autocomplete="organization" value="${esc(c2.company_name || '')}"></label><label>P.IVA*<input name="vat_number" inputmode="numeric" value="${esc(c2.vat_number || '')}"></label>` : `<label>Codice fiscale <span class="muted">(facoltativo)</span><input name="fiscal_code" autocapitalize="characters" value="${esc(c2.fiscal_code || '')}"></label>`}
      <label>Indirizzo di fatturazione<input name="billing_address" autocomplete="street-address" value="${esc(c2.billing_address || '')}"></label>
      <div class="grid2"><label>CAP<input name="billing_postal_code" autocomplete="postal-code" value="${esc(c2.billing_postal_code || '')}"></label><label>Città<input name="billing_city" autocomplete="address-level2" value="${esc(c2.billing_city || '')}"></label></div>
      <label>Paese<input name="billing_country" autocomplete="country-name" value="${esc(c2.billing_country || 'Italia')}"></label>
      ${publicChoice(c2.public_display || 'name', c2.public_name, c2)}
      <label class="check" style="margin-top:16px"><input type="checkbox" name="terms_accepted" ${c2.terms_accepted ? 'checked' : ''}><span>Accetto i <a href="/termini.html" target="_blank" rel="noopener">termini del servizio</a> di adozione Sylverra.</span></label>
      <label class="check"><input type="checkbox" name="renewal_accepted" ${c2.renewal_accepted ? 'checked' : ''}><span>Autorizzo il salvataggio sicuro della carta presso Stripe e l'<b>addebito automatico dei rinnovi</b> (${esc(planLabel(A.sel.species, v => money(v)))}). Riceverò un promemoria 30 giorni prima e potrò disdire in qualsiasi momento.</span></label>
      <label class="check"><input type="checkbox" name="privacy_accepted" ${c2.privacy_accepted ? 'checked' : ''}><span>Ho letto l'<a href="/privacy.html" target="_blank" rel="noopener">informativa privacy</a>.</span></label>
      <div id="custErr"></div>
      <button class="btn" style="margin-top:14px">Rivedi l'ordine</button>
    </form></div>`
  }

  // passo 4: riepilogo
  const c2 = A.cust, disc = refDiscount(q.chargeNow)
  return `<div class="pad">${back}${prog}<div class="label">Passo 4 di 4</div><h2>Sottoscrivi la tua adozione.</h2>
    <div class="card"><div class="sum"><span>Lotto</span><b>${esc(P.name)}</b></div><div class="sum"><span>Specie</span><b>${esc(A.sel.species.common_name)}</b></div><div class="sum"><span>Alberi</span><b>${q.qty}</b></div><div class="sum"><span>Piano</span><b>${esc(planLabel(A.sel.species, v => money(v)))}</b></div><div class="sum"><span>Rinnovo automatico</span><b>${money(q.renewalAmount)} il ${fmtDate(q.nextRenewal)}</b></div><div class="sum"><span>Intestatario</span><b>${esc(c2.billing_type === 'company' ? c2.company_name : `${c2.first_name} ${c2.last_name}`)}</b></div><div class="sum"><span>Sul sito comparirai come</span><b>${esc(publicLabel(c2.public_display || 'name', c2.public_name, c2))}</b></div><div class="sum"><span>Email</span><b>${esc(c2.email)}</b></div>${disc ? `<div class="sum"><span>Prezzo</span><span>${eur(q.chargeNow)}</span></div><div class="sum discount"><span>Sconto ambasciatore ${num(A.ref.discount_pct)}%<br><small>codice ${esc(A.ref.code)}${A.ref.invited_by ? ` · ti ha invitato ${esc(A.ref.invited_by)}` : ''}</small></span><b>−${eur(disc)}</b></div>` : ''}<div class="sum"><span>Paghi oggi</span><b class="total">${eur(q.chargeNow - disc)}</b></div></div>
    ${refBox()}
    <p class="muted small">Gli alberi restano riservati per te 30 minuti. Il pagamento avviene sulla pagina sicura di Stripe. Dopo il pagamento potrai dare un nome e una dedica a ogni albero.</p>
    <div id="payErr"></div>
    <button class="btn" data-act="pay">Procedi al pagamento · ${eur(q.chargeNow - disc)}</button></div>`
}
// Codice ambasciatore nel riepilogo: applicato (con possibilità di toglierlo) oppure campo per inserirlo
function refBox() {
  if (A.ref?.valid) return `<div class="refbox on"><span>🌱 Sconto del ${num(A.ref.discount_pct)}% applicato sul primo pagamento. I rinnovi sono a prezzo pieno.</span><button type="button" class="linkish" data-act="ref-remove">Togli</button></div>`
  const bad = A.ref && !A.ref.valid
  return `<details class="refbox" ${bad || A.refOpen ? 'open' : ''}><summary data-act="ref-toggle">Hai un codice ambasciatore?</summary>
    <form id="refForm" class="refform" novalidate><label for="refCode" class="sr">Codice ambasciatore</label><input id="refCode" name="code" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="Es. ROSSI-7K2" value="${esc(A.ref?.code || '')}" ${bad ? 'aria-invalid="true"' : ''}><button class="btn light">Applica</button></form>
    ${bad ? `<p class="small err">${A.ref.offline ? 'Non riesco a verificare il codice adesso. Riprova tra poco.' : 'Codice non valido o non più attivo. Controllalo oppure prosegui senza.'}</p>` : '<p class="tiny muted">Con il codice di chi ti ha invitato hai il 5% di sconto sul primo pagamento.</p>'}</details>`
}

// ---- scheda specie: foto (tocca per tutto schermo) e caratteristiche botaniche
const spKey = info => Object.keys(SPECIES).find(k => SPECIES[k] === info)
function speciesCard(s, on) {
  const info = speciesInfo(s)
  const pl = planOf(s)
  const badge = pl.billingYears === 1
    ? `<span class="spplan"><b>Addebito annuale</b><span>minimo ${pl.minYears} anni</span></span>`
    : `<span class="spplan"><b>${money(Number(s.annual_price) * pl.billingYears, s.currency)} anticipati</b><span>ogni ${pl.billingYears} anni</span></span>`
  const price = `<div class="sprow"><b class="spannual">${money(s.annual_price, s.currency)}<span class="muted small">/anno</span></b>${badge}</div>`
  if (!info) return `<div class="card select ${on ? 'on' : ''}" data-act="pick-species" data-id="${esc(s.id)}"><div class="sptitle"><h3>${esc(s.common_name)}</h3><p class="muted small"><i>${esc(s.botanical_name || '')}</i></p>${s.description ? `<p class="small">${esc(s.description)}</p>` : ''}</div>${price}</div>`
  const open = A.openSp === s.id
  return `<div class="card select sp ${on ? 'on' : ''}" data-act="pick-species" data-id="${esc(s.id)}">
    <div class="sphead">
      <button type="button" class="spthumb" data-act="zoom" data-sp="${spKey(info)}" aria-label="Vedi la foto di ${esc(info.name)} a tutto schermo"><img src="${info.th}" alt="${esc(info.name)}" loading="lazy"><span aria-hidden="true">⤢</span></button>
      <div class="sptitle"><h3>${esc(s.common_name || info.name)}</h3><p class="muted small"><i>${esc(s.botanical_name || info.latin)}</i></p><p class="small sptag">${esc(info.tagline)}</p></div>
    </div>
    ${price}
    <dl class="facts">${info.facts.map(([l, v]) => `<div><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <details ${open ? 'open' : ''}><summary data-act="sp-more" data-id="${esc(s.id)}">${open ? 'Meno dettagli' : 'Scopri di più'}</summary>
      <p class="small">${esc(info.text)}</p><p class="small"><b>Per la natura.</b> ${esc(info.nature)}</p>
      <p class="tiny muted">Valori indicativi per esemplari adulti: il tuo albero è giovane e crescerà negli anni.</p></details>
  </div>`
}
function openZoom(key) {
  const info = SPECIES[key]; if (!info) return
  const c = info.credit
  const d = document.createElement('div')
  d.className = 'zoom'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', info.name)
  d.innerHTML = `<button type="button" class="zoomx" aria-label="Chiudi">✕</button><img src="${info.hd}" alt="${esc(info.name)}"><div class="zoomcap"><b>${esc(info.name)}</b> · <i>${esc(info.latin)}</i><br><span>${esc(c.caption)} · Foto: ${esc(c.author)}, <a href="${c.licenseUrl}" target="_blank" rel="noopener">${esc(c.license)}</a>, <a href="${c.source}" target="_blank" rel="noopener">Wikimedia Commons</a></span></div>`
  const close = () => { d.remove(); document.removeEventListener('keydown', esc_) }
  const esc_ = e => { if (e.key === 'Escape') close() }
  d.addEventListener('click', e => { if (!e.target.closest('a')) close() })
  document.addEventListener('keydown', esc_)
  document.body.appendChild(d)
  d.querySelector('.zoomx').focus()
}

// ---- come compare l'adopter sul sito e sulla scheda pubblica dell'albero
const realName = c => c.billing_type === 'company' ? (c.company_name || '') : [c.first_name, c.last_name].filter(Boolean).join(' ')
const ANON = 'Un custode Sylverra'
function publicLabel(mode, custom, c) { return mode === 'anonymous' ? ANON : mode === 'custom' ? (custom || '').trim() : realName(c) }
function publicChoice(mode = 'name', custom = '', c = {}, prefix = '') {
  const opt = (v, title, sub) => `<label class="pubopt ${mode === v ? 'on' : ''}"><input type="radio" name="${prefix}public_display" value="${v}" ${mode === v ? 'checked' : ''}><span><b>${title}</b><small>${sub}</small></span></label>`
  return `<fieldset class="pub"><legend>Come vuoi comparire sul sito Sylverra?</legend>
    ${opt('name', 'Con il mio nome', esc(realName(c) || 'nome e cognome o ragione sociale'))}
    ${opt('custom', 'Con un nome a scelta', 'un soprannome, la tua famiglia, un gruppo…')}
    <input class="pubcustom ${mode === 'custom' ? '' : 'hidden'}" name="${prefix}public_name" maxlength="40" value="${esc(custom || '')}" placeholder="Es. Famiglia Rossi, Marco83, Gli amici del Po" aria-label="Nome da mostrare">
    ${opt('anonymous', 'Non mostrare il mio nome', `comparirà “${ANON}” sull'albero e “Benefattore anonimo” nel registro`)}
    <p class="tiny muted">Vale per la scheda pubblica dell'albero (anche dal QR sull'etichetta), per la fascetta e per il <a href="/#trasparenza" target="_blank" rel="noopener">registro pubblico delle entrate</a>, dove l'importo pagato è sempre visibile. Puoi cambiarlo in seguito dall'area personale.</p>
  </fieldset>`
}
function publicError(mode, custom) {
  if (mode !== 'custom') return null
  const t = (custom || '').trim()
  if (t.length < 2) return 'Scrivi il nome da mostrare (almeno 2 caratteri)'
  if (/[<>{}]|https?:|www\./i.test(t)) return 'Il nome da mostrare non può contenere link o simboli speciali'
  return null
}

function planBox(q, species) {
  const annualPay = q.billingYears === 1
  return `<div class="card plan" style="margin-top:16px">
    <div class="label">Il tuo piano · ${esc(species.common_name)}</div>
    <div class="sum"><span>${q.qty} ${q.qty === 1 ? 'albero' : 'alberi'} × ${money(q.price)}/anno${annualPay ? '' : ` × ${q.billingYears} anni`}</span></div>
    <div class="sum"><span>Paghi oggi</span><b class="total">${money(q.chargeNow)}</b></div>
    <div class="sum"><span>Rinnovo automatico</span><b>${money(q.renewalAmount)} ${annualPay ? 'ogni anno' : `ogni ${q.billingYears} anni`}</b></div>
    <div class="sum"><span>Prossimo rinnovo</span><b>${fmtDate(q.nextRenewal)}</b></div>
    <div class="sum"><span>Impegno minimo</span><b>${q.minYears} anni · fino al ${fmtDate(q.commitmentEnd)}</b></div>
    <p class="tiny muted" style="margin:8px 0 0">Ti avvisiamo via email 30 giorni prima di ogni rinnovo. Puoi disdire quando vuoi dall'area personale: l'adozione resta attiva fino alla fine del periodo pagato${q.minYears > q.billingYears ? ' e comunque fino alla fine dell’impegno minimo' : ''}.</p>
  </div>`
}

async function pay(btn) {
  btn.disabled = true; btn.textContent = 'Riservo gli alberi…'
  const out = $('#payErr'), q = planQuote(A.sel.species, A.sel.qty), c = A.cust
  try {
    const order = await fn('commerce-order', { body: { plot_id: A.sel.plot.id, species_id: A.sel.species.id, quantity: q.qty, years: q.billingYears, billing_years: q.billingYears, ...c, renewal_accepted: true, public_display: c.public_display || 'name', public_name: c.public_display === 'custom' ? (c.public_name || '').trim() : null, ambassador_code: A.ref?.valid ? A.ref.code : null, source: 'app' } })
    store.set('pendingOrder', { token: order.token, order_code: order.order_code, total: order.total, email: c.email, created_at: new Date().toISOString(), hold_expires_at: order.hold_expires_at })
    btn.textContent = 'Apro il pagamento sicuro…'
    await startCheckout(order.token, out)
  } catch (e) {
    if (e.code === 'invalid_ambassador_code' || e.code === 'own_ambassador_code') { A.ref = { code: A.ref?.code || '', valid: false }; store.set('ref', null); render({ stay: true }); toast(errText(e)); return }
    out.innerHTML = `<div class="err">${esc(errText(e))}</div>`; btn.disabled = false; btn.textContent = `Procedi al pagamento · ${eur(q.chargeNow - refDiscount(q.chargeNow))}`; if (e.code === 'selection_unavailable') A.catalog = null
  }
}
async function startCheckout(token, out) {
  try {
    const s = await fn('commerce-stripe-checkout', { body: { token } })
    location.href = s.checkout_url
  } catch (e) {
    if (e.code === 'stripe_not_configured') { go('ordine?token=' + encodeURIComponent(token) + '&nopay=1'); return }
    if (out) out.innerHTML = `<div class="err">${esc(errText(e))}</div>`
    throw e
  }
}

// ---- stato ordine (ritorno da Stripe)
V.ordine = async ({ params }) => {
  const token = params.token || store.get('pendingOrder')?.token
  if (!token) return `<div class="pad"><h2>Nessun ordine</h2><a class="btn" href="#adotta">Adotta un albero</a></div>`
  let cancelNote = ''
  if (params.checkout === 'cancel') {
    try { await fn('commerce-cancel', { body: { token } }); cancelNote = '<div class="okbox">Pagamento annullato. Gli alberi riservati sono stati rilasciati.</div>' }
    catch (e) { if (e.code !== 'order_not_cancellable') cancelNote = `<div class="err">${esc(errText(e))}</div>` }
    store.set('pendingOrder', null)
    history.replaceState(null, '', '#ordine?token=' + encodeURIComponent(token))
  }
  let d
  try { d = await fn('commerce-order-status', { query: { token } }) } catch (e) { return `<div class="pad"><h2>Ordine</h2><div class="err">${esc(errText(e))}</div><a class="btn light" href="#home">Torna alla Home</a></div>` }
  let o = d.order
  if (params.checkout === 'success' && !isPaid(o.status) && !['cancelled', 'expired', 'payment_failed'].includes(o.status)) {
    // Il webhook Stripe può arrivare con qualche secondo di ritardo.
    view.innerHTML = `<div class="pad center"><h2>Confermiamo il pagamento…</h2>${spinner()}<p class="muted small">Non chiudere la pagina.</p></div>`
    for (let i = 0; i < 12 && !isPaid(o.status); i++) { await new Promise(r => setTimeout(r, 2500)); try { o = (await fn('commerce-order-status', { query: { token } })).order } catch { /* riprova */ } }
  }
  if (isPaid(o.status)) store.set('pendingOrder', null)
  const pend = store.get('pendingOrder'), items = o.items || []
  const head = isPaid(o.status)
    ? `<div class="label">Grazie</div><h2>La tua adozione è confermata.</h2><p class="muted">Riceverai una email di conferma. ${o.personalization_deadline ? `Puoi dare nome e dedica ai tuoi alberi fino al <b>${fmtDate(o.personalization_deadline)}</b>.` : ''}</p>`
    : o.status === 'pending_payment' ? `<div class="label">Ordine ${esc(o.order_code)}</div><h2>Manca solo il pagamento.</h2>${params.nopay ? '<div class="okbox">Il pagamento online non è ancora attivo: l’ordine è registrato e ti contatteremo per completarlo.</div>' : ''}`
      : `<div class="label">Ordine ${esc(o.order_code)}</div><h2>${esc(ORDER_STATUS[o.status] || o.status)}</h2>`
  return `<div class="pad">${cancelNote}${head}
    <div class="card"><div class="sum"><span>Ordine</span><b>${esc(o.order_code)}</b></div><div class="sum"><span>Stato</span>${pill(o.status)}</div>${o.plot ? `<div class="sum"><span>Lotto</span><b>${esc(o.plot.name)}${o.plot.city ? ' · ' + esc(o.plot.city) : ''}</b></div>` : ''}${items.map(i => `<div class="sum"><span>${num(i.quantity)} × ${esc(i.species_name)}</span><b>impegno ${i.years} anni</b></div>`).join('')}<div class="sum"><span>Totale</span><b class="total">${money(o.total, o.currency)}</b></div></div>
    ${o.status === 'pending_payment' && !params.nopay ? `<div id="payErr"></div><div class="btnrow"><button class="btn" data-act="repay" data-token="${esc(token)}">Paga ora</button><button class="btn link" data-act="cancel-order" data-token="${esc(token)}">Annulla ordine</button></div>` : ''}
    ${o.status === 'pending_payment' && params.nopay ? `<div class="btnrow"><button class="btn link" data-act="cancel-order" data-token="${esc(token)}">Annulla ordine</button></div>` : ''}
    ${isPaid(o.status) ? (A.session ? `<div class="btnrow"><a class="btn" href="#dediche">Scrivi nome e dedica dei tuoi alberi</a><a class="btn light" href="#alberi">Vai ai miei alberi</a></div>` : `<div class="card"><h3>Attiva la tua area personale</h3><p class="muted small">Accedi con l'email usata per l'ordine${pend?.email || A.cust.email ? ` (<b>${esc(pend?.email || A.cust.email)}</b>)` : ''}: lì vedrai i tuoi alberi e potrai personalizzarli.</p><a class="btn" href="#accedi">Accedi</a></div>`) : ''}
    ${['cancelled', 'expired', 'payment_failed'].includes(o.status) ? '<a class="btn" href="#adotta">Ricomincia</a>' : ''}
  </div>`
}

// ---- accesso
V.accedi = async ({ params }) => {
  if (A.session) { go('alberi'); return '' }
  const email = store.get('pendingOrder')?.email || A.cust.email || ''
  const pw = params.mode === 'password'
  return `<div class="pad"><a class="logo" href="#home">SYLVERRA</a><h2 style="margin-top:20px">La tua area personale.</h2><p class="muted">I tuoi alberi, le fotografie, i pagamenti e i certificati.</p>
  <form id="loginForm" class="card" novalidate><label>Email<input name="email" type="email" autocomplete="email" required value="${esc(email)}"></label>
  ${pw ? '<label>Password<input name="password" type="password" autocomplete="current-password" required></label>' : ''}
  <div id="loginMsg"></div><button class="btn" style="margin-top:14px">${pw ? 'Accedi' : 'Inviami il link di accesso'}</button>
  <a class="btn link" href="#accedi${pw ? '' : '?mode=password'}">${pw ? 'Accedi con link via email' : 'Ho una password'}</a></form>
  <p class="muted small center">Il link arriva all'email usata per l'adozione e vale una sola volta.</p></div>`
}

async function login(form) {
  const email = form.email.value.trim(), msg = $('#loginMsg'), btn = form.querySelector('button')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.innerHTML = '<div class="err">Email non valida</div>'; return }
  btn.disabled = true
  try {
    if (DEMO) { store.set('demoSession', { access_token: 'demo', user: { email } }); await refreshSession(); go('alberi'); return }
    if (form.password) {
      const { error } = await sb.auth.signInWithPassword({ email, password: form.password.value }); if (error) throw error
      await refreshSession(); go('alberi')
    } else {
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + '/app/' } }); if (error) throw error
      msg.innerHTML = `<div class="okbox">Ti abbiamo inviato un link a <b>${esc(email)}</b>. Aprilo da questo dispositivo per entrare.</div>`
    }
  } catch (e) { msg.innerHTML = `<div class="err">${esc(/fetch/i.test(e.message) ? 'Servizio non raggiungibile, riprova tra poco.' : /Invalid login/i.test(e.message) ? 'Email o password non corretti.' : e.message)}</div>` }
  finally { btn.disabled = false }
}

const needLogin = () => `<div class="pad"><h2>Accedi per vedere i tuoi alberi.</h2><p class="muted">Usa l'email con cui hai adottato.</p><a class="btn" href="#accedi">Accedi</a><a class="btn link" href="#adotta">Non hai ancora un albero? Adottalo</a></div>`
const notLinked = () => `<div class="pad"><h2>Quasi fatto.</h2><div class="okbox">Hai effettuato l'accesso come <b>${esc(A.session?.user?.email)}</b>, ma il tuo account non è ancora collegato alle adozioni. Se hai appena pagato, attendi qualche minuto; altrimenti scrivici e lo colleghiamo noi.</div><div class="btnrow"><button class="btn light" data-act="reload-portal">Riprova</button><a class="btn link" href="mailto:hello@sylverra.com?subject=${encodeURIComponent('Collegamento account ' + (A.session?.user?.email || ''))}">Scrivi a hello@sylverra.com</a></div></div>`

V.alberi = async () => {
  if (!A.session) return needLogin()
  const p = await loadPortal()
  if (A.portalError === 'not_linked') return notLinked()
  if (!p) return `<div class="pad"><div class="err">${esc(A.portalError)}</div><button class="btn light" data-act="reload-portal">Riprova</button></div>`
  const list = p.adoptions || []
  const open = list.filter(a => !persLocked(a)), done = list.filter(persDone).length, dl = nextDeadline(list)
  const persCard = open.length ? `<a class="card perscall" href="#dediche"><div><b>✎ Nomi e dediche</b><p class="small muted" style="margin:4px 0 0">${done} di ${list.length} ${list.length === 1 ? 'albero personalizzato' : 'alberi personalizzati'}${dl ? ` · puoi modificarli fino al <b>${fmtDate(dl)}</b>` : ''}</p></div><span class="btn small">${list.length > 1 ? 'Scrivi le dediche' : 'Scrivi la dedica'}</span></a>` : ''
  return `<div class="pad"><div class="label">La tua foresta</div><h2>I miei alberi</h2><p class="muted">Ogni albero ha un'identità, un luogo e una storia.</p>
  ${persCard}
  ${inviteCard(p)}
  <div class="stats" style="margin:14px 0"><div><b>${num(p.summary?.active_trees || 0)}</b><span>attivi</span></div><div><b>${money(p.summary?.paid_amount || 0)}</b><span>versati</span></div><div><b>${num(p.summary?.certificates || 0)}</b><span>certificati</span></div></div>
  ${list.length ? list.map(a => `<a class="card tree" href="#albero/${esc(a.id)}">${thumb(a)}<div><h3>${esc(treeTitle(a))}</h3><p class="muted small">${esc(a.trees?.tree_code || '')} · ${esc(a.trees?.land_plots?.city || a.trees?.land_plots?.name || '')}</p>${persDone(a) ? (a.dedication ? `<p class="small muted" style="margin:4px 0 0">“${esc(a.dedication.length > 48 ? a.dedication.slice(0, 46) + '…' : a.dedication)}”</p>` : '') : persLocked(a) ? '' : '<p class="small" style="margin:4px 0 0;color:#18794e">✎ Dagli nome e dedica</p>'}</div>${pill(a.status)}</a>`).join('') : '<div class="card"><p class="muted">Non hai ancora alberi attivi.</p><a class="btn" href="#adotta">Adotta</a></div>'}</div>`
}

V.albero = async ({ id }) => {
  if (!A.session) return needLogin()
  const p = await loadPortal()
  const a = p?.adoptions?.find(x => x.id === id)
  if (!a) return `<div class="pad"><h2>Albero non trovato</h2><a class="btn light" href="#alberi">I miei alberi</a></div>`
  const t = a.trees || {}, pos = t.tree_positions || {}, plot = t.land_plots || {}, media = a.media || []
  const sp = speciesInfo(t), realPhoto = media[0]?.photo_url || t.photo_url, photo = realPhoto || sp?.hd
  const lat = t.latitude ?? pos.latitude, lng = t.longitude ?? pos.longitude
  const MT = { annual_photo: 'Foto annuale', planting_photo: 'Messa a dimora', maintenance_photo: 'Manutenzione', incident_photo: 'Segnalazione' }
  return `<section class="bigphoto" ${photo ? `style="background-image:url('${esc(photo)}')"` : ''}><button class="back" style="color:#fff;position:absolute;top:18px;left:18px" data-act="nav" data-to="alberi">← I miei alberi</button><div class="label">${esc(t.tree_code)}</div><h1>${esc(treeTitle(a))}</h1><p style="margin:6px 0 0;color:#dce5df;font-size:14px">${esc(t.common_name || '')}${t.botanical_name ? ' · <i>' + esc(t.botanical_name) + '</i>' : ''}</p>${!realPhoto && sp ? '<p class="tiny" style="margin:6px 0 0;color:#cfdad3">Foto illustrativa della specie · la foto del tuo albero arriverà dagli operatori</p>' : ''}</section>
  <div class="pad">
    ${a.dedication ? `<p class="serif" style="font-size:20px;line-height:1.35">“${esc(a.dedication)}”</p>` : ''}
    ${persLocked(a) ? `<div class="card"><p class="small muted" style="margin:0">🔒 Nome e dedica sono confermati e stampati sulla fascetta. Per una correzione scrivi a <a href="mailto:hello@sylverra.com">hello@sylverra.com</a>.</p></div>`
      : `<h2>${persDone(a) ? 'Nome e dedica' : 'Dagli un’identità.'}</h2><p class="muted small">Compaiono sulla scheda del tuo albero e sulla fascetta in campo.${a.personalization_deadline ? ` Puoi modificarli fino al <b>${fmtDate(a.personalization_deadline)}</b>, poi vanno in stampa.` : ''}</p>
    <form id="persForm" class="card" data-id="${esc(a.id)}"><label>Nome dell'albero<input name="tree_name" maxlength="60" value="${esc(a.tree_name || '')}" placeholder="Es. Il mio primo Pioppo"></label><label>Dedica<textarea name="dedication" maxlength="140" placeholder="Che cresca insieme alle cose belle.">${esc(a.dedication || '')}</textarea></label><div class="counter" id="persCount"></div><div id="persMsg"></div><button class="btn" style="margin-top:10px">Salva nome e dedica</button>${(p.adoptions || []).length > 1 ? '<a class="btn link" href="#dediche">Scrivi le dediche di tutti i tuoi alberi</a>' : ''}</form>`}
    <div class="card"><div class="sum"><span>Lotto</span><b>${esc(plot.name || '—')}</b></div><div class="sum"><span>Luogo</span><b>${esc([plot.city, plot.country].filter(Boolean).join(', ') || '—')}</b></div><div class="sum"><span>Posizione</span><b>${esc(pos.position_code || pos.position_number || '—')}</b></div><div class="sum"><span>Adozione</span><b>${fmtDate(a.start_date)} → ${fmtDate(a.end_date)}</b></div>${t.planted_at ? `<div class="sum"><span>Messo a dimora</span><b>${fmtDate(t.planted_at)}</b></div>` : ''}</div>
    <div class="btnrow">${lat != null && lng != null ? `<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lat + ',' + lng)}">⌖ Portami al mio albero</a>` : ''}<a class="btn light" href="/tree.html?code=${encodeURIComponent(t.tree_code || '')}" target="_blank" rel="noopener">Scheda pubblica</a></div>
    ${sp ? `<h2 style="margin-top:26px">${esc(sp.name)}</h2><div class="card sp"><div class="sphead"><button type="button" class="spthumb" data-act="zoom" data-sp="${spKey(sp)}" aria-label="Vedi la foto a tutto schermo"><img src="${sp.th}" alt=""><span aria-hidden="true">⤢</span></button><div class="sptitle"><p class="small sptag">${esc(sp.tagline)}</p></div></div><dl class="facts">${sp.facts.map(([l, v]) => `<div><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><p class="small">${esc(sp.text)}</p><p class="small"><b>Per la natura.</b> ${esc(sp.nature)}</p></div>` : ''}
    <h2 style="margin-top:26px">Come compari.</h2><p class="muted small">Il nome mostrato sulla scheda pubblica e sulla fascetta di questo albero.</p>
    <form id="visForm" class="card" data-id="${esc(a.id)}">${publicChoice(a.public_display_mode || 'name', a.public_display_name, A.portal?.adopter ? { billing_type: A.portal.adopter.type, company_name: A.portal.adopter.company_name, first_name: A.portal.adopter.first_name, last_name: A.portal.adopter.last_name } : {}, 'v_')}<div id="visMsg"></div><button class="btn light" style="margin-top:6px">Salva</button></form>
    <h2 style="margin-top:26px">La sua storia</h2>
    <div class="timeline">${media.map(m => `<div class="event"><span class="dot"></span><div><b>${esc(MT[m.media_type] || 'Aggiornamento')}</b> · <small>${fmtDate(m.captured_at)}</small>${m.notes ? `<p>${esc(m.notes)}</p>` : ''}${m.photo_url ? `<img src="${esc(m.photo_url)}" alt="" loading="lazy">` : ''}</div></div>`).join('')}
      <div class="event"><span class="dot"></span><div><b>La tua adozione è iniziata</b> · <small>${fmtDate(a.start_date)}</small><p>${esc(t.tree_code)} è stato associato al tuo profilo Sylverra.</p></div></div>
      <div class="event"><span class="dot" style="opacity:.4"></span><div><b>Prossimo aggiornamento</b><p>Nuove fotografie e interventi sul lotto compariranno qui.</p></div></div></div>
  </div>`
}

// ---- nomi e dediche di tutti gli alberi (1 dedica per albero: 3 alberi = 3 dediche, 100 alberi = 100 dediche)
V.dediche = async () => {
  if (!A.session) return needLogin()
  const p = await loadPortal()
  if (A.portalError === 'not_linked') return notLinked()
  if (!p) return `<div class="pad"><div class="err">${esc(A.portalError)}</div><button class="btn light" data-act="reload-portal">Riprova</button></div>`
  const list = (p.adoptions || []).filter(a => a.status === 'active').sort((x, y) => String(x.trees?.tree_code).localeCompare(String(y.trees?.tree_code)))
  const open = list.filter(a => !persLocked(a)), dl = nextDeadline(list)
  if (!list.length) return `<div class="pad"><h2>Non hai ancora alberi attivi.</h2><a class="btn" href="#adotta">Adotta</a></div>`
  return `<div class="pad"><button class="back" data-act="nav" data-to="alberi">← I miei alberi</button>
  <div class="label">Nomi e dediche</div><h2>Ogni albero, la sua dedica.</h2>
  <p class="muted">Hai ${list.length} ${list.length === 1 ? 'albero' : 'alberi'}: per ognuno puoi scrivere un nome e una dedica diversi (massimo 140 caratteri in tutto). Compaiono sulla scheda dell’albero e sulla fascetta in campo.${dl ? ` Puoi modificarli fino al <b>${fmtDate(dl)}</b>, poi vanno in stampa.` : ''}</p>
  ${open.length > 1 ? `<details class="card bulk"><summary><b>Compila tutti più in fretta</b><span class="small muted"> · stessa dedica o nomi numerati</span></summary>
    <label>Stessa dedica per tutti<textarea id="bulkDed" maxlength="140" placeholder="Es. Per i nostri figli, con amore."></textarea></label><button type="button" class="btn light" data-act="bulk-ded">Copia negli alberi senza dedica</button>
    <label style="margin-top:12px">Nome con numero progressivo<input id="bulkName" maxlength="54" placeholder="Es. Bosco Rossi"></label><button type="button" class="btn light" data-act="bulk-name">Numera gli alberi senza nome (… 1, … 2, …)</button>
    <p class="tiny muted">Poi puoi correggere ogni albero uno per uno. Niente viene salvato finché non premi “Salva”.</p></details>` : ''}
  <form id="dedForm" novalidate>${list.map((a, i) => { const t = a.trees || {}, lock = persLocked(a), sp = speciesInfo(t); return `<div class="card ded${lock ? ' locked' : ''}" data-id="${esc(a.id)}">
    <div class="dedhead">${sp ? `<img src="${sp.th}" alt="">` : '<span class="dot"></span>'}<div><b>${i + 1}. ${esc(t.common_name || 'Albero')}</b><br><small class="muted">${esc(t.tree_code || '')}${t.tree_positions?.position_code ? ' · ' + esc(t.tree_positions.position_code) : ''}</small></div>${lock ? '<span class="pill">🔒 in stampa</span>' : ''}</div>
    <label>Nome<input name="tree_name" maxlength="60" value="${esc(a.tree_name || '')}" data-orig="${esc(a.tree_name || '')}" placeholder="Nome dell’albero" ${lock ? 'disabled' : ''}></label>
    <label>Dedica<textarea name="dedication" maxlength="140" rows="2" data-orig="${esc(a.dedication || '')}" placeholder="La tua dedica" ${lock ? 'disabled' : ''}>${esc(a.dedication || '')}</textarea></label><div class="counter"></div></div>` }).join('')}
  <div id="dedMsg"></div>
  ${open.length ? `<div class="savebar"><span id="dedDirty" class="small">Nessuna modifica</span><button class="btn" id="dedSave" disabled>Salva</button></div>` : ''}</form></div>`
}

const dedCards = () => [...document.querySelectorAll('#dedForm .ded:not(.locked)')]
const dedChanged = c => c.querySelector('[name=tree_name]').value.trim() !== c.querySelector('[name=tree_name]').dataset.orig || c.querySelector('[name=dedication]').value.trim() !== c.querySelector('[name=dedication]').dataset.orig
function dedRefresh() {
  let bad = 0
  for (const c of document.querySelectorAll('#dedForm .ded')) {
    const n = c.querySelector('[name=tree_name]').value.trim().length + c.querySelector('[name=dedication]').value.trim().length
    const cnt = c.querySelector('.counter'); cnt.textContent = `${n}/140`; cnt.classList.toggle('over', n > 140); if (n > 140) bad++
  }
  const ch = dedCards().filter(dedChanged).length, d = $('#dedDirty'), b = $('#dedSave'); if (!d) return
  d.textContent = bad ? `${bad} ${bad === 1 ? 'albero supera' : 'alberi superano'} i 140 caratteri` : ch ? `${ch} ${ch === 1 ? 'albero modificato' : 'alberi modificati'}` : 'Nessuna modifica'
  b.disabled = !ch || !!bad; b.textContent = ch > 1 ? `Salva ${ch} alberi` : 'Salva'
}
async function saveDediche(form) {
  const items = dedCards().filter(dedChanged).map(c => ({ adoption_id: c.dataset.id, tree_name: c.querySelector('[name=tree_name]').value.trim(), dedication: c.querySelector('[name=dedication]').value.trim() }))
  if (!items.length) return
  for (const it of items) { const err = personalizationError(it.tree_name, it.dedication); if (err) { $('#dedMsg').innerHTML = `<div class="err">${esc(err)}</div>`; return } }
  const btn = $('#dedSave'); btn.disabled = true; btn.textContent = 'Salvataggio…'
  let results
  try {
    const r = await fn('customer-commerce', { body: { action: 'personalize_many', items }, token: userToken() }); results = r.results || []
  } catch (e) {
    // backend non ancora aggiornato: un albero alla volta
    if (e.code !== 'invalid_action' && e.status !== 400) { $('#dedMsg').innerHTML = `<div class="err">${esc(errText(e))}</div>`; dedRefresh(); return }
    results = []
    for (const it of items) { try { await fn('customer-commerce', { body: { action: 'personalize', ...it }, token: userToken() }); results.push({ adoption_id: it.adoption_id, ok: true }) } catch (x) { results.push({ adoption_id: it.adoption_id, error: x.code || errText(x) }) } }
  }
  const failed = results.filter(r => !r.ok), saved = results.length - failed.length
  await loadPortal(true); await render({ stay: true })
  if (failed.length) $('#dedMsg').innerHTML = `<div class="err">${saved ? `Salvati ${saved} alberi. ` : ''}${failed.length} non salvati: ${esc(errText({ code: failed[0].error, message: failed[0].error }))}</div>`
  else toast(saved === 1 ? 'Nome e dedica salvati' : `Salvati ${saved} alberi`)
}

async function saveVisibility(form) {
  const mode = form.querySelector('[name=v_public_display]:checked')?.value || 'name', name = form.v_public_name?.value || ''
  const err = publicError(mode, name), msg = $('#visMsg'); if (err) { msg.innerHTML = `<div class="err">${esc(err)}</div>`; return }
  const btn = form.querySelector('button'); btn.disabled = true
  try { await fn('customer-commerce', { body: { action: 'set_public_display', adoption_id: form.dataset.id, mode, name: mode === 'custom' ? name.trim() : null }, token: userToken() }); toast('Preferenza salvata'); await loadPortal(true); render({ stay: true }) }
  catch (e) { msg.innerHTML = `<div class="err">${esc(errText(e))}</div>`; btn.disabled = false }
}

async function personalize(form) {
  const name = form.tree_name.value, ded = form.dedication.value, msg = $('#persMsg'), btn = form.querySelector('button')
  const err = personalizationError(name, ded); if (err) { msg.innerHTML = `<div class="err">${esc(err)}</div>`; return }
  btn.disabled = true
  const id = form.dataset.id
  try {
    try { await fn('customer-commerce', { body: { action: 'personalize', adoption_id: id, tree_name: name.trim(), dedication: ded.trim() }, token: userToken() }) }
    catch (e) {
      // customer-commerce senza patch CORS non è raggiungibile dal browser: ripiego su customer-portal-data.
      if (e.code !== 'network') throw e
      await fn('customer-portal-data', { body: { action: 'update_personalization', payload: { adoption_id: id, tree_name: name.trim(), dedication: ded.trim() } }, token: userToken() })
    }
    toast('Nome e dedica salvati'); await loadPortal(true); render({ stay: true })
  } catch (e) { msg.innerHTML = `<div class="err">${esc(errText(e))}</div>`; btn.disabled = false }
}

// ---- invita: codice personale, link da condividere, risultati
V.invita = async () => {
  if (!A.session) return needLogin()
  const p = await loadPortal()
  if (A.portalError === 'not_linked') return notLinked()
  const am = p?.ambassador
  if (!am) return `<div class="pad"><div class="label">Ambasciatori</div><h2>Invita chi vuoi a far crescere un albero.</h2><p class="muted">Il tuo codice personale si attiva con la tua prima adozione.</p><a class="btn" href="#adotta">Adotta un albero</a></div>`
  const link = `${SHARE_BASE}?ref=${encodeURIComponent(am.code)}#adotta`
  return `<div class="pad"><div class="label">Ambasciatori Sylverra</div><h2>Invita, e il bosco cresce.</h2>
    <p class="muted">Chi adotta con il tuo codice ha il <b>${num(am.discount_pct)}% di sconto</b> sul primo pagamento. Tu ricevi il <b>${num(am.commission_pct)}%</b> di quanto paga.</p>
    <div class="card invite"><div class="label">Il tuo codice</div><div class="code">${esc(am.code)}</div>
      <div class="btnrow"><button class="btn" data-act="share-invite" data-link="${esc(link)}" data-code="${esc(am.code)}">Condividi il tuo invito</button><button class="btn light" data-act="copy-invite" data-text="${esc(link)}" data-done="Link copiato">Copia il link</button></div>
      <p class="tiny muted" style="margin:10px 0 0;word-break:break-all">${esc(link)}</p></div>
    <div class="card"><div class="sum"><span>Persone che hanno adottato con il tuo codice</span><b>${num(am.invited_paid)}</b></div><div class="sum"><span>Commissioni maturate</span><b>${eur(am.commission_due)}</b></div><div class="sum"><span>Commissioni già ricevute</span><b>${eur(am.commission_paid)}</b></div></div>
    <details class="card faq"><summary>Come funziona</summary><ol class="small"><li>Condividi il link o il codice con amici, famiglia o colleghi.</li><li>Chi adotta con il tuo codice paga il ${num(am.discount_pct)}% in meno sul primo pagamento.</li><li>A pagamento avvenuto ti riconosciamo il ${num(am.commission_pct)}% di quanto ha pagato. Le commissioni maturate vengono liquidate periodicamente: per ricevere la tua scrivici i dati per il bonifico.</li><li>Non vale sul tuo stesso acquisto né sui rinnovi.</li></ol></details>
  </div>`
}
async function shareInvite(b) {
  const link = b.dataset.link, text = `Ho adottato un albero vero con Sylverra. Con il mio codice ${b.dataset.code} hai il 5% di sconto sulla tua prima adozione:`
  if (navigator.share) { try { await navigator.share({ title: 'Adotta un albero con Sylverra', text, url: link }); return } catch (e) { if (e?.name === 'AbortError') return } }
  copyText(`${text} ${link}`, b, 'Invito copiato: incollalo dove vuoi')
}
async function copyText(t, b, done) {
  try { await navigator.clipboard.writeText(t); toast(done) } catch { const i = document.createElement('textarea'); i.value = t; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); toast(done) } catch { toast('Copia non riuscita: tieni premuto sul link') } i.remove() }
}
const inviteCard = p => p?.ambassador ? `<a class="card invitecta" href="#invita"><span class="ico" aria-hidden="true">🌱</span><span><b>Invita e regala il ${num(p.ambassador.discount_pct)}%</b><small>Il tuo codice ${esc(p.ambassador.code)}: chi adotta risparmia, tu ricevi il ${num(p.ambassador.commission_pct)}%.</small></span><span aria-hidden="true">›</span></a>` : ''

V.profilo = async () => {
  if (!A.session) return needLogin()
  const p = await loadPortal()
  if (A.portalError === 'not_linked') return notLinked() + '<div class="pad"><button class="btn light" data-act="logout">Esci</button></div>'
  if (A.orders === null) { try { const cc = await fn('customer-commerce', { token: userToken() }); A.orders = cc.orders || []; A.subs = cc.subscriptions || [] } catch { A.orders = []; A.subs = [] } }
  const ad = p?.adopter || {}, pay = p?.payments || [], certs = p?.certificates || []
  return `<div class="pad"><div class="label">Sylverra ID</div><h2>Ciao${ad.first_name ? ', ' + esc(ad.first_name) : ''}.</h2><p class="muted">${esc(A.session.user?.email || '')}</p>
  ${installCard()}
  ${inviteCard(p)}
  ${(A.subs || []).length ? `<h3 style="margin-top:22px">Le tue adozioni e i rinnovi</h3>${A.subs.map(subCard).join('')}` : ''}
  <h3 style="margin-top:22px">Pagamenti</h3><div class="card">${pay.length ? pay.map(x => `<div class="sum"><span>Anno ${esc(x.billing_year)} · ${fmtDate(x.due_date)}</span><span>${money(x.amount, x.currency, 2)} ${pill(x.status)}</span></div>`).join('') : '<p class="muted small">Nessun pagamento.</p>'}</div>
  <h3>Certificati</h3><div class="card">${certs.length ? certs.map(c => `<div class="sum"><span><b>${esc(c.certificate_code)}</b><br><small class="muted">${num(c.trees_count)} alberi · fino al ${fmtDate(c.valid_until)}</small></span><span>${c.pdf_url ? `<a href="${esc(c.pdf_url)}" target="_blank" rel="noopener">PDF</a> ` : ''}${pill(c.status)}</span></div>`).join('') : '<p class="muted small">I certificati compaiono qui quando vengono emessi.</p>'}</div>
  ${A.orders?.length ? `<h3>Ordini online</h3><div class="card">${A.orders.map(o => `<div class="sum"><span>${esc(o.order_code)}<br><small class="muted">${fmtDate(o.created_at)}</small></span><span>${money(o.total, o.currency)} ${pill(o.status)}</span></div>`).join('')}</div>` : ''}
  <h3>Assistenza</h3><div class="card"><p class="small">Per modifiche ai dati di fatturazione, rinnovi o domande scrivi a <a href="mailto:hello@sylverra.com">hello@sylverra.com</a>.</p></div>
  <button class="btn light" data-act="logout">Esci</button></div>`
}

const SUB_STATUS = { active: 'Rinnovo attivo', cancel_scheduled: 'Disdetta programmata', past_due: 'Pagamento da aggiornare', ended: 'Terminata' }
function subCard(x) {
  const yearly = Number(x.billing_years) === 1
  const st = x.status === 'cancel_scheduled' ? 'warn' : x.status === 'past_due' ? 'bad' : x.status === 'ended' ? 'bad' : ''
  const eff = x.cancel_effective_at || cancellationEffective(x)
  return `<div class="card sub"><div class="sum"><span><b>${num(x.quantity)} × ${esc(x.species_name)}</b><br><small class="muted">${money(x.annual_price, x.currency)}/anno · ${yearly ? 'addebito annuale' : `${money(x.renewal_amount, x.currency)} ogni ${x.billing_years} anni`}</small></span><span class="pill ${st}">${esc(SUB_STATUS[x.status] || x.status)}</span></div>
    ${x.status === 'active' ? `<div class="sum"><span>Prossimo rinnovo</span><b>${money(x.renewal_amount, x.currency)} il ${fmtDate(x.current_period_end)}</b></div>` : ''}
    ${x.status === 'cancel_scheduled' ? `<div class="sum"><span>Attiva fino al</span><b>${fmtDate(eff)}</b></div>` : ''}
    ${x.commitment_end && new Date(x.commitment_end) > new Date() ? `<div class="sum"><span>Impegno minimo fino al</span><b>${fmtDate(x.commitment_end)}</b></div>` : ''}
    ${x.status === 'past_due' ? `<p class="small err">L’ultimo rinnovo non è andato a buon fine. Aggiorna il metodo di pagamento dal link che ti abbiamo inviato via email o scrivici.</p>` : ''}
    ${x.status === 'active' ? `<button class="btn light" data-act="sub-cancel" data-id="${esc(x.id)}" data-eff="${esc(new Date(eff).toISOString())}">Disdici il rinnovo</button>` : ''}
    ${x.status === 'cancel_scheduled' ? `<button class="btn light" data-act="sub-resume" data-id="${esc(x.id)}">Riattiva il rinnovo</button>` : ''}
  </div>`
}

V.auth = async () => { await refreshSession(); history.replaceState(null, '', location.pathname + location.search + '#alberi'); return V.alberi() }

// ---------------------------------------------------------------- render
let renderSeq = 0
async function render(opts = {}) {
  // opts.stay: aggiornamento nella stessa schermata (quantità, specie, opzioni) → niente spinner e niente salto in cima
  const y = scrollY
  // Togli il focus prima di sostituire la vista: evita eventi change/blur annidati durante innerHTML.
  if (view.contains(document.activeElement)) document.activeElement.blur()
  const seq = ++renderSeq, r = parseHash()
  const tab = { albero: 'alberi', dediche: 'alberi', ordine: 'adotta', accedi: 'profilo' }[r.route] || r.route
  document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab))
  if (!opts.stay) view.innerHTML = spinner()
  const html = await (V[r.route] || V.home)(r)
  if (seq !== renderSeq) return
  if (html !== '') view.innerHTML = html
  scrollTo({ top: opts.stay ? y : 0 })
  if (opts.focus) { const el = document.querySelector(opts.focus); if (el) { el.focus({ preventScroll: true }); el.setSelectionRange?.(el.value.length, el.value.length) } }
  if ($('#dedForm')) dedRefresh()
  const pf = $('#persForm'); if (pf) { const upd = () => { const n = pf.tree_name.value.trim().length + pf.dedication.value.trim().length; $('#persCount').textContent = `${n}/140` }; pf.addEventListener('input', upd); upd() }
}

// ---------------------------------------------------------------- eventi
function readCust() { const f = $('#custForm'); if (!f) return; const d = Object.fromEntries(new FormData(f).entries()); A.cust = { ...A.cust, ...d, terms_accepted: !!f.terms_accepted.checked, privacy_accepted: !!f.privacy_accepted.checked, renewal_accepted: !!f.renewal_accepted?.checked }; const { terms_accepted, privacy_accepted, renewal_accepted, ...keep } = A.cust; store.set('customer', keep) }
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return
  const a = b.dataset.act
  if (a === 'retry-catalog') { A.catalog = null; render() }
  if (a === 'pick-plot') { A.sel.plot = A.catalog.plots.find(p => p.id === b.dataset.id); A.sel.species = null; render() }
  if (a === 'zoom') { e.stopPropagation(); openZoom(b.dataset.sp); return }
  if (a === 'sp-more') { e.preventDefault(); A.openSp = A.openSp === b.dataset.id ? null : b.dataset.id; A.sel.species = A.sel.plot.species.find(s => s.id === b.dataset.id); render({ stay: true }); return }
  if (a === 'pick-species') { A.sel.species = A.sel.plot.species.find(s => s.id === b.dataset.id); render({ stay: true }) }
  if (a === 'qty') { A.sel.qty = clampQty(b.dataset.n); render({ stay: true }) }
  if (a === 'qty-inc' || a === 'qty-dec') { const max = Math.min(MAX_QTY, A.sel.plot.available_trees ?? MAX_QTY); A.sel.qty = Math.min(max, clampQty(A.sel.qty + (a === 'qty-inc' ? 1 : -1))); render({ stay: true }) }
  if (a === 'step') { A.step = Number(b.dataset.to); render() }
  if (a === 'step-back') { if (A.step === 3) readCust(); A.step = Math.max(1, A.step - 1); render() }
  if (a === 'btype') { readCust(); A.cust.billing_type = b.dataset.v; render({ stay: true }) }
  if (a === 'pay') pay(b)
  if (a === 'ref-remove') { A.ref = null; store.set('ref', null); render({ stay: true }) }
  if (a === 'ref-toggle') A.refOpen = !b.parentElement.open
  if (a === 'share-invite') shareInvite(b)
  if (a === 'copy-invite') copyText(b.dataset.text, b, b.dataset.done || 'Copiato')
  if (a === 'repay') { b.disabled = true; try { await startCheckout(b.dataset.token, $('#payErr')) } catch { b.disabled = false } }
  if (a === 'cancel-order') { if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Tocca di nuovo per annullare l’ordine'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Annulla ordine' } }, 4000); return } b.disabled = true; try { await fn('commerce-cancel', { body: { token: b.dataset.token } }); store.set('pendingOrder', null); toast('Ordine annullato'); render() } catch (err) { toast(errText(err)); b.disabled = false } }
  if (a === 'sub-cancel') {
    if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = `Conferma: resta attiva fino al ${fmtDate(b.dataset.eff)}`; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Disdici il rinnovo' } }, 5000); return }
    b.disabled = true
    try { await fn('customer-commerce', { body: { action: 'cancel_renewal', subscription_id: b.dataset.id }, token: userToken() }); toast('Disdetta registrata'); A.orders = null; render() } catch (err) { toast(errText(err)); b.disabled = false }
  }
  if (a === 'sub-resume') {
    b.disabled = true
    try { await fn('customer-commerce', { body: { action: 'resume_renewal', subscription_id: b.dataset.id }, token: userToken() }); toast('Rinnovo riattivato'); A.orders = null; render() } catch (err) { toast(errText(err)); b.disabled = false }
  }
  if (a === 'bulk-ded' || a === 'bulk-name') {
    const v = (a === 'bulk-ded' ? $('#bulkDed') : $('#bulkName')).value.trim(); if (!v) { toast(a === 'bulk-ded' ? 'Scrivi prima la dedica' : 'Scrivi prima il nome'); return }
    let n = 0, i = 0
    for (const c of dedCards()) { i++; const f = c.querySelector(a === 'bulk-ded' ? '[name=dedication]' : '[name=tree_name]'); if (!f.value.trim()) { f.value = a === 'bulk-ded' ? v : `${v} ${i}`; n++ } }
    dedRefresh(); toast(n ? `Compilati ${n} alberi: controlla e premi Salva` : 'Tutti gli alberi hanno già un testo'); return
  }
  if (a === 'install-app' && A.installPrompt) { const p = A.installPrompt; A.installPrompt = null; p.prompt(); try { const r = await p.userChoice; if (r.outcome === 'accepted') toast('Sylverra è tra le tue app') } catch { /* annullato */ } render({ stay: true }); return }
  if (a === 'install-later') { A.installDismissed = true; store.set('installLater', Date.now()); render({ stay: true }); return }
  if (a === 'reload-portal') { await loadPortal(true); render() }
  if (a === 'nav') go(b.dataset.to)
  if (a === 'logout') { if (DEMO) store.set('demoSession', null); else await sb.auth.signOut(); A.session = null; A.portal = null; A.orders = null; go('home') }
})
document.addEventListener('change', e => {
  if (/public_display$/.test(e.target.name || '')) {
    const fs = e.target.closest('fieldset.pub')
    fs.querySelectorAll('.pubopt').forEach(l => l.classList.toggle('on', l.contains(e.target)))
    const inp = fs.querySelector('.pubcustom'); inp.classList.toggle('hidden', e.target.value !== 'custom'); if (e.target.value === 'custom') inp.focus()
  }
  if (e.target.id === 'qtyInput') { const max = Math.min(MAX_QTY, A.sel.plot.available_trees ?? MAX_QTY); A.sel.qty = Math.min(max, clampQty(e.target.value)); if (Number(e.target.value) > max) toast(`Online massimo ${max} alberi per ordine`); setTimeout(() => render({ stay: true })) }
})
document.addEventListener('input', e => { if (e.target.closest?.('#dedForm')) dedRefresh() })
document.addEventListener('submit', async e => {
  e.preventDefault()
  if (e.target.id === 'refForm') {
    const btn = e.target.querySelector('button'), v = e.target.code.value
    if (!v.trim()) { e.target.code.focus(); return }
    btn.disabled = true; btn.textContent = 'Verifico…'
    const r = await checkRef(v); if (r?.valid) { rememberRef(r.code); toast(`Sconto del ${num(r.discount_pct)}% applicato`) }
    render({ stay: true }); return
  }
  if (e.target.id === 'custForm') {
    readCust()
    const errs = validateCustomer(A.cust)
    if (!A.cust.renewal_accepted) errs.push('Serve l’autorizzazione al rinnovo automatico')
    const pe = publicError(A.cust.public_display, A.cust.public_name); if (pe) errs.push(pe)
    if (errs.length) { $('#custErr').innerHTML = `<div class="err">${errs.map(esc).join('<br>')}</div>`; return }
    A.step = 4; render()
  }
  if (e.target.id === 'loginForm') login(e.target)
  if (e.target.id === 'persForm') personalize(e.target)
  if (e.target.id === 'dedForm') saveDediche(e.target)
  if (e.target.id === 'visForm') saveVisibility(e.target)
})
window.addEventListener('hashchange', render)

// ---------------------------------------------------------------- avvio
// ---------------------------------------------------------------- app installabile e aggiornamenti
function setupInstallAndUpdates() {
  // "Più tardi" vale una settimana
  A.installDismissed = Date.now() - (store.get('installLater', 0) || 0) < 7 * 86400000
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); A.installPrompt = e; if (!A.installDismissed) render({ stay: true }) })
  addEventListener('appinstalled', () => { A.installPrompt = null; render({ stay: true }) })
  if (DEMO || !('serviceWorker' in navigator) || !location.pathname.startsWith('/app')) return
  navigator.serviceWorker.register('/app/sw.js', { scope: '/app/' }).then((reg) => {
    const offer = (w) => {
      const bar = $('#updateBar'); bar.classList.remove('hidden')
      $('#updateBtn').onclick = () => { $('#updateBtn').disabled = true; $('#updateBtn').textContent = 'Aggiorno…'; w.postMessage('SKIP_WAITING') }
    }
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting)
    reg.addEventListener('updatefound', () => {
      const w = reg.installing
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w) })
    })
    // controlla se c'è una versione nuova ogni ora e ogni volta che l'app torna in primo piano
    setInterval(() => reg.update().catch(() => {}), 3600000)
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}) })
  }).catch(() => { /* senza service worker l'app funziona lo stesso, solo non installabile */ })
  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloading) { reloading = true; location.reload() } })
}

;(async () => {
  if (DEMO) $('#demoBanner').classList.remove('hidden')
  setupInstallAndUpdates()
  // Ritorno da Stripe: ?checkout=success|cancel&token=…
  const q = new URLSearchParams(location.search)
  if (q.get('ref')) { rememberRef(q.get('ref')); q.delete('ref'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + (location.hash || '#adotta')) }
  if (q.get('checkout') && q.get('token')) {
    const h = `#ordine?checkout=${encodeURIComponent(q.get('checkout'))}&token=${encodeURIComponent(q.get('token'))}`
    history.replaceState(null, '', location.pathname + (DEMO ? '?demo=1' : '') + h)
  }
  await refreshSession()
  if (sb) sb.auth.onAuthStateChange((ev, s) => { const had = !!A.session; A.session = s; if (!s) { A.portal = null; A.orders = null } if (ev === 'SIGNED_IN' && !had) { A.portal = null; render() } })
  if (A.session) loadPortal()
  render()
})()
