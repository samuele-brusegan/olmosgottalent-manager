<?php

declare(strict_types=1);

namespace App\Services;

use App\Database\Connection;
use App\Models\Cueflow\EventLog;
use App\Models\Cueflow\Execution;
use App\Models\Cueflow\Project;
use App\Models\Cueflow\Scaletta;
use App\Models\Cueflow\Scene;
use PDO;

/**
 * Motore di esecuzione CueFlow.
 *
 * Modello semplificato del capitolo 6 della specifica:
 * - tre livelli di precedenza (1 manuale, 2 programmazione, 3 ausiliari);
 * - priorità esplicita (normale/alta) come spareggio interno al livello;
 * - sospensione con conservazione dello stato di avanzamento;
 * - coda di attesa per risorsa con causa e posizione;
 * - comandi globali: pausa globale, black screen, stop.
 *
 * Lo stato "caldo" vive in execution_state.stato (JSON) e viene fatto
 * avanzare a ogni tick (chiamato dalla GET di stato, ~2-4 volte al secondo).
 */
class ExecutionEngine
{
    private PDO $db;
    private Execution $exec;
    private EventLog $log;

    public function __construct(?PDO $db = null)
    {
        $this->db = $db ?? Connection::getInstance();
        $this->exec = new Execution($this->db);
        $this->log = new EventLog($this->db);
    }

    // ================= comandi =================

    /** Avvia la Scaletta dall'inizio (o dal punto corrente se ferma a meta'). */
    public function start(int $projectId, bool $simulation = false): array
    {
        $rt = $this->exec->runtime($projectId);
        if (($rt['scaletta_stato'] ?? 'ferma') === 'esecuzione') {
            return ['ok' => false, 'error' => 'La Scaletta è già in esecuzione'];
        }
        $rt['scaletta_stato'] = 'esecuzione';
        $rt['simulazione'] = $simulation;
        $rt['last_tick'] = microtime(true);
        $rt['waiting_manual_pause'] = false;
        $rt['global_paused'] = false;
        $rt['resources'] ??= [];
        $rt['runs'] ??= [];
        $rt['fired'] ??= [];
        $this->exec->save($projectId, $rt);
        $this->log->log($projectId, 'comando', 'Avvio Scaletta');
        return ['ok' => true];
    }

    public function pause(int $projectId): array
    {
        $rt = $this->exec->runtime($projectId);
        if (($rt['scaletta_stato'] ?? '') !== 'esecuzione') {
            return ['ok' => false, 'error' => 'Nessuna esecuzione da mettere in pausa'];
        }
        $rt['scaletta_stato'] = 'pausa';
        $rt['global_paused'] = true;
        $this->exec->save($projectId, $rt);
        $this->log->log($projectId, 'comando', 'Pausa globale');
        return ['ok' => true];
    }

    public function resume(int $projectId): array
    {
        $rt = $this->exec->runtime($projectId);
        if (($rt['scaletta_stato'] ?? '') !== 'pausa') {
            return ['ok' => false, 'error' => 'La Scaletta non è in pausa'];
        }
        $rt['scaletta_stato'] = 'esecuzione';
        $rt['global_paused'] = false;
        $rt['last_tick'] = microtime(true);
        $this->exec->save($projectId, $rt);
        $this->log->log($projectId, 'comando', 'Ripresa dopo pausa globale');
        return ['ok' => true];
    }

    /** Prosegui dopo pausa manuale della Scaletta. */
    public function prosegui(int $projectId): array
    {
        $rt = $this->exec->runtime($projectId);
        if (empty($rt['waiting_manual_pause']) && isset($rt['sequence']) && empty($rt['global_paused'])) {
            foreach ($rt['runs'] ?? [] as $run) {
                if (!empty($run['indefinite']) && isset($run['scaletta_item_id'])) {
                    return $this->stopScene($projectId, (int)$run['scene_id']);
                }
            }
        }
        if (empty($rt['waiting_manual_pause'])) {
            return ['ok' => false, 'error' => 'Nessuna pausa manuale da superare'];
        }
        $rt['waiting_manual_pause'] = false;
        if (isset($rt['sequence']['previous_black'])) {
            $rt['black_screen'] = (bool)$rt['sequence']['previous_black'];
            unset($rt['sequence']['previous_black']);
            $rt['sequence']['index']++;
        }
        $rt['last_tick'] = microtime(true);
        $this->exec->save($projectId, $rt);
        $this->log->log($projectId, 'comando', 'Prosegui dopo pausa manuale');
        return ['ok' => true];
    }

    public function blackScreen(int $projectId, bool $on): array
    {
        $rt = $this->exec->runtime($projectId);
        if (!$on && (isset($rt['sequence']['pause_left']) || (!empty($rt['waiting_manual_pause']) && isset($rt['sequence']['previous_black'])))) {
            return ['ok' => false, 'error' => 'Lo schermo nero resta attivo durante la pausa tra scene.'];
        }
        $rt['black_screen'] = $on;
        $this->exec->save($projectId, $rt);
        $this->log->log($projectId, 'comando', $on ? 'Black Screen attivato' : 'Black Screen disattivato');
        return ['ok' => true];
    }

    /** Stop: arresta tutto e riporta allo stato iniziale. */
    public function stop(int $projectId): array
    {
        $rt = $this->exec->runtime($projectId);
        $this->exec->reset($projectId);
        $rt = $this->exec->runtime($projectId);
        $rt['scaletta_stato'] = 'ferma';
        $rt['resources'] = [];
        $rt['runs'] = [];
        $rt['fired'] = [];
        $rt['waiting_manual_pause'] = false;
        $rt['simulazione'] = false;
        $rt['last_tick'] = microtime(true);
        $this->exec->save($projectId, $rt);
        $this->log->log($projectId, 'comando', 'Stop: progetto riportato allo stato iniziale');
        return ['ok' => true];
    }

