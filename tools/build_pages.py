#!/usr/bin/env python3
"""Genera le pagine di approfondimento del sito: clima.html, lavoro.html, scuole.html.

Uso: python3 tools/build_pages.py   (dalla cartella sylverra-web)
I dati vengono dalle fonti elencate in fondo a ogni pagina: quando si aggiornano, si cambiano qui e si rigenera.
Foto: Wikimedia Commons, con licenza libera e attribuzione (caricate da commons.wikimedia.org).
"""
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
MAIL = "info@sylverra.org"


def commons(file, width=1800):
    return f"https://commons.wikimedia.org/wiki/Special:FilePath/{quote(file.replace(' ', '_'))}?width={width}"


def commons_page(file):
    return f"https://commons.wikimedia.org/wiki/File:{quote(file.replace(' ', '_'))}"


def credit(file, author, lic):
    return f'Foto: <a href="{commons_page(file)}" target="_blank" rel="noopener">{author}</a>, {lic}, Wikimedia Commons'


def page(slug, title, desc, body):
    return f"""<!doctype html>
<html lang="it">
<head>
  <meta charset="utf-8">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title} — Sylverra</title>
  <meta name="description" content="{desc}">
  <meta property="og:title" content="{title} — Sylverra">
  <meta property="og:description" content="{desc}">
  <meta name="theme-color" content="#08110D">
</head>
<body>
  <header class="top">
    <div class="wrap nav">
      <a class="brand" href="/" aria-label="Sylverra, torna alla home"><span class="mark">🌿</span><span><span class="logo">SYLVERRA</span><span class="tag">Natura, resa misurabile</span></span></a>
      <nav class="navlinks" aria-label="Approfondimenti">
        <a href="/clima.html"{' aria-current="page"' if slug == 'clima' else ''}>Dossier clima</a><a href="/lavoro.html"{' aria-current="page"' if slug == 'lavoro' else ''}>Lavoro a Ferrara</a><a href="/scuole.html"{' aria-current="page"' if slug == 'scuole' else ''}>Scuole</a><a href="/#trasparenza">Trasparenza</a><a href="/#ambasciatori">Ambasciatori</a><a href="/#aziende">Aziende</a>
      </nav>
      <div class="navcta"><a class="btn dark small" href="/app/#accedi">Area personale</a><a class="btn green small" href="/app/#adotta">Adotta</a></div>
    </div>
  </header>
  <main>
{body}
  </main>
  <footer>
    <div class="wrap foot">
      <div><b>SYLVERRA</b><br>Natura, resa misurabile.</div>
      <div><a href="/">Home</a> · <a href="/clima.html">Dossier clima</a> · <a href="/lavoro.html">Lavoro a Ferrara</a> · <a href="/scuole.html">Scuole</a> · <a href="/app/">App</a> · <a href="mailto:{MAIL}">{MAIL}</a> · <a href="/termini.html">Termini</a> · <a href="/privacy.html">Privacy</a></div>
      <div class="muted">© Sylverra. Dati con fonte indicata; foto da Wikimedia Commons con licenza libera, autori indicati sotto ogni immagine.</div>
    </div>
  </footer>
  <script type="module" src="/src/page.js"></script>
</body>
</html>
"""


def toolbar(extra=""):
    return f"""<div class="dtoolbar"><button type="button" class="btn green" data-print>Scarica il dossier in PDF</button><a class="btn dark" href="mailto:{MAIL}?subject=Sylverra%20-%20richiesta%20informazioni">Scrivici</a>{extra}</div>"""


def sources(items):
    return '<ol class="sources">' + "".join(f'<li><a href="{u}" target="_blank" rel="noopener">{t}</a></li>' for t, u in items) + "</ol>"


# ------------------------------------------------------------------ grafici (SVG)
def bars(data, *, maxv, unit, line=None, line_label="", color="#6ee7b7", h=260, label_fmt=None):
    w, pad_l, pad_b, pad_t = 640, 50, 40, 20
    bw = (w - pad_l - 20) / len(data)
    y = lambda v: pad_t + (h - pad_t - pad_b) * (1 - v / maxv)
    out = [f'<svg viewBox="0 0 {w} {h}" role="img" aria-label="Grafico a barre">']
    for i in range(5):
        v = maxv * i / 4; yy = y(v)
        out.append(f'<line x1="{pad_l}" x2="{w-10}" y1="{yy:.1f}" y2="{yy:.1f}" stroke="rgba(255,255,255,.08)"/>')
        tick = f"{v:.2f}".rstrip('0').rstrip('.').replace('.', ',')
        out.append(f'<text x="{pad_l-8}" y="{yy+4:.1f}" text-anchor="end" fill="#9fb0a7" font-size="12">{tick}{unit}</text>')
    for i, (lab, v) in enumerate(data):
        x = pad_l + i * bw + bw * .22; bwid = bw * .56
        out.append(f'<rect x="{x:.1f}" y="{y(v):.1f}" width="{bwid:.1f}" height="{(h-pad_b)-y(v):.1f}" rx="8" fill="{color}"/>')
        txt = label_fmt(v) if label_fmt else f"{v}"
        inside = ((h - pad_b) - y(v)) > 46
        out.append(f'<text x="{x+bwid/2:.1f}" y="{(y(v)+26) if inside else (y(v)-8):.1f}" text-anchor="middle" fill="{"#08110D" if inside else "#fff"}" font-size="15" font-weight="800">{txt}</text>')
        out.append(f'<text x="{x+bwid/2:.1f}" y="{h-14}" text-anchor="middle" fill="#c4cec8" font-size="13">{lab}</text>')
    if line is not None:
        yy = y(line)
        out.append(f'<line x1="{pad_l}" x2="{w-10}" y1="{yy:.1f}" y2="{yy:.1f}" stroke="#f5c26b" stroke-width="2" stroke-dasharray="6 5"/>')
        out.append(f'<text x="{pad_l+6}" y="{yy-8:.1f}" text-anchor="start" fill="#f5c26b" font-size="12" font-weight="700">{line_label}</text>')
    out.append("</svg>")
    return "".join(out)


