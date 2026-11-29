/*
Estructura de la Base de Datos MySQL (grand_slam.sql)
El modelo relacional resuelve:

Multinacionalidad y apátridas: 
Relación N:M (jugador_nacionalidad) permitiendo 0, 1 
o múltiples países por jugador.

Sedes variables por edición: Un torneo (ej. US Open en EE. UU.)
 puede disputarse en distintas sedes según el año
 (Forest Hills o Flushing Meadows).

Modalidades individuales y dobles: Tabla equipo_participante 
que agrupa 1 jugador (individuales) o 2 jugadores 
(dobles masculino, femenino o mixto).

Premios por fase y campeón: edicion_fase_premio define 
el premio de consolación por caer en cada ronda y
 el premio al ganador de la final.

Seguridad y Autenticación Multimodal: Bloqueo tras 3 intentos fallidos,
 recuperación de contraseña, OAuth (Google, GitHub, Facebook, X/Twitter, 
 Instagram, LinkedIn), biometría (huella digital WebAuthn y huella de voz) 
 y sesiones QR.
*/

CREATE DATABASE IF NOT EXISTS grand_slam_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE grand_slam_db;

-- ==========================================================
-- 1. SEGURIDAD Y USUARIOS
-- ==========================================================
CREATE TABLE usuarios (
    codigo INT AUTO_INCREMENT PRIMARY KEY,
    usuario VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NULL, -- NULL si se registró exclusivamente por OAuth/Biometría
    apellido VARCHAR(100) NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    dni VARCHAR(20) NOT NULL UNIQUE,
    telefono VARCHAR(25) NOT NULL UNIQUE,
    email VARCHAR(150) NOT NULL UNIQUE,
    rol ENUM('operador', 'administrador') NOT NULL DEFAULT 'operador',
    intentos_fallidos TINYINT UNSIGNED NOT NULL DEFAULT 0,
    bloqueado BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_bloqueo DATETIME NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_usuario_apellido CHECK (apellido REGEXP '^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$'),
    CONSTRAINT chk_usuario_nombre CHECK (nombre REGEXP '^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$'),
    CONSTRAINT chk_usuario_dni CHECK (dni REGEXP '^[0-9]+$'),
    CONSTRAINT chk_usuario_telefono CHECK (telefono REGEXP '^[0-9]+$')
);

CREATE TABLE usuario_oauth (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_codigo INT NOT NULL,
    proveedor ENUM('google', 'github', 'instagram', 'twitter', 'facebook', 'linkedin') NOT NULL,
    proveedor_uid VARCHAR(191) NOT NULL,
    UNIQUE KEY uq_proveedor_uid (proveedor, proveedor_uid),
    FOREIGN KEY (usuario_codigo) REFERENCES usuarios(codigo) ON DELETE CASCADE
);

CREATE TABLE usuario_biometria (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_codigo INT NOT NULL,
    tipo ENUM('huella_digital', 'huella_voz') NOT NULL,
    credential_id VARCHAR(255) NOT NULL UNIQUE,
    public_key_o_vector TEXT NOT NULL,
    contador INT UNSIGNED DEFAULT 0,
    FOREIGN KEY (usuario_codigo) REFERENCES usuarios(codigo) ON DELETE CASCADE
);

CREATE TABLE sesiones_qr (
    token_qr VARCHAR(128) PRIMARY KEY,
    usuario_codigo INT NULL,
    estado ENUM('pendiente', 'autorizado', 'expirado') DEFAULT 'pendiente',
    expira_en DATETIME NOT NULL,
    FOREIGN KEY (usuario_codigo) REFERENCES usuarios(codigo) ON DELETE CASCADE
);

CREATE TABLE recuperacion_password (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_codigo INT NOT NULL,
    token_hash VARCHAR(255) NOT NULL,
    expira_en DATETIME NOT NULL,
    usado BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (usuario_codigo) REFERENCES usuarios(codigo) ON DELETE CASCADE
);

CREATE TABLE tokens_revocados (
    id INT AUTO_INCREMENT PRIMARY KEY,
    jti VARCHAR(128) NOT NULL UNIQUE,
    expira_en DATETIME NOT NULL
);

-- ==========================================================
-- 2. CATÁLOGOS DEL GRAND SLAM
-- ==========================================================
CREATE TABLE paises (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    codigo_iso CHAR(3) NOT NULL UNIQUE,
    CONSTRAINT chk_pais_nombre CHECK (nombre REGEXP '^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$')
);

