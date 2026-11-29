/**
 * Controlador de Partidos Individuales y Dobles
 * 
Aplica las reglas de negocio del Grand Slam antes de persistir:

Verifica que la cantidad de jugadores coincida con la modalidad (1 en Individual masculino/Individual femenino, 2 en Dobles masculino/Dobles femenino/Dobles mixtos).

Valida el sexo de los jugadores según la modalidad (ej. en Dobles mixtos exige exactamente 1 hombre M y 1 mujer F por pareja).

Impide que un mismo jugador compita en ambos lados del partido.

Reutiliza o crea el registro de equipo en equipos y equipo_jugadores, y vincula automáticamente al árbitro en edicion_arbitros.
 */
import pool from '../config/db.js';

const obtenerORegistrarEquipo = async (conn, modalidadId, jugadoresIds) => {
  const idsOrdenados = [...new Set(jugadoresIds.map(Number))].sort((a, b) => a - b);

  if (idsOrdenados.length === 1) {
    const [existente] = await conn.query(
      `SELECT e.id FROM equipos e
       JOIN equipo_jugadores ej ON e.id = ej.equipo_id
       WHERE e.modalidad_id = ? AND ej.jugador_id = ?
       GROUP BY e.id HAVING COUNT(*) = 1`,
      [modalidadId, idsOrdenados[0]]
    );
    if (existente.length > 0) return existente[0].id;
  } else {
    const [existente] = await conn.query(
      `SELECT e.id FROM equipos e
       JOIN equipo_jugadores ej ON e.id = ej.equipo_id
       WHERE e.modalidad_id = ?
       GROUP BY e.id
       HAVING COUNT(*) = 2 
          AND SUM(ej.jugador_id IN (?, ?)) = 2`,
      [modalidadId, idsOrdenados[0], idsOrdenados[1]]
    );
    if (existente.length > 0) return existente[0].id;
  }

  const [nuevoEquipo] = await conn.query('INSERT INTO equipos (modalidad_id) VALUES (?)', [modalidadId]);
  const equipoId = nuevoEquipo.insertId;
  const filas = idsOrdenados.map(jId => [equipoId, jId]);
  await conn.query('INSERT INTO equipo_jugadores (equipo_id, jugador_id) VALUES ?', [filas]);

  return equipoId;
};

const validarReglasModalidad = async (conn, modalidadId, ganadoresIds, perdedoresIds) => {
  const [modRows] = await conn.query('SELECT nombre FROM modalidades WHERE id = ?', [modalidadId]);
  if (modRows.length === 0) throw new Error('Modalidad inexistente');

  const modalidad = modRows[0].nombre;
  const esIndividual = modalidad.startsWith('Individual');
  const cantidadEsperada = esIndividual ? 1 : 2;

  const gUnicos = [...new Set(ganadoresIds.map(Number))];
  const pUnicos = [...new Set(perdedoresIds.map(Number))];

  if (gUnicos.length !== cantidadEsperada || pUnicos.length !== cantidadEsperada) {
    throw new Error(`La modalidad "${modalidad}" requiere exactamente ${cantidadEsperada} jugador(es) por equipo.`);
  }

  const interseccion = gUnicos.filter(id => pUnicos.includes(id));
  if (interseccion.length > 0) {
    throw new Error('Un jugador no puede figurar como ganador y perdedor en el mismo partido.');
  }

  const todosIds = [...gUnicos, ...pUnicos];
  const [jugadores] = await conn.query('SELECT id, sexo FROM jugadores WHERE id IN (?)', [todosIds]);
  if (jugadores.length !== todosIds.length) {
    throw new Error('Uno o más IDs de jugadores no existen en la base de datos.');
  }

  const mapaSexo = new Map(jugadores.map(j => [j.id, j.sexo]));

  const verificarBando = (ids) => {
    const sexos = ids.map(id => mapaSexo.get(id));
    if (modalidad.includes('masculino') && !sexos.every(s => s === 'M')) {
      throw new Error(`La modalidad "${modalidad}" solo admite jugadores masculinos.`);
    }
    if (modalidad.includes('femenino') && !sexos.every(s => s === 'F')) {
      throw new Error(`La modalidad "${modalidad}" solo admite jugadoras femeninas.`);
    }
    if (modalidad === 'Dobles mixtos' && !(sexos.includes('M') && sexos.includes('F'))) {
      throw new Error('La modalidad "Dobles mixtos" exige un jugador masculino y una jugadora femenina por pareja.');
    }
  };

  verificarBando(gUnicos);
  verificarBando(pUnicos);

  return { gUnicos, pUnicos };
};

