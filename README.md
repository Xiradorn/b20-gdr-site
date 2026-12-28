# B20 GDR

Un drago, una taverna e sei mondi da esplorare. Il sito presenta la [community B20](https://www.twitch.tv/b20gdr) in cinque capitoli. Un portale accompagna chi legge dalla scena iniziale al tavolo di gioco. Si può scegliere un personaggio, preparare una sessione, rivedere le avventure del [canale YouTube](https://www.youtube.com/@b20-gdr) e affidare al dado il finale della propria storia.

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
- `src/worlds.js` presenta i sei giochi di [B20GDR Tools](https://b20gdr.xiradorn.it/). Dungeons & Dragons è selezionato all’apertura. Seguono Vampire, Dishonored, Cyberpunk RED, Werewolf e Hunter. Ogni mondo ha un ritratto e tre collegamenti dedicati alla scheda, al tiradadi e a uno strumento del gioco. Per cambiare mondo puoi scegliere un ritratto, usare i tasti freccia o scorrere di lato sulla descrizione con il dito.
- `src/tales.js` raccoglie i sei racconti originali. Selezionando un gioco cambia la scena nel capitolo finale. Chi arriva direttamente al dado incontra il drago. Il D20 di B20 sceglie fra cinque possibili esiti narrativi per ogni mondo. Per i tiri di gioco si usano i regolamenti e i tiradadi del portale.
- `src/main.js` coordina le scene, la navigazione e il lettore. `src/atmosphere.js` genera la nebbia e le braci, `src/ravens.js` anima il volo dei corvi e `src/dial.js` disegna l’astrolabio del portale.
- `src/die.js` costruisce il D20. Le texture sono generate in locale. Il dado accetta trascinamento, clic, Invio e barra spaziatrice. Senza WebGL il disegno usa Canvas 2D.
- `public/art/` contiene le illustrazioni WebP. I [prompt delle illustrazioni](docs/illustrazioni.md) documentano la direzione artistica. Il simbolo vettoriale del sito si trova in `public/sigil.svg`.

## Animazioni

Lo scorrimento della pagina rimane nativo. Il portale e il D20 distribuiscono i cambiamenti di posizione su più fotogrammi per attenuare gli scatti della rotellina. I collegamenti ai capitoli, la lettura da tastiera e i gesti sul telefono restano disponibili durante le transizioni.

- `src/motion.js` e `src/motion.css` coordinano l’ingresso dei titoli, l’indicatore del menu, l’ingresso laterale del libro e delle copertine, i riflessi sui ritratti e la risposta dei pulsanti al puntatore.
- `src/dragon.js` calcola il getto di fuoco, il fumo e le scintille nella scena iniziale con WebGL 2. Avvicinare il puntatore al drago anticipa il prossimo soffio.
- `src/armillary.js` modella in Three.js gli anelli di ottone e le dodici gemme del portale. Gli anelli ruotano con lo scorrimento e si inclinano seguendo il puntatore. Il quadrante in SVG resta visibile anche senza WebGL.
- `src/dial.js` disegna il bordo luminoso del passaggio in taverna. In `src/tavern.js` le luci e il percorso sulla mappa seguono l’inquadratura.
- `src/gallery.js` e `src/library.css` animano la galleria e i risultati visibili. Le scie del lancio finale in `src/die-fx.js` riprendono il colore del mondo scelto.

Il sito rispetta la preferenza di movimento ridotto anche quando cambia a pagina aperta. Su dispositivi privi di WebGL rimangono disponibili i controlli, i racconti e il lancio del dado su Canvas 2D.

![Il portale con gli anelli in ottone al passaggio fra il drago e la taverna](docs/portale.jpg)

## Archivio video

Al 28 dicembre 2026 il catalogo raccoglie tutti i 47 video pubblici della [playlist dei caricamenti di B20](https://www.youtube.com/playlist?list=UUq9k55wotX360jYIPsFn0LQ), suddivisi in 40 giocate, 6 gameplay e un film. Puoi sfogliare le 16 copertine con le frecce, il tocco o il trackpad. Se trascini le copertine con il mouse, al rilascio rallentano e si allineano alla più vicina. Le raccolte si aprono in ordine cronologico. Da “Tutti i video” puoi filtrare per categoria, ordinare per data e cercare per avventura o episodio. Il lettore YouTube si carica solo quando si sceglie un video e offre anche il collegamento esterno.

Il catalogo è statico e si aggiorna manualmente. Per aggiungere una nuova sessione, inserisci in `src/catalog.js` un elemento in `episodes` con ID YouTube, titolo, data in formato `YYYY-MM-DD` e durata. Per una nuova serie aggiungi una voce con uno `slug` univoco e un tipo tra `gdr`, `gameplay` e `film`. Associa la copertina in `src/library.css`. Se usi un trittico, indica pannello e ritaglio anche in `src/gallery.js`. Aggiorna i conteggi attesi in `tests/site.test.js`, ricompila e pubblica la nuova build.

## Verifiche

```sh
npx playwright install chromium
npm test
```

I test compilano la versione pubblicabile e la caricano in Chromium senza richieste a servizi esterni. Verificano la continuità del movimento del portale nei due sensi, il trascinamento delle copertine, i gesti sullo schermo tattile, il menu mobile e da tastiera, l’archivio, i filtri, la chiusura del lettore, i collegamenti ai giochi, il movimento ridotto, le sei storie e il risultato del dado con WebGL e Canvas 2D. Il lettore remoto è simulato. Per usare un eseguibile Chromium già disponibile puoi indicarne il percorso nella variabile `CHROMIUM_PATH`.

## Risorse di terze parti

I font Cormorant Garamond, Cinzel e Manrope sono inclusi nella build tramite Fontsource. Le licenze dei caratteri e di Three.js si trovano in [public/licenses](public/licenses/).
