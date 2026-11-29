/**
 * Rutas CRUD Protegidas por Rol (src/routes/grandSlamRoutes.js)
Los usuarios con rol operador o administrador pueden consultar y registrar información, mientras que las operaciones destructivas (DELETE) quedan restringidas exclusivamente a administrador
 */

import { Router } from 'express';
import { verificarToken, permitirRoles } from '../middlewares/authMiddleware.js';
import {
  validarIdParam,
  validarJugador,
  validarPersonaSimple,
  validarAsignacionEntrenador,
  validarPremioFase,
  validarPartido
} from '../middlewares/crudValidators.js';
import {
  listarJugadores,
  obtenerJugadorPorId,
  crearJugador,
  actualizarJugador,
  eliminarJugador
} from '../controllers/jugadoresController.js';
import {
  listarArbitros,
  crearArbitro,
  actualizarArbitro,
  eliminarArbitro,
  listarEntrenadores,
  crearEntrenador,
  actualizarEntrenador,
  eliminarEntrenador,
  asignarEntrenadorJugador,
  listarPremiosEdicion,
  guardarPremioFase,
  eliminarPremioFase
} from '../controllers/actoresController.js';
import {
  listarPartidos,
  crearPartido,
  actualizarPartido,
  eliminarPartido
} from '../controllers/partidosController.js';

const router = Router();

router.use(verificarToken);

// Jugadores
router.get('/jugadores', permitirRoles('operador', 'administrador'), listarJugadores);
router.get('/jugadores/:id', permitirRoles('operador', 'administrador'), validarIdParam, obtenerJugadorPorId);
router.post('/jugadores', permitirRoles('operador', 'administrador'), validarJugador, crearJugador);
router.put('/jugadores/:id', permitirRoles('operador', 'administrador'), validarIdParam, validarJugador, actualizarJugador);
router.delete('/jugadores/:id', permitirRoles('administrador'), validarIdParam, eliminarJugador);

// Árbitros
router.get('/arbitros', permitirRoles('operador', 'administrador'), listarArbitros);
router.post('/arbitros', permitirRoles('operador', 'administrador'), validarPersonaSimple, crearArbitro);
router.put('/arbitros/:id', permitirRoles('operador', 'administrador'), validarIdParam, validarPersonaSimple, actualizarArbitro);
router.delete('/arbitros/:id', permitirRoles('administrador'), validarIdParam, eliminarArbitro);

// Entrenadores y asignaciones por torneo
router.get('/entrenadores', permitirRoles('operador', 'administrador'), listarEntrenadores);
router.post('/entrenadores', permitirRoles('operador', 'administrador'), validarPersonaSimple, crearEntrenador);
router.put('/entrenadores/:id', permitirRoles('operador', 'administrador'), validarIdParam, validarPersonaSimple, actualizarEntrenador);
router.delete('/entrenadores/:id', permitirRoles('administrador'), validarIdParam, eliminarEntrenador);
router.post('/entrenadores/asignar', permitirRoles('operador', 'administrador'), validarAsignacionEntrenador, asignarEntrenadorJugador);

// Premios por fase
router.get('/premios/edicion/:edicionId', permitirRoles('operador', 'administrador'), listarPremiosEdicion);
router.post('/premios', permitirRoles('administrador'), validarPremioFase, guardarPremioFase);
router.delete('/premios/:id', permitirRoles('administrador'), validarIdParam, eliminarPremioFase);

// Partidos (Individuales y Dobles)
router.get('/partidos', permitirRoles('operador', 'administrador'), listarPartidos);
router.post('/partidos', permitirRoles('operador', 'administrador'), validarPartido, crearPartido);
router.put('/partidos/:id', permitirRoles('operador', 'administrador'), validarIdParam, validarPartido, actualizarPartido);
router.delete('/partidos/:id', permitirRoles('administrador'), validarIdParam, eliminarPartido);

export default router;
