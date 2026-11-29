/**
 * Gestiona el ciclo completo de árbitros, entrenadores,
 *  su asignación histórica por edición de torneo 
 * y la tabla de premios por ronda.
 */
import pool from '../config/db.js';

// ==================== ÁRBITROS ====================
export const listarArbitros = async (_req, res) => {
  const [rows] = await pool.query('SELECT * FROM arbitros ORDER BY apellido, nombre');
  res.json({ ok: true, arbitros: rows });
};

export const crearArbitro = async (req, res) => {
  const { nombre, apellido } = req.body;
  try {
    const [result] = await pool.query(
      'INSERT INTO arbitros (nombre, apellido) VALUES (?, ?)',
      [nombre, apellido]
    );
    res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Árbitro creado' });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

export const actualizarArbitro = async (req, res) => {
  const { id } = req.params;
  const { nombre, apellido } = req.body;
  const [upd] = await pool.query(
    'UPDATE arbitros SET nombre = ?, apellido = ? WHERE id = ?',
    [nombre, apellido, id]
  );
  if (upd.affectedRows === 0) return res.status(404).json({ ok: false, mensaje: 'Árbitro no encontrado' });
  res.json({ ok: true, mensaje: 'Árbitro actualizado' });
};

export const eliminarArbitro = async (req, res) => {
  const { id } = req.params;
  const [enUso] = await pool.query('SELECT COUNT(*) AS total FROM partidos WHERE arbitro_id = ?', [id]);
  if (enUso[0].total > 0) {
    return res.status(409).json({ ok: false, mensaje: 'No se puede eliminar: el árbitro dirigió partidos históricos.' });
  }
  const [del] = await pool.query('DELETE FROM arbitros WHERE id = ?', [id]);
  if (del.affectedRows === 0) return res.status(404).json({ ok: false, mensaje: 'Árbitro no encontrado' });
  res.json({ ok: true, mensaje: 'Árbitro eliminado' });
};

// ==================== ENTRENADORES ====================
export const listarEntrenadores = async (_req, res) => {
  const [rows] = await pool.query('SELECT * FROM entrenadores ORDER BY apellido, nombre');
  res.json({ ok: true, entrenadores: rows });
};

export const crearEntrenador = async (req, res) => {
  const { nombre, apellido } = req.body;
  try {
    const [result] = await pool.query(
      'INSERT INTO entrenadores (nombre, apellido) VALUES (?, ?)',
      [nombre, apellido]
    );
    res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Entrenador creado' });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

export const actualizarEntrenador = async (req, res) => {
  const { id } = req.params;
  const { nombre, apellido } = req.body;
  const [upd] = await pool.query(
    'UPDATE entrenadores SET nombre = ?, apellido = ? WHERE id = ?',
    [nombre, apellido, id]
  );
  if (upd.affectedRows === 0) return res.status(404).json({ ok: false, mensaje: 'Entrenador no encontrado' });
  res.json({ ok: true, mensaje: 'Entrenador actualizado' });
};

export const eliminarEntrenador = async (req, res) => {
  const { id } = req.params;
  const [enUso] = await pool.query(
    'SELECT COUNT(*) AS total FROM jugador_entrenador_torneo WHERE entrenador_id = ?',
    [id]
  );
  if (enUso[0].total > 0) {
    return res.status(409).json({ ok: false, mensaje: 'No se puede eliminar: tiene historial de entrenamientos.' });
  }
  const [del] = await pool.query('DELETE FROM entrenadores WHERE id = ?', [id]);
  if (del.affectedRows === 0) return res.status(404).json({ ok: false, mensaje: 'Entrenador no encontrado' });
  res.json({ ok: true, mensaje: 'Entrenador eliminado' });
};

export const asignarEntrenadorJugador = async (req, res) => {
  const { jugador_id, entrenador_id, edicion_id, fecha_inicio, fecha_fin } = req.body;
  try {
    const [result] = await pool.query(
      `INSERT INTO jugador_entrenador_torneo (jugador_id, entrenador_id, edicion_id, fecha_inicio, fecha_fin)
       VALUES (?, ?, ?, ?, ?)`,
      [jugador_id, entrenador_id, edicion_id, fecha_inicio, fecha_fin]
    );
    res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Vínculo jugador-entrenador registrado' });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

// ==================== PREMIOS POR FASE ====================
export const listarPremiosEdicion = async (req, res) => {
  const { edicionId } = req.params;
  const [rows] = await pool.query(
    `SELECT efp.id, t.nombre AS torneo, et.anio, m.nombre AS modalidad, f.nombre AS fase,
            efp.premio_perdedor, efp.premio_ganador_final
     FROM edicion_fase_premios efp
     JOIN ediciones_torneo et ON efp.edicion_id = et.id
     JOIN torneos t ON et.torneo_id = t.id
     JOIN modalidades m ON efp.modalidad_id = m.id
     JOIN fases f ON efp.fase_id = f.id
     WHERE efp.edicion_id = ?
     ORDER BY m.id, f.orden`,
    [edicionId]
  );
  res.json({ ok: true, premios: rows });
};

export const guardarPremioFase = async (req, res) => {
  const { edicion_id, modalidad_id, fase_id, premio_perdedor, premio_ganador_final = 0 } = req.body;
  try {
    await pool.query(
      `INSERT INTO edicion_fase_premios (edicion_id, modalidad_id, fase_id, premio_perdedor, premio_ganador_final)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE 
         premio_perdedor = VALUES(premio_perdedor),
         premio_ganador_final = VALUES(premio_ganador_final)`,
      [edicion_id, modalidad_id, fase_id, premio_perdedor, premio_ganador_final]
    );
    res.status(201).json({ ok: true, mensaje: 'Premio de fase guardado correctamente' });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

export const eliminarPremioFase = async (req, res) => {
  const { id } = req.params;
  const [del] = await pool.query('DELETE FROM edicion_fase_premios WHERE id = ?', [id]);
  if (del.affectedRows === 0) return res.status(404).json({ ok: false, mensaje: 'Registro de premio no encontrado' });
  res.json({ ok: true, mensaje: 'Premio eliminado' });
};
