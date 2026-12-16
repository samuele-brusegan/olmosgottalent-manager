# CueFlow v1.1 — verifica operativa

Il confronto usa la [specifica funzionale](https://demo2.brusegan.it) e le due tavole StageFlow fornite. Per la home prevale la specifica, perché la tavola stessa segnala incongruenze. Il file Figma originale ha restituito HTTP 403.

## Percorso di prova

1. Aprire [CueFlow](http://localhost:31415/) e creare un progetto con due schermi.
2. In Libreria usare **Carica file** per importare immagini, video o audio dal computer. **Registra file** accetta un percorso visto dal server.
3. Creare due scene, assegnare i contenuti a schermi distinti e impostare le durate. Salvare ogni scena.
4. In Scaletta scegliere **Sequenza** per esecuzioni consecutive oppure **Timeline** per specificare gli inizi in secondi. Ad esempio, con due scene da 30 secondi e inizi a 0 e 10, entrambe sono attive dal secondo 10 al secondo 30. Salvare.
5. Eseguire la verifica e provare la simulazione. La regia continua a mostrare le attività. Le uscite mostrano il fondo nero e l'indicazione di simulazione.
6. Dopo Stop, aprire la regia normale e una sola finestra per ciascuna uscita. Tenere aperta la prima uscita per l'audio principale. Se il browser lo richiede, premere **Attiva audio**. Avviare, verificare Pausa e Black Screen, inviare un avviso e rimuoverlo.

## Differenze rispetto ai riferimenti

| Area | Stato verificato e limiti |
| --- | --- |
| Progetti e home | Presenti progetti, recenti e impostazioni. Importazione progetto ancora segnaposto. Logo e griglia non riprodotti integralmente. |
| Scaletta e scene | La precedente interfaccia imponeva la sequenza al salvataggio. Timeline conserva gli orari e consente sovrapposizioni. Il grafico usa un campo numerico per l'inizio. Restano da completare il trascinamento diretto sulla timeline generale e l'inserimento di tutti gli elementi autonomi. |
| Regia e precedenze | Provati avvio, stop, pause in sequenza, due scene su uscite distinte e interruzione con avviso. Restano da collaudare conflitti complessi, scadenze e ripresa di più risorse. |
| Uscite | Tre stili di avviso, orologio con data e stati di errore ispirati alle tavole. La simulazione non riproduce i media sulle uscite. Il nero mantiene attiva la riproduzione. |
| Audio e gobbo | Lo schermo scelto in Impostazioni (inizialmente il primo) riproduce la sorgente audio assegnata dal motore. La chiusura di quella finestra interrompe l'audio. Restano da provare latenza, sincronizzazione, dispositivi fisici e gobbo durante sospensioni. |
| Affidabilità | Comandi e aggiornamenti concorrenti serializzati per progetto. Il motore avanza su richiesta delle finestre aperte. Non è stato collaudato con interruzioni di rete o spettacoli prolungati. |

## Installazione e controlli

Su un volume MySQL nuovo Docker Compose importa lo schema base e quello CueFlow. Non esegue il vecchio script di reset né i dati di esempio legacy. I volumi già inizializzati sono conservati. Lo schema CueFlow contiene ALTER TABLE da applicare una sola volta.

I test Playwright per CueFlow creano progetti temporanei. Coprono sequenza, pause, simulazione, uscita reale, messaggi, timeline sovrapposte e caricamento di una foto fino al rendering nel browser. Eseguire con lo stack locale attivo.

```sh
composer test
npm test -- --runInBand
npx playwright test --project=chromium
```