def stack(parts, h=110):
    w = 640; x = 0; out = [f'<svg viewBox="0 0 {w} {h}" role="img" aria-label="Ripartizione">']
    cols = ["#f87171", "#7dd3fc", "#6ee7b7", "#c4cec8"]
    for i, (lab, pct) in enumerate(parts):
        ww = w * pct / 100
        out.append(f'<rect x="{x:.1f}" y="10" width="{ww:.1f}" height="44" fill="{cols[i]}"/>')
        out.append(f'<text x="{x+8:.1f}" y="38" fill="#08110D" font-size="15" font-weight="800">{pct}%</text>')
        out.append(f'<text x="{x+4:.1f}" y="80" fill="#d8e2dc" font-size="13">{lab}</text>')
        x += ww
    out.append("</svg>")
    return "".join(out)


def progress(label, done, target, text, h=96):
    w = 640; p = done / target
    return (f'<svg viewBox="0 0 {w} {h}" role="img" aria-label="{label}"><rect x="0" y="16" width="{w}" height="30" rx="15" fill="rgba(255,255,255,.08)"/>'
            f'<rect x="0" y="16" width="{max(6, w*p):.1f}" height="30" rx="15" fill="#6ee7b7"/>'
            f'<text x="0" y="74" fill="#d8e2dc" font-size="14">{label}: <tspan font-weight="800" fill="#fff">{text}</tspan> ({f"{p*100:.1f}".replace(".", ",")}%)</text></svg>')


