import type { Aviso } from '../services/avisos';

export interface Notificador {
  tienePermiso(): Promise<boolean>;
  /** Pide el permiso si aún se puede preguntar; devuelve si quedó concedido. */
  pedirPermiso(): Promise<boolean>;
  /** Cancela los avisos programados y programa estos. */
  reemplazarAvisos(avisos: readonly Aviso[]): Promise<void>;
}
