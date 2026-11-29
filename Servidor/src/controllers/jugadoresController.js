/**
 * Permite registrar jugadores con cero nacionalidades (apátridas) 
 * o múltiples nacionalidades mediante transacciones MySQL, 
 * además de bloquear el borrado si el jugador tiene partidos
 *  registrados.
 */
import pool from '../config/db.js';

export const listarJugadores = async (_req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        j.id,
        j.nombre,
        j.apellido,
        j.sexo,
        j.fecha_nacimiento,
        COALESCE(GROUP_CONCAT(p.nombre ORDER BY p.nombre SEPARATOR ', '), 'Apátrida') AS nacionalidades
      FROM jugadores j
      LEFT JOIN jugador_nacionalidad jn ON j.id = jn.jugador_id
      LEFT JOIN paises p ON jn.pais_id = p.id
      GROUP BY j.id
      ORDER BY j.apellido, j.nombre
    `);
    return res.json({ ok: true, jugadores: rows });
  } catch (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }
};

export const obtenerJugadorPorId = async (req, res) => {
  const { id } = req.params;
  try {
    const [jugadores] = await pool.query('SELECT * FROM jugadores WHERE id = ?', [id]);
    if (jugadores.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Jugador no encontrado' });
    }

    const [paises] = await pool.query(
      `SELECT p.id, p.nombre, p.codigo_iso 
       FROM jugador_nacionalidad jn
       JOIN paises p ON jn.pais_id = p.id
       WHERE jn.jugador_id = ?`,
      [id]
    );

    return res.json({
      ok: true,
      jugador: {
        ...jugadores[0],
        es_apatrida: paises.length === 0,
        nacionalidades: paises
      }
    });
  } catch (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }
};

export const crearJugador = async (req, res) => {
  const { nombre, apellido, sexo, fecha_nacimiento = null, nacionalidades = [] } = req.body;
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [result] = await conn.query(
      'INSERT INTO jugadores (nombre, apellido, sexo, fecha_nacimiento) VALUES (?, ?, ?, ?)',
      [nombre, apellido, sexo, fecha_nacimiento]
    );
    const jugadorId = result.insertId;

    const paisesUnicos = [...new Set(nacionalidades.map(Number))];
    if (paisesUnicos.length > 0) {
      const valores = paisesUnicos.map(paisId => [jugadorId, paisId]);
      await conn.query('INSERT INTO jugador_nacionalidad (jugador_id, pais_id) VALUES ?', [valores]);
    }

    await conn.commit();
    return res.status(201).json({
      ok: true,
      mensaje: 'Jugador registrado correctamente',
      id: jugadorId,
      es_apatrida: paisesUnicos.length === 0
    });
  } catch (error) {
    await conn.rollback();
    return res.status(500).json({ ok: false, mensaje: 'Error al registrar jugador', error: error.message });
  } finally {
    conn.release();
  }
};

export const actualizarJugador = async (req, res) => {
  const { id } = req.params;
  const { nombre, apellido, sexo, fecha_nacimiento = null, nacionalidades } = req.body;
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [upd] = await conn.query(
      'UPDATE jugadores SET nombre = ?, apellido = ?, sexo = ?, fecha_nacimiento = ? WHERE id = ?',
      [nombre, apellido, sexo, fecha_nacimiento, id]
    );

    if (upd.affectedRows === 0) {
      await conn.rollback();
      return res.status(404).json({ ok: false, mensaje: 'Jugador no encontrado' });
    }

    if (Array.isArray(nacionalidades)) {
      await conn.query('DELETE FROM jugador_nacionalidad WHERE jugador_id = ?', [id]);
      const paisesUnicos = [...new Set(nacionalidades.map(Number))];
      if (paisesUnicos.length > 0) {
        const valores = paisesUnicos.map(paisId => [id, paisId]);
        await conn.query('INSERT INTO jugador_nacionalidad (jugador_id, pais_id) VALUES ?', [valores]);
      }
    }

    await conn.commit();
    return res.json({ ok: true, mensaje: 'Jugador actualizado correctamente' });
  } catch (error) {
    await conn.rollback();
    return res.status(500).json({ ok: false, error: error.message });
  } finally {
    conn.release();
  }
};

export const eliminarJugador = async (req, res) => {
  const { id } = req.params;
  try {
    // Integridad referencial: impedir borrado si disputó partidos
    const [partidos] = await pool.query(
      'SELECT COUNT(*) AS total FROM equipo_jugadores WHERE jugador_id = ?',
      [id]
    );
    if (partidos[0].total > 0) {
      return res.status(409).json({
        ok: false,
        mensaje: 'No se puede eliminar el jugador porque tiene partidos registrados en el historial.'
      });
    }

    const [del] = await pool.query('DELETE FROM jugadores WHERE id = ?', [id]);
    if (del.affectedRows === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Jugador no encontrado' });
    }

    return res.json({ ok: true, mensaje: 'Jugador eliminado correctamente' });
  } catch (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }
};
