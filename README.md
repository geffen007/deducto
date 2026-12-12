# Deducto 0.1

Prototipo web indipendente, in italiano, per Cluedo: 6 personaggi scelti da un catalogo di 18, con i loro colori, da 6 a 9 armi e da 9 a 12 stanze. Nessun servizio esterno o dipendenza runtime. Interfaccia mobile, registrazione rapida, gruppi numerati, conteggio esatto, strategia e storico. Non affiliato a Cluedo.

## Avvio

Aprire `index.html` in un browser che consenta JavaScript nei file locali. In alternativa servire questa cartella:

```sh
python -m http.server 8080
```

Aprire http://localhost:8080. Per installazione PWA su telefono, pubblicare la cartella su hosting statico HTTPS; il service worker e il manifest sono inclusi. Il salvataggio è locale (localStorage); esportare il JSON per mantenere una copia indipendente. I browser possono limitare localStorage per file locali.

## Uso

- Aspetto: tema scuro bordeaux e oro, titoli con grazie (caratteri di sistema, funziona offline) e barra di navigazione in basso con icone: Indagine, Taccuino, **Turno** (il pulsante centrale per registrare), Storico, Partita. "Annulla ultimo" è in cima allo Storico.
- **Illustrazioni**: i 18 personaggi, le 6 armi classiche e le 9 stanze classiche hanno un'immagine (`img/`, WebP 256×256, salvate per l'uso offline). Compaiono nelle pedine della scheda Partita, nelle carte da scegliere e come carte grandi nella mossa consigliata e nell'accusa. Le carte con nomi personalizzati mantengono icona o pallino.
- La scheda Partita è divisa in passi, uno alla volta: **Giocatori**, **Personaggi** (solo se giocano meno di sei), **Le tue carte**, **Altro** (armi e stanze, modello comportamentale, archivio, nuova partita); in alto si vede a che punto sei e quali passi sono completi, in fondo "Avanti".
- Configurazione in tre passi: toccare le pedine dei giocatori nell'ordine di gioco (trascinare ⠿ o usare ↑ ↓ per correggerlo: gli eventi già registrati vengono riassegnati; il minimo di 3 giocatori si controlla al salvataggio) e indicare la propria; scegliere gli altri personaggi fino a 6 (quelli predefiniti sono Scarlett, Plum, Peacock, Mustard, Green e Orchid: "Azzera" li ripristina, e un personaggio tolto dai giocatori lascia il posto a uno classico mancante); selezionare le proprie carte. Le carte per giocatore sono calcolate in automatico. La barra in basso dice cosa manca o riassume la configurazione, con "Salva e inizia". Armi e stanze si modificano in una sezione a parte; quelle classiche hanno un'icona disegnata per l'app.
- Registrare l'ipotesi, il primo giocatore che risponde e la carta mostrata, solo se nota. L'app deduce chi ha passato. Se un turno è saltato, non inventarlo.
- Registrare anche le **accuse sbagliate** (la combinazione esce dalla busta) e le **carte viste per caso** (diventano certe nella mano di quel giocatore; se ne possono selezionare più insieme, registrate come eventi separati).
- Dopo l'ipotesi di un avversario l'app resta su Turno con il giocatore successivo già scelto; prima del proprio turno torna su Indagine con la mossa consigliata. Nella scheda Turno la barra in basso riassume cosa verrà registrato e ha un solo pulsante Registra; le carte sono su tre colonne. "Ripeti una combinazione recente" riempie le tre carte con un tocco; "Usa ipotesi" apre il turno già su chi risponde.
- In cima all'Indagine, il riquadro sull'accusa mostra la combinazione più probabile: "Accusa ora" se certa, "Puoi accusare" dal 90%, "Rischioso" dal 60%, altrimenti "Continua a indagare". Quando la soluzione diventa certa compare un avviso anche dalle altre schede.
- Il riquadro dell'accusa ha una lista di controllo con le spunte: combinazioni rimaste, colpevole/arma/stanza certi, nessuna contraddizione, avversari vicini.
- Il riquadro dell'accusa spiega come farla e ha "Era giusta: ho vinto" / "Era sbagliata": si apre **Fine partita** (soluzione vera, chi ha vinto, avversari bot o persone) e la partita va nell'**archivio** sul dispositivo, esportabile in JSON dalla scheda Partita. "Registra fine partita" serve anche quando vince un avversario.
- Con la soluzione certa, "Se devi aspettare prima di accusare" propone ipotesi di **depistaggio** che non nominano carte della soluzione: un bluff con le tue carte e, se c'è un avversario vicino, una che sposta la sua pedina lontano dalla stanza del delitto.
- "Chi è più vicino" stima quante combinazioni restano a ogni avversario: per alcune distribuzioni compatibili il motore ricalcola la partita dal suo punto di vista (sua mano, carte che gli sono state mostrate, eventi pubblici). Il consiglio sull'accusa ne tiene conto.
- "Allontana …": quando un avversario è vicino alla soluzione o più avanti di te, l'app propone un'ipotesi che nomina il suo personaggio. Nominare un personaggio sposta la sua pedina nella tua stanza, quindi la stanza proposta è tra quelle raggiungibili, è sicuramente sbagliata e, sulla plancia classica, è la più lontana dalle stanze probabili del delitto (i passaggi segreti contano). L'app confronta quante combinazioni ti restano in media con quella mossa e con la mossa consigliata. Con stanze diverse da quelle classiche la distanza non è nota e conta solo l'informazione.
- Quando devi mostrare una carta e ne hai più di una, l'app consiglia quella che chi chiede ha già visto, poi una già mostrata ad altri, poi una della categoria più numerosa.
- **Cosa scoprire prima** permette di scegliere Tutto, Stanza (predefinita), Arma o Colpevole. Con la protezione disattivata e una categoria selezionata, il motore considera le domande entro il 10% del miglior guadagno di informazione su quella categoria, con una tolleranza minima di 0,03 bit se usa il campionamento. Tra queste privilegia la probabilità di risolvere subito. A parità cerca di rivelare meno al tavolo, evitare il silenzio e usare carte tue. Un **tappo** è una carta che sai in mano a un avversario, così qualcuno risponde sempre. Se la categoria è già certa tutte le domande superano il filtro iniziale. Con **Tutto** il motore massimizza l'informazione sulla soluzione completa e usa la probabilità di risolvere per scegliere tra domande equivalenti.
- **Proteggi gli indizi** è attivo come impostazione iniziale in Indagine, con obiettivo Stanza. Per ogni domanda puoi aprire il dettaglio del rischio e vedere quanto potrebbero imparare i singoli avversari su colpevole, arma e stanza. Disattiva la casella per usare la strategia precedente. La scelta si salva con la partita.
- **Probabilità di risolvere** indica quanto è probabile che dopo la domanda resti una sola soluzione. Contano sia il silenzio sia le risposte che, considerando chi ha passato e la carta mostrata, eliminano tutte le alternative. Anche una domanda con carte tue può essere decisiva. Per vincere devi ancora poter accusare prima degli altri.
- In **Partita → Altro → Modello comportamentale** puoi disattivare la preferenza per le carte già mostrate a te e tornare alla scelta casuale con **Applica modello**. La preferenza è attiva di default anche quando i pesi sulle ipotesi sono disattivati.
- Selezionare le stanze raggiungibili nel pannello Indagine; lasciare vuoto per tutte le stanze. Ogni ipotesi indica quante combinazioni ti aspetti di avere dopo la risposta ("da 12 a circa 4"): è la media, calcolata dall'informazione attesa (ogni bit dimezza le combinazioni).
- Usare il taccuino per vedere certezza, esclusioni, gruppi e probabilità.
- Se un evento contraddice i precedenti, l'avviso in alto spiega perché (per esempio "Peach non ha risposto, ma ha sicuramente Adler") e permette di correggerlo o eliminarlo: eliminarlo equivale a un turno saltato, quindi le deduzioni restano corrette. "Elimina" c'è anche quando si modifica un evento. Lo stesso vale per gli eventi impossibili da soli (per esempio non hai risposto pur avendo una carta chiesta); il modulo del Turno li segnala già prima di registrarli.
- Modificare o eliminare indizi dallo storico; esportare/importare JSON.
- Partita demo: carica i 28 turni precedenti alla soluzione della seconda partita della chat. Le carte mostrate da noi non esplicitamente confermate sono inserite come suggerito durante la conversazione; questo non modifica i vincoli logici. La demo riproduce 136 distribuzioni e 12 soluzioni; la domanda Scarlett/Pugnale/Sala da biliardo senza risposta produce 40 distribuzioni con una sola soluzione.

