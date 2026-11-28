# Sylverra Web — sito pubblico + app adopter

Un solo progetto Vite (come l'attuale `sylverra-app` su Vercel):

| Percorso | Cosa |
|---|---|
| `/` | Sito pubblico (italiano) collegato a `public-site-data`, `commerce-catalog`, `public-lead`, `public-certificate-verify` |
| `/app/` | App adopter: adozione con pagamento Stripe, area personale, personalizzazione, pagamenti, certificati |
| `/tree.html?code=… / ?t=…` | Scheda pubblica di un albero (`public-tree-profile`) |
| `/app-preview/` | Concept originale, lasciato invariato come riferimento |

```bash
npm ci && npm test && npm run build   # output dist/
npm run dev                           # demo: /?demo=1  e  /app/?demo=1
```

## Flusso d'acquisto (app)
catalogo → specie, quantità (1–50, come `commerce-order`) e anni (minimo catalogo–20) → dati di fatturazione → `commerce-order` (alberi riservati 30 min)
→ `commerce-stripe-checkout` → Stripe → ritorno `?checkout=success|cancel&token=` → `commerce-order-status` (attende il webhook) o `commerce-cancel`.
Oltre 50 alberi si passa al modulo contatti (lead aziendale). Se Stripe non è configurato l'ordine resta registrato e l'utente lo vede.

## Area personale
Accesso con link via email (o password) di Supabase Auth → `customer-portal-data`. Se l'utente non è collegato a un adopter
lo vede spiegato; il collegamento si fa dal gestionale (Customer Accounts). Personalizzazione via `customer-commerce`
(rispetta la scadenza), con ripiego su `customer-portal-data` se la patch CORS non è ancora distribuita.

## Da completare prima di vendere
Le pagine **Termini del servizio** e **Informativa privacy** non esistono: il checkout le fa accettare, quindi vanno scritte (testo legale del proprietario) e linkate.
