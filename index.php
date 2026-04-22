<?php
// Einfacher Router für die Hauptseite
$path = $_SERVER['REQUEST_URI'];

if (strpos($path, '/backend/api_turniere') !== false) {
    require_once __DIR__ . '/backend/api_turniere.php';
} elseif (strpos($path, '/backend/api_pools') !== false) {
    require_once __DIR__ . '/backend/api_pools.php';
} elseif (strpos($path, '/backend/api_anmeldungen') !== false) {
    require_once __DIR__ . '/backend/api_anmeldungen.php';
} elseif (strpos($path, '/backend/api_benutzer') !== false) {
    require_once __DIR__ . '/backend/api_benutzer.php';
} elseif (strpos($path, '/backend') !== false) {
    readfile(__DIR__ . '/backend/index.html');
} elseif (strpos($path, '/frontend') !== false || $path === '/' || $path === '/index.php') {
    readfile(__DIR__ . '/frontend/index.html');
} else {
    http_response_code(404);
    echo '404 Not Found';
}
