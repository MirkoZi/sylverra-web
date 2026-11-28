// Schede botaniche delle specie Sylverra: foto (Wikimedia Commons) e caratteristiche.
// Valori indicativi da letteratura botanica per esemplari adulti in condizioni favorevoli:
// non descrivono gli alberi del lotto, che sono giovani.
import pioppoHd from '../img/specie/pioppo-hd.webp'
import pioppoTh from '../img/specie/pioppo-th.webp'
import farniaHd from '../img/specie/farnia-hd.webp'
import farniaTh from '../img/specie/farnia-th.webp'
import aceroHd from '../img/specie/acero-hd.webp'
import aceroTh from '../img/specie/acero-th.webp'

export const SPECIES = {
  pioppo: {
    name: 'Pioppo bianco', latin: 'Populus alba',
    hd: pioppoHd, th: pioppoTh,
    credit: { author: 'Albarubescens', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/', source: 'https://commons.wikimedia.org/wiki/File:I_pioppi_bianchi_di_Villa_Ada.jpg', caption: 'Pioppi bianchi a Villa Ada, Roma' },
    tagline: 'Il pioppo argentato dei fiumi e delle pianure.',
    facts: [
      ['Altezza', '20–30 m'],
      ['Chioma Ø', '10–15 m'],
      ['Tronco Ø', 'fino a 1,5 m'],
      ['Crescita', 'molto rapida'],
      ['Longevità', '100–150 anni'],
      ['Ombra', 'media, luminosa'],
    ],
    text: 'Albero autoctono delle rive dei fiumi e delle pianure alluvionali, di casa nella Pianura Padana. Le foglie sono verde scuro sopra e bianco-argentate sotto: con il vento la chioma sembra luccicare. Ama i suoli freschi e umidi e tollera anche terreni un po’ salini.',
    nature: 'Con le radici consolida le sponde; la chioma ampia offre riparo a uccelli e insetti. Cresce in fretta: in pochi anni diventa un albero vero.',
  },
  farnia: {
    name: 'Farnia', latin: 'Quercus robur',
    hd: farniaHd, th: farniaTh,
    credit: { author: 'Michiel Hendryckx', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/', source: 'https://commons.wikimedia.org/wiki/File:Fromer%C3%A9ville-les-Vallons_756.jpg', caption: 'Farnia solitaria, Fromeréville-les-Vallons (Francia)' },
    tagline: 'La grande quercia della pianura, costruita per i secoli.',
    facts: [
      ['Altezza', '25–35 m'],
      ['Chioma Ø', '15–25 m'],
      ['Tronco Ø', 'oltre 2 m'],
      ['Crescita', 'lenta'],
      ['Longevità', '500–1000 anni'],
      ['Ombra', 'densa, fresca'],
    ],
    text: 'È l’albero simbolo degli antichi boschi della Pianura Padana. Foglie lobate e ghiande portate da un lungo peduncolo (per questo è detta anche quercia peduncolata). Preferisce suoli profondi e freschi e diventa un patriarca del paesaggio.',
    nature: 'È tra gli alberi europei che ospitano più specie di insetti; le ghiande nutrono ghiandaie, scoiattoli e molti altri animali. Un’adozione per le generazioni future.',
  },
  acero: {
    name: 'Acero campestre', latin: 'Acer campestre',
    hd: aceroHd, th: aceroTh,
    credit: { author: 'AnRo0002', license: 'CC0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', source: 'https://commons.wikimedia.org/wiki/File:20131018Acer_campestre_Hockenheim.jpg', caption: 'Acero campestre in autunno, Hockenheim (Germania)' },
    tagline: 'L’acero delle siepi e dei filari, oro in autunno.',
    facts: [
      ['Altezza', '8–15 m'],
      ['Chioma Ø', '6–10 m'],
      ['Tronco Ø', '30–60 cm'],
      ['Crescita', 'media'],
      ['Longevità', '150–200 anni'],
      ['Ombra', 'densa'],
    ],
    text: 'Piccolo acero autoctono, robusto e adattabile: sopporta siccità, potature e terreni poveri. Le foglie a 3–5 lobi in autunno diventano giallo oro. Nella campagna emiliana sosteneva tradizionalmente i filari di vite.',
    nature: 'I fiori sono una risorsa preziosa per le api; nelle siepi offre rifugio e nido a molti uccelli.',
  },
}

/** Associa una specie del catalogo alla sua scheda (per nome botanico, nome comune o codice). */
export function speciesInfo(s) {
  const t = `${s?.botanical_name || ''} ${s?.common_name || ''} ${s?.code || s?.species_code || ''}`.toLowerCase()
  if (/quercus robur|farnia/.test(t)) return SPECIES.farnia
  if (/acer campestre|acero campestre|ace-cam/.test(t)) return SPECIES.acero
  if (/populus|pioppo|pop-/.test(t)) return SPECIES.pioppo
  return null
}
