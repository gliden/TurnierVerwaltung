<?php
require_once __DIR__ . '/../includes/helpers.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

switch ($method) {
    case 'GET':
        listPools();
        break;
    case 'POST':
        createPool();
        break;
    case 'PUT':
        updatePool();
        break;
    case 'DELETE':
        deletePool();
        break;
    default:
        jsonResponse(['error' => 'Methode nicht erlaubt'], 405);
}

function listPools(): void {
    $turnierID = (int)($_GET['turnier_id'] ?? 0);
    if (!$turnierID) jsonResponse(['error' => 'turnier_id fehlt'], 400);
    $db = getDB();
    $stmt = $db->prepare("SELECT p.*, COUNT(sp.id) as teilnehmer_count 
                          FROM pools p 
                          LEFT JOIN starter_pools sp ON sp.pool_id = p.id 
                          WHERE p.turnier_id = ? 
                          GROUP BY p.id 
                          ORDER BY p.reihenfolge, p.id");
    $stmt->execute([$turnierID]);
    jsonResponse($stmt->fetchAll());
}

function createPool(): void {
    $data = getInput();
    if (empty($data['turnier_id']) || empty($data['name'])) {
        jsonResponse(['error' => 'Pflichtfelder fehlen'], 400);
    }
    $db = getDB();
    $stmt = $db->prepare("INSERT INTO pools (turnier_id, name, beschreibung, ist_synchron, reihenfolge) VALUES (?, ?, ?, ?, ?)");
    $stmt->execute([
        (int)$data['turnier_id'],
        sanitize($data['name']),
        sanitize($data['beschreibung'] ?? ''),
        (int)($data['ist_synchron'] ?? 0),
        (int)($data['reihenfolge'] ?? 0)
    ]);
    jsonResponse(['id' => getDB()->lastInsertId(), 'message' => 'Pool erstellt']);
}

function updatePool(): void {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) jsonResponse(['error' => 'ID fehlt'], 400);
    $data = getInput();
    if (empty($data['name'])) jsonResponse(['error' => 'Name fehlt'], 400);
    $db = getDB();
    $stmt = $db->prepare("UPDATE pools SET name=?, beschreibung=?, ist_synchron=?, reihenfolge=? WHERE id=?");
    $stmt->execute([
        sanitize($data['name']),
        sanitize($data['beschreibung'] ?? ''),
        (int)($data['ist_synchron'] ?? 0),
        (int)($data['reihenfolge'] ?? 0),
        $id
    ]);
    jsonResponse(['message' => 'Pool aktualisiert']);
}

function deletePool(): void {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) jsonResponse(['error' => 'ID fehlt'], 400);
    $db = getDB();
    $stmt = $db->prepare("SELECT COUNT(*) FROM starter_pools WHERE pool_id = ?");
    $stmt->execute([$id]);
    if ($stmt->fetchColumn() > 0) {
        jsonResponse(['error' => 'Pool hat Anmeldungen und kann nicht gelöscht werden'], 409);
    }
    $stmt = $db->prepare("DELETE FROM pools WHERE id = ?");
    $stmt->execute([$id]);
    jsonResponse(['message' => 'Pool gelöscht']);
}