# ------------------------------------------------------------------ CLIMA
def clima():
    S = [
        ("Copernicus C3S – 2025 terzo anno più caldo (gennaio 2026)", "https://climate.copernicus.eu/copernicus-2025-was-third-hottest-year-record"),
        ("Global Carbon Budget 2025 – emissioni fossili record (Carbon Brief)", "https://www.carbonbrief.org/analysis-fossil-fuel-co2-emissions-to-set-new-record-in-2025-as-land-sink-recovers/"),
        ("Global Carbon Project – Global Carbon Budget 2025", "https://globalcarbonbudget.org/fossil-fuel-co2-emissions-hit-record-high-in-2025/"),
        ("Commissione europea – Nature Restoration Law in vigore (agosto 2024)", "https://environment.ec.europa.eu/news/degraded-ecosystems-be-restored-across-europe-nature-restoration-law-enters-force-2024-08-15_en"),
        ("Commissione europea – impegno 3 miliardi di alberi", "https://environment.ec.europa.eu/3-billion-trees_it"),
        ("Euronews – i piani di piantumazione UE e UK alla prova dei fatti (gennaio 2026)", "https://www.euronews.com/2026/01/14/uk-and-eu-tree-planting-pledges-face-reality-check-as-scientists-warn-the-climate-window-i"),
        ("WRI – esito della COP30 su foreste e finanza (novembre 2025)", "https://www.wri.org/news/statement-cop30-delivers-forests-and-finance-underdelivers-fossil-fuels"),
        ("Mongabay – il fondo TFFF alla COP30 (novembre 2025)", "https://news.mongabay.com/2025/11/brazils-forest-fund-faces-a-slow-takeoff-at-cop30-despite-initial-support/"),
        ("Mo et al., Nature 2023 – potenziale di carbonio delle foreste (ScienceDaily)", "https://www.sciencedaily.com/releases/2023/11/231113111644.htm"),
        ("Decennio ONU per il ripristino degli ecosistemi 2021–2030", "https://www.decadeonrestoration.org/"),
    ]
    temp = bars([("2023", 1.48), ("2024", 1.60), ("2025", 1.47)], maxv=2.0, unit="°", line=1.5, line_label="soglia di Parigi +1,5 °C", label_fmt=lambda v: f"+{v:.2f} °C".replace(".", ","))
    tfff = bars([("Obiettivo capitale pubblico", 25), ("Raccolto alla COP30", 6.7)], maxv=26, unit="", color="#7dd3fc", label_fmt=lambda v: f"{v:g} mld $".replace(".", ","))
    body = f"""
    <section class="dhero ph" style="background-image:url('{commons("Mura di Ferrara 01.jpg")}')">
      <div class="wrap">
        <p class="crumbs"><a href="/">Sylverra</a> / Dossier clima · aggiornato a novembre 2026</p>
        <div class="eyebrow">Dossier clima</div>
        <h1>Il clima corre. <span>Gli alberi servono ora, non dopo.</span></h1>
        <p class="lead">Dove siamo, cosa stanno facendo l’Europa e il mondo, e quanto potrebbe davvero contare piantare milioni, o perfino miliardi, di alberi. Con i numeri, le fonti e anche i limiti.</p>
        {toolbar()}
      </div>
      <span class="credit">{credit("Mura di Ferrara 01.jpg", "Nicola Quirico", "CC BY-SA 4.0")}</span>
    </section>

    <section class="wrap">
      <div class="kfacts">
        <div><b>+1,47 °C</b><span>temperatura media globale del 2025 rispetto all’epoca preindustriale: terzo anno più caldo di sempre</span><small>Copernicus, gen. 2026</small></div>
        <div><b>&gt; 1,5 °C</b><span>la media 2023–2025: per la prima volta tre anni di fila oltre la soglia dell’Accordo di Parigi</span><small>Copernicus, gen. 2026</small></div>
        <div><b>38,1 mld t</b><span>CO₂ da combustibili fossili emessa nel 2025: nuovo record (+1,1%)</span><small>Global Carbon Budget 2025</small></div>
        <div><b>≈ 4 anni</b><span>tanto dura, alle emissioni attuali, il “budget” di CO₂ rimasto per restare sotto +1,5 °C</span><small>Global Carbon Budget 2025</small></div>
      </div>
    </section>

    <section class="dsec" id="dove-siamo">
      <div class="wrap dgrid">
        <div class="prose">
          <div class="eyebrow">1 · Dove siamo</div>
          <h2>Tre anni oltre la linea rossa.</h2>
          <p>Il 2024 è stato l’anno più caldo mai misurato, con <b>+1,60 °C</b> sul periodo 1850–1900. Il 2025 si è fermato poco sotto, a <b>+1,47 °C</b>, appena 0,01 °C meno del 2023. Messi insieme, i tre anni 2023–2025 hanno superato per la prima volta in media la soglia di <b>+1,5 °C</b> fissata a Parigi. Il riscaldamento di fondo, al netto delle oscillazioni, è oggi stimato intorno a <b>+1,4 °C</b>.</p>
          <p>L’Europa si scalda più in fretta della media mondiale: nel 2025 la temperatura media europea è stata di <b>10,41 °C</b>, <b>+1,17 °C</b> rispetto alla media 1991–2020.</p>
        </div>
        <figure class="figure">{temp}<figcaption>Temperatura media globale rispetto al periodo preindustriale (1850–1900). Dati ERA5, Copernicus Climate Change Service.</figcaption></figure>
      </div>
    </section>

    <section class="dsec" id="co2">
      <div class="wrap dgrid">
        <div class="prose">
          <div class="eyebrow">2 · La CO₂</div>
          <h2>Dove finisce la CO₂ che emettiamo.</h2>
          <p>Nel 2025 l’umanità ha emesso <b>38,1 miliardi di tonnellate</b> di CO₂ bruciando combustibili fossili, e in tutto <b>42,2 miliardi</b> contando deforestazione e uso del suolo. Circa metà resta nell’atmosfera e scalda il pianeta. Il resto lo assorbono gli oceani e la vegetazione terrestre, cioè foreste, suoli, praterie.</p>
          <p>Questo è il punto: <b>la natura sta già facendo un lavoro enorme</b>, assorbendo ogni anno circa 8,7 miliardi di tonnellate di CO₂ sulla terraferma. Proteggerla e rafforzarla è una delle poche leve che abbiamo, insieme al taglio delle emissioni.</p>
        </div>
        <figure class="figure">{stack([("Atmosfera", 49), ("Oceani", 29), ("Terre emerse e foreste", 21)])}<figcaption>Destino delle emissioni di CO₂ di origine umana, media 2015–2024 (Global Carbon Budget 2025). La quota restante è lo scarto statistico del bilancio.</figcaption></figure>
      </div>
    </section>

    <section class="dsec" id="europa">
      <div class="wrap">
        <div class="eyebrow">3 · Cosa fa l’Europa</div>
        <h2>Leggi ambiziose, alberi ancora pochi.</h2>
        <div class="dgrid" style="margin-top:20px">
          <div class="dcard"><span class="tag2">Legge</span><h3>Nature Restoration Law</h3><p>In vigore dal <b>18 agosto 2024</b>. Obbliga i Paesi UE a ripristinare almeno il <b>20% delle terre e dei mari</b> entro il 2030 e tutti gli ecosistemi degradati entro il 2050, a fermare la perdita di verde urbano e a liberare <b>25.000 km di fiumi</b>. Ogni Stato doveva presentare il suo piano nazionale entro agosto 2026.</p></div>
          <div class="dcard"><span class="tag2">Impegno</span><h3>3 miliardi di alberi entro il 2030</h3><p>La Strategia UE per la biodiversità punta a piantare <b>3 miliardi di alberi in più</b> entro il 2030. È un impegno volontario: chi pianta lo registra. A inizio 2026 ne risultavano registrati <b>meno di 38 milioni</b>. Siamo all’1,3% dell’obiettivo, con quattro anni davanti.</p>
            <figure class="figure" style="margin-top:16px">{progress("Alberi registrati", 38, 3000, "meno di 38 milioni su 3 miliardi")}<figcaption>Dato riportato da Euronews (gennaio 2026) dal contatore della Commissione europea.</figcaption></figure></div>
        </div>
        <div class="callout"><b>Perché è un’opportunità.</b> L’Europa ha fissato la meta ma le mancano gli alberi e chi li pianta e li cura nel tempo. Sylverra fa esattamente questo, con ogni albero tracciato e verificabile: un modello pronto per crescere dentro gli obiettivi europei.</div>
      </div>
    </section>

    <section class="dsec" id="mondo">
      <div class="wrap dgrid">
        <div class="prose">
          <div class="eyebrow">4 · Cosa fa il mondo</div>
          <h2>Belém 2025: un fondo per pagare chi salva le foreste.</h2>
          <p>Alla <b>COP30 di Belém</b> (novembre 2025) il Brasile ha lanciato il <b>Tropical Forest Forever Facility (TFFF)</b>: un fondo che punta a raccogliere <b>125 miliardi di dollari</b> e a pagare ai Paesi tropicali circa <b>4 dollari l’anno per ogni ettaro</b> di foresta conservata, verificato da satellite. Il 20% andrà a popoli indigeni e comunità locali.</p>
          <p>Alla conferenza sono stati annunciati <b>6,7 miliardi</b>: Norvegia 3 miliardi, Germania 1,15, Indonesia 1, Francia 0,58. L’hanno firmato 52 Paesi più l’Unione europea. Sui combustibili fossili, invece, non c’è stato un accordo su una tabella di marcia.</p>
          <p>Siamo inoltre nel <b>Decennio ONU per il ripristino degli ecosistemi</b> (2021–2030): la comunità internazionale ha riconosciuto che ripristinare la natura è una priorità di questi anni.</p>
        </div>
        <figure class="figure">{tfff}<figcaption>Fondo TFFF: capitale pubblico “sponsor” necessario e somme annunciate alla COP30 (Mongabay, novembre 2025).</figcaption></figure>
      </div>
    </section>

    <section class="dsec" id="potenziale">
      <div class="wrap">
        <div class="eyebrow">5 · Il potenziale degli alberi</div>
        <h2>Quanto possono fare milioni, o miliardi, di alberi?</h2>
        <div class="dgrid" style="margin-top:12px">
          <div class="prose">
            <p>Lo studio più completo, pubblicato su <b>Nature nel 2023</b> da oltre 200 ricercatori guidati dal Crowther Lab del Politecnico di Zurigo, stima che le foreste del mondo potrebbero immagazzinare circa <b>226 miliardi di tonnellate di carbonio</b> in più. Equivale a oltre 800 miliardi di tonnellate di CO₂, se lasciate crescere e ripristinate dove la natura lo consente.</p>
            <p>Il 61% di questo potenziale viene dal <b>proteggere</b> le foreste che già esistono e lasciarle maturare. Il 39% viene dal <b>ricollegare e ripristinare</b> paesaggi frammentati, con le comunità locali e con specie diverse. La biodiversità conta: spiega circa metà della produttività delle foreste.</p>
            <p>E c’è un fattore tempo. Un albero assorbe di più quando è adulto. Secondo un’analisi dell’ECIU riportata da Euronews, nel Regno Unito circa il <b>70% della CO₂</b> che gli alberi toglieranno dall’aria entro il 2050 verrà da quelli piantati nei prossimi cinque anni. <b>Ogni anno di ritardo pesa.</b></p>
          </div>
          <div class="honest"><b>Onestà prima di tutto.</b> Gli stessi autori lo dicono chiaro: le foreste non possono sostituire la riduzione delle emissioni. Se le emissioni continuano a crescere, siccità, incendi e caldo indeboliranno proprio le foreste che dovrebbero aiutarci. Piantare alberi è necessario, ma non basta da solo: per questo Sylverra non vende “neutralità climatica”.</div>
        </div>

        <h3 style="margin-top:40px">Prova tu: se piantassimo…</h3>
        <div class="scen dcard" style="margin-top:14px">
          <div>
            <label for="scTrees">Numero di alberi: <output id="scTreesV">1 milione</output></label>
            <input id="scTrees" type="range" min="0" max="5" step="1" value="0" aria-describedby="scNote">
            <label for="scKg">CO₂ assorbita da un albero adulto in un anno: <output id="scKgV">20 kg</output></label>
            <input id="scKg" type="range" min="5" max="40" step="1" value="20">
            <p class="fineprint" id="scNote">Ipotesi illustrative e semplificate: l’assorbimento varia molto con specie, età, suolo e clima, ed è basso nei primi anni. Densità ipotizzata 1.000 alberi per ettaro. Confronto con le emissioni fossili mondiali 2025 (38,1 miliardi di t di CO₂).</p>
          </div>
          <div class="scenout">
            <div><span>CO₂ assorbita ogni anno, ad alberi adulti</span><b id="scT">—</b></div>
            <div><span>Pari alle emissioni fossili mondiali di</span><b id="scP">—</b></div>
            <div><span>Superficie necessaria (circa)</span><b id="scH">—</b></div>
          </div>
        </div>
        <div class="callout">Il calcolo dice due cose vere insieme. Anche un miliardo di alberi assorbe solo una piccola parte delle emissioni annuali del mondo: <b>tagliare le emissioni resta la priorità</b>. Ma un miliardo di alberi è anche ombra, acqua trattenuta, suolo protetto, biodiversità e lavoro per decenni, e su scala di continenti, come la Nature Restoration Law e il fondo TFFF, gli alberi diventano una delle leve più potenti che abbiamo.</div>
      </div>
    </section>

    <section class="dsec" id="sylverra">
      <div class="wrap dgrid">
        <div class="prose">
          <div class="eyebrow">6 · Il ruolo di Sylverra</div>
          <h2>Alberi veri, contati uno per uno.</h2>
          <p>Il problema di molti progetti “verdi” non è l’intenzione, è la <b>verifica</b>. Sylverra registra ogni albero con un codice, una posizione GPS, la specie, le foto nel tempo e gli interventi di cura. Chi adotta lo può controllare in qualsiasi momento dall’app. Anche le entrate sono pubbliche, in tempo reale.</p>
          <p>Partiamo dal lotto pilota di Ferrara, con specie autoctone: pioppo, acero campestre, farnia. Il modello è pensato per crescere lotto dopo lotto, in Italia e in Europa, dentro gli obiettivi della Nature Restoration Law.</p>
          <a class="morelink" href="/#lotto">Guarda il lotto pilota →</a>
        </div>
        <div class="dcard"><h3>Per investitori e aziende</h3><p>Cerchiamo partner che vogliano far crescere il modello: nuovi terreni, programmi aziendali ESG con alberi verificabili, finanziamento di lotti. Ogni euro è tracciato e pubblico.</p>
          <div class="actions"><a class="btn green" href="mailto:{MAIL}?subject=Sylverra%20-%20investitori%20e%20partner">Parliamone</a><a class="btn dark" href="/#aziende">Programmi aziende</a></div></div>
      </div>
    </section>

    <section class="dsec" id="fonti"><div class="wrap"><div class="eyebrow">Fonti</div><h2>Da dove vengono i numeri.</h2>{sources(S)}</div></section>

    <section class="ctaband"><div class="wrap"><h2>Il momento migliore per piantare un albero era vent’anni fa. Il secondo è adesso.</h2><p>Adotta un albero vero, seguilo nel tempo e controlla dove va ogni euro.</p><div class="actions"><a class="btn green" href="/app/#adotta">Adotta un albero</a><a class="btn dark" href="/#ambasciatori">Diventa ambasciatore</a></div></div></section>
"""
    return page("clima", "Dossier clima: perché gli alberi, e perché ora", "Temperature record, emissioni, cosa fanno Europa e mondo e quanto potrebbero contare milioni o miliardi di alberi. Con dati e fonti.", body)


