# Aggiornamenti YouTube

Il [workflow di B20](../.github/workflows/youtube.yml) controlla il [feed pubblico del canale](https://www.youtube.com/feeds/videos.xml?channel_id=UCq9k55wotX360jYIPsFn0LQ) al minuto 17 di ogni ora. Puoi avviarlo anche da **Actions → Aggiorna i video YouTube di B20 → Run workflow** sul ramo `main`.

GitHub Actions esegue i test, legge i nuovi caricamenti e salva un commit solo se cambia [l’archivio automatico](../src/youtube.json). Se il feed del canale è indisponibile, prova anche il [feed della playlist dei caricamenti](https://www.youtube.com/feeds/videos.xml?playlist_id=UUq9k55wotX360jYIPsFn0LQ) e verifica il canale di ogni video. Al workflow basta il permesso `contents: write` per pubblicare quel file su `main`. I feed sono accessibili senza chiavi API o segreti personalizzati.

## Come arrivano i video in galleria

La build include sia le [schede curate](../src/catalog.js) sia gli aggiornamenti disponibili al momento della compilazione. Anche una copia già distribuita, compresa `preview/B20.html`, può ricevere i nuovi video. Solo dopo il consenso agli aggiornamenti del catalogo, [il modulo della galleria](../src/updates.js) legge il [JSON pubblico](https://raw.githubusercontent.com/Xiradorn/b20-gdr-site/main/src/youtube.json) senza inviare credenziali e lo integra con i dati locali. Con un errore, dati malformati o un’attesa oltre 3,5 secondi, rimane disponibile il catalogo incorporato.

- L’archivio automatico contiene un elenco di record con `id`, `title` e `date` in formato `YYYY-MM-DD`. Può essere vuoto quando tutti i video recenti hanno già una scheda.
- L’ID YouTube identifica ogni video una sola volta. Per personalizzare titolo, durata, ordine editoriale o copertina, usa lo stesso ID in `src/catalog.js` e ripubblica la build. La scheda curata ha sempre la precedenza.
- Per una serie esistente conviene mantenere il nome della campagna nel titolo YouTube. Per una nuova serie usa un titolo ricorrente come **La città sommersa | Sessione 1 – D&D**. Gli episodi riconosciuti vengono raggruppati e ordinati per data. I titoli senza una categoria riconoscibile rimangono disponibili tra tutti i video. Il feed non fornisce la durata.
- Il retrogaming è escluso sia in fase di importazione sia in galleria. Il filtro riconosce le grafie con spazi e trattini, la serie *Rotta verso l’Assurdo!*, *Monkey Island* e l’ID del primo episodio anche se viene rinominato. Gli altri gameplay restano disponibili.

## Verifiche e recupero

Con Node.js 24 dalla radice del progetto puoi eseguire i test offline e poi sincronizzare il file locale.

```sh
node --test tests/sync.test.js
node scripts/sync-youtube.js
```

Il [feed Atom di YouTube](https://developers.google.com/youtube/data/guides/push_notifications) mostra solo i video recenti, 15 nell’ultima verifica. I video già importati restano in archivio quando escono dal feed. Se un caricamento è sfuggito alla sincronizzazione, recuperane l’ID dalla [playlist dei caricamenti](https://www.youtube.com/playlist?list=UUq9k55wotX360jYIPsFn0LQ) e aggiungilo a `src/catalog.js`.

In caso di errore sul feed il file precedente rimane intatto. Controlla l’ultima esecuzione in **Actions** e riprova con **Run workflow**. [GitHub può ritardare le esecuzioni e sospende quelle pianificate dopo 60 giorni di inattività nei repository pubblici](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). Se il workflow è sospeso, riattivalo con **Enable workflow**.
