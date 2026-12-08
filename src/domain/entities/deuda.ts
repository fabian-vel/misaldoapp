import type { Dinero } from '../value-objects/dinero';
import type { Fecha } from '../value-objects/fecha';

export const TIPOS_DEUDA = ['PRESTAMO', 'TARJETA_CREDITO', 'OTRA'] as const;
export type TipoDeuda = (typeof TIPOS_DEUDA)[number];

export const ESTADOS_DEUDA = ['ACTIVA', 'SALDADA'] as const;
export type EstadoDeuda = (typeof ESTADOS_DEUDA)[number];

export type Deuda = {
  readonly id: string;
  readonly nombre: string;
  readonly acreedor: string | null;
  readonly tipo: TipoDeuda;
  /** Valor original; solo sirve para el progreso. */
  readonly montoInicial: Dinero;
  /** Lo que se debía al registrarla en la app. */
  readonly saldoAlRegistrar: Dinero;
  readonly cuota: Dinero | null;
  readonly fechaInicio: Fecha;
  /** Regla de la cuota programada, si tiene. */
  readonly reglaId: string | null;
  readonly estado: EstadoDeuda;
  /** Día en que se cambió la cuota por una refinanciación; null si nunca. */
  readonly refinanciadaEn: Fecha | null;
  /** Oculta de las listas; conserva su historial. */
  readonly archivada: boolean;
  readonly creadoEn: string;
  readonly actualizadoEn: string;
};
