// Pagine di approfondimento: stile, "Scarica in PDF" (stampa del browser) e simulatore del dossier clima.
import './site.css'
import './page.css'

document.querySelectorAll('[data-print]').forEach(b => b.addEventListener('click', () => window.print()))

const $ = s => document.querySelector(s)
const STEPS = [1e6, 1e7, 1e8, 1e9, 1e10, 1e11]
const NAMES = ['1 milione', '10 milioni', '100 milioni', '1 miliardo', '10 miliardi', '100 miliardi']
const FOSSIL_T = 38.1e9 // t CO2 da combustibili fossili, 2025 (Global Carbon Budget 2025)
const fmt = (v, d = 0) => v.toLocaleString('it-IT', { maximumFractionDigits: d })
function tons(t) {
  if (t >= 1e9) return `${fmt(t / 1e9, 2)} miliardi di t`
  if (t >= 1e6) return `${fmt(t / 1e6, t >= 1e8 ? 0 : 1)} milioni di t`
  return `${fmt(t)} t`
}
function area(ha) {
  const km2 = ha / 100
  return km2 >= 1e4 ? `${fmt(km2 / 1e6 >= 1 ? km2 / 1e6 : km2, km2 / 1e6 >= 1 ? 2 : 0)} ${km2 / 1e6 >= 1 ? 'milioni di km²' : 'km²'}` : `${fmt(ha)} ettari`
}
function scen() {
  const n = STEPS[Number($('#scTrees').value)], kg = Number($('#scKg').value)
  const t = n * kg / 1000, pct = t / FOSSIL_T * 100, ha = n / 1000
  $('#scTreesV').textContent = NAMES[Number($('#scTrees').value)]; $('#scKgV').textContent = `${kg} kg`
  $('#scT').textContent = tons(t)
  $('#scP').textContent = pct < 0.01 ? `${fmt(pct * 1000, 1)} millesimi di %` : `${fmt(pct, pct < 1 ? 2 : 1)}%`
  $('#scH').textContent = area(ha)
}
if ($('#scTrees')) { $('#scTrees').addEventListener('input', scen); $('#scKg').addEventListener('input', scen); scen() }