## Algoritmo

`engine.js`: programmazione dinamica carta per carta. Lo stato tiene quante carte mancano a ogni avversario, quali categorie hanno già la carta nella busta e quali gruppi "ha almeno una di queste carte" sono ancora aperti; gli stati che differiscono solo per quale carta è nella busta vengono uniti e la distribuzione congiunta della busta è ricostruita in un secondo passaggio. Conteggi e margini esatti, verificati contro il vecchio motore sulla partita classica e contro l'enumerazione completa su mazzi piccoli. Il modello comportamentale è euristico, non calibrato, e penalizza le ipotesi contenenti tre carte proprie; con il campionamento le probabilità pesate sono stime, la certezza resta logica.

La strategia calcola la riduzione attesa dell'entropia enumerando tutte le distribuzioni se distribuzioni × stanze candidate ≤ 40000. Altrimenti usa 5000 campioni riproducibili e considera equivalenti in modalità Tutto i guadagni entro 0,03 bit dal migliore. Per simulare la prossima risposta, con probabilità 0,8 sceglie in modo uniforme tra le carte già mostrate a te, se presenti, e altrimenti tra tutte le carte mostrabili. Il restante 0,2 è sempre uniforme tra tutte. Con una carta nota e una nuova si ottiene 90% contro 10%. È un'ipotesi euristica, indipendente dalle carte viste per caso e dai pesi sulle ipotesi passate. Non modifica i vincoli né il conteggio delle soluzioni.