    /** Avvio manuale di una scena (livello 1). $delaySec = ritardo pre-avvio. */
    public function startScene(int $projectId, int $sceneId, float $delaySec = 0): array
    {
        $rt = $this->exec->runtime($projectId);
        if (($rt['scaletta_stato'] ?? '') === 'pausa') {
            return ['ok' => false, 'error' => 'Avvio non consentito durante la pausa globale'];
        }
        if (isset($rt['sequence']['pause_left']) || (!empty($rt['waiting_manual_pause']) && isset($rt['sequence']['previous_black']))) {
            return ['ok' => false, 'error' => 'Attendi la fine della pausa tra scene prima di avviare una scena.'];
        }
        if (isset($rt['sequence'])) {
            foreach (($rt['runs'] ?? []) as $run) {
                if (($run['kind'] ?? '') === 'scene' && ($run['state'] ?? '') === 'running') {
                    return ['ok' => false, 'error' => 'Una scena è già in esecuzione. Interrompila prima di avviarne un’altra.'];
                }
            }
        }
        if (($rt['scaletta_stato'] ?? 'ferma') !== 'esecuzione') {
            return ['ok' => false, 'error' => 'Avvia prima la scaletta dalla regia.'];
        }
        // Una scena ha una sola esecuzione per volta (6.3.6)
        foreach (($rt['runs'] ?? []) as $run) {
            if (($run['scene_id'] ?? null) === $sceneId && in_array($run['state'] ?? '', ['running', 'waiting', 'suspended'], true)) {
                $this->log->log($projectId, 'avviso', "Avvio manuale ignorato: scena già in esecuzione", null, $sceneId);
                return ['ok' => false, 'error' => 'Scena già in esecuzione'];
            }
        }
        $scene = (new Scene($this->db))->find($sceneId);
        if (!$scene || (int)$scene['project_id'] !== $projectId) {
            return ['ok' => false, 'error' => 'Scena non trovata'];
        }

        $runId = 'manual_' . $sceneId . '_' . substr(md5((string)microtime(true)), 0, 6);
        $rt['runs'][$runId] = [
            'kind' => 'scene',
            'scene_id' => $sceneId,
            'level' => 1,
            'priorita' => 'normale',
            'state' => 'running',
            'scene_pos' => 0.0,
            'delay_left' => max(0.0, $delaySec),
            'items' => [],
            'label' => $scene['nome'],
        ];
        $this->exec->save($projectId, $rt);
        $this->log->log($projectId, 'comando', "Avvio manuale scena «{$scene['nome']}»" . ($delaySec > 0 ? " (tra {$delaySec}s)" : ''));
        return ['ok' => true, 'run' => $runId];
    }

    /** Interrompi una sola scena (comando Interrompi, par. 21.3). */
    public function stopScene(int $projectId, int $sceneId): array
    {
        $rt = $this->exec->runtime($projectId);
        $stopped = false;
        foreach (($rt['runs'] ?? []) as $runId => $run) {
            if (($run['scene_id'] ?? null) === $sceneId) {
                $this->releaseRunResources($rt, $runId);
                unset($rt['runs'][$runId]);
                $stopped = true;
            }
        }
        $this->exec->save($projectId, $rt);
        if ($stopped) {
            $this->log->log($projectId, 'comando', 'Interruzione singola scena', null, $sceneId);
        }
        return ['ok' => $stopped];
    }

    /** Messaggio di testo manuale su uno schermo (livello 1, par. 21.4). */
    public function showMessage(int $projectId, int $screenId, string $text, string $stile = 'info'): array
    {
        $rt = $this->exec->runtime($projectId);
        $resource = 'screen:' . $screenId;
        $this->enqueue($rt, $resource, [
            'kind' => 'message',
            'level' => 1,
            'priorita' => 'alta',
            'text' => $text,
            'stile' => $stile,
            'run' => 'msg_' . $screenId . '_' . substr(md5((string)microtime(true)), 0, 6),
            'label' => 'Messaggio manuale',
            'scene_id' => null,
            'created_order' => $this->nextOrder($rt),
        ]);
        $this->assignResources($rt, $projectId);
        $this->exec->save($projectId, $rt);
        $this->log->log($projectId, 'comando', 'Messaggio di testo su schermo', 'screen:' . $screenId);
        return ['ok' => true];
    }

    public function hideMessage(int $projectId, int $screenId): array
    {
        $rt = $this->exec->runtime($projectId);
        $resource = 'screen:' . $screenId;
        $occ = $rt['resources'][$resource]['occupant'] ?? null;
        if ($occ && ($occ['kind'] ?? '') === 'message') {
            unset($rt['resources'][$resource]['occupant']);
            $this->promoteQueues($rt, $projectId);
            $this->exec->save($projectId, $rt);
            return ['ok' => true];
        }
        return ['ok' => false, 'error' => 'Nessun messaggio attivo su questo schermo'];
    }

    /** Ferma il contenuto audio corrente (comando dedicato, par. 21). */
    public function stopAudio(int $projectId): array
    {
        $rt = $this->exec->runtime($projectId);
        $slot = $rt['resources']['audio'] ?? null;
        if (!$slot || empty($slot['occupant'])) {
            return ['ok' => false, 'error' => 'Nessun audio in riproduzione'];
        }
        unset($rt['resources']['audio']['occupant']);
        $this->promoteQueues($rt, $projectId);
        $this->exec->save($projectId, $rt);
        $this->log->log($projectId, 'comando', 'Audio fermato manualmente', 'audio');
        return ['ok' => true];
    }

    /** Volume/muto dell'uscita audio (par. 7.4). */
    public function audioSet(int $projectId, ?float $volume = null, ?bool $muted = null): array
    {
        $rt = $this->exec->runtime($projectId);
        $rt['audio_ctrl'] ??= $this->defaultAudioControl($projectId);
        if ($volume !== null) {
            $rt['audio_ctrl']['volume'] = max(0.0, min(1.0, $volume));
        }
        if ($muted !== null) {
            $rt['audio_ctrl']['muted'] = $muted;
        }
        $this->exec->save($projectId, $rt);
        return ['ok' => true, 'audio_ctrl' => $rt['audio_ctrl']];
    }

    /**
     * Comandi gobbo (par. 8.4): scroll su/giù, velocità, pausa scorrimento.
     * $action: up|down|speed|pause|reset
     */
    public function gobboCommand(int $projectId, string $action, $value = null): array
    {
        $rt = $this->exec->runtime($projectId);
        $settings = $this->settings($projectId);
        $defaultSpeed = (float)($settings['gobbo']['speed'] ?? 40); // px/secondo
        $changed = false;

        $rt['resources'] ??= [];
        foreach ($rt['resources'] as $res => &$slot) {
            $occ = $slot['occupant'] ?? null;
            if (!$occ || !$this->isGobbo($occ)) {
                continue;
            }
            $this->ensureGobboState($occ, $defaultSpeed);
            switch ($action) {
                case 'up':
                    $occ['scroll_pos'] = max(0.0, $occ['scroll_pos'] - 80.0);
                    break;
                case 'down':
                    $occ['scroll_pos'] += 80.0;
                    break;
                case 'speed':
                    $occ['scroll_speed'] = max(1.0, (float)$value);
                    break;
                case 'pause':
                    $occ['scroll_paused'] = empty($occ['scroll_paused']);
                    break;
                case 'reset':
                    $occ['scroll_pos'] = 0.0;
                    break;
                default:
                    continue 2;
            }
            $slot['occupant'] = $occ;
            $changed = true;
        }
        unset($slot);

        if (!$changed) {
            return ['ok' => false, 'error' => 'Nessun gobbo attivo'];
        }
        $this->exec->save($projectId, $rt);
        return ['ok' => true];
    }

