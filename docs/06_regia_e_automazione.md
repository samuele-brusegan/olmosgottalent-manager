# Regia e automazione di CueFlow

## Laguna · Tre tempi

Apri Regia, poi le uscite Sala e Palco. Lascia aperte le tre finestre. Se il browser richiede un gesto per riprodurre la traccia, premi **Attiva audio** in Sala. Per scegliere un altro schermo usa Impostazioni → Audio e riapri le uscite.

| Comando | Sala | Palco | Durata |
|---|---|---|---|
| Avvia | Alba | Orologio e data | Fino a Prosegui |
| Prosegui | Marea con traccia audio | Copione a scorrimento | 12 secondi |
| Automatico | Nero | Nero | 1,5 secondi |
| Automatico | Tramonto | Salvaschermo | Fino a Stop o Prosegui |

In sequenza **Prosegui** conclude la scena infinita oppure supera una pausa manuale. Dopo l’ultima scena la sequenza torna ferma. **Stop** azzera subito tutto. In Timeline le scene sono indipendenti e si fermano dal rispettivo pulsante. La presenza di un elemento permanente è indicata con ∞. Nell’editor usa **∞ Fino allo stop** oppure imposta la durata in secondi. Video e audio senza durata ripetono il file. Un gobbo con durata numerica termina automaticamente.

## Anteprime e note

In Regia seleziona la miniatura o il nome di una scena. L’anteprima mostra i singoli elementi, le destinazioni, gli orari, il copione e tutte le note. Video e audio partono solo su richiesta, inizialmente silenziati. Per evitare che l’ascolto locale raggiunga la sala, usa una postazione separata o le cuffie. Esc chiude la finestra. Per mandare in onda la scena usa il pulsante di avvio separato.

Le note sono riservate alla regia. Il pulsante con il numero di note apre l’anteprima anche a spettacolo fermo. Durante l’esecuzione ogni nota appare nel pannello Note al tempo previsto. **Letto** la rimuove dal pannello senza cancellarla dalla scena. Se imposti una durata di visibilità la nota scade anche senza conferma.

Laguna usa tutti gli otto tipi di elemento di scena. In Tramonto un ritardo globale di 1 secondo al tempo 0,5 sposta la nota da 1,5 a 2,5 secondi. Le immagini iniziano subito. La pausa nera tra Marea e Tramonto è una voce distinta della scaletta.

## Interfaccia per agenti e script

Con Node 18 o superiore esegui dalla radice del repository. L’indirizzo predefinito è http://localhost:31415 e si può cambiare con CUEFLOW_URL. Ogni invocazione produce un oggetto JSON. Controlla il campo ok e il codice di uscita. Il comando help elenca anche i campi obbligatori.

```bash
node scripts/cueflow.mjs help
node scripts/cueflow.mjs projects
node scripts/cueflow.mjs project "$ID"
node scripts/cueflow.mjs verify "$ID"
node scripts/cueflow.mjs state "$ID"
node scripts/cueflow.mjs log "$ID"
```

Sostituisci ID con l’identificativo restituito da projects. Verifica prima di avviare. verify controlla il rapporto del progetto e legge i primi 64 byte di ogni risorsa locale registrata. Per confermare la decodifica serve la prova di riproduzione. Un indirizzo remoto non registrato nel server locale richiede una verifica separata.

```bash
node scripts/cueflow.mjs command "$ID" simulation_start
node scripts/cueflow.mjs state "$ID"
node scripts/cueflow.mjs command "$ID" prosegui
node scripts/cueflow.mjs command "$ID" audio_set '{"volume":0.55,"muted":false}'
node scripts/cueflow.mjs command "$ID" stop
```

La simulazione usa lo stesso stato della regia. Prima di iniziare verifica che scaletta_stato sia ferma. Il motore avanza quando viene interrogato. Tieni aperta la regia o interroga state ogni 400–800 ms. In runs controlla indefinite, elapsed_sec e scene_id. In sequenza il campo sequence.starts registra gli inizi effettivi per ID di elemento. In timeline usa scene_stop con scene_id. Il comando start attiva le uscite reali.

## Riproducibilità

Per generare una nuova copia autonoma con materiali originali usa Python 3 con requests, Bash, ImageMagick convert, font DejaVu Sans e FFmpeg con libx264. Lo script stampa l’ID creato. Il test esegue davvero lo spettacolo con Chromium e alla fine invia Stop.

```bash
ID=$(python3 scripts/laguna/create.py)
node scripts/laguna/test.cjs "$ID"
```

Per una postazione fisica verifica separatamente i dispositivi di riproduzione, il livello acustico e la sincronizzazione percepita. Le barre audio indicano il volume impostato, non misurano il segnale.
