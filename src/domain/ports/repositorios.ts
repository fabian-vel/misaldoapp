import type { Categoria, TipoCategoria } from '../entities/categoria';
import type { Cuenta } from '../entities/cuenta';
import type { Deuda } from '../entities/deuda';
import type { Movimiento } from '../entities/movimiento';
import type { Ocurrencia } from '../entities/ocurrencia';
import type { ReglaRecurrencia } from '../entities/regla-recurrencia';
import type { RegistroCorte } from '../entities/registro-corte';
import type { Fecha } from '../value-objects/fecha';

export interface CuentaRepositorio {
  guardar(cuenta: Cuenta): void;
  obtener(id: string): Cuenta | null;
  /** Cuentas no archivadas. */
  listar(): Cuenta[];
  obtenerBolsa(): Cuenta;
  /** Cuentas de la quincena, archivadas incluidas: sus movimientos siguen en los cortes. */
  listarQuincena(): Cuenta[];
}

export interface CategoriaRepositorio {
  guardar(categoria: Categoria): void;
  obtener(id: string): Categoria | null;
  /** Categorías no archivadas del tipo, en su orden. */
  listar(tipo: TipoCategoria): Categoria[];
}

export interface MovimientoRepositorio {
  guardar(movimiento: Movimiento): void;
  obtener(id: string): Movimiento | null;
  eliminar(id: string): void;
  listar(): Movimiento[];
  listarRecientes(limite: number): Movimiento[];
  listarPorOcurrencia(ocurrenciaId: string): Movimiento[];
  /** Pagos, compras y ajustes de la deuda, del más antiguo al más nuevo. */
  listarPorDeuda(deudaId: string): Movimiento[];
}

export interface DeudaRepositorio {
  guardar(deuda: Deuda): void;
  obtener(id: string): Deuda | null;
  /** Todas, activas y saldadas, en orden de creación. */
  listar(): Deuda[];
  eliminar(id: string): void;
}

export interface ReglaRepositorio {
  guardar(regla: ReglaRecurrencia): void;
  obtener(id: string): ReglaRecurrencia | null;
  listarActivas(): ReglaRecurrencia[];
  /** Borra la regla junto con sus ocurrencias. */
  eliminar(id: string): void;
}

export interface OcurrenciaRepositorio {
  /** Inserta las que no existan para su `(regla, fecha)`; es idempotente. */
  insertarNuevas(ocurrencias: readonly Ocurrencia[]): void;
  guardar(ocurrencia: Ocurrencia): void;
  obtener(id: string): Ocurrencia | null;
  listarPendientes(): Ocurrencia[];
  /** Todas las de una regla, en orden de fecha. */
  listarPorRegla(reglaId: string): Ocurrencia[];
  /** Las cuotas que cubrió un pago (pueden ser varias). */
  listarPorMovimiento(movimientoId: string): Ocurrencia[];
  listarEnRango(desde: Fecha, hasta: Fecha): Ocurrencia[];
  /** Fecha de la última ocurrencia generada para la regla. */
  ultimaFecha(reglaId: string): Fecha | null;
  ultimaPagadaDeReglas(reglaIds: readonly string[]): Ocurrencia | null;
  eliminar(id: string): void;
}

export interface CorteRepositorio {
  guardar(corte: RegistroCorte): void;
  ultimo(): RegistroCorte | null;
  listar(): RegistroCorte[];
  eliminar(id: string): void;
}

export type Repositorios = {
  readonly cuentas: CuentaRepositorio;
  readonly categorias: CategoriaRepositorio;
  readonly movimientos: MovimientoRepositorio;
  readonly reglas: ReglaRepositorio;
  readonly ocurrencias: OcurrenciaRepositorio;
  readonly cortes: CorteRepositorio;
  readonly deudas: DeudaRepositorio;
  readonly ajustes: AjusteRepositorio;
};

/** Preferencias del usuario, por clave. */
export interface AjusteRepositorio {
  obtener(clave: string): string | null;
  guardar(clave: string, valor: string): void;
}

export interface UnidadDeTrabajo {
  /** Ejecuta todo o nada: si `trabajo` lanza un error, se revierte. */
  ejecutar<T>(trabajo: (repositorios: Repositorios) => T): T;
}
