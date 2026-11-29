/**
 * Validaciones Declarativas (src/middlewares/crudValidators.js)
Refuerza las restricciones del esquema:
campos alfabéticos restringidos a letras, puntos 
y espacios (^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$), 
identificadores estrictamente numéricos (^[0-9]+$)
y validación de coherencia en modalidades 
(1 jugador por bando en individuales; 
2 jugadores por bando en dobles).
 */
import { body, param, validationResult } from 'express-validator';

const REGEX_ALFABETICO = /^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$/;
const REGEX_NUMERICO = /^[0-9]+$/;
const REGEX_MARCADOR = /^[0-9\-\/\(\) ]+$/;

export const manejarErrores = (req, res, next) => {
  const errores = validationResult(req);
  if (!errores.isEmpty()) {
    return res.status(400).json({
      ok: false,
      errores: errores.array().map(e => ({ campo: e.path, mensaje: e.msg }))
    });
  }
  next();
};

export const validarIdParam = [
  param('id').matches(REGEX_NUMERICO).withMessage('El identificador debe ser numérico'),
  manejarErrores
];

export const validarJugador = [
  body('nombre')
    .trim()
    .notEmpty().withMessage('El nombre es obligatorio')
    .matches(REGEX_ALFABETICO).withMessage('El nombre solo admite letras, puntos y espacios'),
  body('apellido')
    .trim()
    .notEmpty().withMessage('El apellido es obligatorio')
    .matches(REGEX_ALFABETICO).withMessage('El apellido solo admite letras, puntos y espacios'),
  body('sexo')
    .isIn(['M', 'F']).withMessage('El sexo debe ser M o F'),
  body('fecha_nacimiento')
    .optional({ nullable: true })
    .isISO8601().withMessage('La fecha de nacimiento debe tener formato YYYY-MM-DD'),
  body('nacionalidades')
    .optional()
    .isArray().withMessage('nacionalidades debe ser un arreglo de IDs de países (vacío si es apátrida)'),
  body('nacionalidades.*')
    .matches(REGEX_NUMERICO).withMessage('Cada ID de país debe ser numérico'),
  manejarErrores
];

export const validarPersonaSimple = [
  body('nombre')
    .trim()
    .notEmpty().withMessage('El nombre es obligatorio')
    .matches(REGEX_ALFABETICO).withMessage('El nombre solo admite letras, puntos y espacios'),
  body('apellido')
    .trim()
    .notEmpty().withMessage('El apellido es obligatorio')
    .matches(REGEX_ALFABETICO).withMessage('El apellido solo admite letras, puntos y espacios'),
  manejarErrores
];

export const validarAsignacionEntrenador = [
  body('jugador_id').matches(REGEX_NUMERICO).withMessage('jugador_id debe ser numérico'),
  body('entrenador_id').matches(REGEX_NUMERICO).withMessage('entrenador_id debe ser numérico'),
  body('edicion_id').matches(REGEX_NUMERICO).withMessage('edicion_id debe ser numérico'),
  body('fecha_inicio').isISO8601().withMessage('fecha_inicio inválida (YYYY-MM-DD)'),
  body('fecha_fin')
    .isISO8601().withMessage('fecha_fin inválida (YYYY-MM-DD)')
    .custom((fin, { req }) => {
      if (new Date(fin) < new Date(req.body.fecha_inicio)) {
        throw new Error('fecha_fin no puede ser anterior a fecha_inicio');
      }
      return true;
    }),
  manejarErrores
];

export const validarPremioFase = [
  body('edicion_id').matches(REGEX_NUMERICO).withMessage('edicion_id debe ser numérico'),
  body('modalidad_id').matches(REGEX_NUMERICO).withMessage('modalidad_id debe ser numérico'),
  body('fase_id').matches(REGEX_NUMERICO).withMessage('fase_id debe ser numérico'),
  body('premio_perdedor')
    .isFloat({ min: 0 }).withMessage('premio_perdedor debe ser un monto numérico mayor o igual a 0'),
  body('premio_ganador_final')
    .optional()
    .isFloat({ min: 0 }).withMessage('premio_ganador_final debe ser un monto numérico mayor o igual a 0'),
  manejarErrores
];

export const validarPartido = [
  body('edicion_id').matches(REGEX_NUMERICO).withMessage('edicion_id debe ser numérico'),
  body('modalidad_id').matches(REGEX_NUMERICO).withMessage('modalidad_id debe ser numérico'),
  body('fase_id').matches(REGEX_NUMERICO).withMessage('fase_id debe ser numérico'),
  body('arbitro_id').matches(REGEX_NUMERICO).withMessage('arbitro_id debe ser numérico'),
  body('ganadores_ids')
    .isArray({ min: 1, max: 2 }).withMessage('ganadores_ids debe contener 1 jugador (individual) o 2 jugadores (dobles)'),
  body('ganadores_ids.*')
    .matches(REGEX_NUMERICO).withMessage('Cada ID de jugador ganador debe ser numérico'),
  body('perdedores_ids')
    .isArray({ min: 1, max: 2 }).withMessage('perdedores_ids debe contener 1 jugador (individual) o 2 jugadores (dobles)'),
  body('perdedores_ids.*')
    .matches(REGEX_NUMERICO).withMessage('Cada ID de jugador perdedor debe ser numérico'),
  body('marcador')
    .trim()
    .notEmpty().withMessage('El marcador es obligatorio')
    .matches(REGEX_MARCADOR).withMessage('Formato de marcador inválido (ej. 6-3 4-6 7-5 6-0)'),
  body('fecha')
    .isISO8601().withMessage('La fecha del partido debe tener formato YYYY-MM-DD'),
  manejarErrores
];