# ------------------------------------------------------------------ LAVORO A FERRARA
def lavoro():
    S = [
        ("Istat – La povertà in Italia, anno 2025 (15 ottobre 2026)", "https://www.istat.it/comunicato-stampa/la-poverta-in-italia-anno-2025/"),
        ("Sky TG24 – Rapporto Caritas 2026 sui dati 2025 (16 giugno 2026)", "https://tg24.sky.it/economia/2026/06/16/poverta-caritas-italia-2025"),
        ("Caritas Italiana – Report statistico 2026", "https://www.caritas.it/wp-content/uploads/sites/2/2026/06/CI_Report_2026_completo_15Giugno2026.pdf"),
        ("Comune di Ferrara – Interventi a contrasto della grave marginalità (1 febbraio 2024, dati 2023)", "https://www.cronacacomune.it/media/uploads/allegati/44/presentazione_interventi-contro-la-grave-marginalita-.pdf"),
        ("Il Resto del Carlino – Piano freddo a Ferrara, 18 posti in via XX Settembre (1 novembre 2023)", "https://www.ilrestodelcarlino.it/ferrara/cronaca/raddoppia-il-servizio-del-piano-freddo-anche-nuovi-arredi-per-il-dormitorio-4c74874a"),
        ("Il Resto del Carlino – Caritas di Ferrara, pacchi alimentari al limite (5 ottobre 2022)", "https://www.ilrestodelcarlino.it/ferrara/cronaca/caritas-timori-per-larrivo-del-freddo-pacchi-alimentari-gia-al-limite-e6f18d5a"),
        ("Arcidiocesi di Ferrara-Comacchio", "https://www.arcidiocesiferraracomacchio.org/"),
    ]
    fer = bars([("Unità di strada", 390), ("Pronto intervento", 280), ("Accolti h24", 95), ("Posti letto", 64)], maxv=420, unit="", color="#6ee7b7", label_fmt=lambda v: f"{v:g}", h=300)
    body = f"""
    <section class="dhero ph" style="background-image:url('{commons("Mura di Ferrara 00.jpg")}')">
      <div class="wrap">
        <p class="crumbs"><a href="/">Sylverra</a> / Lavoro a Ferrara</p>
        <div class="eyebrow">Lavoro locale · Provincia di Ferrara</div>
        <h1>Il bosco dà lavoro <span>a chi è rimasto ai margini.</span></h1>
        <p class="lead">Persone senza dimora, seguite dalla Caritas, in uscita da percorsi difficili: a Ferrara ci sono centinaia di persone a cui manca soprattutto una cosa, un lavoro vero. La cura dei nostri alberi può essere quel lavoro.</p>
        {toolbar()}
      </div>
      <span class="credit">{credit("Mura di Ferrara 00.jpg", "Nicola Quirico", "CC BY-SA 4.0")}</span>
    </section>

    <section class="wrap">
      <div class="kfacts">
        <div><b>5,4 mln</b><span>persone in povertà assoluta in Italia nel 2025: il 9,3% dei residenti</span><small>Istat, ott. 2026</small></div>
        <div><b>24.000+</b><span>persone senza dimora tra quelle aiutate dalla Caritas in Italia nel 2025</span><small>Caritas, giu. 2026</small></div>
        <div><b>390</b><span>contatti dell’unità di strada con persone in grave marginalità a Ferrara in un anno</span><small>Comune di Ferrara, dati 2023</small></div>
        <div><b>1.200</b><span>persone (450 famiglie) che ricevevano pacchi alimentari dalla Caritas di Ferrara</span><small>Caritas diocesana, ott. 2022</small></div>
      </div>
    </section>

    <section class="dsec">
      <div class="wrap dgrid">
        <div class="prose">
          <div class="eyebrow">1 · Il contesto</div>
          <h2>La povertà è vicina, anche qui.</h2>
          <p>In Italia oltre <b>2,1 milioni di famiglie</b> vivono in povertà assoluta, l’8% del totale; nel Nord-est sono 386.000. Tra loro ci sono più di un milione di bambini. La Caritas nel 2025 ha accompagnato <b>282.539 persone</b>, l’1,7% in più dell’anno prima, e tra queste oltre <b>24.000 erano senza casa o senza un tetto</b>.</p>
          <p>A Ferrara il Comune, con ASP e le associazioni del territorio, gestisce una rete di aiuti per la grave marginalità. Nel 2023 l’unità di strada ha avuto <b>390 contatti</b> (324 uomini e 66 donne). L’accoglienza h24 ha ospitato <b>95 persone</b> su 46 posti, e il <b>Piano freddo</b> aggiunge 18 posti letto da novembre a maggio, in via XX Settembre. La Caritas diocesana distribuiva pacchi alimentari a circa <b>1.200 persone</b>.</p>
        </div>
        <figure class="figure">{fer}<figcaption>Ferrara 2023: contatti dell’unità di strada, persone aiutate dal pronto intervento sociale, persone accolte h24, posti letto (46 accoglienza h24 + 18 Piano freddo). Fonte: Comune di Ferrara, 1 febbraio 2024.</figcaption></figure>
      </div>
    </section>

    <section class="dsec">
      <div class="wrap dgrid">
        <figure class="photo2" style="background-image:url('{commons("Castello dall'alto.jpg", 1400)}')"><figcaption>Ferrara, il Castello Estense dall’alto. {credit("Castello dall'alto.jpg", "Nbisi", "CC BY-SA 4.0")}</figcaption></figure>
        <div class="prose">
          <div class="eyebrow">2 · L’idea</div>
          <h2>Non un sussidio. Un lavoro, pagato.</h2>
          <p>Un bosco giovane ha bisogno di mani per anni: <b>mettere a dimora</b> le piante, <b>irrigare</b> d’estate, pacciamare, proteggere i fusti, sostituire gli alberi che non ce la fanno, scattare le foto annuali che gli adottanti vedono nell’app.</p>
          <p>Vogliamo affidare una parte di questo lavoro a <b>persone in condizione di fragilità del territorio</b>: senza dimora, seguite dai servizi sociali o dalla Caritas, ai margini del lavoro. Le paghiamo con un compenso regolare, e una parte può essere data in <b>buoni spendibili</b> per cibo, vestiti e necessità quotidiane.</p>
          <p>È un lavoro all’aria aperta, con orari, una squadra e un risultato che si vede crescere. Per molti è il primo passo per rimettere in ordine la propria vita.</p>
        </div>
      </div>
    </section>

    <section class="dsec">
      <div class="wrap">
        <div class="eyebrow">3 · Come lo faremo</div>
        <h2>Con chi già conosce le persone.</h2>
        <ol class="phases">
          <li><b>Insieme alla rete locale</b>Non andiamo da soli: le persone ci vengono indicate da chi già le segue, cioè servizi sociali, Caritas e associazioni dell’accoglienza.</li>
          <li><b>Strumenti regolari</b>Tirocini di inclusione e contratti regolari, come prevede in Emilia-Romagna la legge regionale sull’inserimento al lavoro delle persone fragili, con tutor, sicurezza e formazione.</li>
          <li><b>Tutto rendicontato</b>Ore lavorate e compensi pagati finiranno nel registro pubblico di Sylverra, accanto alle entrate. Senza nomi, nel rispetto delle persone.</li>
        </ol>
        <h3>Chi opera oggi a Ferrara</h3>
        <p class="prose">Questi sono gli enti indicati dal Comune di Ferrara nella rete contro la grave marginalità: sono gli interlocutori naturali con cui stiamo aprendo il dialogo. <b>Nessun accordo è ancora firmato</b>: quando lo sarà, lo pubblicheremo qui.</p>
        <table class="dtable">
          <thead><tr><th>Ente</th><th>Cosa fa</th><th>Stato</th></tr></thead>
          <tbody>
            <tr><td><b>Caritas diocesana Ferrara-Comacchio</b></td><td>Centri di ascolto, pacchi alimentari, aiuti alle famiglie in tutta la provincia (tramite l’<a href="https://www.arcidiocesiferraracomacchio.org/" target="_blank" rel="noopener">Arcidiocesi</a>)</td><td><span class="status">da contattare</span></td></tr>
            <tr><td><b>ASP Ferrara</b></td><td>Sportello per le persone senza dimora (filtro del Piano freddo, pratiche, fermo posta)</td><td><span class="status">da contattare</span></td></tr>
            <tr><td><b>ODV Viale K</b> e <b>Associazione Filippo Franceschi</b></td><td>Accoglienza h24 e notturna per persone senza dimora</td><td><span class="status">da contattare</span></td></tr>
            <tr><td><b>Associazione Nadija</b></td><td>Accoglienza di donne in difficoltà</td><td><span class="status">da contattare</span></td></tr>
            <tr><td><b>Cidas</b> e <b>Open Group</b></td><td>Unità di strada e gestione del Piano freddo</td><td><span class="status">da contattare</span></td></tr>
            <tr><td><b>Centro di Solidarietà e Carità</b></td><td>Distribuzione di beni di prima necessità</td><td><span class="status">da contattare</span></td></tr>
          </tbody>
        </table>
        <div class="honest">Per rispetto delle persone non pubblichiamo foto di chi vive in strada. Quando il progetto partirà mostreremo il lavoro nei lotti solo con il consenso di chi vorrà comparire.</div>
      </div>
    </section>

    <section class="dsec" id="fonti"><div class="wrap"><div class="eyebrow">Fonti</div><h2>Da dove vengono i numeri.</h2>{sources(S)}</div></section>

    <section class="ctaband"><div class="wrap"><h2>Ogni albero adottato è anche un’ora di lavoro per qualcuno che ne ha bisogno.</h2><p>Sei un’associazione, un servizio sociale o un’azienda di Ferrara e vuoi partecipare? Scrivici.</p><div class="actions"><a class="btn green" href="/app/#adotta">Adotta e crea lavoro</a><a class="btn dark" href="mailto:{MAIL}?subject=Sylverra%20-%20lavoro%20locale%20Ferrara">Vogliamo partecipare</a></div></div></section>
"""
    return page("lavoro", "Lavoro a Ferrara per chi è ai margini", "Sylverra affida la cura dei suoi boschi anche a persone senza dimora e in fragilità della provincia di Ferrara, con lavoro pagato. Dati, rete locale, fonti.", body)


