<?php
require_once __DIR__ . '/../includes/helpers.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

switch ($method) {
    case 'GET':
        if ($action === 'detail') getAnmeldungDetail();
        elseif ($action === 'export') exportCSV();
        else listAnmeldungen();
        break;
    case 'POST':
        createAnmeldung();
        break;
    case 'PUT':
        updateStatus();
        break;
    case 'DELETE':
        deleteAnmeldung();
        break;
    default:
        jsonResponse(['error' => 'Methode nicht erlaubt'], 405);
}

function listAnmeldungen(): void {
    $turnierID = (int)($_GET['turnier_id'] ?? 0);
    $db = getDB();
    if ($turnierID) {
        $stmt = $db->prepare("SELECT a.*, t.name as turnier_name, COUNT(DISTINCT s.id) as starter_count 
                              FROM anmeldungen a 
                              JOIN turniere t ON t.id = a.turnier_id 
                              LEFT JOIN starter s ON s.anmeldung_id = a.id 
                              WHERE a.turnier_id = ? 
                              GROUP BY a.id 
                              ORDER BY a.anmeldedatum DESC");
        $stmt->execute([$turnierID]);
    } else {
        $stmt = $db->query("SELECT a.*, t.name as turnier_name, COUNT(DISTINCT s.id) as starter_count 
                            FROM anmeldungen a 
                            JOIN turniere t ON t.id = a.turnier_id 
                            LEFT JOIN starter s ON s.anmeldung_id = a.id 
                            GROUP BY a.id 
                            ORDER BY a.anmeldedatum DESC");
    }
    jsonResponse($stmt->fetchAll());
}

function getAnmeldungDetail(): void {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) jsonResponse(['error' => 'ID fehlt'], 400);
    $db = getDB();
    $stmt = $db->prepare("SELECT a.*, t.name as turnier_name FROM anmeldungen a JOIN turniere t ON t.id = a.turnier_id WHERE a.id = ?");
    $stmt->execute([$id]);
    $anmeldung = $stmt->fetch();
    if (!$anmeldung) jsonResponse(['error' => 'Nicht gefunden'], 404);

    $stmt2 = $db->prepare("SELECT s.*, GROUP_CONCAT(CONCAT(p.name, ' (', sp.graduierung, IF(sp.teamname IS NOT NULL AND sp.teamname != '', CONCAT(' / Team: ', sp.teamname), ''), ')') SEPARATOR ', ') as pools_info 
                           FROM starter s 
                           LEFT JOIN starter_pools sp ON sp.starter_id = s.id 
                           LEFT JOIN pools p ON p.id = sp.pool_id 
                           WHERE s.anmeldung_id = ? 
                           GROUP BY s.id");
    $stmt2->execute([$id]);
    $starter = $stmt2->fetchAll();

    foreach ($starter as &$s) {
        $stmt3 = $db->prepare("SELECT sp.*, p.name as pool_name, p.ist_synchron FROM starter_pools sp JOIN pools p ON p.id = sp.pool_id WHERE sp.starter_id = ?");
        $stmt3->execute([$s['id']]);
        $s['pools'] = $stmt3->fetchAll();
    }

    $anmeldung['starter'] = $starter;
    jsonResponse($anmeldung);
}

function createAnmeldung(): void {
    $data = getInput();
    if (empty($data['turnier_id']) || empty($data['vereinsname']) || empty($data['ansprechpartner']) ||
        empty($data['telefon']) || empty($data['email']) || empty($data['starter'])) {
        jsonResponse(['error' => 'Pflichtfelder fehlen'], 400);
    }
    if (!filter_var($data['email'], FILTER_VALIDATE_EMAIL)) {
        jsonResponse(['error' => 'Ungültige E-Mail-Adresse'], 400);
    }
    $db = getDB();
    $db->beginTransaction();
    try {
        $stmt = $db->prepare("INSERT INTO anmeldungen (turnier_id, vereinsname, ansprechpartner, telefon, email) VALUES (?, ?, ?, ?, ?)");
        $stmt->execute([
            (int)$data['turnier_id'],
            sanitize($data['vereinsname']),
            sanitize($data['ansprechpartner']),
            sanitize($data['telefon']),
            sanitize($data['email'])
        ]);
        $anmeldungId = $db->lastInsertId();

        foreach ($data['starter'] as $starterData) {
            if (empty($starterData['nachname']) || empty($starterData['vorname']) || empty($starterData['geburtsdatum'])) continue;
            $stmt2 = $db->prepare("INSERT INTO starter (anmeldung_id, nachname, vorname, geburtsdatum) VALUES (?, ?, ?, ?)");
            $stmt2->execute([
                $anmeldungId,
                sanitize($starterData['nachname']),
                sanitize($starterData['vorname']),
                $starterData['geburtsdatum']
            ]);
            $starterId = $db->lastInsertId();

            if (!empty($starterData['pools'])) {
                foreach ($starterData['pools'] as $poolData) {
                    if (empty($poolData['pool_id']) || empty($poolData['graduierung'])) continue;
                    $stmt3 = $db->prepare("INSERT INTO starter_pools (starter_id, pool_id, graduierung, teamname) VALUES (?, ?, ?, ?)");
                    $stmt3->execute([
                        $starterId,
                        (int)$poolData['pool_id'],
                        sanitize($poolData['graduierung']),
                        !empty($poolData['teamname']) ? sanitize($poolData['teamname']) : null
                    ]);
                }
            }
        }
        $db->commit();
        jsonResponse(['id' => $anmeldungId, 'message' => 'Anmeldung erfolgreich gespeichert']);
    } catch (Exception $e) {
        $db->rollBack();
        jsonResponse(['error' => 'Fehler: ' . $e->getMessage()], 500);
    }
}

function updateStatus(): void {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) jsonResponse(['error' => 'ID fehlt'], 400);
    $data = getInput();
    $validStatuses = ['neu', 'bestaetigt', 'storniert'];
    if (!in_array($data['status'] ?? '', $validStatuses)) {
        jsonResponse(['error' => 'Ungültiger Status'], 400);
    }
    $db = getDB();
    $stmt = $db->prepare("UPDATE anmeldungen SET status=? WHERE id=?");
    $stmt->execute([$data['status'], $id]);
    jsonResponse(['message' => 'Status aktualisiert']);
}

function deleteAnmeldung(): void {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) jsonResponse(['error' => 'ID fehlt'], 400);
    $db = getDB();
    $stmt = $db->prepare("DELETE FROM anmeldungen WHERE id = ?");
    $stmt->execute([$id]);
    jsonResponse(['message' => 'Anmeldung gelöscht']);
}

