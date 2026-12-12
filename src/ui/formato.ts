import { descomponerFecha, diferenciaDias, type Fecha } from '@/domain/value-objects/fecha';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/** `2026-11-15` → `15 nov`. */
export function formatearFechaCorta(fecha: Fecha): string {
  const { mes, dia } = descomponerFecha(fecha);
  return `${dia} ${MESES[mes - 1]}`;
}

/** `2026-11-22` → `Domingo, 22 nov`. */
export function formatearFechaLarga(fecha: Fecha): string {
  const { anio, mes, dia } = descomponerFecha(fecha);
  return `${DIAS[new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay()]}, ${formatearFechaCorta(fecha)}`;
}

/** Hoy, Ayer, Mañana o la fecha corta. */
export function formatearFechaRelativa(fecha: Fecha, hoy: Fecha): string {
  const dias = diferenciaDias(hoy, fecha);
  if (dias === 0) return 'Hoy';
  if (dias === -1) return 'Ayer';
  if (dias === 1) return 'Mañana';
  return formatearFechaCorta(fecha);
}

/** `15 – 29 nov` o, si cambia de mes, `30 nov – 14 dic`. */
export function formatearRango(inicio: Fecha, fin: Fecha): string {
  const mismoMes = inicio.slice(0, 7) === fin.slice(0, 7);
  const desde = mismoMes ? String(descomponerFecha(inicio).dia) : formatearFechaCorta(inicio);
  return `${desde} – ${formatearFechaCorta(fin)}`;
}

const MESES_LARGOS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

/** `2026-11-15` → `Noviembre 2026`. */
export function formatearMes(fecha: Fecha): string {
  const { anio, mes } = descomponerFecha(fecha);
  return `${MESES_LARGOS[mes - 1]} ${anio}`;
}

/** `18:00` → `6:00 p. m.` */
export function formatearHora(hora: string): string {
  const [h, m] = hora.split(':').map(Number);
  if (h === 12 && m === 0) return '12:00 m.';
  const sufijo = h < 12 ? 'a. m.' : 'p. m.';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${sufijo}`;
}

/** Timestamp UTC → hora en Colombia, ej. `6:52 p. m.` */
export function formatearHoraRegistro(iso: string): string {
  // shortcut: Colombia no tiene horario de verano (UTC−5 fijo); usar la zona del Reloj si hay multimoneda/i18n.
  const local = new Date(Date.parse(iso) - 5 * 3600_000).toISOString();
  return formatearHora(local.slice(11, 16));
}