# ------------------------------------------------------------------ SCUOLE
def scuole():
    S = [
        ("Diário do Rio – Projeto Uerê vince il premio della Biblioteca del Congresso USA (9 novembre 2026)", "https://diariodorio.com/variedades/2026/11/09/projeto-criado-no-complexo-da-mare-supera-mais-de-300-concorrentes-e-conquista-premio-internacional-nos-estados-unidos.html"),
        ("Correio da Manhã – Projeto Uerê (novembre 2026)", "https://www.correiodamanha.com.br/rio-de-janeiro/2026/11/332485-projeto-uere-da-mare-vence-premio-internacional-inedito-de-alfabetizacao.html"),
        ("Ashoka – Yvonne Bezerra de Melo, fondatrice del Projeto Uerê", "https://www.ashoka.org/fellow/yvonne-bezerra-de-melo"),
        ("United World Project – Udisha, Mumbai (2023, aggiornato 2025)", "https://www.unitedworldproject.org/economy-work/udisha-a-new-dawn-2/"),
        ("Art of Living – Sri Sri Vidya Mandir, Dharavi", "https://www.artofliving.org/in-en/projects/education/free-schools/jewels-dharavi"),
        ("Art of Living Italia – Un euro al giorno", "https://www.artofliving.org/it-it/un-euro-al-giorno"),
        ("Mission Bambini – Annual Report 2025", "https://missionbambini.org/wp-content/uploads/Annual_Report_2025h-web-1.pdf"),
        ("AVSI – presenza in Brasile", "https://www.avsi.org/en/country/brazil/41/"),
    ]
    body = f"""
    <section class="dhero ph" style="background-image:url('{commons("Rocinha rio de janeiro panorama 2010.jpg")}')">
      <div class="wrap">
        <p class="crumbs"><a href="/">Sylverra</a> / Scuole</p>
        <div class="eyebrow">Scuole · Brasile e India</div>
        <h1>Soldi veri, <span>a scuole vere.</span></h1>
        <p class="lead">Una parte di ogni adozione Sylverra andrà a scuole che lavorano nei posti più difficili del mondo: le favelas di Rio de Janeiro e gli slum di Mumbai. Scuole con un nome, un indirizzo e dei bambini, e ogni bonifico pubblicato.</p>
        {toolbar()}
      </div>
      <span class="credit">Una favela di Rio de Janeiro (Rocinha), foto illustrativa. {credit("Rocinha rio de janeiro panorama 2010.jpg", "chensiyuan", "CC BY-SA 4.0")}</span>
    </section>

    <section class="dsec">
      <div class="wrap">
        <div class="eyebrow">Il nostro metodo</div>
        <h2>Partire piccoli, per arrivare lontano.</h2>
        <p class="prose">Non vogliamo disperdere i soldi in “progetti” generici. Vogliamo sapere esattamente chi stiamo pagando e per cosa. Per questo procediamo per fasi, sempre appoggiandoci a realtà già attive sul posto e, dove possibile, a referenti italiani con bilanci verificabili.</p>
        <ol class="phases">
          <li><b>Pagare insegnanti</b>Finanziamo uno o due insegnanti in una scuola che già funziona. È il modo più diretto per tenere i bambini in classe, e il costo si misura con precisione.</li>
          <li><b>Adottare una scuola</b>Prendiamo in carico per intero una piccola scuola che rischia di chiudere: stipendi, materiale, pasti. Con un accordo di almeno tre anni.</li>
          <li><b>Una scuola Sylverra</b>Se il progetto cresce, apriamo una scuola nostra, con una supervisione italiana stabile sul posto.</li>
        </ol>
        <div class="callout"><b>Le nostre condizioni, per ogni scuola:</b> costo reale di un insegnante per un anno, accordo pluriennale, resoconto ogni tre mesi con foto e presenze, e il permesso di <b>pubblicare le ricevute dei bonifici</b> nel registro Sylverra.</div>
      </div>
    </section>

    <section class="dsec" id="brasile">
      <div class="wrap">
        <div class="eyebrow">Brasile · Rio de Janeiro</div>
        <h2>Nella favela della Maré, la scuola premiata dalla Biblioteca del Congresso USA.</h2>
        <div class="dgrid" style="margin-top:18px">
          <article class="dcard"><span class="tag2">Candidato principale</span><h3>Projeto Uerê</h3>
            <p>Scuola fondata nel <b>1998</b> da Yvonne Bezerra de Mello nel <b>Complexo da Maré</b>, uno dei quartieri più poveri e violenti di Rio. Accoglie ragazzi dai <b>5 ai 18 anni</b> in povertà estrema o segnati dalla violenza: alfabetizzazione, rinforzo scolastico, inglese, informatica, arte, musica, sport e un’alimentazione adeguata.</p>
            <p>Il suo metodo, basato su neuroscienze e psicologia del trauma, usa lezioni brevi di 12–15 minuti per superare i blocchi dei bambini traumatizzati. A novembre 2026 ha vinto il <b>premio David M. Rubenstein</b>, la categoria principale dei Literacy Awards della Biblioteca del Congresso degli Stati Uniti (150.000 dollari), superando oltre 300 concorrenti: prima volta per il Brasile in questa categoria.</p>
            <div class="contact">Fondatrice riconosciuta da <a href="https://www.ashoka.org/fellow/yvonne-bezerra-de-melo" target="_blank" rel="noopener">Ashoka</a>. Contatto diretto: in corso. <span class="status">in valutazione</span></div></article>
          <div>
            <article class="dcard"><span class="tag2">Referente italiano</span><h3>Mission Bambini (Milano)</h3><p>Fondazione italiana che finanzia scuole in Brasile, a <b>Salvador de Bahia</b> e <b>Santa Rita</b> (Paraíba). Bilancio certificato da Deloitte e pubblicato online: è il referente più solido sulla trasparenza.</p>
              <div class="contact">Largo Ildefonso Schuster 1, Milano · <a href="https://missionbambini.org/" target="_blank" rel="noopener">missionbambini.org</a> <span class="status">in valutazione</span></div></article>
            <article class="dcard" style="margin-top:14px"><span class="tag2">Referente italiano</span><h3>AVSI (Milano)</h3><p>In Brasile dal 1984, attiva in 11 Stati con programmi educativi per bambini e ragazzi; sostiene a distanza <b>1.630 bambini</b>.</p>
              <div class="contact">Via Donatello 5B, Milano · tel. 02 6749 881 · <a href="https://www.avsi.org/" target="_blank" rel="noopener">avsi.org</a> <span class="status">in valutazione</span></div></article>
          </div>
        </div>
      </div>
    </section>

    <section class="dsec" id="india">
      <div class="wrap">
        <div class="eyebrow">India · Mumbai</div>
        <h2>Negli slum di Mumbai, dove la scuola pubblica non basta.</h2>
        <div class="dgrid" style="margin-top:18px">
          <figure class="photo2" style="background-image:url('{commons("Dharavi Mumbai India.jpg", 1400)}')"><figcaption>Dharavi, Mumbai, foto illustrativa. {credit("Dharavi Mumbai India.jpg", "Goodtrance", "CC BY-SA 4.0")}</figcaption></figure>
          <div class="prose"><p>A Mumbai una larghissima parte degli abitanti vive negli slum, con servizi pubblici minimi. Le classi delle scuole pubbliche arrivano a <b>70–80 alunni</b> e le famiglie più povere non possono pagare lezioni di sostegno: molti bambini abbandonano.</p><p>Qui l’aiuto più utile è concreto: insegnanti, quaderni, tasse scolastiche, un pasto.</p></div>
        </div>
        <div class="dgrid" style="margin-top:18px">
          <article class="dcard"><span class="tag2">Candidato principale</span><h3>Udisha · Goregaon e Malad</h3>
            <p>Centro che offre <b>lezioni gratuite fino alla decima classe</b>, dal lunedì al sabato in due turni: inglese, hindi, marathi, scienze, matematica, storia, geografia. Aiuta le famiglie con tasse scolastiche, cure mediche e cibo, e organizza corsi per i genitori. Nel 2022 ha seguito <b>165 bambini</b> di 110 famiglie, e il <b>98%</b> ha superato gli esami.</p>
            <div class="contact">Referente italiano: <b>New Humanity NGO</b>, Via Piave 15, 00046 Grottaferrata (Roma) · <a href="mailto:info@new-humanity.org">info@new-humanity.org</a> · tel. +39 06 94 31 56 35 <span class="status">in valutazione</span></div></article>
          <article class="dcard"><span class="tag2">Alternativa</span><h3>Sri Sri Vidya Mandir · Dharavi</h3>
            <p>Scuola con insegnamento in inglese nel cuore di <b>Dharavi</b>, lo slum più grande dell’Asia: oltre <b>220 bambini</b> fino alla sesta classe, con un insegnante ogni 20 alunni, controlli sanitari e sport.</p>
            <div class="contact">Raccolta fondi in Italia tramite la <b>Fondazione Art of Living Italia</b> (programma “Un euro al giorno”) · <a href="mailto:uneuroalgiorno@artofliving.it">uneuroalgiorno@artofliving.it</a>. Da verificare: modalità di rendicontazione. <span class="status">in valutazione</span></div></article>
        </div>
        <div class="honest">Stato attuale: <b>stiamo selezionando le scuole partner e nessun accordo è ancora firmato</b>. Prima di pubblicare un nome come “partner” verifichiamo costi, bilanci e disponibilità a rendere pubblici i bonifici. Ogni passo lo aggiorneremo su questa pagina.</div>
      </div>
    </section>

    <section class="dsec" id="fonti"><div class="wrap"><div class="eyebrow">Fonti</div><h2>Da dove vengono le informazioni.</h2>{sources(S)}</div></section>

    <section class="ctaband"><div class="wrap"><h2>Un albero in Italia, un banco di scuola a Rio o a Mumbai.</h2><p>Lavori con una scuola o un’associazione in questi luoghi? Vuoi finanziare una classe intera? Scrivici.</p><div class="actions"><a class="btn green" href="/app/#adotta">Adotta un albero</a><a class="btn dark" href="mailto:{MAIL}?subject=Sylverra%20-%20scuole%20Brasile%20India">Proponi una scuola</a></div></div></section>
"""
    return page("scuole", "Scuole in Brasile e in India", "Una parte di ogni adozione Sylverra va a scuole nelle favelas di Rio e negli slum di Mumbai. Metodo, candidati, contatti e fonti.", body)


if __name__ == "__main__":
    for name, fn in (("clima", clima), ("lavoro", lavoro), ("scuole", scuole)):
        (ROOT / f"{name}.html").write_text(fn())
    print("ok")