    private function isGobbo(array $occ): bool
    {
        return ($occ['element_type'] ?? $occ['item_tipo'] ?? null) === 'gobbo';
    }

    private function ensureGobboState(array &$occ, float $defaultSpeed): void
    {
        $occ['scroll_pos'] = (float)($occ['scroll_pos'] ?? 0);
        $occ['scroll_speed'] = (float)($occ['scroll_speed'] ?? ($occ['config']['speed'] ?? $defaultSpeed));
        $occ['scroll_paused'] = !empty($occ['scroll_paused']);
    }

    /** Impostazioni progetto decodificate (cache per richiesta). */
    private array $settingsCache = [];

    private function settings(int $projectId): array
    {
        if (!isset($this->settingsCache[$projectId])) {
            $row = (new Project($this->db))->find($projectId);
            $imp = $row['impostazioni'] ?? null;
            $this->settingsCache[$projectId] = $imp ? (json_decode($imp, true) ?: []) : [];
        }
        return $this->settingsCache[$projectId];
    }

    private function defaultAudioControl(int $projectId): array
    {
        return ['volume' => max(0.0, min(1.0, (float)($this->settings($projectId)['audio']['volume'] ?? 1.0))), 'muted' => false];
    }

    /** Oscura un singolo schermo (par. 21.4). */
    public function toggleScreenBlackout(int $projectId, int $screenId, bool $on): array
    {
        $rt = $this->exec->runtime($projectId);
        $rt['screen_blackout'][$screenId] = $on;
        $this->exec->save($projectId, $rt);
        $this->log->log($projectId, 'comando', ($on ? 'Oscuramento' : 'Ripristino') . " schermo #$screenId", 'screen:' . $screenId);
        return ['ok' => true];
    }

    /** Posa/ riprendi un singolo contenuto (pausa di contenuto, par. 9.7). */
    public function pauseContent(int $projectId, string $runId, ?string $itemKey = null): array
    {
        return $this->setContentPaused($projectId, $runId, $itemKey, true);
    }

    public function resumeContent(int $projectId, string $runId, ?string $itemKey = null): array
    {
        return $this->setContentPaused($projectId, $runId, $itemKey, false);
    }

    private function setContentPaused(int $projectId, string $runId, ?string $itemKey, bool $paused): array
    {
        $rt = $this->exec->runtime($projectId);
        $run = $rt['runs'][$runId] ?? null;
        if (!$run) {
            return ['ok' => false, 'error' => 'Contenuto non trovato'];
        }
        if ($itemKey !== null && isset($run['items'][$itemKey])) {
            $run['items'][$itemKey]['paused'] = $paused;
        } else {
            $run['content_paused'] = $paused;
        }
        $rt['runs'][$runId] = $run;
        $this->exec->save($projectId, $rt);
        return ['ok' => true];
    }

    // ================= tick =================

    /**
     * Fai avanzare il motore di $dt secondi e restituisce lo stato per la UI.
     * Chiamato a ogni polling di stato.
     */
    public function tick(int $projectId): array
    {
        $rt = $this->exec->runtime($projectId);
        $row = $rt['_row'] ?? [];
        $now = microtime(true);
        $last = (float)($rt['last_tick'] ?? $now);
        $dt = max(0.0, min(5.0, $now - $last)); // anti-loop dopo sospensioni lunghe

        $stato = $row['scaletta_stato'] ?? 'ferma';
        $position = (float)($row['posizione_sec'] ?? 0);

        $running = ($stato === 'esecuzione' && empty($rt['global_paused']) && empty($rt['waiting_manual_pause']));
        if ($running) {
            $position += $dt;
            $rt['position'] = $position;

            // 1) attiva elementi della scaletta il cui avvio effettivo è maturo
            $sequenceItems = (new Scaletta($this->db))->forProject($projectId);
            if ($sequenceItems && count(array_filter($sequenceItems, static fn($item) => !empty($item['config']['sequenza']))) === count($sequenceItems)) {
                $this->fireSequence($projectId, $rt, $sequenceItems, $dt);
                if (!empty($rt['sequence']['finished'])) {
                    $this->stop($projectId);
                    return $this->snapshot($projectId);
                }
            } else {
                $this->fireScaletta($projectId, $rt, $position);
            }

            // 2) fai avanzare le run attive e attiva gli item di scena maturi
            $this->advanceRuns($projectId, $rt, $dt);

            // 3) fai avanzare i contenuti occupanti e chiudi i terminati
            $this->advanceOccupants($rt, $dt, $projectId);

            // 4) assegna risorse libere e smaltisci le code
            $this->assignResources($rt, $projectId);
            $this->expireWaiting($rt, $position);
            $this->expireNotifications($rt, $position);
        }

        $rt['last_tick'] = $now;
        // sincronizza colonna posizione e flag (save() li estrae dal JSON)
        $rt['posizione_sec'] = $position;
        $rt['scaletta_stato'] = $stato;
        $rt['black_screen'] = (bool)($rt['black_screen'] ?? ($row['black_screen'] ?? false));
        $this->exec->save($projectId, $rt);

        return $this->snapshot($projectId, $rt);
    }

    // ---------- internals ----------