Per ogni domanda, `resolve` somma le probabilità degli esiti che lasciano una sola busta possibile. Quando si campiona si verifica l'unicità sui vincoli completi per ogni esito candidato. Le frequenze restano stime e un esito raro potrebbe mancare dal campione. Il campo `win` conserva la probabilità della sola terna proposta.

Un'accusa sbagliata si conta forzando quelle tre carte nella busta e sottraendo; il campionamento scarta le buste escluse. Una carta vista è un vincolo di possesso. Se gli eventi sono incompatibili, una ricerca binaria sui prefissi indica il primo turno in contraddizione e se eliminarlo rende la partita coerente. Le probabilità della busta sono esatte rispetto al modello anche quando la strategia è campionata.

## Protezione degli indizi

Il motore confronta le domande sugli stessi scenari campionati fra le distribuzioni compatibili. Di norma ne usa 20 e si ferma a 6 quando tutti i rivali sono ancora lontani. Per ogni avversario attivo ricostruisce mano, passaggi, risposte pubbliche e carte ricevute (simulate se ignote). Una carta vista per caso da noi resta privata. A ogni nuova domanda il rivale osserva chi ha risposto o il silenzio. Solo chi chiede vede la carta.

Per ogni scenario e avversario il motore considera fino a 1024 distribuzioni dal suo punto di vista. Filtra quelle compatibili con la risposta pubblica e misura per categoria quanto cambia la distribuzione di probabilità (divergenza KL in bit dalla precedente). Se nel campione resta una sola soluzione o manca la risposta, ricontrolla i vincoli esatti. Il rischio è la frequenza stimata con cui almeno un avversario attivo scopre la soluzione grazie alla domanda mentre chi chiede non la scopre. Si escludono chi la sapeva già e i casi in cui possiamo accusare subito. Nessun caso osservato non garantisce rischio nullo.