CREATE TABLE torneos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE, -- Wimbledon, US Open, Roland Garros, Australian Open
    pais_id INT NOT NULL,
    CONSTRAINT chk_torneo_nombre CHECK (nombre REGEXP '^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$'),
    FOREIGN KEY (pais_id) REFERENCES paises(id)
);

CREATE TABLE lugares (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL, -- Forest Hills, Flushing Meadows, Wimbledon, etc.
    ciudad VARCHAR(100) NOT NULL,
    pais_id INT NOT NULL,
    CONSTRAINT chk_lugar_nombre CHECK (nombre REGEXP '^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$'),
    CONSTRAINT chk_lugar_ciudad CHECK (ciudad REGEXP '^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$'),
    FOREIGN KEY (pais_id) REFERENCES paises(id)
);

CREATE TABLE modalidades (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre ENUM(
        'Individual masculino',
        'Individual femenino',
        'Dobles masculino',
        'Dobles femenino',
        'Dobles mixtos'
    ) NOT NULL UNIQUE
);

CREATE TABLE fases (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(80) NOT NULL UNIQUE, -- Primera Ronda, Octavos de Final, Cuartos de Final, Semifinal, Final
    orden TINYINT UNSIGNED NOT NULL,
    CONSTRAINT chk_fase_nombre CHECK (nombre REGEXP '^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$')
);

-- ==========================================================
-- 3. ACTORES (JUGADORES, NACIONALIDADES, ENTRENADORES, ÁRBITROS)
-- ==========================================================
CREATE TABLE jugadores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    sexo ENUM('M', 'F') NOT NULL,
    fecha_nacimiento DATE NULL,
    CONSTRAINT chk_jugador_nombre CHECK (nombre REGEXP '^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$'),
    CONSTRAINT chk_jugador_apellido CHECK (apellido REGEXP '^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$')
);

-- Permite 0 registros (apátrida) o N registros (múltiple nacionalidad)
CREATE TABLE jugador_nacionalidad (
    jugador_id INT NOT NULL,
    pais_id INT NOT NULL,
    PRIMARY KEY (jugador_id, pais_id),
    FOREIGN KEY (jugador_id) REFERENCES jugadores(id) ON DELETE CASCADE,
    FOREIGN KEY (pais_id) REFERENCES paises(id)
);

CREATE TABLE entrenadores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    CONSTRAINT chk_entrenador_nombre CHECK (nombre REGEXP '^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$'),
    CONSTRAINT chk_entrenador_apellido CHECK (apellido REGEXP '^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$')
);

CREATE TABLE arbitros (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    CONSTRAINT chk_arbitro_nombre CHECK (nombre REGEXP '^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$'),
    CONSTRAINT chk_arbitro_apellido CHECK (apellido REGEXP '^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$')
);

-- ==========================================================
-- 4. EDICIONES, PREMIOS, PARTIDOS Y ENTRENAMIENTOS
-- ==========================================================
CREATE TABLE ediciones_torneo (
    id INT AUTO_INCREMENT PRIMARY KEY,
    torneo_id INT NOT NULL,
    anio SMALLINT UNSIGNED NOT NULL,
    lugar_id INT NOT NULL,
    UNIQUE KEY uq_torneo_anio (torneo_id, anio),
    FOREIGN KEY (torneo_id) REFERENCES torneos(id),
    FOREIGN KEY (lugar_id) REFERENCES lugares(id)
);

CREATE TABLE edicion_arbitros (
    edicion_id INT NOT NULL,
    arbitro_id INT NOT NULL,
    PRIMARY KEY (edicion_id, arbitro_id),
    FOREIGN KEY (edicion_id) REFERENCES ediciones_torneo(id),
    FOREIGN KEY (arbitro_id) REFERENCES arbitros(id)
);

CREATE TABLE edicion_fase_premios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    edicion_id INT NOT NULL,
    modalidad_id INT NOT NULL,
    fase_id INT NOT NULL,
    premio_perdedor DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    premio_ganador_final DECIMAL(12, 2) NOT NULL DEFAULT 0.00, -- Solo aplica en fase = 'Final'
    UNIQUE KEY uq_premio_fase (edicion_id, modalidad_id, fase_id),
    FOREIGN KEY (edicion_id) REFERENCES ediciones_torneo(id),
    FOREIGN KEY (modalidad_id) REFERENCES modalidades(id),
    FOREIGN KEY (fase_id) REFERENCES fases(id)
);

-- Representa 1 jugador (Individual) o 2 jugadores (Dobles)
CREATE TABLE equipos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    modalidad_id INT NOT NULL,
    FOREIGN KEY (modalidad_id) REFERENCES modalidades(id)
);

