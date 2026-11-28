// Regole d'ordine allineate a commerce-order (backend): quantità 1–50, anni tra min_years del catalogo e 20.
export const MAX_QTY = 50
export const MAX_YEARS = 20

export const clampQty = q => Math.max(1, Math.min(MAX_QTY, Math.trunc(Number(q) || 1)))
export const clampYears = (y, min = 3) => Math.max(Number(min) || 3, Math.min(MAX_YEARS, Math.trunc(Number(y) || min)))

export function quote(species, qty, years) {
  const price = Number(species?.annual_price || 0)
  const q = clampQty(qty), y = clampYears(years, species?.min_years)
  return { qty: q, years: y, price, annual: price * q, total: price * q * y }
}

/** Valida i dati cliente come il backend; restituisce l'elenco degli errori (vuoto = ok). */
export function validateCustomer(c = {}) {
  const e = []
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c.email || '').trim())) e.push('Email non valida')
  if (!String(c.first_name || '').trim()) e.push('Nome obbligatorio')
  if (!String(c.last_name || '').trim()) e.push('Cognome obbligatorio')
  if (c.billing_type === 'company') {
    if (!String(c.company_name || '').trim()) e.push('Ragione sociale obbligatoria')
    if (!/^[A-Z]{0,2}\d{11}$/.test(String(c.vat_number || '').replace(/\s/g, '').toUpperCase())) e.push('P.IVA non valida (11 cifre)')
  }
  if (!c.terms_accepted) e.push('Accetta i termini del servizio')
  if (!c.privacy_accepted) e.push('Accetta l’informativa privacy')
  return e
}

export function personalizationError(name = '', dedication = '') {
  const n = name.trim(), d = dedication.trim()
  if (n.length > 60) return 'Il nome può avere al massimo 60 caratteri'
  if (d.length > 140) return 'La dedica può avere al massimo 140 caratteri'
  if (n.length + d.length > 140) return 'Nome e dedica insieme: massimo 140 caratteri'
  return null
}

/** Stato di un ordine in parole semplici. */
export const ORDER_STATUS = {
  draft: 'In preparazione', pending_payment: 'In attesa di pagamento', paid: 'Pagato', completed: 'Completato', fulfilled: 'Completato',
  cancelled: 'Annullato', expired: 'Scaduto', payment_failed: 'Pagamento non riuscito', refunded: 'Rimborsato',
}
export const isPaid = s => ['paid', 'completed', 'fulfilled'].includes(s)

// ---------------------------------------------------------------- piani di adozione (11/2026)
// Regole commerciali decise da Sylverra. Il catalogo può sovrascriverle con billing_years / min_commitment_years.
//  Pioppo:  25 €/anno, addebito annuale, impegno minimo 3 anni, poi rinnovo annuale.
//  Acero:   27 €/anno, 135 € anticipati ogni 5 anni, rinnovo di 5 anni in 5 anni.
//  Farnia:  29 €/anno, 290 € anticipati ogni 10 anni, rinnovo di 10 anni in 10 anni.
export const PLAN_RULES = [
  { match: /quercus robur|farnia/i, billingYears: 10, minYears: 10 },
  { match: /acer campestre|acero/i, billingYears: 5, minYears: 5 },
  { match: /populus|pioppo/i, billingYears: 1, minYears: 3 },
]

export function planOf(species = {}) {
  const t = `${species.botanical_name || ''} ${species.common_name || ''}`
  const rule = PLAN_RULES.find(r => r.match.test(t)) || { billingYears: 1, minYears: Number(species.min_years) || 3 }
  const billingYears = Number(species.billing_years) || rule.billingYears
  const minYears = Number(species.min_commitment_years) || rule.minYears
  return { billingYears, minYears, renewYears: billingYears, annualPrice: Number(species.annual_price || 0) }
}

const addYears = (d, y) => { const x = new Date(d); x.setFullYear(x.getFullYear() + y); return x }

/** Preventivo di un'adozione con il suo piano: quanto si paga oggi, quando e quanto si rinnova. */
export function planQuote(species, qty, start = new Date()) {
  const p = planOf(species), q = clampQty(qty)
  const chargeNow = p.annualPrice * q * p.billingYears
  return {
    ...p, qty: q, price: p.annualPrice,
    annual: p.annualPrice * q,
    chargeNow, renewalAmount: chargeNow,
    nextRenewal: addYears(start, p.billingYears),
    commitmentEnd: addYears(start, p.minYears),
    years: p.billingYears, total: chargeNow,
  }
}

/** Testo breve del piano, es. "Addebito annuale · impegno minimo 3 anni" o "135 € ogni 5 anni". */
export function planLabel(species, money = v => v + ' €') {
  const p = planOf(species)
  return p.billingYears === 1
    ? `Addebito annuale · impegno minimo ${p.minYears} anni`
    : `${money(p.annualPrice * p.billingYears)} anticipati ogni ${p.billingYears} anni`
}

/**
 * Data da cui ha effetto una disdetta chiesta oggi: fine del periodo pagato in corso,
 * ma mai prima della fine dell'impegno minimo.
 */
export function cancellationEffective(sub, today = new Date()) {
  const end = new Date(sub.current_period_end), commit = new Date(sub.commitment_end || sub.current_period_end)
  return end >= commit || today >= commit ? end : commit
}