    /** Sequenza esplicita: una scena alla volta, con pause nere tra le scene. */
    private function fireSequence(int $projectId, array &$rt, array $items, float $dt): void
    {
        $seq = &$rt['sequence'];
        $seq ??= ['index' => 0];
        if (!empty($seq['finished'])) return;
        foreach ($rt['runs'] ?? [] as $run) {
            if (($run['kind'] ?? '') === 'scene' && in_array($run['state'] ?? '', ['running', 'waiting', 'suspended'], true)) return;
        }
        if (isset($seq['pause_left'])) {
            $seq['pause_left'] -= $dt;
            if ($seq['pause_left'] > 0) return;
            unset($seq['pause_left']);
            $rt['black_screen'] = (bool)($seq['previous_black'] ?? false);
            unset($seq['previous_black']);
            $seq['index']++;
        }
        $item = $items[$seq['index']] ?? null;
        if ($item) {
            $seq['starts'][$item['id']] = (float)$rt['position'];
        }
        if (!$item) {
            $seq['finished'] = true;
            $this->log->log($projectId, 'fine', 'Scaletta terminata');
            return;
        }
        if (in_array($item['tipo'], ['delay', 'manual_pause'], true)) {
            $seq['previous_black'] = (bool)($rt['black_screen'] ?? false);
            $rt['black_screen'] = true;
            if ($item['tipo'] === 'manual_pause') {
                $rt['waiting_manual_pause'] = true;
                $this->log->log($projectId, 'comando', 'Pausa tra scene: attendere Prosegui');
            } else {
                $seq['pause_left'] = max(0.0, (float)($item['durata_sec'] ?? 0));
                $this->log->log($projectId, 'comando', 'Pausa tra scene con schermo nero');
            }
            return;
        }
        $scene = (new Scene($this->db))->find((int)($item['scene_id'] ?? 0));
        if (!$scene || (int)$scene['project_id'] !== $projectId) {
            $this->log->log($projectId, 'avviso', 'Scena della scaletta non trovata');
            $seq['index']++;
            return;
        }
        $id = (int)$item['id'];
        $rt['runs']['scal_' . $id] = [
            'kind' => 'scene', 'scene_id' => (int)$scene['id'], 'scaletta_item_id' => $id,
            'level' => 2, 'priorita' => 'normale', 'ripresa' => 'esegui', 'scheduled_pos' => (float)($rt['position'] ?? 0),
            'state' => 'running', 'scene_pos' => 0.0, 'items' => [], 'label' => $scene['nome'],
        ];
        $seq['index']++;
        $this->log->log($projectId, 'avvio', 'Avvio programmato scena «' . $scene['nome'] . '»', null, (int)$scene['id']);
    }

    private function fireScaletta(int $projectId, array &$rt, float $position): void
    {
        $scaletta = new Scaletta($this->db);
        $items = $scaletta->forProject($projectId);
        $delays = [];
        foreach ($items as $it) {
            if ($it['tipo'] === 'delay' && $it['durata_sec'] !== null) {
                $delays[] = ['inizio' => (float)$it['inizio_sec'], 'durata' => (float)$it['durata_sec']];
            }
        }
        $fired = &$rt['fired'];
        $fired ??= [];

        foreach ($items as $it) {
            $id = (int)$it['id'];
            if (isset($fired[$id])) {
                continue;
            }
            // avvio effettivo: inizio + somma dei ritardi con inizio <= inizio elemento
            $eff = (float)$it['inizio_sec'];
            if ($it['tipo'] !== 'delay') {
                foreach ($delays as $d) {
                    if ($d['inizio'] <= (float)$it['inizio_sec']) {
                        $eff += $d['durata'];
                    }
                }
            }
            if ($eff > $position + 0.001) {
                continue;
            }

            switch ($it['tipo']) {
                case 'scene':
                    if ($it['scene_id']) {
                        $runId = 'scal_' . $id;
                        // scena già attiva (manuale o altra programmazione): ignora (6.3.6)
                        $already = false;
                        foreach (($rt['runs'] ?? []) as $r2) {
                            if (($r2['scene_id'] ?? null) === (int)$it['scene_id']
                                && in_array($r2['state'] ?? '', ['running', 'waiting', 'suspended'], true)) {
                                $already = true;
                                break;
                            }
                        }
                        if ($already) {
                            $this->log->log($projectId, 'avviso', 'Avvio programmato ignorato: scena già in esecuzione', null, (int)$it['scene_id']);
                            break;
                        }
                        if (!isset($rt['runs'][$runId])) {
                            $scene = (new Scene($this->db))->find((int)$it['scene_id']);
                            $rt['runs'][$runId] = [
                                'kind' => 'scene',
                                'scene_id' => (int)$it['scene_id'],
                                'scaletta_item_id' => $id,
                                'level' => 2,
                                'priorita' => $it['priorita'] ?? 'normale',
                                'validita_sec' => $it['validita_sec'] !== null ? (float)$it['validita_sec'] : null,
                                'ripresa' => $it['ripresa'] ?? 'esegui',
                                'scheduled_pos' => $eff,
                                'state' => 'running',
                                'scene_pos' => 0.0,
                                'items' => [],
                                'label' => $scene['nome'] ?? ('Scena #' . $it['scene_id']),
                            ];
                            $this->log->log($projectId, 'avvio', 'Avvio programmato scena «' . ($scene['nome'] ?? '') . '»', null, (int)$it['scene_id']);
                        }
                    }
                    break;
                case 'manual_pause':
                    $rt['waiting_manual_pause'] = true;
                    $this->log->log($projectId, 'avviso', 'Pausa manuale raggiunta: attendere Prosegui');
                    break;
                case 'note':
                    $cfg = $it['config'] ?? [];
                    $ttl = isset($cfg['durata_vis']) && $cfg['durata_vis'] !== null && $cfg['durata_vis'] !== ''
                        ? (float)$cfg['durata_vis'] : null;
                    $rt['notifications'][] = [
                        'id' => 'note_' . $id,
                        'kind' => 'note',
                        'text' => $cfg['text'] ?? $cfg['testo'] ?? 'Nota',
                        'require_confirm' => !empty($cfg['require_confirm']),
                        'fired_pos' => $position,
                        'expires_at_pos' => $ttl !== null ? $position + $ttl : null,
                        'read' => false,
                        'scaletta_item_id' => $id,
                    ];
                    $this->log->log($projectId, 'nota', 'Nota: ' . ($cfg['text'] ?? $cfg['testo'] ?? ''), null, null);
                    break;
                case 'delay':
                    // il ritardo è solo un turno nella mappa degli start: niente da fare
                    break;
                case 'screensaver':
                case 'clock':
                case 'gobbo':
                    $runId = 'aux_' . $id;
                    $rt['runs'][$runId] = [
                        'kind' => 'element',
                        'element_type' => $it['tipo'],
                        'scaletta_item_id' => $id,
                        'level' => 3,
                        'priorita' => $it['priorita'] ?? 'normale',
                        'validita_sec' => $it['validita_sec'] !== null ? (float)$it['validita_sec'] : null,
                        'ripresa' => $it['ripresa'] ?? 'esegui',
                        'scheduled_pos' => $eff,
                        'state' => 'running',
                        'config' => $it['config'] ?? [],
                        'durata_sec' => $it['durata_sec'] !== null ? (float)$it['durata_sec'] : null,
                        'elapsed' => 0.0,
                        'label' => ucfirst($it['tipo']),
                    ];
                    // richiede le risorse tipiche dell'elemento
                    foreach ($this->resourcesForElement($it['tipo'], $it['config'] ?? []) as $res) {
                        $this->enqueue($rt, $res, [
                            'kind' => 'element',
                            'run' => $runId,
                            'level' => 3,
                            'priorita' => $it['priorita'] ?? 'normale',
                            'label' => ucfirst($it['tipo']),
                            'element_type' => $it['tipo'],
                            'config' => $it['config'] ?? [],
                            'durata_sec' => $it['durata_sec'] !== null ? (float)$it['durata_sec'] : null,
                            'file_path' => $it['config']['file_path'] ?? null,
                            'created_order' => $this->nextOrder($rt),
                            'ripresa' => $it['ripresa'] ?? 'esegui',
                            'validita_sec' => $it['validita_sec'] !== null ? (float)$it['validita_sec'] : null,
                            'scheduled_pos' => $eff,
                        ]);
                    }
                    break;
            }
            $fired[$id] = true;
        }
    }

