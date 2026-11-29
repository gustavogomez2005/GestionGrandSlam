import { Router } from 'express';
import {
  reportePartidosPorTorneoAnio,
  reporteArbitrosTorneo,
  reporteGananciasJugador,
  reporteEntrenadoresJugador
} from '../controllers/reportesController.js';
import { verificarToken, permitirRoles } from '../middlewares/authMiddleware.js';
import { validarReporteTorneoAnio } from '../middlewares/validators.js';

const router = Router();

router.use(verificarToken, permitirRoles('operador', 'administrador'));

router.get('/partidos', validarReporteTorneoAnio, reportePartidosPorTorneoAnio);
router.get('/arbitros', reporteArbitrosTorneo);
router.get('/jugadores/:jugadorId/ganancias', reporteGananciasJugador);
router.get('/jugadores/:jugadorId/entrenadores', reporteEntrenadoresJugador);

export default router;