CREATE TABLE equipo_jugadores (
    equipo_id INT NOT NULL,
    jugador_id INT NOT NULL,
    PRIMARY KEY (equipo_id, jugador_id),
    FOREIGN KEY (equipo_id) REFERENCES equipos(id) ON DELETE CASCADE,
    FOREIGN KEY (jugador_id) REFERENCES jugadores(id)
);

CREATE TABLE partidos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    edicion_id INT NOT NULL,
    modalidad_id INT NOT NULL,
    fase_id INT NOT NULL,
    arbitro_id INT NOT NULL,
    equipo_ganador_id INT NOT NULL,
    equipo_perdedor_id INT NOT NULL,
    marcador VARCHAR(60) NOT NULL, -- Ej: '6-3 4-6 7-5 6-0'
    fecha DATE NOT NULL,
    FOREIGN KEY (edicion_id) REFERENCES ediciones_torneo(id),
    FOREIGN KEY (modalidad_id) REFERENCES modalidades(id),
    FOREIGN KEY (fase_id) REFERENCES fases(id),
    FOREIGN KEY (arbitro_id) REFERENCES arbitros(id),
    FOREIGN KEY (equipo_ganador_id) REFERENCES equipos(id),
    FOREIGN KEY (equipo_perdedor_id) REFERENCES equipos(id)
);

CREATE TABLE jugador_entrenador_torneo (
    id INT AUTO_INCREMENT PRIMARY KEY,
    jugador_id INT NOT NULL,
    entrenador_id INT NOT NULL,
    edicion_id INT NOT NULL,
    fecha_inicio DATE NOT NULL,
    fecha_fin DATE NOT NULL,
    CONSTRAINT chk_fechas_entrenamiento CHECK (fecha_fin >= fecha_inicio),
    FOREIGN KEY (jugador_id) REFERENCES jugadores(id),
    FOREIGN KEY (entrenador_id) REFERENCES entrenadores(id),
    FOREIGN KEY (edicion_id) REFERENCES ediciones_torneo(id)
);


-- ==============================================================================
-- REPORTE 1 (y Casos 5 y 6): Composición, árbitro y resultado de partidos dado año y torneo
-- (Ej. Roland Garros 1979 -> Connors venció a Gerulaitis 6-3 4-6 7-5 6-0, árbitro Wilkinson)
-- ==============================================================================
SELECT 
    t.nombre AS torneo,
    et.anio,
    l.nombre AS sede,
    m.nombre AS modalidad,
    f.nombre AS fase,
    GROUP_CONCAT(DISTINCT CONCAT(jg.nombre, ' ', jg.apellido) SEPARATOR ' / ') AS ganadores,
    GROUP_CONCAT(DISTINCT CONCAT(jp.nombre, ' ', jp.apellido) SEPARATOR ' / ') AS perdedores,
    p.marcador,
    CONCAT(a.nombre, ' ', a.apellido) AS arbitro
FROM partidos p
JOIN ediciones_torneo et ON p.edicion_id = et.id
JOIN torneos t ON et.torneo_id = t.id
JOIN lugares l ON et.lugar_id = l.id
JOIN modalidades m ON p.modalidad_id = m.id
JOIN fases f ON p.fase_id = f.id
JOIN arbitros a ON p.arbitro_id = a.id
JOIN equipo_jugadores ejg ON p.equipo_ganador_id = ejg.equipo_id
JOIN jugadores jg ON ejg.jugador_id = jg.id
JOIN equipo_jugadores ejp ON p.equipo_perdedor_id = ejp.equipo_id
JOIN jugadores jp ON ejp.jugador_id = jp.id
WHERE t.nombre = 'Roland Garros' AND et.anio = 1979
GROUP BY p.id;

-- ==============================================================================
-- REPORTE 2: Lista de árbitros que participaron en un torneo (y edición)
-- ==============================================================================
SELECT DISTINCT 
    a.id, a.nombre, a.apellido, t.nombre AS torneo, et.anio
FROM arbitros a
JOIN partidos p ON p.arbitro_id = a.id
JOIN ediciones_torneo et ON p.edicion_id = et.id
JOIN torneos t ON et.torneo_id = t.id
WHERE t.nombre = 'Roland Garros' AND et.anio = 1979;

