# Deducto 0.1

Prototipo web indipendente, in italiano, per Cluedo: 6 personaggi scelti da un catalogo di 18 (o con nomi propri), da 6 a 9 armi e da 9 a 12 stanze. Nessun servizio esterno o dipendenza runtime. Interfaccia mobile, registrazione rapida, gruppi numerati, conteggio esatto, strategia e storico. Non affiliato a Cluedo.

## Avvio

Aprire `index.html` in un browser che consenta JavaScript nei file locali. In alternativa servire questa cartella:

```sh
python -m http.server 8080
```

Aprire http://localhost:8080. Per installazione PWA su telefono, pubblicare la cartella su hosting statico HTTPS; il service worker e il manifest sono inclusi. Il salvataggio è locale (localStorage); esportare il JSON per mantenere una copia indipendente. I browser possono limitare localStorage per file locali.

## Uso

- Configurare giocatori (nome, pedina, numero di carte) nell'ordine di gioco, con ↑ ↓ per correggerlo: i turni già registrati vengono riassegnati. Scegliere i 6 personaggi, le armi e le stanze; rinominare non cancella i turni, aggiungere o togliere carte sì.
- Registrare l'ipotesi, il primo giocatore che risponde e la carta mostrata, solo se nota. L'app deduce chi ha passato. Se un turno è saltato, non inventarlo.
- Selezionare le stanze raggiungibili nel pannello Indagine; lasciare vuoto per tutte le stanze.
- Usare il taccuino per vedere certezza, esclusioni, gruppi e probabilità.
- Modificare o eliminare indizi dallo storico; esportare/importare JSON.
- Partita demo: carica i 28 turni precedenti alla soluzione della seconda partita della chat. Le carte mostrate da noi non esplicitamente confermate sono inserite come suggerito durante la conversazione; questo non modifica i vincoli logici. La demo riproduce 136 distribuzioni e 12 soluzioni; la domanda Scarlett/Pugnale/Sala da biliardo senza risposta produce 40 distribuzioni con una sola soluzione.

## Algoritmo

`engine.js`: programmazione dinamica carta per carta. Lo stato tiene quante carte mancano a ogni avversario, quali categorie hanno già la carta nella busta e quali gruppi "ha almeno una di queste carte" sono ancora aperti; gli stati che differiscono solo per quale carta è nella busta vengono uniti e la distribuzione congiunta della busta è ricostruita in un secondo passaggio. Conteggi e margini esatti, verificati contro il vecchio motore sulla partita classica e contro l'enumerazione completa su mazzi piccoli. Il modello comportamentale è euristico, non calibrato, e penalizza le ipotesi contenenti tre carte proprie; con il campionamento le probabilità pesate sono stime, la certezza resta logica. La strategia massimizza la riduzione attesa dell'entropia della soluzione, con scelta casuale tra carte mostrabili; calcolo esatto finché distribuzioni × stanze candidate ≤ 40000, altrimenti campionamento riproducibile di 5000 distribuzioni. Con il campionamento, le ipotesi entro 0,03 bit dalla migliore sono considerate equivalenti e tra queste si preferisce quella con più probabilità di vittoria diretta. Se i turni sono incompatibili, una ricerca binaria sui prefissi indica il primo turno in contraddizione e se eliminarlo rende la partita coerente. Le probabilità della busta sono esatte rispetto al modello anche quando la strategia è campionata.

## Sorgenti e test

```sh
node build.js
node test.js
```

`ui.html` è il template (markup e stile), `app.js` l'interfaccia, `demo.js` il replay, `engine.js` il motore; `index.html` è la build autonoma. Test Node verificati. Interfaccia testata con Chromium tramite caricamento diretto del contenuto; l'ambiente di test blocca la navigazione locale, quindi persistenza su origin reale e installazione PWA non sono state validate. Nessun riconoscimento automatico delle immagini in questa versione. Nessun backend. Repository personale predisposto per GitHub Pages. Il prototipo usa JavaScript nativo, non ancora Nuxt/Vue. Il motore è separato per una futura migrazione.