    private function advanceRuns(int $projectId, array &$rt, float $dt): void
    {
        $rt['runs'] ??= [];
        foreach ($rt['runs'] as $runId => &$run) {
            if (($run['state'] ?? '') !== 'running') {
                continue;
            }
            // delay pre-avvio per avvii manuali
            if (($run['delay_left'] ?? 0) > 0) {
                $run['delay_left'] = max(0.0, $run['delay_left'] - $dt);
                if ($run['delay_left'] > 0) {
                    continue;
                }
            }
            if (($run['kind'] ?? '') === 'scene') {
                $run['scene_pos'] = ($run['scene_pos'] ?? 0) + $dt;
                $this->activateSceneItems($projectId, $rt, $runId, $run);
                if ($this->sceneFinished($run)) {
                    $run['state'] = 'done';
                    $this->releaseRunResources($rt, $runId);
                    $this->log->log($projectId, 'fine', 'Scena terminata: ' . ($run['label'] ?? ''), null, $run['scene_id'] ?? null);
                }
            } else {
                // elemento autonomo: durata definita?
                $run['elapsed'] = ($run['elapsed'] ?? 0) + $dt;
                if (($run['durata_sec'] ?? null) !== null && $run['elapsed'] >= $run['durata_sec']) {
                    $run['state'] = 'done';
                    $this->releaseElementResources($rt, $runId);
                }
            }
        }
        unset($run);
        // rimuovi run terminate
        foreach ($rt['runs'] ?? [] as $runId => $run) {
            if (($run['state'] ?? '') === 'done') {
                unset($rt['runs'][$runId]);
            }
        }
    }

    /** Attiva gli item della scena il cui istante relativo è maturo. */
    private function activateSceneItems(int $projectId, array &$rt, string $runId, array &$run): void
    {
        if (!empty($run['items_loaded'])) {
            // comunque serve controllare maturazione: gli item già noti
        }
        if (empty($run['scene_items'])) {
            $run['scene_items'] = (new Scene($this->db))->items((int)$run['scene_id']);
            $run['indefinite'] = Scene::isIndefinite($run['scene_items']);
            // calcola shift da ritardi globali
            $delays = [];
            foreach ($run['scene_items'] as $it) {
                if ($it['tipo'] === 'delay' && ($it['config']['scope'] ?? 'global') === 'global' && $it['durata_sec'] !== null) {
                    $delays[] = ['inizio' => (float)$it['inizio_sec'], 'durata' => (float)$it['durata_sec']];
                }
            }
            foreach ($run['scene_items'] as &$it) {
                $eff = (float)$it['inizio_sec'];
                if ($it['tipo'] !== 'delay') {
                    foreach ($delays as $d) {
                        if ($d['inizio'] <= (float)$it['inizio_sec']) {
                            $eff += $d['durata'];
                        }
                    }
                }
                $it['_eff_inizio'] = $eff;
                $it['_state'] = 'pending';
            }
            unset($it);
        }

        $pos = $run['scene_pos'];
        foreach ($run['scene_items'] as $idx => &$it) {
            if (($it['_state'] ?? '') !== 'pending' || $it['_eff_inizio'] > $pos + 0.001) {
                continue;
            }
            $it['_state'] = 'activating';
            $resources = $this->resourcesForItem($it);
            if (!$resources) {
                // elementi senza risorsa (nota, ritardo): si completano subito
                if ($it['tipo'] === 'note') {
                    $cfg = $it['config'] ?? [];
                    $ttl = isset($cfg['durata_vis']) && $cfg['durata_vis'] !== null && $cfg['durata_vis'] !== ''
                        ? (float)$cfg['durata_vis'] : null;
                    $rt['notifications'][] = [
                        'id' => 'scnote_' . $runId . '_' . $idx . '_' . $this->nextOrder($rt),
                        'kind' => 'note',
                        'text' => $cfg['text'] ?? $cfg['testo'] ?? 'Nota',
                        'require_confirm' => !empty($cfg['require_confirm']),
                        'fired_pos' => $run['scene_pos'] ?? 0,
                        'expires_at_pos' => $ttl !== null ? ($rt['position'] ?? 0) + $ttl : null,
                        'read' => false,
                        'scene_id' => $run['scene_id'] ?? null,
                        'scene_label' => $run['label'] ?? null,
                    ];
                }
                $it['_state'] = 'done';
                continue;
            }
            foreach ($resources as $res) {
                $this->enqueue($rt, $res, [
                    'kind' => 'scene_item',
                    'run' => $runId,
                    'item_idx' => $idx,
                    'resource' => $res,
                    'level' => $run['level'],
                    'priorita' => $it['priorita'] ?? $run['priorita'] ?? 'normale',
                    'label' => $run['label'] ?? 'Scena',
                    'scene_id' => $run['scene_id'] ?? null,
                    'created_order' => $this->nextOrder($rt),
                    'config' => $it['config'] ?? [],
                    'file_path' => $it['file_path'] ?? null,
                    'media_id' => $it['media_id'] ?? null,
                    'item_tipo' => $it['tipo'],
                    'durata_sec' => $it['durata_sec'] !== null ? (float)$it['durata_sec'] : null,
                    'ripresa' => $run['ripresa'] ?? 'esegui',
                    'validita_sec' => $run['validita_sec'] ?? null,
                ]);
            }
            $it['_state'] = 'requested';
        }
        unset($it);
    }

    /** Risorse occupate da un elemento autonomo della Scaletta. */
    private function resourcesForElement(string $tipo, array $config): array
    {
        $resources = [];
        switch ($tipo) {
            case 'screensaver':
            case 'clock':
                $ids = $config['screen_ids'] ?? [];
                foreach ($ids as $sid) {
                    $resources[] = 'screen:' . (int)$sid;
                }
                break;
            case 'gobbo':
                $resources[] = 'gobbo';
                if (($config['mode'] ?? 'overlay') === 'fullscreen' && !empty($config['screen_id'])) {
                    $resources[] = 'screen:' . (int)$config['screen_id'];
                }
                break;
        }
        return $resources;
    }

