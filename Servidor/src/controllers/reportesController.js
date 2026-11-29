/*
* Controlador de los 4 Reportes
*/
import pool from '../config/db.js';

// Reporte 1: Dado un año y un torneo, composición y resultado de los partidos
export const reportePartidosPorTorneoAnio = async (req, res) => {
  const { torneo, anio } = req.query;

  try {
    const [rows] = await pool.query(
      `SELECT 
          p.id AS partido_id,
          t.nombre AS torneo,
          et.anio,
          l.nombre AS sede,
          m.nombre AS modalidad,
          f.nombre AS fase,
          GROUP_CONCAT(DISTINCT CONCAT(jg.nombre, ' ', jg.apellido) SEPARATOR ' / ') AS ganadores,
          GROUP_CONCAT(DISTINCT CONCAT(jp.nombre, ' ', jp.apellido) SEPARATOR ' / ') AS perdedores,
          p.marcador,
          CONCAT(a.nombre, ' ', a.apellido) AS arbitro,
          p.fecha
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
       WHERE t.nombre = ? AND et.anio = ?
       GROUP BY p.id
       ORDER BY m.id, f.orden`,
      [torneo, anio]
    );

    return res.json({ ok: true, total: rows.length, partidos: rows });
  } catch (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }
};

// Reporte 2: Lista de árbitros que participaron en el torneo
export const reporteArbitrosTorneo = async (req, res) => {
  const { torneo, anio } = req.query;

  try {
    const filtroAnio = anio ? 'AND et.anio = ?' : '';
    const params = anio ? [torneo, anio] : [torneo];

    const [rows] = await pool.query(
      `SELECT DISTINCT 
          a.id, a.nombre, a.apellido, t.nombre AS torneo
       FROM arbitros a
       JOIN partidos p ON p.arbitro_id = a.id
       JOIN ediciones_torneo et ON p.edicion_id = et.id
       JOIN torneos t ON et.torneo_id = t.id
       WHERE t.nombre = ? ${filtroAnio}
       ORDER BY a.apellido, a.nombre`,
      params
    );

    return res.json({ ok: true, total: rows.length, arbitros: rows });
  } catch (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }
};

// Reporte 3: Ganancias percibidas en premios por un jugador a lo largo del torneo
export const reporteGananciasJugador = async (req, res) => {
  const { jugadorId } = req.params;
  const { torneo } = req.query;

  try {
    const filtroTorneo = torneo ? 'AND t.nombre = ?' : '';
    const params = torneo ? [jugadorId, torneo, jugadorId, torneo] : [jugadorId, jugadorId];

    const [rows] = await pool.query(
      `SELECT 
          j.id,
          CONCAT(j.nombre, ' ', j.apellido) AS jugador,
          COALESCE(SUM(ganancias.monto), 0) AS total_premios_usd
       FROM jugadores j
       LEFT JOIN (
          SELECT 
              ej.jugador_id,
              (efp.premio_perdedor / IF(m.nombre LIKE 'Individual%', 1, 2)) AS monto
          FROM partidos p
          JOIN ediciones_torneo et ON p.edicion_id = et.id
          JOIN torneos t ON et.torneo_id = t.id
          JOIN modalidades m ON p.modalidad_id = m.id
          JOIN edicion_fase_premios efp 
              ON efp.edicion_id = p.edicion_id AND efp.modalidad_id = p.modalidad_id AND efp.fase_id = p.fase_id
          JOIN equipo_jugadores ej ON ej.equipo_id = p.equipo_perdedor_id
          WHERE ej.jugador_id = ? ${filtroTorneo}

          UNION ALL

          SELECT 
              ej.jugador_id,
              (efp.premio_ganador_final / IF(m.nombre LIKE 'Individual%', 1, 2)) AS monto
          FROM partidos p
          JOIN ediciones_torneo et ON p.edicion_id = et.id
          JOIN torneos t ON et.torneo_id = t.id
          JOIN modalidades m ON p.modalidad_id = m.id
          JOIN fases f ON p.fase_id = f.id AND f.nombre = 'Final'
          JOIN edicion_fase_premios efp 
              ON efp.edicion_id = p.edicion_id AND efp.modalidad_id = p.modalidad_id AND efp.fase_id = p.fase_id
          JOIN equipo_jugadores ej ON ej.equipo_id = p.equipo_ganador_id
          WHERE ej.jugador_id = ? ${filtroTorneo}
       ) AS ganancias ON ganancias.jugador_id = j.id
       WHERE j.id = ?
       GROUP BY j.id`,
      [...params, jugadorId]
    );

    return res.json({ ok: true, resultado: rows[0] || null });
  } catch (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }
};

// Reporte 4: Lista de entrenadores que entrenaron a un jugador en un torneo y sus fechas
export const reporteEntrenadoresJugador = async (req, res) => {
  const { jugadorId } = req.params;
  const { torneo } = req.query;

  try {
    const filtroTorneo = torneo ? 'AND t.nombre = ?' : '';
    const params = torneo ? [jugadorId, torneo] : [jugadorId];

    const [rows] = await pool.query(
      `SELECT 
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
       WHERE j.id = ? ${filtroTorneo}
       ORDER BY et.anio, jet.fecha_inicio`,
      params
    );

    return res.json({ ok: true, total: rows.length, entrenamientos: rows });
  } catch (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }
};
