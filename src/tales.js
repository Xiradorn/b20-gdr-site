// The B20 die is a storyteller. Rolls here do not simulate the rules of each game.
// Outcomes correspond to a 1, 2–7, 8–13, 14–19 and a natural 20 respectively.
export const tales = {
  vampire: {
    opening: 'La festa è finita. Su uno specchio dell’Elysium qualcuno ha scritto il tuo vero nome. Dal cortile arriva il primo canto di un merlo.',
    endings: [
      'Strofini il vetro. Il nome rimane. È inciso dall’altra parte, e ora dietro lo specchio senti ridere.',
      'Strappi lo specchio dalla parete. Mentre fuggi, il custode ti saluta chiamandoti per nome.',
      'La custode ti apre il passaggio per le cripte. Domani notte le dovrai un favore.',
      'Riconosci la grafia. Raggiungi chi ti ha tradito prima che possa lasciare l’Elysium.',
      'Il nome è la chiave. Lo pronunci e lo specchio si apre sulla stanza in cui il Principe nasconde i suoi segreti.',
    ],
  },
  werewolf: {
    opening: 'Sotto il vecchio ponte, lo spirito del fiume ha smesso di cantare. Il branco aspetta il tuo segnale. Immergi la mano nell’acqua nera.',
    endings: [
      'Dal fondo arriva un ululato. È la tua voce. Il branco si volta verso qualcosa alle tue spalle.',
      'La corrente ti trascina via. Quando riaffiori, un marchio brucia sul tuo palmo.',
      'Lo spirito ti mostra una fabbrica a monte. Per raggiungerla dovrete lasciare il Caern incustodito.',
      'Trovi una catena sotto il fango. Il branco la spezza con te e, per la prima volta da mesi, il fiume canta.',
      'Dal fiume emerge un lupo d’argento. Vi guida lungo un sentiero sommerso fino al cuore della corruzione.',
    ],
  },
  hunter: {
    opening: 'La radio della Cellula gracchia. Una voce chiede aiuto dal piano interrato dell’ospedale. Sulla planimetria quel piano non esiste.',
    endings: [
      'Le porte dell’ascensore si chiudono. La radio trasmette la tua voce, parola per parola, con un secondo di anticipo.',
      'La torcia si spegne. Dal corridoio qualcuno conta i tuoi passi e si ferma quando ti fermi tu.',
      'Raggiungi la persona scomparsa. Per riportarla in superficie devi abbandonare la telecamera con tutte le prove.',
      'Un riflesso nel vetro tradisce la creatura. La Cellula porta fuori i superstiti prima che si accorga di voi.',
      'La tua registrazione spezza l’incantesimo. Una scala riappare sul muro e dall’ospedale escono dodici persone scomparse.',
    ],
  },
  dishonored: {
    opening: 'Il duca ha nascosto la lista delle condanne in un orologio a pendolo. Manca un minuto a mezzanotte. Infili la lama tra gli ingranaggi.',
    endings: [
      'L’orologio batte tredici colpi. Dietro di te il duca applaude lentamente.',
      'Recuperi solo metà della lista. Un segugio ha già fiutato la tua traccia sulle scale.',
      'Porti via la lista, ma lasci la lama nel meccanismo. Sul manico è inciso il simbolo della tua casata.',
      'Scambi la lista con un foglio bianco. All’alba il boia aspetterà invano il primo nome.',
      'Sotto la lista trovi il sigillo ducale. Prima dell’ultimo rintocco firmi la grazia per un intero quartiere.',
    ],
  },
  cyberpunk: {
    opening: 'Sopra Night City piove neon. Il tuo cyberdeck aggancia il segnale di una clinica fantasma. La voce nella Rete conosce il tuo nome.',
    endings: [
      'Lo schermo diventa nero. Sul cartellone di fronte si accende la tua faccia con una taglia a sei zeri.',
      'Stacchi il cavo appena in tempo. Un drone della clinica è già alla finestra.',
      'Salvi i dati dei pazienti. Ora però il tuo contatto pretende l’unica copia.',
      'Apri le serrature della clinica. Sulle telecamere vedi l’ultimo paziente correre verso la libertà.',
      'Prendi il controllo dei maxischermi. Per tre minuti tutta Night City vede cosa succede dietro quelle porte.',
    ],
  },
  dnd: {
    opening: 'Il drago ti sbarra la strada. Stringi la spada, fai un passo avanti e provi a parlargli. Come andrà a finire?',
    endings: [
      'Un colpo di tosse. Il drago starnutisce e incenerisce il tuo mantello. Almeno ora avete rotto il ghiaccio.',
      'La tua voce trema. Il drago ti chiede di tornare con il tributo più raro del regno, una barzelletta che non conosca già.',
      'Il drago accetta la tregua, ma vuole qualcosa in cambio. Dovrai passare la notte a fare la guardia al suo tesoro.',
      'Il drago abbassa il muso e ti lascia passare. Prima di ripartire, ti sussurra la parola che apre le porte della cittadella.',
      'Il drago china il capo. Salti in sella e insieme sorvolate la cittadella. Questa volta la leggenda parlerà di voi due.',
    ],
  },
}
