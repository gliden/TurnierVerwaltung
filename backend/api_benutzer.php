<?php
require_once __DIR__ . '/../includes/helpers.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// Session starten für Login
session_start();

switch ($method) {
    case 'GET':
        if ($action === 'me') getCurrentUser();
        elseif ($action === 'list') listUsers();
        elseif ($action === 'logout') logout();
        else jsonResponse(['error' => 'Ungültige Aktion'], 400);
        break;
    case 'POST':
        if ($action === 'login') login();
        elseif ($action === 'register') createUser();
        else jsonResponse(['error' => 'Ungültige Aktion'], 400);
        break;
    case 'PUT':
        if ($action === 'password') changePassword();
        else jsonResponse(['error' => 'Ungültige Aktion'], 400);
        break;
    case 'DELETE':
        deleteUser();
        break;
    default:
        jsonResponse(['error' => 'Methode nicht erlaubt'], 405);
}

function getCurrentUser(): void {
    if (!isset($_SESSION['user_id'])) {
        jsonResponse(['logged_in' => false]);
        return;
    }
    
    $db = getDB();
    $stmt = $db->prepare("SELECT id, name, email, is_admin FROM benutzer WHERE id = ?");
    $stmt->execute([$_SESSION['user_id']]);
    $user = $stmt->fetch();
    
    if ($user) {
        jsonResponse(['logged_in' => true, 'user' => $user]);
    } else {
        session_destroy();
        jsonResponse(['logged_in' => false]);
    }
}

function login(): void {
    $data = getInput();
    
    if (empty($data['email']) || empty($data['passwort'])) {
        jsonResponse(['error' => 'E-Mail und Passwort erforderlich'], 400);
    }
    
    $db = getDB();
    $stmt = $db->prepare("SELECT * FROM benutzer WHERE email = ?");
    $stmt->execute([$data['email']]);
    $user = $stmt->fetch();
    
    if (!$user || !password_verify($data['passwort'], $user['passwort_hash'])) {
        jsonResponse(['error' => 'Ungültige Anmeldedaten'], 401);
    }
    
    // Session setzen
    $_SESSION['user_id'] = $user['id'];
    $_SESSION['is_admin'] = $user['is_admin'];
    $_SESSION['user_name'] = $user['name'];
    
    jsonResponse([
        'message' => 'Erfolgreich angemeldet',
        'user' => [
            'id' => $user['id'],
            'name' => $user['name'],
            'email' => $user['email'],
            'is_admin' => $user['is_admin']
        ]
    ]);
}

function logout(): void {
    session_destroy();
    jsonResponse(['message' => 'Erfolgreich abgemeldet']);
}

function listUsers(): void {
    // Nur Admins können Benutzer auflisten
    if (!isset($_SESSION['is_admin']) || $_SESSION['is_admin'] != 1) {
        jsonResponse(['error' => 'Nur Administratoren können Benutzer auflisten'], 403);
    }
    
    $db = getDB();
    $stmt = $db->query("SELECT id, name, email, is_admin, created_at FROM benutzer ORDER BY name");
    jsonResponse($stmt->fetchAll());
}

function createUser(): void {
    // Nur Admins können Benutzer erstellen
    if (!isset($_SESSION['is_admin']) || $_SESSION['is_admin'] != 1) {
        jsonResponse(['error' => 'Nur Administratoren können Benutzer erstellen'], 403);
    }
    
    $data = getInput();
    
    if (empty($data['name']) || empty($data['email']) || empty($data['passwort'])) {
        jsonResponse(['error' => 'Name, E-Mail und Passwort erforderlich'], 400);
    }
    
    if (!filter_var($data['email'], FILTER_VALIDATE_EMAIL)) {
        jsonResponse(['error' => 'Ungültige E-Mail-Adresse'], 400);
    }
    
    $db = getDB();
    
    // Prüfen ob E-Mail bereits existiert
    $stmt = $db->prepare("SELECT id FROM benutzer WHERE email = ?");
    $stmt->execute([$data['email']]);
    if ($stmt->fetch()) {
        jsonResponse(['error' => 'E-Mail-Adresse bereits vergeben'], 400);
    }
    
    $passwortHash = password_hash($data['passwort'], PASSWORD_DEFAULT);
    $isAdmin = isset($data['is_admin']) && $data['is_admin'] ? 1 : 0;
    
    $stmt = $db->prepare("INSERT INTO benutzer (name, email, passwort_hash, is_admin) VALUES (?, ?, ?, ?)");
    $stmt->execute([
        sanitize($data['name']),
        $data['email'],
        $passwortHash,
        $isAdmin
    ]);
    
    jsonResponse(['id' => $db->lastInsertId(), 'message' => 'Benutzer erstellt']);
}

function changePassword(): void {
    $data = getInput();
    
    if (!isset($_SESSION['user_id'])) {
        jsonResponse(['error' => 'Nicht angemeldet'], 401);
    }
    
    // Prüfen ob altes Passwort angegeben (für eigene Passwortänderung)
    // oder ob Admin das Passwort eines anderen ändern soll
    $userId = $_SESSION['user_id'];
    $isAdmin = isset($_SESSION['is_admin']) && $_SESSION['is_admin'] == 1;
    
    // Wenn Admin ein anderes Benutzer-Passwort ändert
    $targetUserId = $data['user_id'] ?? $userId;
    
    // Nur Admins können fremde Passwörter ändern
    if ($targetUserId != $userId && !$isAdmin) {
        jsonResponse(['error' => 'Keine Berechtigung'], 403);
    }
    
    if (empty($data['passwort'])) {
        jsonResponse(['error' => 'Neues Passwort erforderlich'], 400);
    }
    
    // Wenn Admin eigenes Passwort ändert, altes Passwort prüfen
    if ($targetUserId == $userId && !$isAdmin && !empty($data['altes_passwort'])) {
        $db = getDB();
        $stmt = $db->prepare("SELECT passwort_hash FROM benutzer WHERE id = ?");
        $stmt->execute([$userId]);
        $user = $stmt->fetch();
        
        if (!password_verify($data['altes_passwort'], $user['passwort_hash'])) {
            jsonResponse(['error' => 'Altes Passwort ist falsch'], 400);
        }
    }
    
    $passwortHash = password_hash($data['passwort'], PASSWORD_DEFAULT);
    
    $db = getDB();
    $stmt = $db->prepare("UPDATE benutzer SET passwort_hash = ? WHERE id = ?");
    $stmt->execute([$passwortHash, $targetUserId]);
    
    jsonResponse(['message' => 'Passwort geändert']);
}

function deleteUser(): void {
    // Nur Admins können Benutzer löschen
    if (!isset($_SESSION['is_admin']) || $_SESSION['is_admin'] != 1) {
        jsonResponse(['error' => 'Nur Administratoren können Benutzer löschen'], 403);
    }
    
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) {
        jsonResponse(['error' => 'ID fehlt'], 400);
    }
    
    // Man kann sich nicht selbst löschen
    if ($id == $_SESSION['user_id']) {
        jsonResponse(['error' => 'Sie können sich nicht selbst löschen'], 400);
    }
    
    $db = getDB();
    $stmt = $db->prepare("DELETE FROM benutzer WHERE id = ?");
    $stmt->execute([$id]);
    
    jsonResponse(['message' => 'Benutzer gelöscht']);
}