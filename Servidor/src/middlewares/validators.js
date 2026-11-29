/**
 * Validaciones Declarativas (src/middlewares/validators.js)
Implementa sanitización y las reglas estrictas solicitadas:

Campos numéricos: Solo dígitos (^[0-9]+$).

Campos alfabéticos: Solo letras (incluyendo acentos y ñ),
 punto (.) y espacio en blanco (^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$).
 */
import { body, query, validationResult } from 'express-validator';

const REGEX_ALFABETICO = /^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$/;
const REGEX_NUMERICO = /^[0-9]+$/;

export const manejarErroresValidacion = (req, res, next) => {
  const errores = validationResult(req);
  if (!errores.isEmpty()) {
    return res.status(400).json({
      ok: false,
      errores: errores.array().map(e => ({ campo: e.path, mensaje: e.msg }))
    });
  }
  next();
};

export const validarRegistroUsuario = [
  body('usuario')
    .trim()
    .notEmpty().withMessage('El nombre de usuario es obligatorio')
    .isLength({ min: 4, max: 50 }).withMessage('El usuario debe tener entre 4 y 50 caracteres'),

  body('password')
    .isLength({ min: 8 }).withMessage('La contraseña debe tener al menos 8 caracteres'),

  body('apellido')
    .trim()
    .notEmpty().withMessage('El apellido es obligatorio')
    .matches(REGEX_ALFABETICO).withMessage('El apellido solo admite letras, puntos y espacios'),

  body('nombre')
    .trim()
    .notEmpty().withMessage('El nombre es obligatorio')
    .matches(REGEX_ALFABETICO).withMessage('El nombre solo admite letras, puntos y espacios'),

  body('dni')
    .trim()
    .notEmpty().withMessage('El DNI es obligatorio')
    .matches(REGEX_NUMERICO).withMessage('El DNI solo admite números'),

  body('telefono')
    .trim()
    .notEmpty().withMessage('El teléfono es obligatorio')
    .matches(REGEX_NUMERICO).withMessage('El teléfono solo admite números'),

  body('email')
    .trim()
    .normalizeEmail()
    .isEmail().withMessage('Debe ingresar un correo electrónico válido'),

  body('rol')
    .optional()
    .isIn(['operador', 'administrador']).withMessage('Rol no válido (operador o administrador)'),

  manejarErroresValidacion
];

export const validarLoginFlexible = [
  body('identificador')
    .trim()
    .notEmpty().withMessage('Debe ingresar usuario, correo electrónico o teléfono'),
  body('password')
    .notEmpty().withMessage('La contraseña es requerida'),
  manejarErroresValidacion
];

export const validarReporteTorneoAnio = [
  query('torneo')
    .trim()
    .notEmpty().withMessage('El nombre del torneo es obligatorio')
    .matches(REGEX_ALFABETICO).withMessage('El torneo solo admite letras, puntos y espacios'),
  query('anio')
    .trim()
    .matches(REGEX_NUMERICO).withMessage('El año debe ser estrictamente numérico')
    .isInt({ min: 1877, max: 2100 }).withMessage('Año fuera de rango válido'),
  manejarErroresValidacion
];