Il punteggio è euristico. Al guadagno informativo personale sottrae la somma delle informazioni per categoria rivelate ai rivali (metà peso al più vicino e metà alla media del tavolo avversario). Aggiunge due volte la differenza tra la probabilità di risolvere e il rischio. Raggruppa i punteggi per passi di 0,05, mantenendo l'ordine precedente in caso di parità. Una soluzione garantita da tutte le risposte nell'enumerazione completa ha priorità.

Con una categoria si mantiene la tolleranza del 10% (minimo 0,03 bit sul campione). Con Tutto o se la categoria non offre più guadagno, si valutano alternative con almeno il 75% del miglior guadagno complessivo. La raccomandazione di partenza resta sempre disponibile. Con Stanza, salvo soluzione garantita, si cambia domanda solo se le stime per colpevole, arma e rischio non aumentano rispetto a quella raccomandazione.

## Sfida a sei giocatori

Eseguire `node simulate.js` oppure `node simulate.js tavolo6 24` per simulare 96 partite a sei giocatori. Il numero finale indica le distribuzioni. Scegliere un multiplo di tre per bilanciare le coppie di strategie presenti due volte al tavolo.

Ogni giocatore riceve tre carte. Per ogni distribuzione si disputano quattro partite, mantenendo le stesse mani e le stesse stanze disponibili a ciascun turno. Ogni strategia occupa ciascuno dei sei posti una volta. In una partita due strategie hanno due giocatori ciascuna, indipendenti e senza condivisione degli indizi. Il simulatore alterna le coppie su tre distribuzioni. Ogni strategia totalizza 144 partecipazioni su 24 distribuzioni. Le vittorie si misurano per partecipazione, le rivelazioni per domanda.

Come nella prova a quattro, si offrono due stanze casuali distinte a turno, si preferisce mostrare una carta già vista da chi chiede e si accusa solo con certezza, prima o dopo la propria domanda. Le statistiche sulle rivelazioni contano una volta ogni domanda che rende certo il colpevole o l'arma ad almeno un avversario mentre chi chiede resta senza soluzione. La simulazione non considera gli spostamenti sulla plancia. Le quattro partite sulla stessa distribuzione sono correlate.

| Strategia | Vittorie su 144 | Domande | Colpevole | Arma | Almeno uno dei due | Intera soluzione |
|---|---:|---:|---:|---:|---:|---:|
| Stanza | 19 (13,19%) | 443 | 13 | 17 | 28 (6,32%) | 11 |
| Stanza con protezione | 26 (18,06%) | 442 | 19 | 9 | 26 (5,88%) | 12 |
| Tutto | 22 (15,28%) | 446 | 24 | 30 | 46 (10,31%) | 11 |
| Tutto con protezione | 29 (20,14%) | 443 | 21 | 20 | 35 (7,90%) | 7 |

Tutto con protezione ha ottenuto tre vittorie in più di Stanza con protezione. Stanza con protezione ha rivelato meno spesso almeno uno dei due indizi, soprattutto grazie all'arma. Rispetto a Stanza senza protezione ha però svelato più spesso il colpevole e una volta in più l'intera soluzione. Il campione di 24 distribuzioni è troppo piccolo per stabilire una classifica definitiva.

## Sfida a quattro giocatori

Eseguire `node simulate.js tavolo 120` per ripetere le 480 partite. Ogni distribuzione è giocata quattro volte ruotando le strategie fra i posti. I primi 60 semi sono riservati alle prove esplorative. Ogni giocatore usa lo stesso motore con la propria mano e il proprio storico. Tutti preferiscono ripetere una carta già mostrata allo stesso giocatore. Ciascun turno offre due stanze casuali distinte. Si accusa con certezza all'inizio o alla fine del proprio turno.

| Strategia | Vittorie | Domande | Colpevole | Arma | Almeno uno dei due | Intera soluzione |
|---|---:|---:|---:|---:|---:|---:|
| Stanza | 90 | 1962 | 60 | 47 | 100 | 26 |
| Stanza con protezione | 93 | 1969 | 42 | 29 | 68 | 22 |
| Tutto | 135 | 1981 | 82 | 106 | 160 | 30 |
| Tutto con protezione | 162 | 1990 | 60 | 66 | 113 | 8 |

