# Kampfkunst Turnier – Anmeldesystem

Eine vollständige PHP/MySQL-Webanwendung zur Verwaltung von Kampfkunst-Turnieren und Anmeldungen.

## Voraussetzungen

- PHP 8.0+
- MySQL 5.7+ / MariaDB 10.3+
- Webserver (Apache/Nginx) oder `php -S` für lokale Entwicklung

## Installation

### 1. Datenbank einrichten

```sql
-- Als MySQL-Root-User ausführen:
mysql -u root -p < schema.sql
```

Oder manuell:
1. MySQL/MariaDB öffnen
2. `schema.sql` importieren (enthält auch Beispieldaten)

### 2. Datenbankverbindung konfigurieren

Datei: `includes/db.php`

```php
define('DB_HOST', 'localhost');   // Datenbankserver
define('DB_USER', 'root');        // Benutzername
define('DB_PASS', '');            // Passwort
define('DB_NAME', 'kampfkunst_turnier');  // Datenbankname
```

### 3. Webserver starten

**Option A: PHP Built-in Server (Entwicklung)**
```bash
cd kampfkunst
php -S localhost:8080
```

Dann aufrufen:
- Frontend: http://localhost:8080/frontend/
- Backend:  http://localhost:8080/backend/

**Option B: Apache**

Projektordner in den DocumentRoot kopieren (z.B. `/var/www/html/kampfkunst/`).

Stellen Sie sicher, dass `mod_rewrite` aktiviert ist (für `.htaccess`).

**Option C: nginx**

Konfigurieren Sie einen Virtual Host der auf den Projektordner zeigt.

### 4. .htaccess (Apache)

Erstellen Sie `/kampfkunst/.htaccess`:
```apache
Options -Indexes
RewriteEngine On

# API Requests
RewriteRule ^backend/api_(.+)\.php$ backend/api_$1.php [L]
```

---

## Projektstruktur

```
kampfkunst/
├── index.php                   # Router (optional)
├── schema.sql                  # Datenbankschema + Beispieldaten
├── includes/
│   ├── db.php                  # Datenbankverbindung (PDO)
│   └── helpers.php             # Hilfsfunktionen (JSON, Sanitize)
├── backend/
│   ├── index.html              # Admin-Oberfläche
│   ├── api_turniere.php        # REST API: Turniere
│   ├── api_pools.php           # REST API: Pools
│   └── api_anmeldungen.php     # REST API: Anmeldungen
└── frontend/
    └── index.html              # Anmelde-Assistent
```

---

## Features

### Backend (Administration)
- **Turniere verwalten**: Erstellen, bearbeiten, aktivieren/deaktivieren, löschen
- **Turnier kopieren**: Turnier mit allen Pools duplizieren (ohne Anmeldungen)
- **Pools verwalten**: Pools pro Turnier anlegen mit Synchron-Kennzeichen
- **Anmeldungen verwalten**: Alle Anmeldungen einsehen, Status ändern (Neu/Bestätigt/Storniert), Details ansehen

### Frontend (Anmeldeassistent)
- **Schritt 1**: Aktives Turnier auswählen
- **Schritt 2**: Vereinsdaten eingeben (Verein, Ansprechpartner, Telefon, E-Mail)
- **Schritt 3**: Starter erfassen mit Pools und Graduierung
  - Bei Synchron-Pools wird ein Teamname abgefragt
  - Mehrere Starter und Pools pro Starter möglich
- **Abschluss**: Bestätigungsanzeige

---

## API-Endpunkte

### Turniere (`backend/api_turniere.php`)
| Methode | Parameter | Beschreibung |
|---------|-----------|--------------|
| GET | `?action=list` | Alle Turniere |
| GET | `?action=get&id=N` | Turnier mit Pools |
| POST | `?action=create` | Neues Turnier |
| POST | `?action=copy&id=N` | Turnier kopieren |
| PUT | `?id=N` | Turnier bearbeiten |
| DELETE | `?id=N` | Turnier löschen |

### Pools (`backend/api_pools.php`)
| Methode | Parameter | Beschreibung |
|---------|-----------|--------------|
| GET | `?turnier_id=N` | Pools eines Turniers |
| POST | – | Neuer Pool |
| PUT | `?id=N` | Pool bearbeiten |
| DELETE | `?id=N` | Pool löschen |

### Anmeldungen (`backend/api_anmeldungen.php`)
| Methode | Parameter | Beschreibung |
|---------|-----------|--------------|
| GET | `[?turnier_id=N]` | Alle / gefilterte Anmeldungen |
| GET | `?action=detail&id=N` | Detailansicht |
| POST | – | Neue Anmeldung |
| PUT | `?id=N` | Status ändern |
| DELETE | `?id=N` | Anmeldung löschen |

---

## Sicherheitshinweise

- Alle Eingaben werden mit `htmlspecialchars()` und `strip_tags()` bereinigt
- PDO mit Prepared Statements verhindert SQL Injection
- Das Backend sollte in Produktion mit HTTP Basic Auth oder einer Session-basierten Authentifizierung gesichert werden
- `.htaccess`-Datei schützt das `includes/`-Verzeichnis vor direktem Zugriff

---

## Lizenz

Dieses Projekt ist für den internen Gebrauch bestimmt.