    /** Quali risorse occupa un item di scena. */
    private function resourcesForItem(array $item): array
    {
        $tipo = $item['tipo'];
        $resources = [];
        switch ($tipo) {
            case 'video':
            case 'image':
                if (!empty($item['screen_id'])) {
                    $resources[] = 'screen:' . (int)$item['screen_id'];
                }
                // audio incorporato?
                if ($tipo === 'video' && !empty($item['config']['use_embedded_audio'])) {
                    $resources[] = 'audio';
                }
                break;
            case 'audio':
                $resources[] = 'audio';
                break;
            case 'screensaver':
            case 'clock':
                $ids = $item['config']['screen_ids'] ?? ($item['screen_id'] ? [$item['screen_id']] : []);
                foreach ($ids as $sid) {
                    $resources[] = 'screen:' . (int)$sid;
                }
                break;
            case 'gobbo':
                $resources[] = 'gobbo';
                $mode = $item['config']['mode'] ?? 'overlay';
                if ($mode === 'fullscreen') {
                    $sid = $item['config']['screen_id'] ?? $item['screen_id'];
                    if ($sid) {
                        $resources[] = 'screen:' . (int)$sid;
                    }
                }
                break;
            case 'note':
            case 'delay':
                $resources = []; // nessuna risorsa
                break;
        }
        return $resources;
    }

    /** La scena è finita quando tutti i suoi item sono conclusi. */
    private function sceneFinished(array $run): bool
    {
        $items = $run['scene_items'] ?? [];
        if (!$items) {
            // scena senza contenuti: finisce subito
            return true;
        }
        $pending = 0;
        foreach ($items as $it) {
            $st = $it['_state'] ?? 'pending';
            if (in_array($st, ['pending', 'activating', 'requested', 'running', 'suspended'], true)) {
                $pending++;
            }
        }
        return $pending === 0;
    }

    /** Fai avanzare posizioni degli item running e chiudi i terminati. */
    private function advanceOccupants(array &$rt, float $dt, int $projectId = 0): void
    {
        $rt['resources'] ??= [];
        $defaultSpeed = $projectId ? (float)($this->settings($projectId)['gobbo']['speed'] ?? 40) : 40.0;
        foreach ($rt['resources'] as $res => &$slot) {
            $occ = $slot['occupant'] ?? null;
            // gobbo «nascondi»: sospeso ma lo scorrimento prosegue, non reso
            if ($occ && ($occ['state'] ?? '') === 'suspended' && $this->isGobbo($occ)
                && ($occ['config']['suspend_rule'] ?? 'sospendi') === 'nascondi') {
                $this->ensureGobboState($occ, $defaultSpeed);
                $occ['scroll_pos'] += $occ['scroll_speed'] * $dt;
                $occ['hidden'] = true;
                $slot['occupant'] = $occ;
            }
            if (!$occ || ($occ['state'] ?? 'running') !== 'running' || !empty($occ['paused'])) {
                continue;
            }
            // gobbo: lo scorrimento avanza con la propria velocità (par. 8.4);
            // sospeso (state=suspended) o in pausa non scorre
            if ($this->isGobbo($occ)) {
                $this->ensureGobboState($occ, $defaultSpeed);
                $occ['hidden'] = false;
                if (empty($occ['scroll_paused'])) {
                    $occ['scroll_pos'] += $occ['scroll_speed'] * $dt;
                }
                $slot['occupant'] = $occ;
            }
            if (($occ['kind'] ?? '') === 'message') {
                continue;
            }
            $dur = $occ['durata_sec'] ?? null;
            $occ['pos'] = ($occ['pos'] ?? 0) + $dt;
            if ($dur !== null && $occ['pos'] >= $dur) {
                // termine naturale: rilascia
                $this->finishOccupant($rt, $res, $occ);
                continue;
            }
            $slot['occupant'] = $occ;
        }
        unset($slot);
    }

    private function finishOccupant(array &$rt, string $resource, array $occ): void
    {
        unset($rt['resources'][$resource]['occupant']);
        // aggiorna stato item della run: solo quando nessun'altra risorsa
        // ha ancora un occupant per lo stesso item
        if (($occ['kind'] ?? '') === 'scene_item' && isset($rt['runs'][$occ['run']]['scene_items'][$occ['item_idx']])) {
            $stillActive = false;
            foreach ($rt['resources'] as $res2 => $slot2) {
                $o2 = $slot2['occupant'] ?? null;
                if ($o2 && ($o2['run'] ?? null) === $occ['run'] && ($o2['item_idx'] ?? null) === $occ['item_idx']) {
                    $stillActive = true;
                    break;
                }
                foreach ($slot2['queue'] ?? [] as $q) {
                    if (($q['run'] ?? null) === $occ['run'] && ($q['item_idx'] ?? null) === $occ['item_idx']) {
                        $stillActive = true;
                        break 2;
                    }
                }
            }
            if (!$stillActive) {
                $rt['runs'][$occ['run']]['scene_items'][$occ['item_idx']]['_state'] = 'done';
            }
        }
        $this->promoteQueues($rt, null);
    }

    private function releaseRunResources(array &$rt, string $runId): void
    {
        $rt['resources'] ??= [];
        foreach ($rt['resources'] as $res => &$slot) {
            if (($slot['suspended']['run'] ?? null) === $runId) {
                unset($slot['suspended']);
            }
            $occ = $slot['occupant'] ?? null;
            if ($occ && ($occ['run'] ?? null) === $runId) {
                unset($slot['occupant']);
            }
            $slot['queue'] = array_values(array_filter($slot['queue'] ?? [], static fn($q) => ($q['run'] ?? null) !== $runId));
        }
        unset($slot);
        $this->promoteQueues($rt, null);
    }

    private function releaseElementResources(array &$rt, string $runId): void
    {
        // rimuove gli occupant che puntano a questa run elementare
        $rt['resources'] ??= [];
        foreach ($rt['resources'] as $res => &$slot) {
            $occ = $slot['occupant'] ?? null;
            if ($occ && ($occ['run'] ?? null) === $runId) {
                unset($slot['occupant']);
            }
            $slot['queue'] = array_values(array_filter($slot['queue'] ?? [], static fn($q) => ($q['run'] ?? null) !== $runId));
        }
        unset($slot);
        $this->promoteQueues($rt, null);
    }

    // ---------- assegnazione risorse ----------

    private function enqueue(array &$rt, string $resource, array $req): void
    {
        $rt['resources'][$resource] ??= ['occupant' => null, 'queue' => []];
        // se la risorsa è libera e la richiesta può partire subito, la mettiamo in coda
        // e assignResources deciderà
        $rt['resources'][$resource]['queue'][] = $req;
    }

