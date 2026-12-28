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

Per creare una copia autonoma apribile con un doppio clic usa `npm run build:standalone`. Il file `preview/B20.html` incorpora font, immagini e JavaScript. In questa versione locale i video si aprono sul canale YouTube. Servono Internet e l’accesso ai servizi esterni per guardare i video e seguire i link social.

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
- `src/dragon.js` calcola il getto di fuoco, il fumo e le scintille nella scena iniziale con WebGL 2. Avvicinare il puntatore al drago anticipa il prossimo soffio.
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
- `src/grimoire.js` costruisce il volume, disegna la pergamena e anima le pagine con Three.js. Le texture si preparano quando il libro è vicino. A libro fermo si interrompe il rendering WebGL. In assenza di WebGL si può sfogliare l’edizione illustrata su Canvas 2D.
- Per aggiungere un mondo, aggiorna i dati, il panorama e i ritratti in `src/worlds.js` e `src/worlds.css`, il racconto in `src/tales.js`, il segnalibro in `src/grimoire.js` e il conteggio in `index.html`.

![Il grimorio aperto su Cyberpunk RED](docs/grimorio.jpg)

## Archivio video

Al 28 dicembre 2026 il catalogo raccoglie tutti i 47 video pubblici della [playlist dei caricamenti di B20](https://www.youtube.com/playlist?list=UUq9k55wotX360jYIPsFn0LQ), suddivisi in 40 giocate, 6 gameplay e un film. Puoi sfogliare le 16 copertine con le frecce, il tocco o il trackpad. Se trascini le copertine con il mouse, al rilascio rallentano e si allineano alla più vicina. Le raccolte si aprono in ordine cronologico. Da “Tutti i video” puoi filtrare per categoria, ordinare per data e cercare per avventura o episodio. Il lettore YouTube si carica solo quando si sceglie un video e offre anche il collegamento esterno.

Il catalogo è statico e si aggiorna manualmente. Per aggiungere una nuova sessione, inserisci in `src/catalog.js` un elemento in `episodes` con ID YouTube, titolo, data in formato `YYYY-MM-DD` e durata. Per una nuova serie aggiungi una voce con uno `slug` univoco e un tipo tra `gdr`, `gameplay` e `film`. Associa la copertina in `src/library.css`. Se usi un trittico, indica pannello e ritaglio anche in `src/gallery.js`. Aggiorna i conteggi attesi in `tests/site.test.js`, ricompila e pubblica la nuova build.

## Verifiche

```sh
npx playwright install chromium
npm test
```

I test compilano la versione pubblicabile e la caricano in Chromium senza richieste a servizi esterni. Verificano la continuità del movimento del portale nei due sensi, il tragitto del D20, il trascinamento di mondi e copertine, la selezione al cambio di orientamento, i gesti sullo schermo tattile, i segnalibri del grimorio, il menu mobile e da tastiera, l’archivio, i filtri, la chiusura del lettore, i collegamenti ai giochi, il movimento ridotto, le sei storie e il risultato del dado con WebGL e Canvas 2D. Il lettore remoto è simulato. Per usare un eseguibile Chromium già disponibile puoi indicarne il percorso nella variabile `CHROMIUM_PATH`.

## Risorse di terze parti

I font Cormorant Garamond, Cinzel e Manrope sono inclusi nella build tramite Fontsource. Le licenze dei caratteri e di Three.js si trovano in [public/licenses](public/licenses/).
