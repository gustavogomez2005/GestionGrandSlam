/**
 * Controlador de Autenticación Multimodal 
 * (src/controllers/authController.js)
Cubre:

Registro con validación previa de duplicados 
(usuario, email, telefono, dni) y cifrado bcrypt.

Inicio de sesión flexible por usuario, email o telefono 
con bloqueo automático al 3er intento fallido.

Autenticación alternativa: OAuth (Google, GitHub, 
Instagram, Twitter, Facebook, LinkedIn), 
Biometría (huella digital y huella de voz) y Código QR.

Recuperación de contraseña (¿Te olvidaste la contraseña?).

Cierre de sesión revocando el jti del JWT.
 */
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import pool from '../config/db.js';

const generarJWT = (user) => {
  const jti = uuidv4();
  const token = jwt.sign(
    {
      jti,
      codigo: user.codigo,
      usuario: user.usuario,
      rol: user.rol
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
  return token;
};

// 1. REGISTRO DE USUARIOS
export const registrarUsuario = async (req, res) => {
  const { usuario, password, apellido, nombre, dni, telefono, email, rol } = req.body;

  try {
    // Verificar duplicados en usuario, email, teléfono o dni
    const [duplicados] = await pool.query(
      `SELECT usuario, email, telefono, dni FROM usuarios 
       WHERE usuario = ? OR email = ? OR telefono = ? OR dni = ?`,
      [usuario, email, telefono, dni]
    );

    if (duplicados.length > 0) {
      const existe = duplicados[0];
      let campo = 'datos';
      if (existe.usuario === usuario) campo = 'nombre de usuario';
      else if (existe.email === email) campo = 'correo electrónico';
      else if (existe.telefono === telefono) campo = 'teléfono';
      else if (existe.dni === dni) campo = 'DNI';

      return res.status(409).json({
        ok: false,
        mensaje: `El ${campo} ya se encuentra registrado en el sistema.`
      });
    }

    const saltRounds = 12;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    const [resultado] = await pool.query(
      `INSERT INTO usuarios (usuario, password, apellido, nombre, dni, telefono, email, rol)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [usuario, passwordHash, apellido, nombre, dni, telefono, email, rol || 'operador']
    );

    return res.status(201).json({
      ok: true,
      mensaje: 'Usuario registrado exitosamente',
      codigo: resultado.insertId
    });
  } catch (error) {
    return res.status(500).json({ ok: false, mensaje: 'Error al registrar usuario', error: error.message });
  }
};

// 2. INICIO DE SESIÓN FLEXIBLE (Usuario, Email o Teléfono) + Bloqueo a los 3 intentos
export const loginFlexible = async (req, res) => {
  const { identificador, password } = req.body;

  try {
    const [rows] = await pool.query(
      `SELECT * FROM usuarios 
       WHERE usuario = ? OR email = ? OR telefono = ? LIMIT 1`,
      [identificador, identificador, identificador]
    );

    if (rows.length === 0) {
      return res.status(401).json({ ok: false, mensaje: 'Credenciales inválidas' });
    }

    const user = rows[0];

    if (user.bloqueado) {
      return res.status(423).json({
        ok: false,
        mensaje: 'Cuenta bloqueada por superar 3 intentos fallidos. Utilice "¿Te olvidaste la contraseña?" para restablecerla.'
      });
    }

    const passwordValido = user.password && (await bcrypt.compare(password, user.password));

    if (!passwordValido) {
      const nuevosIntentos = user.intentos_fallidos + 1;
      const bloquear = nuevosIntentos >= 3;

      await pool.query(
        `UPDATE usuarios 
         SET intentos_fallidos = ?, bloqueado = ?, fecha_bloqueo = IF(?, NOW(), NULL)
         WHERE codigo = ?`,
        [nuevosIntentos, bloquear, bloquear, user.codigo]
      );

      return res.status(bloquear ? 423 : 401).json({
        ok: false,
        mensaje: bloquear
          ? 'Cuenta bloqueada tras 3 intentos fallidos.'
          : `Credenciales inválidas. Intento ${nuevosIntentos} de 3.`
      });
    }

    // Resetear contador de fallos al ingresar con éxito
    await pool.query(
      'UPDATE usuarios SET intentos_fallidos = 0, bloqueado = FALSE, fecha_bloqueo = NULL WHERE codigo = ?',
      [user.codigo]
    );

    const token = generarJWT(user);
    return res.json({
      ok: true,
      token,
      usuario: {
        codigo: user.codigo,
        usuario: user.usuario,
        nombre: user.nombre,
        apellido: user.apellido,
        rol: user.rol
      }
    });
  } catch (error) {
    return res.status(500).json({ ok: false, mensaje: 'Error en autenticación', error: error.message });
  }
};

// 3. LOGIN SOCIAL (Google, GitHub, Instagram, Twitter, Facebook, LinkedIn)
export const loginOAuthCallback = async (req, res) => {
  const { proveedor, proveedor_uid, email, nombre, apellido } = req.body;

  try {
    const [vinculo] = await pool.query(
      `SELECT u.* FROM usuario_oauth uo
       JOIN usuarios u ON uo.usuario_codigo = u.codigo
       WHERE uo.proveedor = ? AND uo.proveedor_uid = ?`,
      [proveedor, proveedor_uid]
    );

    let user = vinculo[0];

    if (!user) {
      // Buscar si ya existe un usuario con el mismo email para vincular la cuenta social
      const [porEmail] = await pool.query('SELECT * FROM usuarios WHERE email = ?', [email]);
      if (porEmail.length === 0) {
        return res.status(404).json({
          ok: false,
          mensaje: 'No existe una cuenta asociada a este proveedor o correo. Complete su registro primero.'
        });
      }
      user = porEmail[0];
      await pool.query(
        'INSERT INTO usuario_oauth (usuario_codigo, proveedor, proveedor_uid) VALUES (?, ?, ?)',
        [user.codigo, proveedor, proveedor_uid]
      );
    }

    if (user.bloqueado) {
      return res.status(423).json({ ok: false, mensaje: 'La cuenta está bloqueada.' });
    }

    const token = generarJWT(user);
    return res.json({ ok: true, proveedor, token });
  } catch (error) {
    return res.status(500).json({ ok: false, mensaje: 'Error en login social', error: error.message });
  }
};

// 4. LOGIN BIOMÉTRICO (Huella digital WebAuthn o Huella de voz)
export const loginBiometrico = async (req, res) => {
  const { tipo, credential_id, firma_verificada } = req.body; // tipo: 'huella_digital' | 'huella_voz'

  try {
    if (!firma_verificada) {
      return res.status(401).json({ ok: false, mensaje: 'Verificación biométrica rechazada' });
    }

    const [rows] = await pool.query(
      `SELECT u.* FROM usuario_biometria ub
       JOIN usuarios u ON ub.usuario_codigo = u.codigo
       WHERE ub.tipo = ? AND ub.credential_id = ?`,
      [tipo, credential_id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Credencial biométrica no registrada' });
    }

    const user = rows[0];
    if (user.bloqueado) {
      return res.status(423).json({ ok: false, mensaje: 'Cuenta bloqueada' });
    }

    const token = generarJWT(user);
    return res.json({ ok: true, metodo: tipo, token });
  } catch (error) {
    return res.status(500).json({ ok: false, mensaje: 'Error en autenticación biométrica', error: error.message });
  }
};

// 5. LOGIN POR CÓDIGO QR (Generación y Validación)
export const generarQR = async (_req, res) => {
  const token_qr = crypto.randomBytes(32).toString('hex');
  await pool.query(
    'INSERT INTO sesiones_qr (token_qr, expira_en) VALUES (?, DATE_ADD(NOW(), INTERVAL 3 MINUTE))',
    [token_qr]
  );
  return res.json({ ok: true, token_qr, expira_en_segundos: 180 });
};

export const autorizarQR = async (req, res) => {
  const { token_qr } = req.body;
  const [result] = await pool.query(
    `UPDATE sesiones_qr 
     SET usuario_codigo = ?, estado = 'autorizado'
     WHERE token_qr = ? AND estado = 'pendiente' AND expira_en > NOW()`,
    [req.usuario.codigo, token_qr]
  );

  if (result.affectedRows === 0) {
    return res.status(400).json({ ok: false, mensaje: 'Código QR inválido o expirado' });
  }
  return res.json({ ok: true, mensaje: 'Inicio de sesión QR autorizado' });
};

export const verificarEstadoQR = async (req, res) => {
  const { token_qr } = req.params;
  const [rows] = await pool.query(
    `SELECT sq.estado, u.* FROM sesiones_qr sq
     LEFT JOIN usuarios u ON sq.usuario_codigo = u.codigo
     WHERE sq.token_qr = ? AND sq.expira_en > NOW()`,
    [token_qr]
  );

  if (rows.length === 0) {
    return res.status(404).json({ ok: false, estado: 'expirado' });
  }

  if (rows[0].estado !== 'autorizado') {
    return res.json({ ok: true, estado: 'pendiente' });
  }

  const token = generarJWT(rows[0]);
  await pool.query('DELETE FROM sesiones_qr WHERE token_qr = ?', [token_qr]);
  return res.json({ ok: true, estado: 'autorizado', token });
};

// 6. RECUPERACIÓN DE CONTRASEÑA (¿Te olvidaste la contraseña?)
export const solicitarRecuperacionPassword = async (req, res) => {
  const { email } = req.body;

  try {
    const [users] = await pool.query('SELECT codigo FROM usuarios WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.json({ ok: true, mensaje: 'Si el correo existe, se enviaron instrucciones de recuperación.' });
    }

    const tokenPlano = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(tokenPlano).digest('hex');

    await pool.query(
      `INSERT INTO recuperacion_password (usuario_codigo, token_hash, expira_en)
       VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 MINUTE))`,
      [users[0].codigo, tokenHash]
    );

    // En producción se envía `tokenPlano` por correo electrónico (Nodemailer)
    return res.json({
      ok: true,
      mensaje: 'Token de recuperación generado.',
      token_recuperacion_dev: tokenPlano
    });
  } catch (error) {
    return res.status(500).json({ ok: false, mensaje: 'Error al solicitar recuperación', error: error.message });
  }
};

export const restablecerPassword = async (req, res) => {
  const { token, nueva_password } = req.body;

  try {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const [rows] = await pool.query(
      `SELECT * FROM recuperacion_password 
       WHERE token_hash = ? AND usado = FALSE AND expira_en > NOW() LIMIT 1`,
      [tokenHash]
    );

    if (rows.length === 0) {
      return res.status(400).json({ ok: false, mensaje: 'Token inválido o expirado' });
    }

    const passwordHash = await bcrypt.hash(nueva_password, 12);
    await pool.query(
      `UPDATE usuarios 
       SET password = ?, intentos_fallidos = 0, bloqueado = FALSE, fecha_bloqueo = NULL 
       WHERE codigo = ?`,
      [passwordHash, rows[0].usuario_codigo]
    );
    await pool.query('UPDATE recuperacion_password SET usado = TRUE WHERE id = ?', [rows[0].id]);

    return res.json({ ok: true, mensaje: 'Contraseña actualizada y cuenta desbloqueada.' });
  } catch (error) {
    return res.status(500).json({ ok: false, mensaje: 'Error al restablecer contraseña', error: error.message });
  }
};

// 7. CIERRE DE SESIÓN
export const logout = async (req, res) => {
  try {
    const { jti, exp } = req.usuario;
    await pool.query(
      'INSERT IGNORE INTO tokens_revocados (jti, expira_en) VALUES (?, FROM_UNIXTIME(?))',
      [jti, exp]
    );
    return res.json({ ok: true, mensaje: 'Sesión cerrada correctamente' });
  } catch (error) {
    return res.status(500).json({ ok: false, mensaje: 'Error al cerrar sesión', error: error.message });
  }
};
