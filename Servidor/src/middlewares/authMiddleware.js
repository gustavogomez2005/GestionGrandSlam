/*
* Middleware JWT, Cierre de Sesión y Roles
*/
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';

export const verificarToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ ok: false, mensaje: 'Token no proporcionado' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Verificar si el token fue revocado mediante cierre de sesión
    const [revocado] = await pool.query(
      'SELECT id FROM tokens_revocados WHERE jti = ?',
      [decoded.jti]
    );
    if (revocado.length > 0) {
      return res.status(401).json({ ok: false, mensaje: 'Sesión cerrada. Inicie sesión nuevamente.' });
    }

    req.usuario = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ ok: false, mensaje: 'Token inválido o expirado' });
  }
};

export const permitirRoles = (...rolesPermitidos) => {
  return (req, res, next) => {
    if (!req.usuario || !rolesPermitidos.includes(req.usuario.rol)) {
      return res.status(403).json({
        ok: false,
        mensaje: 'Acceso denegado: privilegios insuficientes'
      });
    }
    next();
  };
};
