import test from 'node:test'
import assert from 'node:assert/strict'
import { clampQty, clampYears, quote, validateCustomer, personalizationError, MAX_QTY } from '../src/shared/order.js'

test('quantità allineata al backend (1–50)', () => {
  assert.equal(clampQty(0), 1); assert.equal(clampQty(51), MAX_QTY); assert.equal(clampQty(5000), 50); assert.equal(clampQty('7.9'), 7); assert.equal(clampQty('abc'), 1)
})
test('anni tra minimo catalogo e 20', () => {
  assert.equal(clampYears(1, 3), 3); assert.equal(clampYears(25, 3), 20); assert.equal(clampYears(5, 3), 5); assert.equal(clampYears(undefined, 4), 4)
})
test('totale come commerce-order: prezzo × qty × anni', () => {
  const q = quote({ annual_price: 25, min_years: 3 }, 10, 3)
  assert.deepEqual([q.annual, q.total], [250, 750])
  assert.equal(quote({ annual_price: 25, min_years: 3 }, 100, 1).total, 25 * 50 * 3)
})
test('validazione cliente', () => {
  const base = { email: 'a@b.it', first_name: 'A', last_name: 'B', terms_accepted: true, privacy_accepted: true }
  assert.deepEqual(validateCustomer(base), [])
  assert.ok(validateCustomer({ ...base, email: 'x' }).length)
  assert.ok(validateCustomer({ ...base, terms_accepted: false }).length)
  assert.ok(validateCustomer({ ...base, billing_type: 'company' }).length >= 2)
  assert.deepEqual(validateCustomer({ ...base, billing_type: 'company', company_name: 'X srl', vat_number: 'IT 01234567890' }), [])
})
test('limiti personalizzazione (60 + 140, max 140 in tutto)', () => {
  assert.equal(personalizationError('Pino', 'Ciao'), null)
  assert.ok(personalizationError('x'.repeat(61), ''))
  assert.ok(personalizationError('x'.repeat(60), 'y'.repeat(81)))
})

import { planOf, planQuote, planLabel, cancellationEffective } from '../src/shared/order.js'
test('piani: pioppo annuale min 3, acero 5 anni, farnia 10 anni', () => {
  const pop = { common_name: 'Pioppo', botanical_name: 'Populus spp.', annual_price: 25 }
  const ace = { common_name: 'Acero campestre', botanical_name: 'Acer campestre', annual_price: 27 }
  const far = { common_name: 'Farnia', botanical_name: 'Quercus robur', annual_price: 29 }
  assert.deepEqual([planOf(pop).billingYears, planOf(pop).minYears], [1, 3])
  assert.equal(planQuote(pop, 1).chargeNow, 25)
  assert.equal(planQuote(ace, 1).chargeNow, 135)
  assert.equal(planQuote(far, 1).chargeNow, 290)
  assert.equal(planQuote(far, 3).chargeNow, 870)
  const q = planQuote(ace, 1, new Date('2026-11-11'))
  assert.equal(q.nextRenewal.getFullYear(), 2031)
  assert.ok(planLabel(pop).includes('minimo 3'))
  assert.ok(planLabel(far, v => v + '€').includes('290€'))
})
test('disdetta: rispetta impegno minimo e periodo pagato', () => {
  // pioppo al 1° anno: disdetta vale a fine impegno (3 anni)
  assert.equal(cancellationEffective({ current_period_end: '2027-11-11', commitment_end: '2029-11-11' }, new Date('2027-01-01')).toISOString().slice(0, 10), '2029-11-11')
  // pioppo al 5° anno: vale a fine anno in corso
  assert.equal(cancellationEffective({ current_period_end: '2031-11-11', commitment_end: '2029-11-11' }, new Date('2031-03-01')).toISOString().slice(0, 10), '2031-11-11')
  // farnia: vale a fine decennio
  assert.equal(cancellationEffective({ current_period_end: '2036-11-11', commitment_end: '2036-11-11' }, new Date('2030-01-01')).toISOString().slice(0, 10), '2036-11-11')
})