Le ultime quattro colonne contano le domande che hanno reso certo il rispettivo indizio ad almeno un avversario mentre chi chiedeva rimaneva senza soluzione. Il simulatore controlla gli indizi effettivi di ogni partecipante prima e dopo la domanda. Una domanda può svelare sia arma sia colpevole. Le 480 partite derivano da 120 distribuzioni e non sono indipendenti. Il confronto non include i tempi di movimento sulla plancia né giocatori umani.

## Confronto su partite simulate

Per isolare i primi due miglioramenti (carte ripetute e probabilità di risolvere) il confronto seguente disattiva la simulazione dei rivali. Per confrontare il motore con la versione precedente dalla radice del repository con la cronologia Git disponibile, eseguire in una shell POSIX

```sh
baseline_dir=$(mktemp -d)
git show 8c8e8c6:engine.js > "$baseline_dir/engine.js"
node simulate.js "$baseline_dir/engine.js" 300 stanza
node simulate.js "$baseline_dir/engine.js" 300 tutto
node simulate.js uniforme 300 stanza
```

L'ultimo comando confronta il nuovo motore senza e con la preferenza per le carte già mostrate. Il simulatore usa gli stessi 300 semi per ogni scenario. Cambia a rotazione il posto del motore tra quattro giocatori con mazzo classico. Ogni turno offre due stanze casuali distinte, senza simulare la plancia. I tre avversari deducono con gli stessi vincoli logici e scelgono casualmente tra le carte ancora candidate, usando anche carte proprie per categorie risolte. Ogni giocatore vede solo i propri indizi privati e gli eventi pubblici. Tutti rispondono secondo la regola dello scenario. In “Ripetizione” ripropongono sempre una carta già mostrata a chi chiede, quando possibile. In “Casuale” estraggono a sorte tra tutte le carte mostrabili.

Vince il primo giocatore che conosce con certezza la soluzione all'inizio o alla fine del proprio turno. Per misurare il tempo di deduzione si continua anche dopo la vittoria di un avversario. Le partite ancora irrisolte dopo 24 turni personali pesano 25 nella media. I risultati descrivono queste condizioni simulate e non misurano il gioco su plancia o contro persone.

| Obiettivo | Risposte | Vittorie su 300 prima → dopo | Turni medi prima → dopo | Irrisolte prima → dopo |
|---|---|---:|---:|---:|
| Stanza | Ripetizione | 32 → 109 | 8,183 → 5,777 | 16 → 0 |
| Stanza | Casuale | 33 → 108 | 8,147 → 5,763 | 15 → 0 |
| Tutto | Ripetizione | 107 → 109 | 5,587 → 5,583 | 0 → 0 |
| Tutto | Casuale | 107 → 108 | 5,590 → 5,590 | 0 → 0 |

Con Stanza il vantaggio osservato deriva soprattutto dalla priorità data alle risposte decisive prima della discrezione. Isolando la preferenza per le carte già mostrate si guadagnano due vittorie e se ne perdono due in ciascuno scenario. Il totale resta quindi 109 e 108. Con Tutto le differenze osservate sono troppo piccole per concludere che il nuovo motore sia più forte.

## Sorgenti e test

```sh
node build.js
node test.js
```

`ui.html` è il template (markup e stile), `app.js` l'interfaccia, `demo.js` il replay, `engine.js` il motore; `index.html` è la build autonoma. Test Node verificati. Interfaccia testata con Chromium tramite caricamento diretto del contenuto; l'ambiente di test blocca la navigazione locale, quindi persistenza su origin reale e installazione PWA non sono state validate. Nessun riconoscimento automatico delle immagini in questa versione. Nessun backend. Repository personale predisposto per GitHub Pages. Il prototipo usa JavaScript nativo, non ancora Nuxt/Vue. Il motore è separato per una futura migrazione.
