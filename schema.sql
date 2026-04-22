-- Kampfkunst Turnier Datenbank Schema
CREATE DATABASE IF NOT EXISTS kampfkunst_turnier CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE kampfkunst_turnier;

-- Turniere
CREATE TABLE IF NOT EXISTS turniere (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    datum DATE NOT NULL,
    ort VARCHAR(255) NOT NULL,
    beschreibung TEXT,
    anmeldeschluss DATE,
    aktiv TINYINT(1) DEFAULT 1,
    erstellt_am TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    geaendert_am TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Pools
CREATE TABLE IF NOT EXISTS pools (
    id INT AUTO_INCREMENT PRIMARY KEY,
    turnier_id INT NOT NULL,
    name VARCHAR(255) NOT NULL,
    beschreibung TEXT,
    ist_synchron TINYINT(1) DEFAULT 0,
    reihenfolge INT DEFAULT 0,
    erstellt_am TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (turnier_id) REFERENCES turniere(id) ON DELETE CASCADE
);

-- Anmeldungen (Vereine)
CREATE TABLE IF NOT EXISTS anmeldungen (
    id INT AUTO_INCREMENT PRIMARY KEY,
    turnier_id INT NOT NULL,
    vereinsname VARCHAR(255) NOT NULL,
    ansprechpartner VARCHAR(255) NOT NULL,
    telefon VARCHAR(50) NOT NULL,
    email VARCHAR(255) NOT NULL,
    anmeldedatum TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status ENUM('neu', 'bestaetigt', 'storniert') DEFAULT 'neu',
    FOREIGN KEY (turnier_id) REFERENCES turniere(id) ON DELETE RESTRICT
);

-- Starter
CREATE TABLE IF NOT EXISTS starter (
    id INT AUTO_INCREMENT PRIMARY KEY,
    anmeldung_id INT NOT NULL,
    nachname VARCHAR(255) NOT NULL,
    vorname VARCHAR(255) NOT NULL,
    geburtsdatum DATE NOT NULL,
    FOREIGN KEY (anmeldung_id) REFERENCES anmeldungen(id) ON DELETE CASCADE
);

-- Starter-Pool-Zuordnung
CREATE TABLE IF NOT EXISTS starter_pools (
    id INT AUTO_INCREMENT PRIMARY KEY,
    starter_id INT NOT NULL,
    pool_id INT NOT NULL,
    graduierung VARCHAR(100) NOT NULL,
    teamname VARCHAR(255) NULL,
    FOREIGN KEY (starter_id) REFERENCES starter(id) ON DELETE CASCADE,
    FOREIGN KEY (pool_id) REFERENCES pools(id) ON DELETE RESTRICT
);

-- Benutzer
CREATE TABLE IF NOT EXISTS benutzer (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    passwort_hash VARCHAR(255) NOT NULL,
    is_admin TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Beispieldaten
INSERT INTO turniere (name, datum, ort, beschreibung, anmeldeschluss, aktiv) VALUES
('Frühjahrs-Meisterschaft 2025', '2025-04-15', 'Sporthalle München', 'Jährliche Frühjahrs-Meisterschaft im Kampfkunst', '2025-03-31', 1),
('Sommer-Cup 2025', '2025-07-20', 'Sportcenter Berlin', 'Internationaler Sommer-Cup', '2025-07-05', 1);

INSERT INTO pools (turnier_id, name, ist_synchron, reihenfolge) VALUES
(1, 'Kata Einzel', 0, 1),
(1, 'Kumite Einzel', 0, 2),
(1, 'Kata Team / Synchron', 1, 3),
(2, 'Kata Einzel', 0, 1),
(2, 'Kumite Einzel', 0, 2),
(2, 'Waffen-Kata', 0, 3),
(2, 'Paar-Kata Synchron', 1, 4);

-- Admin-Benutzer (Passwort: admin123)
INSERT INTO benutzer (name, email, passwort_hash, is_admin) VALUES
('Administrator', 'admin@example.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 1),
('Max Mustermann', 'max@example.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 0);
