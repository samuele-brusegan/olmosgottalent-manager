<?php

declare(strict_types=1);

namespace App\Models\Cueflow;

use App\Database\Connection;
use PDO;

/**
 * Progetto CueFlow: contenitore autonomo di scene, schermi, scaletta,
 * libreria file, testi gobbo e impostazioni.
 */
class Project
{
    private PDO $db;

    public function __construct(?PDO $db = null)
    {
        $this->db = $db ?? Connection::getInstance();
    }

    public function all(bool $includeArchived = false): array
    {
        $sql = 'SELECT p.*, (SELECT COUNT(*) FROM scenes s WHERE s.project_id = p.id) AS scene_count
                FROM projects p';
        if (!$includeArchived) {
            $sql .= ' WHERE p.archived = 0';
        }
        $sql .= ' ORDER BY p.updated_at DESC';
        return $this->db->query($sql)->fetchAll(PDO::FETCH_ASSOC);
    }

    public function find(int $id): ?array
    {
        $stmt = $this->db->prepare('SELECT * FROM projects WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    /** Progetto completo: schermi, scene con items, scaletta, gobbo, esecuzione. */
    public function full(int $id): ?array
    {
        $p = $this->find($id);
        if (!$p) {
            return null;
        }
        $p['impostazioni'] = $p['impostazioni'] ? json_decode($p['impostazioni'], true) : [];
        $p['screens'] = (new ProjectScreen($this->db))->forProject($id);
        $p['scenes'] = (new Scene($this->db))->forProject($id);
        $p['scaletta'] = (new Scaletta($this->db))->forProject($id);
        $p['gobbo_texts'] = (new GobboText($this->db))->forProject($id);
        $p['execution'] = (new Execution($this->db))->state($id);
        $p['library'] = $this->library($id);
        return $p;
    }

    public function create(string $nome, ?string $descrizione = null, array $screens = [], ?array $impostazioni = null): int
    {
        $stmt = $this->db->prepare('INSERT INTO projects (nome, descrizione, impostazioni) VALUES (?, ?, ?)');
        $stmt->execute([
            $nome,
            $descrizione,
            $impostazioni ? json_encode($impostazioni, JSON_UNESCAPED_UNICODE) : null,
        ]);
        $id = (int)$this->db->lastInsertId();

        $screenModel = new ProjectScreen($this->db);
        $ordine = 0;
        foreach ($screens as $s) {
            $screenModel->create($id, is_array($s) ? ($s['nome'] ?? 'Schermo ' . (++$ordine)) : (string)$s);
        }
        if (!$screens) {
            $screenModel->create($id, 'Schermo 1');
        }

        (new Execution($this->db))->ensureState($id);
        return $id;
    }

    public function update(int $id, array $data): void
    {
        $fields = [];
        $params = [];
        foreach (['nome', 'descrizione', 'immagine', 'stato'] as $col) {
            if (array_key_exists($col, $data)) {
                $fields[] = "$col = ?";
                $params[] = $data[$col];
            }
        }
        if (array_key_exists('archived', $data)) {
            $fields[] = 'archived = ?';
            $params[] = (int)(bool)$data['archived'];
        }
        if (array_key_exists('impostazioni', $data)) {
            $fields[] = 'impostazioni = ?';
            $params[] = is_string($data['impostazioni'])
                ? $data['impostazioni']
                : json_encode($data['impostazioni'] ?? [], JSON_UNESCAPED_UNICODE);
        }
        if (!$fields) {
            return;
        }
        $params[] = $id;
        $this->db->prepare('UPDATE projects SET ' . implode(', ', $fields) . ' WHERE id = ?')->execute($params);
    }

    public function delete(int $id): void
    {
        $this->db->prepare('DELETE FROM projects WHERE id = ?')->execute([$id]);
    }

    public function duplicate(int $id): ?int
    {
        $src = $this->full($id);
        if (!$src) {
            return null;
        }
        $newId = $this->create($src['nome'] . ' (copia)', $src['descrizione'], [], $src['impostazioni']);

        // Schermi: mappa vecchio id → nuovo id
        $screenMap = [];
        $sc = new ProjectScreen($this->db);
        foreach ($src['screens'] as $s) {
            $screenMap[$s['id']] = $sc->create($newId, $s['nome'], [
                'ordine' => $s['ordine'],
                'include_black_screen' => $s['include_black_screen'],
                'output_label' => $s['output_label'],
            ]);
        }

        $sceneModel = new Scene($this->db);
        $sceneMap = [];
        foreach ($src['scenes'] as $s) {
            $ns = $sceneModel->create($newId, $s['nome'], $s['descrizione'] ?? null, $s['colore'] ?? null);
            $sceneMap[$s['id']] = $ns;
            foreach ($s['items'] ?? [] as $it) {
                $item = $it;
                unset($item['id'], $item['created_at'], $item['updated_at']);
                $item['scene_id'] = $ns;
                if (!empty($item['screen_id']) && isset($screenMap[$item['screen_id']])) {
                    $item['screen_id'] = $screenMap[$item['screen_id']];
                }
                $item['config'] = $item['config'] ?? null;
                $sceneModel->addItem($ns, $item);
            }
        }

        $st = new Scaletta($this->db);
        foreach ($src['scaletta'] as $it) {
            $item = $it;
            unset($item['id'], $item['created_at'], $item['updated_at']);
            $item['project_id'] = $newId;
            if (!empty($item['scene_id']) && isset($sceneMap[$item['scene_id']])) {
                $item['scene_id'] = $sceneMap[$item['scene_id']];
            }
            $st->add($newId, $item);
        }

        $gt = new GobboText($this->db);
        foreach ($src['gobbo_texts'] as $g) {
            $gt->create($newId, $g['nome'], $g['descrizione'] ?? null, $g['testo'] ?? null, $g['stile'] ?? null);
        }
        return $newId;
    }

    /** I percorsi pubblici /media/ puntano al volume montato sotto public. */
    public static function mediaPath(string $path): ?string
    {
        if ($path === '') {
            return null;
        }
        $public = dirname(__DIR__, 3) . '/public';
        $local = str_starts_with($path, '/media/');
        $real = realpath($local ? $public . $path : $path);
        if (!$real || !is_file($real) || ($local && !str_starts_with($real, $public . '/media/'))) {
            return null;
        }
        return $real;
    }

    /** File della libreria del progetto (media.project_id = id). */
    public function library(int $id): array
    {
        $stmt = $this->db->prepare(
            'SELECT * FROM media WHERE project_id = ? ORDER BY created_at DESC'
        );
        $stmt->execute([$id]);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$r) {
            $r['exists'] = self::mediaPath($r['file_path'] ?? '') !== null;
        }
        return $rows;
    }
}
