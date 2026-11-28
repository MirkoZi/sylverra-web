// Chiamate alle Edge Functions pubbliche e cliente. Usa solo la chiave PUBBLICABILE.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://lpsfqcxfdsjpgnhpvgns.supabase.co'
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_Uj0SKZjycyknP8p3V7B0UA_IwkrCvnB'
export const DEMO = import.meta.env.VITE_DEMO === '1' || new URLSearchParams(location.search).has('demo')

export class ApiError extends Error {
  constructor(message, status, code) { super(message); this.status = status; this.code = code }
}

/**
 * fn('commerce-catalog') · fn('public-lead', { body }) · fn('commerce-order-status', { query: { token } })
 * token: access token utente (per le funzioni cliente)
 */
export async function fn(name, { method, body, query, token, timeout = 20000 } = {}) {
  if (DEMO) return (await import('./demo.js')).demoFn(name, { method, body, query, token })
  const url = new URL(`${SUPABASE_URL}/functions/v1/${name}`)
  for (const [key, v] of Object.entries(query || {})) if (v != null) url.searchParams.set(key, v)
  const headers = { apikey: SUPABASE_KEY }
  if (body) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout)
  let r
  try {
    r = await fetch(url, { method: method || (body ? 'POST' : 'GET'), headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', signal: ctl.signal })
  } catch {
    throw new ApiError('Servizio momentaneamente non raggiungibile. Riprova tra poco.', 0, 'network')
  } finally { clearTimeout(t) }
  const text = await r.text()
  let data; try { data = JSON.parse(text) } catch { data = { error: text } }
  if (!r.ok) throw new ApiError(data.error || `HTTP ${r.status}`, r.status, data.error)
  return data
}

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
export const money = (v, cur = 'EUR', digits = 0) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: cur || 'EUR', maximumFractionDigits: digits, minimumFractionDigits: digits }).format(Number(v || 0))
export const fmtDate = v => v ? new Date(v).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'
export const num = v => new Intl.NumberFormat('it-IT').format(Number(v || 0))
export const emailOk = s => typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim()) && s.length <= 254

export const store = {
  get(key, fallback = null) { try { const v = localStorage.getItem('sylverra.' + key); return v ? JSON.parse(v) : fallback } catch { return fallback } },
  set(key, value) { try { if (value == null) localStorage.removeItem('sylverra.' + key); else localStorage.setItem('sylverra.' + key, JSON.stringify(value)) } catch { /* storage non disponibile */ } },
}

/** Messaggi d'errore del backend commerce in italiano. */
export const ERRORS = {
  invalid_selection: 'Selezione non valida: controlla lotto, specie e quantità.',
  customer_data_required: 'Servono email valida e accettazione di termini e privacy.',
  company_data_required: 'Per la fatturazione aziendale servono ragione sociale e P.IVA.',
  selection_unavailable: 'Gli alberi richiesti non sono più disponibili in questo lotto. Riduci la quantità o scegli un altro lotto.',
  inventory_changed: 'La disponibilità è cambiata mentre completavi l’ordine. Riprova.',
  invalid_ambassador_code: 'Il codice ambasciatore non è valido o non è più attivo. Controllalo oppure prosegui senza.',
  own_ambassador_code: 'Non puoi usare il tuo stesso codice ambasciatore: condividilo con chi vuoi invitare.',
  order_creation_failed: 'Non è stato possibile creare l’ordine. Riprova tra poco.',
  stripe_not_configured: 'Il pagamento online non è ancora attivo. Il tuo ordine è registrato: ti contatteremo per completarlo.',
  order_not_payable: 'Questo ordine non è più pagabile (già pagato, annullato o scaduto).',
  reservation_expired: 'Sono passati più di 30 minuti: gli alberi sono stati rilasciati. Crea un nuovo ordine.',
  stripe_checkout_failed: 'Il servizio di pagamento non ha risposto. Riprova.',
  checkout_failed: 'Il servizio di pagamento non ha risposto. Riprova.',
  order_not_found: 'Ordine non trovato.',
  order_not_cancellable: 'L’ordine non può più essere annullato.',
  catalog_unavailable: 'Catalogo momentaneamente non disponibile.',
  personalization_locked: 'La personalizzazione di questo albero è già stata confermata.',
  personalization_expired: 'Il tempo per personalizzare questo albero è scaduto.',
  text_too_long: 'Nome e dedica: massimo 60 + 140 caratteri, 140 in tutto.',
  account_not_linked: 'Il tuo account non è ancora collegato alle tue adozioni.',
  'Customer account not linked': 'Il tuo account non è ancora collegato alle tue adozioni.',
}
export const errText = e => ERRORS[e?.code] || ERRORS[e?.message] || e?.message || 'Errore imprevisto'