    /**
     * Assegnazione risorse (par. 6.3): per ogni risorsa, se libera prende
     * la testa della coda se nessun occupante la contende; se occupata da
     * livello inferiore la richiesta superiore sospende l'occupante.
     */
    private function assignResources(array &$rt, int $projectId): void
    {
        $rt['resources'] ??= [];
        foreach ($rt['resources'] as $res => &$slot) {
            $queue = $slot['queue'] ?? [];
            if (!$queue) {
                continue;
            }
            // ordina coda: livello, priorita esplicita, ordine creazione
            usort($queue, function ($a, $b) {
                $la = $a['level'] ?? 3;
                $lb = $b['level'] ?? 3;
                if ($la !== $lb) {
                    return $la <=> $lb;
                }
                $pa = ($a['priorita'] ?? 'normale') === 'alta' ? 0 : 1;
                $pb = ($b['priorita'] ?? 'normale') === 'alta' ? 0 : 1;
                if ($pa !== $pb) {
                    return $pa <=> $pb;
                }
                return ($a['created_order'] ?? 0) <=> ($b['created_order'] ?? 0);
            });
            $slot['queue'] = $queue;

            $head = $queue[0];
            $occ = $slot['occupant'] ?? null;

            if ($occ === null) {
                // risorsa libera: assegna
                array_shift($slot['queue']);
                $occ = $head;
                $occ['state'] = 'running';
                $occ['pos'] = 0.0;
                $occ['req_pos'] = ($rt['position'] ?? 0);
                // validità: se la richiesta è in ritardo oltre la finestra, scarta
                if (!$this->requestStillValid($rt, $head)) {
                    $this->markSkipped($rt, $head, 'richiesta scaduta');
                    continue;
                }
                $slot['occupant'] = $occ;
                $this->markRunning($rt, $head);
                $this->log->log($projectId, 'assegnazione', 'Risorsa assegnata: ' . $res . ' → ' . ($head['label'] ?? ''), $res, $head['scene_id'] ?? null);
                continue;
            }

            // risorsa occupata: la testa può prendere la risorsa?
            $occLevel = $occ['level'] ?? 3;
            $headLevel = $head['level'] ?? 3;
            $occPrio = ($occ['priorita'] ?? 'normale') === 'alta' ? 1 : 0;
            $headPrio = ($head['priorita'] ?? 'normale') === 'alta' ? 1 : 0;

            $canTake = false;
            if ($headLevel < $occLevel) {
                $canTake = true; // livello superiore prevale
            } elseif ($headLevel === $occLevel && $headPrio > $occPrio) {
                $canTake = true; // stessa priorità, ma priorità esplicita più alta
            } elseif ($headLevel === $occLevel && $headPrio === $occPrio && ($occ['state'] ?? 'running') !== 'running') {
                // occupante sospeso: il primo della coda riprende
                $canTake = true;
            }

            if (!$canTake && ($head['ripresa'] ?? 'esegui') === 'salta') {
                // ripresa «salta»: la richiesta non attende, viene scartata
                array_shift($slot['queue']);
                $this->markSkipped($rt, $head, 'ripresa=salta');
                continue;
            }

            if (!$canTake && ($head['ripresa'] ?? 'esegui') === 'chiedi') {
                // ripresa «chiedi conferma»: notifica una sola volta, resta in coda
                $key = $res . '|' . ($head['created_order'] ?? 0);
                if (empty($rt['pending_confirm'][$key])) {
                    $rt['pending_confirm'][$key] = $head;
                    $rt['notifications'][] = [
                        'id' => 'confirm_' . $key,
                        'kind' => 'confirm',
                        'text' => 'Ripresa in ritardo da confermare: ' . ($head['label'] ?? 'contenuto') . ' su ' . $res,
                        'require_confirm' => true,
                        'read' => false,
                        'resource' => $res,
                        'req' => $head,
                    ];
                }
            }

            if ($canTake) {
                array_shift($slot['queue']);
                // occupante sospeso: se c'è già un sospeso, torna in coda
                if (!empty($slot['suspended'])) {
                    array_unshift($slot['queue'], $slot['suspended']);
                }
                $old = $slot['occupant'];
                $old['state'] = 'suspended';
                $slot['occupant'] = null;
                $slot['suspended'] = $old;
                $newOcc = $head;
                $newOcc['state'] = 'running';
                $newOcc['pos'] = 0.0;
                $slot['occupant'] = $newOcc;
                $this->markRunning($rt, $head);
                $this->markSuspended($rt, $old);
                $this->log->log($projectId, 'conflitto', "{$res}: {$head['label']} prende la risorsa; " . ($old['label'] ?? '?') . ' sospeso', $res, $head['scene_id'] ?? null);
            }
            // altrimenti resta in coda
        }
        unset($slot);
    }

    /** Quando una risorsa si libera, la coda (più l'eventuale sospeso) decide. */
    private function promoteQueues(array &$rt, ?int $projectId): void
    {
        $rt['resources'] ??= [];
        foreach ($rt['resources'] as $res => &$slot) {
            if (($slot['occupant'] ?? null) !== null) {
                continue;
            }
            if (!empty($slot['suspended'])) {
                // il contenuto sospeso torna in coda e compete con le attese
                $slot['queue'][] = $slot['suspended'];
                unset($slot['suspended']);
            }
            if (empty($slot['queue'])) {
                continue;
            }
            // stesso ordinamento di assignResources
            usort($slot['queue'], function ($a, $b) {
                $la = $a['level'] ?? 3;
                $lb = $b['level'] ?? 3;
                if ($la !== $lb) {
                    return $la <=> $lb;
                }
                $pa = ($a['priorita'] ?? 'normale') === 'alta' ? 0 : 1;
                $pb = ($b['priorita'] ?? 'normale') === 'alta' ? 0 : 1;
                if ($pa !== $pb) {
                    return $pa <=> $pb;
                }
                return ($a['created_order'] ?? 0) <=> ($b['created_order'] ?? 0);
            });
            $head = array_shift($slot['queue']);
            if (($head['ripresa'] ?? 'esegui') === 'salta') {
                continue;
            }
            $head['state'] = 'running';
            $head['pos'] = $head['pos'] ?? 0.0;
            $slot['occupant'] = $head;
            $this->markRunning($rt, $head);
        }
        unset($slot);
    }

    private function requestStillValid(array $rt, array $req): bool
    {
        $validita = $req['validita_sec'] ?? null;
        if ($validita === null) {
            return true;
        }
        $sched = $req['scheduled_pos'] ?? ($rt['position'] ?? 0);
        return (($rt['position'] ?? 0) - $sched) <= $validita + 0.5;
    }

    /** Rimuove le notifiche la cui permanenza configurata è scaduta (par. 5.6). */
    private function expireNotifications(array &$rt, float $position): void
    {
        $rt['notifications'] = array_values(array_filter(
            $rt['notifications'] ?? [],
            static fn($n) => !isset($n['expires_at_pos']) || $n['expires_at_pos'] === null || $position <= $n['expires_at_pos']
        ));
    }

