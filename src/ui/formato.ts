import { descomponerFecha, type Fecha } from '@/domain/value-objects/fecha';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** `2026-11-15` → `15 nov`. */
export function formatearFechaCorta(fecha: Fecha): string {
  const { mes, dia } = descomponerFecha(fecha);
  return `${dia} ${MESES[mes - 1]}`;
}
