# B20 GDR

Un drago, una taverna e sei mondi da esplorare. Il sito presenta la [community B20](https://www.twitch.tv/b20gdr) in cinque capitoli. Un D20 esce dalle braci, apre il portale e rotola sulla mappa della taverna. Seguilo fino al sigillo del grimorio e scegli in quale mondo giocare. Si può scegliere un personaggio, preparare una sessione, rivedere le avventure del [canale YouTube](https://www.youtube.com/@b20-gdr) e affidare al dado il finale della propria storia.

![Inizio del viaggio con il drago di B20](docs/inizio.jpg)

## Sviluppo

Il progetto usa Vite, JavaScript, WebGL 2 e Three.js. Per riprodurre l’ambiente di sviluppo usa Node.js 24 con npm.

```sh
npm ci
npm run dev
```

Per compilare il sito e provarlo in locale esegui questi comandi.

```sh
npm run build
npm run preview
```

Per la pubblicazione su un hosting statico copia il contenuto di `dist/`. I percorsi relativi consentono di servire il sito anche da una sottocartella. La pubblicazione del codice su GitHub e la messa online del sito sono operazioni separate.

Con il consenso per i video, il sito servito via HTTP o HTTPS incorpora il lettore YouTube nella modale, sia per il film sia per gli episodi. Il lettore viene rimosso alla chiusura.

Per creare una copia apribile con un doppio clic usa `npm run build:standalone`. Mantieni insieme `preview/B20.html` e `preview/privacy.html`. I due file incorporano font, immagini e JavaScript. Le scelte tra pagine sono condivise solo se il browser fornisce la stessa memoria locale, come avviene servendo la build via HTTP. Per guardare i video nella modale anche da questo file, dopo la build avvia `npm run preview` e lascialo in esecuzione. Al clic su un video, il file carica nella modale la pagina `b20-player.html` da `http://127.0.0.1:4173`. In questo modo il browser invia il [referente HTTP richiesto da YouTube](https://developers.google.com/youtube/iframe_api_reference#onError). Se il server locale è spento puoi avviarlo e selezionare “Riprova” oppure aprire il video sul canale. La visione richiede una connessione a Internet.

## Privacy, accessibilità e ricerca

- [Informativa e contatti](privacy.html) e [pannello delle preferenze](src/consent.js) sono condivisi fra le pagine del sito. La X equivale a un rifiuto. Il browser ricorda le scelte per sei mesi in `b20:consent:v1`. Il rifiuto della ripresa cancella i punti di visione. Evita richieste, immagini e connessioni preventive verso fornitori facoltativi prima del consenso.
- Gli utenti possono ridurre il movimento dalla schermata iniziale. La preferenza di sistema ha la precedenza. Per verificare la navigazione, prova anche Tab, Maiusc+Tab, Invio ed Esc con banner e finestre aperti.
- Gli URL canonici, le anteprime social, i dati strutturati, `public/robots.txt` e `public/sitemap.xml` indicano `https://b20-gdr.xiradorn.chatgpt.site/`. L’accesso privato impedisce l’indicizzazione pubblica. Prima di cambiare il dominio principale aggiorna questi URL nelle due pagine e nei file pubblici, poi adegua i test.
- Prima della pubblicazione conferma l’identità del titolare, i fornitori, le condizioni di hosting, le garanzie sui trasferimenti e i tempi di conservazione. Adatta l’informativa se il sito viene ospitato altrove.

## Contenuti

- In `index.html` si aggiornano i testi, i profili social, il [calendario delle dirette](https://www.twitch.tv/b20gdr/schedule) e l’[invito al gruppo Telegram](https://telegram.me/+_pBK8nBBIWlhOGRk).
- `src/worlds.js` presenta i sei giochi di [B20GDR Tools](https://b20gdr.xiradorn.it/). Dungeons & Dragons è selezionato all’apertura. Seguono Vampire, Dishonored, Cyberpunk RED, Werewolf e Hunter. Ogni mondo ha un ritratto e tre collegamenti dedicati alla scheda, al tiradadi e a uno strumento del gioco. Per cambiare mondo puoi trascinare il panorama, scorrere di lato sul touch screen o sul trackpad, selezionare un ritratto o usare i tasti freccia. Con Home e Fine raggiungi il primo e l’ultimo gioco.
- `src/tales.js` raccoglie i sei racconti originali. Selezionando un gioco cambia la scena nel capitolo finale. Chi arriva direttamente al dado incontra il drago. Il D20 di B20 sceglie fra cinque possibili esiti narrativi per ogni mondo. Per i tiri di gioco si usano i regolamenti e i tiradadi del portale.
- `src/main.js` coordina le scene, la navigazione e il lettore. `src/atmosphere.js` genera la nebbia e le braci, `src/ravens.js` anima il volo dei corvi e `src/dial.js` disegna l’astrolabio del portale.
- `src/die.js` costruisce il D20. Le texture sono generate in locale. Il dado accetta trascinamento, clic, Invio e barra spaziatrice. Senza WebGL il disegno usa Canvas 2D.
- `public/art/` contiene le illustrazioni WebP. I [prompt delle illustrazioni](docs/illustrazioni.md) documentano la direzione artistica. Il simbolo vettoriale del sito si trova in `public/sigil.svg`.

## Animazioni

Lo scorrimento della pagina rimane nativo. Il portale e il D20 distribuiscono i cambiamenti di posizione su più fotogrammi per attenuare gli scatti della rotellina. I collegamenti ai capitoli, la lettura da tastiera e i gesti sul telefono restano disponibili durante le transizioni.

- `src/motion.js` e `src/motion.css` coordinano l’ingresso dei titoli, l’indicatore del menu, l’ingresso laterale delle scene e delle copertine, i riflessi sui ritratti e la risposta dei pulsanti al puntatore.
- `src/intro.js` e `src/intro.css` animano l’astrolabio dei sei mondi all’apertura della pagina iniziale e a ogni ricarica, anche se il browser ripristina un capitolo già aperto. Il prologo dura circa 3,5 secondi. Attende l’immagine del drago e i caratteri principali per un massimo di 5,5 secondi prima di lasciare spazio al sito. Un tocco, un tasto o la rotellina lo saltano. I link diretti ai capitoli, la navigazione avanti e indietro e la preferenza di movimento ridotto lo escludono.
- `src/brand.js` anima il sigillo B20 in testata e a fondo pagina. Il D20 compie un giro, mostra il 20 e torna al simbolo originale. Il lancio dura 1,8 secondi e si può ripetere passando il mouse, raggiungendo il logo con Tab o toccandolo. [Guarda l’animazione ingrandita](docs/logo-b20.gif).
- `src/dragon.js` calcola il getto di fuoco, il fumo e le scintille nella scena iniziale con WebGL 2. Due filamenti si avvolgono attorno alla scia della spada mentre un riflesso segue la firma dorata sotto il titolo. `src/ward.js` proietta in prospettiva lo scudo del D20. Due luci ne percorrono il bordo e l’incisione si dissolve in scintille. Il soffio e lo scudo funzionano anche senza WebGL. Quando il drago è a riposo, passare il mouse o toccare il drago o la spada anticipa la prossima fiammata. La camera, la luce tra le nuvole e le scintille si muovono a velocità diverse.
- `src/wind.js` anima l’ala visibile del drago e i lembi del mantello. Due superfici 3D usano i dettagli dell’illustrazione originale. L’ala si flette lentamente a partire dalla spalla. Le onde sul tessuto viaggiano dal collo verso gli orli, con un lieve rinforzo durante il soffio. I due movimenti condividono il canvas WebGL e l’orologio della scena con le nuvole. Le nubi alte scorrono più lentamente dei banchi di nebbia nella valle. Senza WebGL, ala, mantello e nuvole restano quelli dell’illustrazione di base.
- `src/atmosphere.js` compone i raggi fra le nuvole, le sfumature per la leggibilità del testo, la nebbia e il fuoco nello stesso passaggio WebGL. I colori provengono dalle variabili CSS `--shade-x` e `--shade-y`. Ogni colore esadecimale o trasparente ha una posizione in percentuale. La superficie grafica mantiene le dimensioni interne della prima inquadratura anche quando ruoti il telefono. Gli shader riallineano le coordinate al nuovo orientamento. Se WebGL si interrompe, CSS e Canvas 2D mantengono visibile la scena fino al ripristino.
- `src/armillary.js` modella in Three.js gli anelli di ottone e le dodici gemme del portale. Gli anelli ruotano con lo scorrimento e si inclinano seguendo il puntatore. Il quadrante in SVG resta visibile anche senza WebGL.
- `src/dial.js` disegna il bordo luminoso del passaggio in taverna. In `src/tavern.js` le luci e il percorso sulla mappa seguono l’inquadratura.
- `src/gallery.js` e `src/library.css` animano la galleria e i risultati visibili. Le scie del lancio finale in `src/die-fx.js` riprendono il colore del mondo scelto.

Il sito rispetta la preferenza di movimento ridotto anche quando cambia a pagina aperta. Su dispositivi privi di WebGL rimangono disponibili i controlli, i racconti e il lancio del dado su Canvas 2D.

![Il portale con gli anelli in ottone al passaggio fra il drago e la taverna](docs/portale.jpg)

## I mondi e il grimorio

Il mondo scelto cambia i colori del menu, la luce del dado e la storia finale. Alla voce “Giochi e strumenti” ogni panorama ha una breve scena introduttiva. “Apri il grimorio” porta alla pagina del gioco attivo. I sei segnalibri e il gesto laterale sul libro consentono di cambiare regolamento senza tornare ai ritratti. Lo scorrimento verticale resta libero.

![Vampire e la selezione dei sei mondi](docs/mondi.jpg)

- `src/voyage.js` ricava la traiettoria del D20 dalla posizione della mappa, del sigillo e del dado finale. La versione in viaggio usa la stessa geometria di Three.js del dado interattivo, proiettata su un piccolo canvas 2D. In modalità a movimento ridotto il viaggio è disattivato.
- `src/worlds.js` e `src/worlds.css` gestiscono la selezione e lo scorrimento con CSS Scroll Snap. Il modulo `src/drag.js` aggiunge il trascinamento col mouse sia ai mondi sia alla galleria. `src/climate.js` disegna su un solo canvas le braci, i petali, i corvi, la pioggia, le lucciole e la cenere. Si ferma fuori schermo.
- `src/scene-lights.js` usa lo stesso canvas per i riflessi sulla spada e sulla spilla di D&D, la luna e i rubini di Vampire, il vapore e le lenti di Dishonored, i neon di Cyberpunk RED, il respiro di Werewolf e il fuoco tra gli archi di Hunter. I dettagli seguono il ritaglio e lo zoom di ciascun dipinto. Il movimento si ferma anche con una modale aperta, nella scheda in secondo piano o con la preferenza di movimento ridotto.
- `src/world-depth.js` separa la sagoma del personaggio dallo sfondo. La prospettiva varia con la distanza fra paesaggio, ritratto e particelle. Un tocco o il puntatore spostano la luce sui metalli e sulle pietre. Anche nella scena iniziale la luce segue il gesto.
- `src/living-worlds.js` anima il respiro, le ciocche, le pieghe e il pelo. I battiti delle palpebre riguardano D&D, Vampire, Cyberpunk RED e Hunter. I contorni, le articolazioni e i riflessi usano le coordinate delle illustrazioni riportate a 860 unità di larghezza.
- `src/world-transitions.js` trasforma le particelle al confine tra due dipinti. Il gesto laterale ne controlla l’avanzamento anche tornando indietro. Le miniature consentono di saltare direttamente tra mondi distanti.
- `src/grimoire.js` costruisce il volume e anima le pagine con Three.js. L’inchiostro segue le fibre della carta e le sei rune di `src/incantation.js` si sollevano durante lo sfoglio. Le texture si preparano quando il libro è vicino. A libro fermo si interrompe il rendering. In assenza di WebGL si può sfogliare l’edizione illustrata su Canvas 2D. La modalità a movimento ridotto mostra subito la pagina completa.
- Per aggiungere un mondo, aggiorna i dati, il panorama e i ritratti in `src/worlds.js` e `src/worlds.css`, i moduli degli effetti descritti sopra, il racconto in `src/tales.js`, il segnalibro in `src/grimoire.js` e il conteggio in `index.html`.

![Il grimorio aperto su Cyberpunk RED](docs/grimorio.jpg)

[Guarda lo sfoglio del grimorio e la comparsa delle rune](docs/grimorio.gif)

## La taverna e la galleria cinematografica

Nella [taverna](docs/taverna.md) i ritratti di Xiradorn e BohemyCake aprono due schede. Puoi scegliere un’avventura, vedere il film, consultare la bacheca, salvare il calendario Twitch e raggiungere la compagnia su Telegram.

![La taverna con i ritratti e la bacheca di B20](docs/taverna.jpg)

La selezione di partenza comprende 40 giocate, cinque gameplay e un film, per un totale di 46 video distribuiti su 15 copertine. Le raccolte si sfogliano trascinando, con le frecce o con il tocco. Ogni campagna ha un prologo illustrato e l’elenco cronologico degli episodi. In “Tutti i video” si può filtrare per mondo e categoria, ordinare per data e cercare per avventura o episodio.

![Furto al Museo con la cronologia degli episodi](docs/campagna.jpg)

- La [sincronizzazione YouTube](docs/youtube.md) controlla i caricamenti ogni ora tramite GitHub Actions. Il sito legge gli aggiornamenti solo con il consenso per il catalogo. Se GitHub non risponde, usa il catalogo incorporato. Il retrogaming è escluso anche dalle importazioni successive.
- `src/gallery.js` gestisce le copertine e le schede. Sul desktop, “Anteprime YouTube” abilita le anteprime al passaggio del mouse. Sono disattivate con il movimento ridotto, nei browser che segnalano risparmio dati e nel file locale.
- `src/cinema.js` e `src/cinema.css` gestiscono la modale del film e delle giocate. Il codice del lettore è condiviso in `src/youtube-player.js`. Il player si carica quando il visitatore sceglie un video o attiva e usa le anteprime. La ripresa, se autorizzata insieme a YouTube, sfrutta la [YouTube IFrame API](https://developers.google.com/youtube/iframe_api_reference). I punti di visione degli ultimi 100 video restano nel browser, nella chiave `b20:visione:v1`. Se la memoria locale è disabilitata rimangono disponibili fino alla chiusura della pagina.
- Per personalizzare una copertina, aggiorna la scheda in `src/catalog.js` e l’illustrazione in `src/library.css`. Se usi un trittico, indica pannello e ritaglio anche in `src/gallery.js`.

## I personaggi della Stagione I

In “Le giocate”, dopo il film, `#personaggi` raccoglie 35 ritratti delle otto avventure di D&D. Scegli un’avventura e sfoglia i PG con le miniature, le frecce o un gesto laterale sul ritratto. Da tastiera, una volta raggiunte le miniature con Tab, usa le frecce oppure Home e Fine. “Guarda gli episodi” apre le puntate del gruppo scelto. Le due parti della Forgia di Mefisto hanno gruppi e puntate separati.

Il pulsante con il titolo dell’avventura apre un indice illustrato. Usa le frecce su e giù o digita le prime lettere del titolo. Invio conferma la scelta ed Esc chiude l’indice lasciando invariato il personaggio. Su schermi bassi si può scorrere l’elenco anche con un dito.

Il file [src/season.js](src/season.js) raccoglie i nomi, i profili, i ritratti e le formazioni. Ogni avventura usa lo stesso identificativo del [catalogo](src/catalog.js). Per ciascun ritratto, `hero` indica il dipinto alla risoluzione di origine e `thumb` la miniatura da 240 pixel. Il sito carica il dipinto del personaggio selezionato e usa le miniature per la fila dei comandi. L’anteprima locale incorpora tutti i file.

Subito sotto i PG, `#special` presenta Orim, Cuorescuro e Il Gatto in una seconda galleria a tutta larghezza, con un collegamento al film. Puoi scorrere tra le due gallerie o usare i collegamenti “Special” e “Personaggi”. Le selezioni sono indipendenti e restano memorizzate per ogni avventura finché resti nella pagina.

[src/portrait-stage.js](src/portrait-stage.js) regola il taglio dei dipinti e le luci in funzione dello schermo. La camera segue lo scorrimento. Le animazioni si fermano quando lo slider esce dallo schermo, la pagina passa in secondo piano o si apre un dialogo. Con la preferenza di movimento ridotto puoi sfogliare i ritratti senza transizioni.

## Verifiche

```sh
npx playwright install chromium webkit
npm test
```

I test compilano la versione pubblicabile e l’anteprima locale e le caricano in Chromium senza richieste a servizi esterni. Verificano il prologo iniziale e la ricarica nella stessa scheda, la continuità del movimento del portale nei due sensi, il tragitto del D20, il trascinamento di mondi e copertine, la selezione al cambio di orientamento, i gesti sullo schermo tattile, i segnalibri del grimorio, il menu mobile e da tastiera, l’archivio, i filtri, la chiusura del lettore, i collegamenti ai giochi, il movimento ridotto, le sei storie, i ritratti della taverna, la ripresa degli episodi, l’importazione di nuove campagne, l’esclusione del retrogaming e il risultato del dado con WebGL e Canvas 2D. Il lettore remoto è simulato. Per usare un eseguibile Chromium già disponibile puoi indicarne il percorso nella variabile `CHROMIUM_PATH`.

Se WebKit è installato, la suite controlla anche la hero su uno schermo tattile simulato. Verifica la rotazione durante la fiammata, il movimento ridotto, il ritorno dalla taverna e la sospensione delle animazioni quando l’illustrazione esce dallo schermo. La prova in Chromium simula la perdita e il ripristino di WebGL.

### Fluidità su iPhone

La hero e il mondo in primo piano regolano la qualità degli effetti in modo indipendente. Se diversi fotogrammi rallentano nell’arco di mezzo secondo, il sito riduce gradualmente il dettaglio di nuvole e nebbia, la complessità dello scudo e la densità delle particelle. Dopo almeno tre secondi di stabilità torna a provare un livello superiore. La superficie visibile della hero mantiene la stessa risoluzione e la fiammata resta animata a ogni fotogramma. Su WebKit per telefoni ad alta densità il dipinto e gli effetti condividono la stessa superficie.

Per una prova in Safari, aggiungi `?fps=1` all’indirizzo della pagina, prima di un eventuale `#strumenti`. Dopo il prologo appare un contatore che puoi chiudere con un tocco. Nella hero e nei sei mondi indica anche la qualità attiva (Alta, Media o Leggera). Ogni secondo conta i richiami di `requestAnimationFrame`. Su uno schermo a 120 Hz la frequenza dei richiami può superare quella dei singoli effetti. Il contatore si ferma in secondo piano e non salva o trasmette dati.

Per confrontare la fiammata e i sei mondi con un’anteprima precedente, salva il vecchio HTML in `tmp/prima.html` ed esegui questi comandi.

```sh
npm run build:standalone
node scripts/hero-profile.js --worlds tmp/prima.html preview/B20.html
```

Il programma usa WebKit, oppure Chromium con la variabile `ENGINE=chromium`. Senza `--worlds` misura solo la fiammata. Riporta la frequenza media e gli intervalli fra i richiami del browser in millisecondi. A 60 FPS un fotogramma dura circa 16,7 ms. Il 95° percentile aiuta a individuare gli scatti che la media può nascondere. Lo schermo simulato dipende dal computer e dal suo carico di lavoro.

## Risorse di terze parti

I font Cormorant Garamond, Cinzel e Manrope sono inclusi nella build tramite Fontsource. Le licenze dei caratteri e di Three.js si trovano in [public/licenses](public/licenses/).
