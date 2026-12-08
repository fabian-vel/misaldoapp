import { ErrorDominio } from '../../domain/errors/error-dominio';
import type { Dependencias } from './dependencias';

export const CLAVE_NOMBRE = 'nombre_usuario';
const LARGO_MAXIMO = 40;

export function crearCasosPerfil({ unidad }: Dependencias) {
  return {
    obtenerNombre: (): string | null => unidad.ejecutar((r) => r.ajustes.obtener(CLAVE_NOMBRE)),
    guardarNombre: (nombre: string): void => {
      const limpio = nombre.trim().replace(/\s+/g, ' ');
      if (limpio === '' || limpio.length > LARGO_MAXIMO) {
        throw new ErrorDominio(
          'NOMBRE_INVALIDO',
          `Escribe tu nombre (máximo ${LARGO_MAXIMO} letras)`,
        );
      }
      unidad.ejecutar((r) => r.ajustes.guardar(CLAVE_NOMBRE, limpio));
    },
  };
}
