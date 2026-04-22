<?php
require_once __DIR__ . '/../includes/helpers.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

switch ($method) {
    case 'GET':
        if ($action === 'list') listTurniere();
        elseif ($action === 'get') getTurnier();
        else jsonResponse(['error' => 'Unbekannte Aktion'], 400);
        break;
    case 'POST':
        if ($action === 'create') createTurnier();
        elseif ($action === 'copy') copyTurnier();
        else jsonResponse(['error' => 'Unbekannte Aktion'], 400);
        break;
    case 'PUT':
        updateTurnier();
        break;
    case 'DELETE':
        deleteTurnier();
        break;
    default:
        jsonResponse(['error' => 'Methode nicht erlaubt'], 405);
}

function listTurniere(): void {
    $db = getDB();
    $stmt = $db->query("SELECT t.*, COUNT(DISTINCT a.id) as anmeldungen_count, COUNT(DISTINCT p.id) as pools_count 
                        FROM turniere t 
                        LEFT JOIN anmeldungen a ON a.turnier_id = t.id 
                        LEFT JOIN pools p ON p.turnier_id = t.id 
                        GROUP BY t.id 
                        ORDER BY t.datum DESC");
    jsonResponse($stmt->fetchAll());
}

function getTurnier(): void {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) jsonResponse(['error' => 'ID fehlt'], 400);
    $db = getDB();
    $stmt = $db->prepare("SELECT * FROM turniere WHERE id = ?");
    $stmt->execute([$id]);
    $turnier = $stmt->fetch();
    if (!$turnier) jsonResponse(['error' => 'Nicht gefunden'], 404);
    $stmt2 = $db->prepare("SELECT * FROM pools WHERE turnier_id = ? ORDER BY reihenfolge, id");
    $stmt2->execute([$id]);
    $turnier['pools'] = $stmt2->fetchAll();
    jsonResponse($turnier);
}

function createTurnier(): void {
    $data = getInput();
    if (empty($data['name']) || empty($data['datum']) || empty($data['ort'])) {
        jsonResponse(['error' => 'Pflichtfelder fehlen'], 400);
    }
    $db = getDB();
    $stmt = $db->prepare("INSERT INTO turniere (name, datum, ort, beschreibung, anmeldeschluss, aktiv) VALUES (?, ?, ?, ?, ?, ?)");
    $stmt->execute([
        sanitize($data['name']),
        $data['datum'],
        sanitize($data['ort']),
        sanitize($data['beschreibung'] ?? ''),
        $data['anmeldeschluss'] ?: null,
        (int)($data['aktiv'] ?? 1)
    ]);
    jsonResponse(['id' => $db->lastInsertId(), 'message' => 'Turnier erstellt']);
}

function updateTurnier(): void {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) jsonResponse(['error' => 'ID fehlt'], 400);
    $data = getInput();
    if (empty($data['name']) || empty($data['datum']) || empty($data['ort'])) {
        jsonResponse(['error' => 'Pflichtfelder fehlen'], 400);
    }
    $db = getDB();
    $stmt = $db->prepare("UPDATE turniere SET name=?, datum=?, ort=?, beschreibung=?, anmeldeschluss=?, aktiv=? WHERE id=?");
    $stmt->execute([
        sanitize($data['name']),
        $data['datum'],
        sanitize($data['ort']),
        sanitize($data['beschreibung'] ?? ''),
        $data['anmeldeschluss'] ?: null,
        (int)($data['aktiv'] ?? 1),
        $id
    ]);
    jsonResponse(['message' => 'Turnier aktualisiert']);
}

function deleteTurnier(): void {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) jsonResponse(['error' => 'ID fehlt'], 400);
    $db = getDB();
    // Check for registrations
    $stmt = $db->prepare("SELECT COUNT(*) FROM anmeldungen WHERE turnier_id = ?");
    $stmt->execute([$id]);
    if ($stmt->fetchColumn() > 0) {
        jsonResponse(['error' => 'Turnier hat Anmeldungen und kann nicht gelöscht werden'], 409);
    }
    $stmt = $db->prepare("DELETE FROM turniere WHERE id = ?");
    $stmt->execute([$id]);
    jsonResponse(['message' => 'Turnier gelöscht']);
}

function copyTurnier(): void {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) jsonResponse(['error' => 'ID fehlt'], 400);
    $db = getDB();
    $stmt = $db->prepare("SELECT * FROM turniere WHERE id = ?");
    $stmt->execute([$id]);
    $original = $stmt->fetch();
    if (!$original) jsonResponse(['error' => 'Turnier nicht gefunden'], 404);

    $db->beginTransaction();
    try {
        $stmt = $db->prepare("INSERT INTO turniere (name, datum, ort, beschreibung, anmeldeschluss, aktiv) VALUES (?, ?, ?, ?, ?, 0)");
        $stmt->execute([
            'Kopie von ' . $original['name'],
            $original['datum'],
            $original['ort'],
            $original['beschreibung'],
            $original['anmeldeschluss']
        ]);
        $newId = $db->lastInsertId();

        $stmt = $db->prepare("SELECT * FROM pools WHERE turnier_id = ? ORDER BY reihenfolge, id");
        $stmt->execute([$id]);
        $pools = $stmt->fetchAll();

        $insertPool = $db->prepare("INSERT INTO pools (turnier_id, name, beschreibung, ist_synchron, reihenfolge) VALUES (?, ?, ?, ?, ?)");
        foreach ($pools as $pool) {
            $insertPool->execute([$newId, $pool['name'], $pool['beschreibung'], $pool['ist_synchron'], $pool['reihenfolge']]);
        }
        $db->commit();
        jsonResponse(['id' => $newId, 'message' => 'Turnier kopiert']);
    } catch (Exception $e) {
        $db->rollBack();
        jsonResponse(['error' => 'Fehler beim Kopieren: ' . $e->getMessage()], 500);
    }
}
