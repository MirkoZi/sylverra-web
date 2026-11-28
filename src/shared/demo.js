// Backend fittizio per ?demo=1 (sito e app). Forme di risposta ricavate dai sorgenti delle Edge Functions.
import { ApiError, store } from './api.js'
import { planOf, cancellationEffective } from './order.js'

const wait = (ms = 250) => new Promise(r => setTimeout(r, ms))
const iso = (d = 0) => new Date(Date.now() + d * 86400000).toISOString()
const PLOT = { id: 'p1', name: 'First Sylverra Land Plot', city: 'Ferrara', country: 'IT', latitude: 44.780351, longitude: 11.586586 }
const catalog = {
  plots: [{ ...PLOT, photo_url: null, headline: 'Il lotto pilota', description: 'Area pilota in Emilia-Romagna, primo lotto Sylverra. Dati dimostrativi.', biodiversity_note: 'Specie autoctone di pianura padana (demo).', gallery_urls: [], available_trees: 34,
    species: [
      { id: 's1', code: 'POP-ALB', common_name: 'Pioppo bianco', botanical_name: 'Populus alba', annual_price: 25, currency: 'EUR', min_years: 3, billing_years: 1, min_commitment_years: 3, description: 'Crescita rapida, ama i suoli freschi.' },
      { id: 's2', code: 'QUE-ROB', common_name: 'Farnia', botanical_name: 'Quercus robur', annual_price: 29, currency: 'EUR', min_years: 10, billing_years: 10, min_commitment_years: 10, description: 'La quercia della pianura, longeva.' },
      { id: 's3', code: 'ACE-CAM', common_name: 'Acero campestre', botanical_name: 'Acer campestre', annual_price: 27, currency: 'EUR', min_years: 5, billing_years: 5, min_commitment_years: 5, description: 'Siepi e filari, ottimo per la fauna.' },
    ] }],
  generated_at: iso(),
}
const orders = store.get('demoOrders', {})
const subs = store.get('demoSubs', [
  { id: 'sub-1', order_code: 'SYL-7F3A21BC', species_name: 'Pioppo bianco', botanical_name: 'Populus alba', quantity: 2, annual_price: 25, billing_years: 1, renewal_amount: 50, currency: 'EUR', current_period_start: iso(-85), current_period_end: iso(280), commitment_end: iso(1010), status: 'active' },
])
const save = () => store.set('demoOrders', orders)
const portal = () => ({
  version: 4, account: { id: 'acc1', status: 'active' },
  adopter: { id: 'a1', type: 'private', name: 'Mario Rossi', first_name: 'Mario', last_name: 'Rossi', email: 'mario.rossi@example.com', city: 'Ferrara' },
  adoptions: [
    { id: 'ad1', adoption_group_code: 'ADG-1001', status: 'active', start_date: iso(-85).slice(0, 10), end_date: iso(1010).slice(0, 10), annual_price: 25, public_display_mode: store.get('demoVis_ad1', {}).mode || 'name', public_display_name: store.get('demoVis_ad1', {}).name || null, tree_name: store.get('demoName_ad1', 'Il mio primo Pioppo'), dedication: store.get('demoDed_ad1', 'Che cresca insieme alle cose belle.'), tree_id: 't0',
      trees: { id: 't0', tree_code: 'SYL-10100', common_name: 'Pioppo bianco', botanical_name: 'Populus alba', status: 'adopted', latitude: 44.780351, longitude: 11.586586, planted_at: iso(-200).slice(0, 10), land_plots: PLOT, tree_positions: { position_code: 'FE01-R1-C1' } },
      media: [{ media_type: 'planting_photo', photo_url: null, captured_at: iso(-200), notes: 'Messa a dimora (demo)' }] },
    { id: 'ad2', adoption_group_code: 'ADG-1001', status: 'active', start_date: iso(-85).slice(0, 10), end_date: iso(1010).slice(0, 10), annual_price: 25, public_display_mode: store.get('demoVis_ad2', {}).mode || 'name', public_display_name: store.get('demoVis_ad2', {}).name || null, tree_name: store.get('demoName_ad2', null), dedication: store.get('demoDed_ad2', null), tree_id: 't1',
      trees: { id: 't1', tree_code: 'SYL-10101', common_name: 'Farnia', botanical_name: 'Quercus robur', status: 'adopted', latitude: 44.78041, longitude: 11.586586, land_plots: PLOT, tree_positions: { position_code: 'FE01-R1-C2' } }, media: [] },
    // un secondo ordine di 3 aceri: ogni albero ha la sua dedica
    ...[2, 3, 4].map(i => ({ id: 'ad' + (i + 1), adoption_group_code: 'ADG-1007', status: 'active', start_date: iso(-1).slice(0, 10), end_date: iso(1825).slice(0, 10), annual_price: 27, public_display_mode: store.get('demoVis_ad' + (i + 1), {}).mode || 'name', public_display_name: store.get('demoVis_ad' + (i + 1), {}).name || null, tree_name: store.get('demoName_ad' + (i + 1), null), dedication: store.get('demoDed_ad' + (i + 1), null), tree_id: 't' + i,
      trees: { id: 't' + i, tree_code: 'SYL-1010' + i, common_name: 'Acero campestre', botanical_name: 'Acer campestre', status: 'adopted', latitude: 44.78035 + i * 0.00006, longitude: 11.58665, land_plots: PLOT, tree_positions: { position_code: 'FE01-R1-C' + (i + 1) } }, media: [] })),
  ].map(a => ({ ...a, personalization_deadline: a.id === 'ad1' ? null : iso(6), personalization_locked_at: null })),
  payments: [
    { payment_code: 'PAY-0001', amount: 50, currency: 'EUR', status: 'paid', due_date: iso(-85).slice(0, 10), paid_at: iso(-84), billing_year: 1 },
    { payment_code: 'PAY-0005', amount: 50, currency: 'EUR', status: 'pending', due_date: iso(280).slice(0, 10), billing_year: 2 },
  ],
  certificates: [],
  summary: { active_trees: 5, total_payments: 2, paid_amount: 50, outstanding_amount: 50, certificates: 0 },
  ambassador: { code: 'ROSSI-7K2', status: 'active', discount_pct: 5, commission_pct: 5, invited_paid: 2, commission_due: 6.41, commission_paid: 3.75 },
})

