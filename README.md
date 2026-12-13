# Giulia & Mattia · 27 agosto 2027

Sito statico (HTML, CSS, JavaScript, senza build). Si apre `index.html` e funziona.

## Come funziona

- **Prima visita**: parte da sola la presentazione a slide (rotella, frecce, swipe o pulsanti).
  Il browser si ricorda che l'ha vista e la volta dopo apre direttamente il sito.
- **Rivederla**: pulsante "Rivedi la presentazione" nel menu, oppure il link `…/#presentazione`.
- **Slide**: copertina che "entra" nella & → conto alla rovescia e data → volo satellitare dal globo al borgo →
  programma della giornata → zoom-out continuo dal borgo al globo con il biglietto aereo (Malpensa–Mombasa) →
  "Hakuna Matata, benvenuti in Kenya" con il programma del viaggio → safari Tsavo (elefanti, poi campo tendato) →
  animali del safari → migrazione → mare a Garoda → altre escursioni → "Ma prima del viaggio… il matrimonio!" (RSVP).
- Mentre si guarda la slide del programma, la mappa (nascosta) scarica già le immagini del volo verso il Kenya.
- Nelle slide foto (`data-zoom`) ogni passo può scegliere la foto con `"i"` (0 = la prima `<img>`):
  così una slide passa da una foto all'altra.

## File

| File | Cosa contiene |
|---|---|
| `index.html` | Tutti i testi (presentazione e sito) |
| `js/config.js` | **Data, scadenza RSVP, chiave del form, coordinate**: modificate qui |
| `js/deck.js` | La presentazione e la mappa animata |
| `js/site.js` | Menu, conto alla rovescia, modulo di conferma |
| `css/style.css` | Grafica |
| `img/logo/` | Il monogramma MG ricavato dal PDF, in due ori (scuro per fondi chiari, chiaro per il verde) + favicon |
| `img/kenya/` | Foto del viaggio (Wikimedia Commons, licenze libere: crediti nel footer) |

## Da completare

1. **Chiave del form** (vedi sotto) in `js/config.js`.
2. **Orari del programma** (16:30, 17:30, 19:30, 22:00): compaiono due volte in `index.html` (slide "Il borgo" e sezione "Programma"),
   più l'orario della cerimonia in `js/config.js` (serve al conto alla rovescia).
3. **Viaggio**: 5 → 20 settembre 2027. La rotta sulla mappa arriva a Mombasa (`js/config.js`):
   se il volo atterra altrove (es. Malindi), cambiate lì le coordinate.
4. **Scadenza RSVP**: ora è "31 maggio 2027", in `js/config.js`.
5. **Foto degli sposi** (facoltativa): salvatene una come `img/coppia.jpg` e comparirà
   sfumata dietro i nomi nella prima slide. Se il file non c'è, la slide resta tipografica.

## Ricevere le risposte via email, gratis: Web3Forms

Il modulo invia le risposte a [Web3Forms](https://web3forms.com), che le inoltra per email.
È gratuito fino a 250 invii al mese, non serve un account né un server.

1. Andate su https://web3forms.com, inserite l'email degli sposi e cliccate "Create Access Key".
2. Arriva un'email con la chiave (una stringa tipo `a1b2c3d4-...`).
3. Incollatela in `js/config.js` al posto di `INSERISCI-QUI-LA-TUA-ACCESS-KEY`.
4. Pubblicate il sito e fate una prova di invio.

Ogni email ha come oggetto "Ci saranno: Mario Rossi (3 persone)" oppure "Non ci saranno: … (con i nomi di tutti)",
e contiene l'elenco degli invitati (chi è bambino), più un riepilogo "Menu e allergie" persona per persona, pronto da girare al catering. Rispondendo all'email
si scrive direttamente a chi ha compilato.

La chiave è visibile nel codice della pagina: è normale, serve solo a inviare email
a voi. Dal pannello di Web3Forms potete limitarla al dominio del sito.

**Alternativa**: [FormSubmit](https://formsubmit.co), anch'esso gratuito, ma mette
l'indirizzo email (o un alias) nel codice e manda un'email di conferma al primo invio.

## Pubblicare il sito gratis

- **Netlify Drop**: andate su https://app.netlify.com/drop e trascinate la cartella. Fatto.
  Potete poi cambiare il nome in qualcosa come `giulia-e-mattia.netlify.app`.
- **GitHub Pages**: caricate i file in un repository e attivate Pages dalle impostazioni.

## Provarlo in locale

La mappa satellitare ha bisogno di un piccolo server (aprendo il file con doppio clic
alcuni browser bloccano le risorse esterne):

```
python -m http.server 8000
```

poi aprite http://localhost:8000. Per rivedere la presentazione: http://localhost:8000/#presentazione

## Servizi esterni usati (tutti gratuiti, senza chiave)

- Mappa 3D: [MapLibre GL](https://maplibre.org) + immagini satellitari Esri World Imagery
- Mappa nel sito: incorporamento di Google Maps
- Font: Google Fonts (Marcellus, Karla)
