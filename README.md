# Deducto 0.1

Prototipo web indipendente, in italiano, per Cluedo classico a 21 carte. Nessun servizio esterno o dipendenza runtime. Interfaccia mobile, registrazione rapida, gruppi numerati, conteggio esatto, strategia e storico. Non affiliato a Cluedo.

## Avvio

Aprire `index.html` in un browser che consenta JavaScript nei file locali. In alternativa servire questa cartella:

```sh
python -m http.server 8080
```

Aprire http://localhost:8080. Per installazione PWA su telefono, pubblicare la cartella su hosting statico HTTPS; il service worker e il manifest sono inclusi. Il salvataggio è locale (localStorage); esportare il JSON per mantenere una copia indipendente. I browser possono limitare localStorage per file locali.

## Uso

- Configurare il numero di giocatori, l'ordine ciclico effettivo, il numero di carte di ciascuno e le proprie carte.
- Registrare l'ipotesi, il primo giocatore che risponde e la carta mostrata, solo se nota. L'app deduce chi ha passato. Se un turno è saltato, non inventarlo.
- Selezionare le stanze raggiungibili nel pannello Indagine; lasciare vuoto per tutte le stanze.
- Usare il taccuino per vedere certezza, esclusioni, gruppi e probabilità.
- Modificare o eliminare indizi dallo storico; esportare/importare JSON.
- Partita demo: carica i 28 turni precedenti alla soluzione della seconda partita della chat. Le carte mostrate da noi non esplicitamente confermate sono inserite come suggerito durante la conversazione; questo non modifica i vincoli logici. La demo riproduce 136 distribuzioni e 12 soluzioni; la domanda Scarlett/Pugnale/Sala da biliardo senza risposta produce 40 distribuzioni con una sola soluzione.

## Algoritmo

`engine.js`: DP per sottoinsiemi di carte. Una mano è ammissibile se rispetta esclusioni, carte mostrate, cardinalità e tutti i gruppi (almeno una carta). Il complemento delle mani contiene una carta per categoria. Conteggi e margini esatti; pesi comportamentali separati, mai nulli. Il modello comportamentale è euristico, non calibrato, e penalizza le ipotesi contenenti tre carte proprie; le ripetizioni identiche sono deduplicate. Le probabilità ponderate non sono certezze. La strategia massimizza la riduzione attesa dell'entropia della soluzione, con scelta casuale tra carte mostrabili; calcolo esatto finché distribuzioni × stanze candidate ≤ 40000, altrimenti campionamento riproducibile di 5000 distribuzioni. Con il campionamento, le ipotesi entro 0,03 bit dalla migliore sono considerate equivalenti e tra queste si preferisce quella con più probabilità di vittoria diretta. Se i turni sono incompatibili, una ricerca binaria sui prefissi indica il primo turno in contraddizione e se eliminarlo rende la partita coerente. Le probabilità della busta sono esatte rispetto al modello anche quando la strategia è campionata.

## Sorgenti e test

```sh
node build.js
node test.js
```

`ui.html` è il template, `demo.js` il replay, `engine.js` il motore; `index.html` è la build autonoma. Test Node verificati. Interfaccia testata con Chromium tramite caricamento diretto del contenuto; l'ambiente di test blocca la navigazione locale, quindi persistenza su origin reale e installazione PWA non sono state validate. Nessun riconoscimento automatico delle immagini in questa versione. Nessun backend. Repository personale predisposto per GitHub Pages. Il prototipo usa JavaScript nativo, non ancora Nuxt/Vue. Il motore è separato per una futura migrazione.
