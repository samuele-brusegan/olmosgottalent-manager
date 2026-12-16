<?php

declare(strict_types=1);

namespace App\Models\Cueflow;

use PDO;

/** Scene: insiemi autonomi di contenuti con timeline interna. */
class Scene
{
    public const TIPI = ['video', 'image', 'audio', 'delay', 'note', 'screensaver', 'clock', 'gobbo'];

    private PDO $db;

    public function __construct(PDO $db)
    {
        $this->db = $db;
    }

    public function forProject(int $projectId): array
    {
        $stmt = $this->db->prepare('SELECT * FROM scenes WHERE project_id = ? ORDER BY nome');
        $stmt->execute([$projectId]);
        $scenes = $stmt->fetchAll(PDO::FETCH_ASSOC);
        foreach ($scenes as &$s) {
            $s['items'] = $this->items((int)$s['id']);
            $s['indefinite'] = self::isIndefinite($s['items']);
            $s['durata'] = $this->calcDuration($s['items']);
        }
        return $scenes;
    }

    public function find(int $id): ?array
    {
        $stmt = $this->db->prepare('SELECT * FROM scenes WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            return null;
        }
        $row['items'] = $this->items($id);
        $row['indefinite'] = self::isIndefinite($row['items']);
        $row['durata'] = $this->calcDuration($row['items']);
        return $row;
    }

    public function create(int $projectId, string $nome, ?string $descrizione = null, ?string $colore = null): int
    {
        $stmt = $this->db->prepare('INSERT INTO scenes (project_id, nome, descrizione, colore) VALUES (?, ?, ?, ?)');
        $stmt->execute([$projectId, $nome, $descrizione, $colore]);
        return (int)$this->db->lastInsertId();
    }

    public function update(int $id, array $data): void
    {
        $fields = [];
        $params = [];
        foreach (['nome', 'descrizione', 'colore'] as $col) {
            if (array_key_exists($col, $data)) {
                $fields[] = "$col = ?";
                $params[] = $data[$col];
            }
        }
        if (!$fields) {
            return;
        }
        $params[] = $id;
        $this->db->prepare('UPDATE scenes SET ' . implode(', ', $fields) . ' WHERE id = ?')->execute($params);
    }

    public function delete(int $id): void
    {
        $this->db->prepare('DELETE FROM scenes WHERE id = ?')->execute([$id]);
    }

    public function duplicate(int $id): ?int
    {
        $src = $this->find($id);
        if (!$src) {
            return null;
        }
        $newId = $this->create($src['project_id'], $src['nome'] . ' (copia)', $src['descrizione'], $src['colore']);
        foreach ($src['items'] as $it) {
            unset($it['id'], $it['created_at'], $it['updated_at']);
            $it['scene_id'] = $newId;
            $this->addItem($newId, $it);
        }
        return $newId;
    }

    // ---------------- items ----------------

    public function items(int $sceneId): array
    {
        $stmt = $this->db->prepare('SELECT * FROM scene_items WHERE scene_id = ? ORDER BY inizio_sec, id');
        $stmt->execute([$sceneId]);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$r) {
            $r['config'] = $r['config'] ? json_decode($r['config'], true) : null;
            $path = $r['file_path'] ?? ($r['config']['file_path'] ?? null);
            $r['file_exists'] = $path && !preg_match('~^https?://~i', $path) ? Project::mediaPath($path) !== null : null;
        }
        return $rows;
    }

    public function addItem(int $sceneId, array $data): int
    {
        $this->assertTipo($data['tipo'] ?? '');
        $stmt = $this->db->prepare(
            'INSERT INTO scene_items (scene_id, tipo, screen_id, media_id, file_path, inizio_sec, durata_sec, config, priorita)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $sceneId,
            $data['tipo'],
            $this->nullInt($data['screen_id'] ?? null),
            $this->nullInt($data['media_id'] ?? null),
            $data['file_path'] ?? null,
            (float)($data['inizio_sec'] ?? 0),
            isset($data['durata_sec']) && $data['durata_sec'] !== '' ? (float)$data['durata_sec'] : null,
            isset($data['config']) ? (is_string($data['config']) ? $data['config'] : json_encode($data['config'], JSON_UNESCAPED_UNICODE)) : null,
            in_array($data['priorita'] ?? 'normale', ['normale', 'alta'], true) ? ($data['priorita'] ?? 'normale') : 'normale',
        ]);
        return (int)$this->db->lastInsertId();
    }

    public function updateItem(int $itemId, array $data): void
    {
        $fields = [];
        $params = [];
        $map = [
            'screen_id' => 'screen_id', 'media_id' => 'media_id', 'file_path' => 'file_path',
            'inizio_sec' => 'inizio_sec', 'durata_sec' => 'durata_sec', 'priorita' => 'priorita',
        ];
        foreach ($map as $key => $col) {
            if (array_key_exists($key, $data)) {
                $fields[] = "$col = ?";
                $params[] = in_array($col, ['screen_id', 'media_id'], true) ? $this->nullInt($data[$key]) : $data[$key];
            }
        }
        if (array_key_exists('config', $data)) {
            $fields[] = 'config = ?';
            $params[] = is_string($data['config']) ? $data['config'] : json_encode($data['config'], JSON_UNESCAPED_UNICODE);
        }
        if (!$fields) {
            return;
        }
        $params[] = $itemId;
        $this->db->prepare('UPDATE scene_items SET ' . implode(', ', $fields) . ' WHERE id = ?')->execute($params);
    }

    public function deleteItem(int $itemId): void
    {
        $this->db->prepare('DELETE FROM scene_items WHERE id = ?')->execute([$itemId]);
    }

    public static function isIndefinite(array $items): bool
    {
        foreach ($items as $item) {
            if (!in_array($item['tipo'], ['note', 'delay'], true) && ($item['durata_sec'] ?? null) === null) {
                return true;
            }
        }
        return false;
    }

    /**
     * Durata della scena (par. 3.5): massimo di inizio effettivo + durata.
     * Restituisce null se la scena ha durata non determinata.
     */
    public static function calcDuration(array $items): ?float
    {
        $max = 0.0;
        if (self::isIndefinite($items)) {
            return null;
        }
        // Ritardi globali: ogni item che inizia dopo un ritardo globale
        // slitta della sua durata (somma dei ritardi precedenti).
        $globalDelays = [];
        foreach ($items as $it) {
            if (($it['tipo'] ?? '') === 'delay'
                && (($it['config']['scope'] ?? 'global') === 'global')
                && $it['durata_sec'] !== null) {
                $globalDelays[] = ['inizio' => (float)$it['inizio_sec'], 'durata' => (float)$it['durata_sec']];
            }
        }

        foreach ($items as $it) {
            $inizio = (float)$it['inizio_sec'];
            foreach ($globalDelays as $d) {
                if ($d['inizio'] <= $inizio) {
                    $inizio += $d['durata'];
                }
            }
            $dur = $it['durata_sec'] !== null ? (float)$it['durata_sec'] : null;
            if ($dur === null) {
                continue;
            }
            $max = max($max, $inizio + $dur);
        }
        return $max > 0 ? $max : null;
    }

    private function assertTipo(string $tipo): void
    {
        if (!in_array($tipo, self::TIPI, true)) {
            throw new \InvalidArgumentException('Tipo elemento non valido: ' . $tipo);
        }
    }

    private function nullInt($v): ?int
    {
        return ($v === null || $v === '') ? null : (int)$v;
    }
}
