# Deducto 0.1

Prototipo web indipendente, in italiano, per Cluedo: 6 personaggi scelti da un catalogo di 18, con i loro colori, da 6 a 9 armi e da 9 a 12 stanze. Nessun servizio esterno o dipendenza runtime. Interfaccia mobile, registrazione rapida, gruppi numerati, conteggio esatto, strategia e storico. Non affiliato a Cluedo.

## Avvio

Aprire `index.html` in un browser che consenta JavaScript nei file locali. In alternativa servire questa cartella:

```sh
python -m http.server 8080
```

Aprire http://localhost:8080. Per installazione PWA su telefono, pubblicare la cartella su hosting statico HTTPS; il service worker e il manifest sono inclusi. Il salvataggio è locale (localStorage); esportare il JSON per mantenere una copia indipendente. I browser possono limitare localStorage per file locali.

## Uso

- Configurazione in tre passi: toccare le pedine dei giocatori nell'ordine di gioco (trascinare ⠿ o usare ↑ ↓ per correggerlo: gli eventi già registrati vengono riassegnati; il minimo di 3 giocatori si controlla al salvataggio) e indicare la propria; scegliere gli altri personaggi fino a 6 (quelli predefiniti sono Scarlett, Plum, Peacock, Mustard, Green e Orchid: "Azzera" li ripristina, e un personaggio tolto dai giocatori lascia il posto a uno classico mancante); selezionare le proprie carte. Le carte per giocatore sono calcolate in automatico. La barra in basso dice cosa manca o riassume la configurazione, con "Salva e inizia". Armi e stanze si modificano in una sezione a parte; quelle classiche hanno un'icona disegnata per l'app.
- Registrare l'ipotesi, il primo giocatore che risponde e la carta mostrata, solo se nota. L'app deduce chi ha passato. Se un turno è saltato, non inventarlo.
- Registrare anche le **accuse sbagliate** (la combinazione esce dalla busta) e le **carte viste per caso** (diventano certe nella mano di quel giocatore; se ne possono selezionare più insieme, registrate come eventi separati).
- Dopo l'ipotesi di un avversario l'app resta su Turno con il giocatore successivo già scelto; prima del proprio turno torna su Indagine con la mossa consigliata. Nella scheda Turno la barra in basso riassume cosa verrà registrato e ha un solo pulsante Registra; le carte sono su tre colonne. "Ripeti una combinazione recente" riempie le tre carte con un tocco; "Usa ipotesi" apre il turno già su chi risponde.
- In cima all'Indagine, il riquadro sull'accusa mostra la combinazione più probabile: "Accusa ora" se certa, "Puoi accusare" dal 90%, "Rischioso" dal 60%, altrimenti "Continua a indagare". Quando la soluzione diventa certa compare un avviso anche dalle altre schede.
- Il riquadro dell'accusa spiega come farla e ha "Era giusta: ho vinto" / "Era sbagliata": si apre **Fine partita** (soluzione vera, chi ha vinto, avversari bot o persone) e la partita va nell'**archivio** sul dispositivo, esportabile in JSON dalla scheda Partita. "Registra fine partita" serve anche quando vince un avversario.
- Con la soluzione certa, "Se devi aspettare prima di accusare" propone ipotesi di **depistaggio** che non nominano carte della soluzione: un bluff con le tue carte e, se c'è un avversario vicino, una che sposta la sua pedina lontano dalla stanza del delitto.
- "Chi è più vicino" stima quante combinazioni restano a ogni avversario: per alcune distribuzioni compatibili il motore ricalcola la partita dal suo punto di vista (sua mano, carte che gli sono state mostrate, eventi pubblici). Il consiglio sull'accusa ne tiene conto.
- "Allontana …": quando un avversario è vicino alla soluzione o più avanti di te, l'app propone un'ipotesi che nomina il suo personaggio. Nominare un personaggio sposta la sua pedina nella tua stanza, quindi la stanza proposta è tra quelle raggiungibili, è sicuramente sbagliata e, sulla plancia classica, è la più lontana dalle stanze probabili del delitto (i passaggi segreti contano). L'app confronta quante combinazioni ti restano in media con quella mossa e con la mossa consigliata. Con stanze diverse da quelle classiche la distanza non è nota e conta solo l'informazione.
- Quando devi mostrare una carta e ne hai più di una, l'app consiglia quella che chi chiede ha già visto, poi una già mostrata ad altri, poi una della categoria più numerosa.
- "Cosa scoprire prima" (Tutto, Stanza, Arma, Colpevole) sceglie l'obiettivo delle mosse: con una categoria, la mossa consigliata è quella che dà più informazione su quella categoria e, a parità, sull'intera soluzione; ogni mossa mostra anche quanti candidati restano in quella categoria. Quando la categoria è certa si torna a tutta la soluzione. L'obiettivo predefinito è **Stanza**: armi e colpevole si deducono spesso dalle mosse degli altri, mentre le stanze sono di più e costano movimento. Con una categoria scelta le ipotesi sono anche **discrete**: entro il 10% dalla migliore, l'app sceglie quella che al tavolo rivela meno **sulla categoria cercata** (stima dell'informazione che dà a tutti sapere chi risponde), poi quella con meno probabilità che nessuno risponda, poi quella con più carte tue e senza carte già certe nella busta. Un'ipotesi senza risposta è il segnale più forte per chi ascolta, quindi l'app preferisce un **tappo**: una carta che sai in mano a un avversario, così qualcuno risponde sempre. Ogni mossa indica il tappo (o la probabilità che nessuno risponda) e se al tavolo rivela poco, abbastanza o molto sulla categoria. Quando la stanza è certa, l'app consiglia di fare le ipotesi da una stanza che è tua carta.
- Selezionare le stanze raggiungibili nel pannello Indagine; lasciare vuoto per tutte le stanze. Ogni ipotesi indica quante combinazioni ti aspetti di avere dopo la risposta ("da 12 a circa 4"): è la media, calcolata dall'informazione attesa (ogni bit dimezza le combinazioni).
- Usare il taccuino per vedere certezza, esclusioni, gruppi e probabilità.
- Se un evento contraddice i precedenti, l'avviso in alto spiega perché (per esempio "Peach non ha risposto, ma ha sicuramente Adler") e permette di correggerlo o eliminarlo: eliminarlo equivale a un turno saltato, quindi le deduzioni restano corrette. "Elimina" c'è anche quando si modifica un evento. Lo stesso vale per gli eventi impossibili da soli (per esempio non hai risposto pur avendo una carta chiesta); il modulo del Turno li segnala già prima di registrarli.
- Modificare o eliminare indizi dallo storico; esportare/importare JSON.
- Partita demo: carica i 28 turni precedenti alla soluzione della seconda partita della chat. Le carte mostrate da noi non esplicitamente confermate sono inserite come suggerito durante la conversazione; questo non modifica i vincoli logici. La demo riproduce 136 distribuzioni e 12 soluzioni; la domanda Scarlett/Pugnale/Sala da biliardo senza risposta produce 40 distribuzioni con una sola soluzione.

## Algoritmo

`engine.js`: programmazione dinamica carta per carta. Lo stato tiene quante carte mancano a ogni avversario, quali categorie hanno già la carta nella busta e quali gruppi "ha almeno una di queste carte" sono ancora aperti; gli stati che differiscono solo per quale carta è nella busta vengono uniti e la distribuzione congiunta della busta è ricostruita in un secondo passaggio. Conteggi e margini esatti, verificati contro il vecchio motore sulla partita classica e contro l'enumerazione completa su mazzi piccoli. Il modello comportamentale è euristico, non calibrato, e penalizza le ipotesi contenenti tre carte proprie; con il campionamento le probabilità pesate sono stime, la certezza resta logica. La strategia massimizza la riduzione attesa dell'entropia della soluzione, con scelta casuale tra carte mostrabili; calcolo esatto finché distribuzioni × stanze candidate ≤ 40000, altrimenti campionamento riproducibile di 5000 distribuzioni. Con il campionamento, le ipotesi entro 0,03 bit dalla migliore sono considerate equivalenti e tra queste si preferisce quella con più probabilità di vittoria diretta. Un'accusa sbagliata si conta forzando quelle tre carte nella busta e sottraendo; il campionamento scarta le buste escluse. Una carta vista è un vincolo di possesso. Se gli eventi sono incompatibili, una ricerca binaria sui prefissi indica il primo turno in contraddizione e se eliminarlo rende la partita coerente. Le probabilità della busta sono esatte rispetto al modello anche quando la strategia è campionata.

## Sorgenti e test

```sh
node build.js
node test.js
```

`ui.html` è il template (markup e stile), `app.js` l'interfaccia, `demo.js` il replay, `engine.js` il motore; `index.html` è la build autonoma. Test Node verificati. Interfaccia testata con Chromium tramite caricamento diretto del contenuto; l'ambiente di test blocca la navigazione locale, quindi persistenza su origin reale e installazione PWA non sono state validate. Nessun riconoscimento automatico delle immagini in questa versione. Nessun backend. Repository personale predisposto per GitHub Pages. Il prototipo usa JavaScript nativo, non ancora Nuxt/Vue. Il motore è separato per una futura migrazione.