export async function demoFn(name, { body, query } = {}) {
  await wait()
  switch (name) {
    case 'commerce-catalog': return structuredClone(catalog)
    case 'ambassador-check': { const c = String(query?.code || '').toUpperCase(); return /^[A-Z0-9-]{4,24}$/.test(c) && c !== 'ROSSI-7K2' ? { valid: true, code: c, discount_pct: 5, invited_by: 'Giulia' } : { valid: false } }
    case 'public-adopters': {
      const H = 3600000, all = [
        ['Famiglia Rossi', 3, 'Pioppo', 2], ['Verdi Industrie S.r.l.', 10, 'Acero campestre', 20, true], ['Un custode Sylverra', 1, 'Farnia', 30, false, true],
        ['Giulia B.', 1, 'Pioppo', 60], ['Gli amici del Po', 5, 'Acero campestre', 76], ['Marco83', 2, 'Pioppo', 24 * 9], ['Studio Bianchi', 4, 'Farnia', 24 * 40, true], ['Un custode Sylverra', 1, 'Pioppo', 24 * 200, false, true],
      ].map(([name, trees, sp, h, company, anonymous]) => ({ name, trees, species: [{ name: sp, n: trees }], company: !!company, anonymous: !!anonymous, plot: 'First Sylverra Land Plot', city: 'Ferrara', at: new Date(Date.now() - h * H).toISOString() }))
      const lim = { day: 24, week: 24 * 7, month: 24 * 31, year: 24 * 365 }[query?.period] || Infinity
      const items = all.filter(x => Date.now() - new Date(x.at).getTime() <= lim * H)
      return { period: query?.period || 'month', adopters: items.length, trees: items.reduce((t, x) => t + x.trees, 0), items }
    }
    case 'public-site-data': return { version: 3, impact: { trees_total: 48, trees_available: 34, trees_adopted: 14, hectares: 2.42, tree_capacity: 655 }, plots: [{ ...PLOT, area_sqm: 9200, tree_capacity: 255, tree_count: 36, trees_available: 22, trees_adopted: 14 }], trees: [], certificates: [], health: { data_status: 'healthy' } }
    case 'public-lead': if (!body?.name || !body?.email) throw new ApiError('Name and valid email are required', 400); return { ok: true, reference: 'LEAD-DEMO-' + Math.floor(Math.random() * 900 + 100) }
    case 'public-certificate-verify': {
      const code = String(query?.code || '').toUpperCase()
      if (code === 'ESG-2026-0001') return { valid: true, certificate: { certificate_code: code, holder_name: 'Verdi Industrie S.r.l. (demo)', trees_count: 10, valid_from: iso(-60).slice(0, 10), valid_until: iso(305).slice(0, 10), status: 'issued' } }
      throw new ApiError('not_found', 404, 'not_found')
    }
    case 'commerce-order': {
      if (!body.plot_id || !body.species_id || body.quantity < 1 || body.quantity > 50) throw new ApiError('invalid_selection', 400, 'invalid_selection')
      if (!body.email || !body.terms_accepted || !body.privacy_accepted) throw new ApiError('customer_data_required', 400, 'customer_data_required')
      const sp = catalog.plots[0].species.find(s => s.id === body.species_id)
      const years = planOf(sp).billingYears, token = 'demo-' + Math.random().toString(36).slice(2, 10)
      const o = { token, order_code: 'SYL-' + token.slice(5, 13).toUpperCase(), status: 'pending_payment', plot: PLOT, species: { id: sp.id, name: sp.common_name }, quantity: body.quantity, years, annual_unit_price: sp.annual_price, annual_total: sp.annual_price * body.quantity, total: sp.annual_price * body.quantity * years, currency: 'EUR', hold_expires_at: iso(30 / 1440) }
      orders[token] = o; save(); return o
    }
    case 'commerce-stripe-checkout': {
      const o = orders[body.token]; if (!o || o.status !== 'pending_payment') throw new ApiError('order_not_payable', 409, 'order_not_payable')
      // In demo simuliamo il ritorno da Stripe con pagamento riuscito.
      o.status = 'paid'; o.paid_at = iso()
      const sp = catalog.plots[0].species.find(x => x.id === o.species.id), pl = planOf(sp), addY = y => { const d = new Date(); d.setFullYear(d.getFullYear() + y); return d.toISOString() }
      subs.unshift({ id: 'sub-' + o.token, order_code: o.order_code, species_name: sp.common_name, botanical_name: sp.botanical_name, quantity: o.quantity, annual_price: sp.annual_price, billing_years: pl.billingYears, renewal_amount: o.total, currency: 'EUR', current_period_start: iso(), current_period_end: addY(pl.billingYears), commitment_end: addY(pl.minYears), status: 'active' })
      store.set('demoSubs', subs); save()
      return { checkout_url: `${location.pathname}?demo=1&checkout=success&token=${encodeURIComponent(body.token)}`, checkout_id: 'cs_demo' }
    }
    case 'commerce-order-status': {
      const o = orders[query.token]; if (!o) throw new ApiError('order_not_found', 404, 'order_not_found')
      return { order: { order_code: o.order_code, status: o.status, currency: 'EUR', total: o.total, paid_at: o.paid_at, personalization_deadline: o.paid_at ? new Date(new Date(o.paid_at).getTime() + 86400000).toISOString() : null, checkout_expires_at: o.hold_expires_at, plot: PLOT, items: [{ species_name: o.species.name, quantity: o.quantity, annual_unit_price: o.annual_unit_price, years: o.years }] }, inventory: [] }
    }
    case 'commerce-cancel': { const o = orders[body.token]; if (!o) throw new ApiError('order_not_found', 404, 'order_not_found'); o.status = 'cancelled'; save(); return { ok: true, status: 'cancelled' } }
    case 'customer-portal-data': return portal()
    case 'customer-commerce': {
      if (body?.action === 'set_public_display') {
        if (!['name', 'anonymous', 'custom'].includes(body.mode)) throw new ApiError('invalid_display', 400, 'invalid_display')
        store.set('demoVis_' + body.adoption_id, { mode: body.mode, name: body.name || null }); return { ok: true }
      }
      if (body?.action === 'cancel_renewal' || body?.action === 'resume_renewal') {
        const x = subs.find(y => y.id === body.subscription_id); if (!x) throw new ApiError('subscription_not_found', 404, 'subscription_not_found')
        if (body.action === 'cancel_renewal') { x.status = 'cancel_scheduled'; x.cancel_effective_at = cancellationEffective(x).toISOString() } else { x.status = 'active'; delete x.cancel_effective_at }
        store.set('demoSubs', subs); return { ok: true, subscription: x }
      }
      if (body?.action === 'personalize_many') {
        const results = (body.items || []).map(it => {
          const n = (it.tree_name || '').trim(), d = (it.dedication || '').trim()
          if (n.length > 60 || d.length > 140 || n.length + d.length > 140) return { adoption_id: it.adoption_id, error: 'text_too_long' }
          store.set('demoName_' + it.adoption_id, n || null); store.set('demoDed_' + it.adoption_id, d || null); return { adoption_id: it.adoption_id, ok: true }
        })
        const saved = results.filter(r => r.ok).length; return { ok: saved === results.length, saved, failed: results.length - saved, results }
      }
      if (body?.action === 'personalize') {
        if ((body.tree_name || '').length > 60 || (body.dedication || '').length > 140 || (body.tree_name || '').length + (body.dedication || '').length > 140) throw new ApiError('text_too_long', 400, 'text_too_long')
        store.set('demoName_' + body.adoption_id, body.tree_name || null); store.set('demoDed_' + body.adoption_id, body.dedication || null); return { ok: true }
      }
      return { orders: Object.values(orders).map(o => ({ order_code: o.order_code, status: o.status, total: o.total, currency: 'EUR', created_at: iso(), land_plots: PLOT, commerce_order_items: [{ species_name: o.species.name, quantity: o.quantity, years: o.years }] })), adoptions: [], subscriptions: subs }
    }
    default: throw new ApiError(`${name} non simulata in demo`, 501)
  }
}
