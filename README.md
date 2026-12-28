# B20 GDR

Un drago, una taverna e un dado a venti facce. Il sito presenta la [community B20](https://www.twitch.tv/b20gdr) attraverso quattro capitoli. Un portale segue lo scorrimento e accompagna chi legge dalla scena iniziale al tavolo di gioco. Le copertine aprono le registrazioni sul [canale YouTube](https://www.youtube.com/@b20-gdr). Nel finale il lancio del dado decide come si conclude l’incontro con il drago.

![Il drago e il viandante](public/art/hero.webp)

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

- In `index.html` si aggiornano testi, profili social, [calendario delle dirette](https://www.twitch.tv/b20gdr/schedule) e inviti a [Discord](https://discord.gg/mCkHk3qazp) e [Telegram](https://telegram.me/+_pBK8nBBIWlhOGRk).
- Per sostituire una giocata, aggiorna il link della copertina, il suo attributo `data-video`, l’immagine, il titolo e la sinossi. Il lettore YouTube viene caricato al clic. Il collegamento diretto resta disponibile nel riquadro del video.
- `src/main.js` coordina le scene, la navigazione e le cinque possibili conclusioni narrative del lancio.
- `src/atmosphere.js` genera nebbia e braci. `src/dial.js` disegna l’astrolabio del portale.
- `src/die.js` costruisce il D20. Le texture sono generate in locale. Il dado accetta trascinamento, clic, Invio e barra spaziatrice. Senza WebGL il disegno usa Canvas 2D.
- `public/art/` contiene le illustrazioni WebP. I [prompt delle illustrazioni](docs/illustrazioni.md) documentano la direzione artistica. Il simbolo vettoriale del sito si trova in `public/sigil.svg`.

## Verifiche

```sh
npx playwright install chromium
npm test
```

I test compilano la versione pubblicabile e la caricano in Chromium senza richieste a servizi esterni. Coprono l’apertura del portale, il menu mobile, la chiusura del lettore, la preferenza di movimento ridotto e il risultato del dado con WebGL e Canvas 2D. Il lettore remoto è simulato. Per usare un eseguibile Chromium già disponibile puoi indicarne il percorso nella variabile `CHROMIUM_PATH`.

## Risorse di terze parti

I font Cormorant Garamond, Cinzel e Manrope sono inclusi nella build tramite Fontsource. Le licenze dei caratteri e di Three.js si trovano in [public/licenses](public/licenses/).