function exportCSV(): void {
    $turnierId = (int)($_GET['turnier_id'] ?? 0);
    if (!$turnierId) jsonResponse(['error' => 'Turnier-ID fehlt'], 400);
    
    $db = getDB();
    
    // Hole Turniername für den Dateinamen
    $stmtTurnier = $db->prepare("SELECT name FROM turniere WHERE id = ?");
    $stmtTurnier->execute([$turnierId]);
    $turnier = $stmtTurnier->fetch();
    if (!$turnier) jsonResponse(['error' => 'Turnier nicht gefunden'], 404);
    
    // Hole alle Starter mit ihren Pools für dieses Turnier
    $stmt = $db->prepare("
        SELECT 
            a.vereinsname,
            s.nachname,
            s.vorname,
            s.geburtsdatum,
            sp.graduierung,
            p.name as pool_name,
            sp.teamname
        FROM anmeldungen a
        JOIN starter s ON s.anmeldung_id = a.id
        LEFT JOIN starter_pools sp ON sp.starter_id = s.id
        LEFT JOIN pools p ON p.id = sp.pool_id
        WHERE a.turnier_id = ? AND a.status != 'storniert'
        ORDER BY a.vereinsname, s.nachname, s.vorname
    ");
    $stmt->execute([$turnierId]);
    $data = $stmt->fetchAll();
    
    // Berechne das Alter basierend auf dem aktuellen Datum
    $heute = new DateTime();
    
    // CSV Header
    $csv = "Verein;Name;Vorname;Alter;Graduierung;Pool;TeamName\n";
    
    foreach ($data as $row) {
        $verein = $row['vereinsname'];
        $name = $row['nachname'];
        $vorname = $row['vorname'];
        
        // Alter berechnen
        $geburtsdatum = new DateTime($row['geburtsdatum']);
        $alter = $heute->diff($geburtsdatum)->y;
        
        $graduierung = $row['graduierung'] ?? '';
        $pool = $row['pool_name'] ?? '';
        $teamname = $row['teamname'] ?? '';
        
        // Escape Semikolons in Werten
        $verein = str_replace(';', ',', $verein);
        $name = str_replace(';', ',', $name);
        $vorname = str_replace(';', ',', $vorname);
        $graduierung = str_replace(';', ',', $graduierung);
        $pool = str_replace(';', ',', $pool);
        $teamname = str_replace(';', ',', $teamname);
        
        $csv .= "{$verein};{$name};{$vorname};{$alter};{$graduierung};{$pool};{$teamname}\n";
    }
    
    // CSV als Download senden
    $filename = 'turnier_' . preg_replace('/[^a-z0-9äöüÄÖÜ]/i', '_', $turnier['name']) . '_' . date('Y-m-d') . '.csv';
    
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="' . $filename . '"');
    header('Pragma: no-cache');
    header('Expires: 0');
    
    // BOM für Excel-Kompatibilität
    echo "\xEF\xBB\xBF";
    echo $csv;
    exit;
}
