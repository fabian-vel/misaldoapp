import type { Dependencias } from './dependencias';

const CLAVE_BLOQUEO = 'bloqueo_biometrico';

export function crearCasosSeguridad({ unidad }: Dependencias) {
  return {
    obtenerBloqueo: (): boolean =>
      unidad.ejecutar((r) => r.ajustes.obtener(CLAVE_BLOQUEO) === 'si'),
    configurarBloqueo: (activo: boolean): void =>
      unidad.ejecutar((r) => r.ajustes.guardar(CLAVE_BLOQUEO, activo ? 'si' : 'no')),
  };
}