export const listarPartidos = async (_req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        p.id, t.nombre AS torneo, et.anio, m.nombre AS modalidad, f.nombre AS fase,
        GROUP_CONCAT(DISTINCT CONCAT(jg.nombre, ' ', jg.apellido) SEPARATOR ' / ') AS ganadores,
        GROUP_CONCAT(DISTINCT CONCAT(jp.nombre, ' ', jp.apellido) SEPARATOR ' / ') AS perdedores,
        p.marcador, CONCAT(a.nombre, ' ', a.apellido) AS arbitro, p.fecha
      FROM partidos p
      JOIN ediciones_torneo et ON p.edicion_id = et.id
      JOIN torneos t ON et.torneo_id = t.id
      JOIN modalidades m ON p.modalidad_id = m.id
      JOIN fases f ON p.fase_id = f.id
      JOIN arbitros a ON p.arbitro_id = a.id
      JOIN equipo_jugadores ejg ON p.equipo_ganador_id = ejg.equipo_id
      JOIN jugadores jg ON ejg.jugador_id = jg.id
      JOIN equipo_jugadores ejp ON p.equipo_perdedor_id = ejp.equipo_id
      JOIN jugadores jp ON ejp.jugador_id = jp.id
      GROUP BY p.id
      ORDER BY p.fecha DESC, p.id DESC
    `);
    res.json({ ok: true, partidos: rows });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

export const crearPartido = async (req, res) => {
  const { edicion_id, modalidad_id, fase_id, arbitro_id, ganadores_ids, perdedores_ids, marcador, fecha } = req.body;
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const { gUnicos, pUnicos } = await validarReglasModalidad(conn, modalidad_id, ganadores_ids, perdedores_ids);

    const equipoGanadorId = await obtenerORegistrarEquipo(conn, modalidad_id, gUnicos);
    const equipoPerdedorId = await obtenerORegistrarEquipo(conn, modalidad_id, pUnicos);

    // Registrar participación del árbitro en la edición del torneo
    await conn.query(
      'INSERT IGNORE INTO edicion_arbitros (edicion_id, arbitro_id) VALUES (?, ?)',
      [edicion_id, arbitro_id]
    );

    const [result] = await conn.query(
      `INSERT INTO partidos 
       (edicion_id, modalidad_id, fase_id, arbitro_id, equipo_ganador_id, equipo_perdedor_id, marcador, fecha)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [edicion_id, modalidad_id, fase_id, arbitro_id, equipoGanadorId, equipoPerdedorId, marcador, fecha]
    );

    await conn.commit();
    res.status(201).json({
      ok: true,
      id: result.insertId,
      mensaje: 'Partido registrado exitosamente'
    });
  } catch (error) {
    await conn.rollback();
    res.status(400).json({ ok: false, mensaje: error.message });
  } finally {
    conn.release();
  }
};

export const actualizarPartido = async (req, res) => {
  const { id } = req.params;
  const { edicion_id, modalidad_id, fase_id, arbitro_id, ganadores_ids, perdedores_ids, marcador, fecha } = req.body;
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const { gUnicos, pUnicos } = await validarReglasModalidad(conn, modalidad_id, ganadores_ids, perdedores_ids);
    const equipoGanadorId = await obtenerORegistrarEquipo(conn, modalidad_id, gUnicos);
    const equipoPerdedorId = await obtenerORegistrarEquipo(conn, modalidad_id, pUnicos);

    await conn.query(
      'INSERT IGNORE INTO edicion_arbitros (edicion_id, arbitro_id) VALUES (?, ?)',
      [edicion_id, arbitro_id]
    );

    const [upd] = await conn.query(
      `UPDATE partidos 
       SET edicion_id = ?, modalidad_id = ?, fase_id = ?, arbitro_id = ?,
           equipo_ganador_id = ?, equipo_perdedor_id = ?, marcador = ?, fecha = ?
       WHERE id = ?`,
      [edicion_id, modalidad_id, fase_id, arbitro_id, equipoGanadorId, equipoPerdedorId, marcador, fecha, id]
    );

    if (upd.affectedRows === 0) {
      await conn.rollback();
      return res.status(404).json({ ok: false, mensaje: 'Partido no encontrado' });
    }

    await conn.commit();
    res.json({ ok: true, mensaje: 'Partido actualizado correctamente' });
  } catch (error) {
    await conn.rollback();
    res.status(400).json({ ok: false, mensaje: error.message });
  } finally {
    conn.release();
  }
};

export const eliminarPartido = async (req, res) => {
  const { id } = req.params;
  try {
    const [del] = await pool.query('DELETE FROM partidos WHERE id = ?', [id]);
    if (del.affectedRows === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Partido no encontrado' });
    }
    res.json({ ok: true, mensaje: 'Partido eliminado correctamente' });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};
