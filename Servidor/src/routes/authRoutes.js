import { Router } from 'express';
import {
  registrarUsuario,
  loginFlexible,
  loginOAuthCallback,
  loginBiometrico,
  generarQR,
  autorizarQR,
  verificarEstadoQR,
  solicitarRecuperacionPassword,
  restablecerPassword,
  logout
} from '../controllers/authController.js';
import { validarRegistroUsuario, validarLoginFlexible } from '../middlewares/validators.js';
import { verificarToken } from '../middlewares/authMiddleware.js';

const router = Router();

router.post('/registro', validarRegistroUsuario, registrarUsuario);
router.post('/login', validarLoginFlexible, loginFlexible);
router.post('/login/oauth', loginOAuthCallback);
router.post('/login/biometrico', loginBiometrico);

// Flujo QR
router.get('/login/qr', generarQR);
router.post('/login/qr/autorizar', verificarToken, autorizarQR);
router.get('/login/qr/estado/:token_qr', verificarEstadoQR);

// Recuperación y cierre de sesión
router.post('/olvide-password', solicitarRecuperacionPassword);
router.post('/restablecer-password', restablecerPassword);
router.post('/logout', verificarToken, logout);

export default router;
