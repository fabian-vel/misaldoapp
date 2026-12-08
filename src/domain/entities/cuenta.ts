import type { Dinero } from '../value-objects/dinero';

export const TIPOS_CUENTA = ['QUINCENA', 'EFECTIVO', 'AHORRO', 'BILLETERA'] as const;
export type TipoCuenta = (typeof TIPOS_CUENTA)[number];

export type Cuenta = {
  readonly id: string;
  readonly nombre: string;
  readonly tipo: TipoCuenta;
  readonly saldoInicial: Dinero;
  readonly moneda: string;
  readonly archivada: boolean;
  /** Plata de la quincena: suma al disponible. Se elige al crearla y no cambia. */
  readonly enQuincena: boolean;
  readonly creadoEn: string;
  readonly actualizadoEn: string;
};

/** La bolsa siempre es de la quincena, aunque un backup viejo no traiga la marca. */
export const esDeLaQuincena = (cuenta: Pick<Cuenta, 'tipo' | 'enQuincena'>): boolean =>
  cuenta.tipo === 'QUINCENA' || cuenta.enQuincena;