-- ==============================================================================
-- REPORTE 3 (y Casos 7b y 8): Ganancias percibidas por un jugador en un torneo o Grand Slam
-- Calcula premios por caer en cada ronda + premio por ganar la final (dividido entre 2 en dobles)
-- ==============================================================================
SELECT 
    j.id,
    CONCAT(j.nombre, ' ', j.apellido) AS jugador,
    COALESCE(SUM(ganancias.monto), 0) AS total_ganado_usd
FROM jugadores j
LEFT JOIN (
    -- Premios por partidos perdidos (consolación de la fase)
    SELECT 
        ej.jugador_id,
        et.torneo_id,
        (efp.premio_perdedor / IF(m.nombre LIKE 'Individual%', 1, 2)) AS monto
    FROM partidos p
    JOIN ediciones_torneo et ON p.edicion_id = et.id
    JOIN modalidades m ON p.modalidad_id = m.id
    JOIN edicion_fase_premios efp 
        ON efp.edicion_id = p.edicion_id 
        AND efp.modalidad_id = p.modalidad_id 
        AND efp.fase_id = p.fase_id
    JOIN equipo_jugadores ej ON ej.equipo_id = p.equipo_perdedor_id

    UNION ALL

    -- Premios por ganar la Final del torneo
    SELECT 
        ej.jugador_id,
        et.torneo_id,
        (efp.premio_ganador_final / IF(m.nombre LIKE 'Individual%', 1, 2)) AS monto
    FROM partidos p
    JOIN ediciones_torneo et ON p.edicion_id = et.id
    JOIN modalidades m ON p.modalidad_id = m.id
    JOIN fases f ON p.fase_id = f.id AND f.nombre = 'Final'
    JOIN edicion_fase_premios efp 
        ON efp.edicion_id = p.edicion_id 
        AND efp.modalidad_id = p.modalidad_id 
        AND efp.fase_id = p.fase_id
    JOIN equipo_jugadores ej ON ej.equipo_id = p.equipo_ganador_id
) AS ganancias ON ganancias.jugador_id = j.id
WHERE j.apellido = 'Borg' -- Filtrar por torneo_id si se pide un torneo específico
GROUP BY j.id;

-- ==============================================================================
-- REPORTE 4: Entrenadores de un jugador en un torneo y fechas en las que lo entrenó
-- ==============================================================================
SELECT 
    CONCAT(j.nombre, ' ', j.apellido) AS jugador,
    CONCAT(e.nombre, ' ', e.apellido) AS entrenador,
    t.nombre AS torneo,
    et.anio,
    jet.fecha_inicio,
    jet.fecha_fin
FROM jugador_entrenador_torneo jet
JOIN jugadores j ON jet.jugador_id = j.id
JOIN entrenadores e ON jet.entrenador_id = e.id
JOIN ediciones_torneo et ON jet.edicion_id = et.id
JOIN torneos t ON et.torneo_id = t.id
WHERE j.id = 1 AND t.nombre = 'Wimbledon';

-- ==============================================================================
-- CASO 7a: Veces que Alemania ganó Individual masculino de Wimbledon
-- ==============================================================================
SELECT COUNT(DISTINCT p.id) AS titulos_alemania_wimbledon
FROM partidos p
JOIN ediciones_torneo et ON p.edicion_id = et.id
JOIN torneos t ON et.torneo_id = t.id
JOIN modalidades m ON p.modalidad_id = m.id
JOIN fases f ON p.fase_id = f.id
JOIN equipo_jugadores ej ON p.equipo_ganador_id = ej.equipo_id
JOIN jugador_nacionalidad jn ON ej.jugador_id = jn.jugador_id
JOIN paises pa ON jn.pais_id = pa.id
WHERE t.nombre = 'Wimbledon'
  AND m.nombre = 'Individual masculino'
  AND f.nombre = 'Final'
  AND pa.nombre = 'Alemania';

-- ==============================================================================
-- CASO 9: Veces que Noah jugó en Dobles mixtos junto con Mandlikova
-- ==============================================================================
SELECT COUNT(DISTINCT p.id) AS partidos_juntos_dobles_mixtos
FROM partidos p
JOIN modalidades m ON p.modalidad_id = m.id
JOIN equipo_jugadores ej1 ON ej1.equipo_id IN (p.equipo_ganador_id, p.equipo_perdedor_id)
JOIN jugadores j1 ON ej1.jugador_id = j1.id AND j1.apellido = 'Noah'
JOIN equipo_jugadores ej2 ON ej2.equipo_id = ej1.equipo_id
JOIN jugadores j2 ON ej2.jugador_id = j2.id AND j2.apellido = 'Mandlikova'
WHERE m.nombre = 'Dobles mixtos';