    private function expireWaiting(array &$rt, float $position): void
    {
        $rt['resources'] ??= [];
        foreach ($rt['resources'] as $res => &$slot) {
            $queue = $slot['queue'] ?? [];
            $kept = [];
            foreach ($queue as $req) {
                if (!$this->requestStillValid($rt, $req)) {
                    $this->markSkipped($rt, $req, 'scaduta in attesa');
                    continue;
                }
                $kept[] = $req;
            }
            $slot['queue'] = $kept;
        }
        unset($slot);
    }

    // ---------- marcatura stati item ----------

    private function markRunning(array &$rt, array $req): void
    {
        $this->markItem($rt, $req, 'running');
    }

    private function markSuspended(array &$rt, array $req): void
    {
        $this->markItem($rt, $req, 'suspended');
    }

    private function markSkipped(array &$rt, array $req, string $motivo): void
    {
        $this->markItem($rt, $req, 'skipped', $motivo);
    }

    private function markItem(array &$rt, array $req, string $state, ?string $motivo = null): void
    {
        if (($req['kind'] ?? '') !== 'scene_item') {
            return;
        }
        $runId = $req['run'] ?? null;
        $idx = $req['item_idx'] ?? null;
        if ($runId && $idx !== null && isset($rt['runs'][$runId]['scene_items'][$idx])) {
            $rt['runs'][$runId]['scene_items'][$idx]['_state'] = $state;
            if ($motivo) {
                $rt['runs'][$runId]['scene_items'][$idx]['_skip_reason'] = $motivo;
            }
        }
        if (($req['ripresa'] ?? 'esegui') === 'salta' && $state === 'waiting') {
            // la richiesta in ripresa=salta non attende: viene scartata
        }
    }

    // ---------- snapshot per UI ----------

    /** Stato leggibile da Regia/Proiettore. */
    public function snapshot(int $projectId, ?array $rt = null): array
    {
        $rt = $rt ?? $this->exec->runtime($projectId);
        $row = $rt['_row'] ?? $this->exec->state($projectId);

        $screens = [];
        foreach ((new \App\Models\Cueflow\ProjectScreen($this->db))->forProject($projectId) as $s) {
            $res = 'screen:' . $s['id'];
            $slot = $rt['resources'][$res] ?? ['occupant' => null, 'queue' => []];
            $screens[] = [
                'id' => (int)$s['id'],
                'nome' => $s['nome'],
                'occupant' => $this->describeOccupant($slot['occupant'] ?? null),
                'queue' => array_map([$this, 'describeOccupant'], $slot['queue'] ?? []),
                'suspended' => $this->describeOccupant($slot['suspended'] ?? null),
                'blackout' => !empty($rt['screen_blackout'][$s['id']]),
                'include_black_screen' => (bool)$s['include_black_screen'],
            ];
        }

        $audio = $rt['resources']['audio'] ?? ['occupant' => null, 'queue' => []];
        $gobbo = $rt['resources']['gobbo'] ?? ['occupant' => null, 'queue' => []];

        $runs = [];
        foreach ($rt['runs'] ?? [] as $runId => $run) {
            $runs[] = [
                'id' => $runId,
                'kind' => $run['kind'] ?? 'scene',
                'label' => $run['label'] ?? '',
                'level' => $run['level'] ?? 3,
                'scene_id' => $run['scene_id'] ?? null,
                'state' => $run['state'] ?? 'running',
                'delay_left' => $run['delay_left'] ?? 0,
                'indefinite' => !empty($run['indefinite']),
                'elapsed_sec' => round($run['scene_pos'] ?? 0, 2),
                'scaletta_item_id' => $run['scaletta_item_id'] ?? null,
            ];
        }

        return [
            'ok' => true,
            'project_id' => $projectId,
            'scaletta_stato' => $row['scaletta_stato'] ?? 'ferma',
            'simulazione' => !empty($rt['simulazione']),
            'sequence' => $rt['sequence'] ?? null,
            'posizione_sec' => (float)($rt['posizione_sec'] ?? ($row['posizione_sec'] ?? 0)),
            'waiting_manual_pause' => !empty($rt['waiting_manual_pause']),
            'global_paused' => !empty($rt['global_paused']),
            'black_screen' => (bool)($rt['black_screen'] ?? ($row['black_screen'] ?? false)),
            'audio_ctrl' => $rt['audio_ctrl'] ?? $this->defaultAudioControl($projectId),
            'screens' => $screens,
            'audio' => [
                'occupant' => $this->describeOccupant($audio['occupant'] ?? null),
                'queue' => array_map([$this, 'describeOccupant'], $audio['queue'] ?? []),
            ],
            'gobbo' => [
                'occupant' => $this->describeOccupant($gobbo['occupant'] ?? null),
                'queue' => array_map([$this, 'describeOccupant'], $gobbo['queue'] ?? []),
            ],
            'runs' => $runs,
            'notifications' => array_values(array_filter($rt['notifications'] ?? [], static fn($n) => empty($n['read']))),
        ];
    }

    private function describeOccupant(?array $occ): ?array
    {
        if (!$occ) {
            return null;
        }
        return [
            'kind' => $occ['kind'] ?? 'content',
            'label' => $occ['label'] ?? 'Contenuto',
            'state' => $occ['state'] ?? 'running',
            'pos' => round((float)($occ['pos'] ?? 0), 2),
            'durata_sec' => $occ['durata_sec'] ?? null,
            'level' => $occ['level'] ?? 3,
            'priorita' => $occ['priorita'] ?? 'normale',
            'file_path' => $occ['file_path'] ?? null,
            'media_id' => $occ['media_id'] ?? null,
            'item_idx' => $occ['item_idx'] ?? null,
            'item_tipo' => $occ['item_tipo'] ?? ($occ['element_type'] ?? null),
            'text' => $occ['text'] ?? null,
            'stile' => $occ['stile'] ?? null,
            'run' => $occ['run'] ?? null,
            'scene_id' => $occ['scene_id'] ?? null,
            'config' => $occ['config'] ?? null,
            'scroll_pos' => isset($occ['scroll_pos']) ? round((float)$occ['scroll_pos'], 1) : null,
            'scroll_speed' => $occ['scroll_speed'] ?? null,
            'scroll_paused' => !empty($occ['scroll_paused']),
            'hidden' => !empty($occ['hidden']),
        ];
    }

    private function nextOrder(array &$rt): int
    {
        $rt['_order'] = ($rt['_order'] ?? 0) + 1;
        return $rt['_order'];
    }
}
