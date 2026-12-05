import type { Categoria, TipoCategoria } from '../../domain/entities/categoria';
import type { Cuenta } from '../../domain/entities/cuenta';
import { ErrorDominio } from '../../domain/errors/error-dominio';
import type { GeneradorId } from '../../domain/ports/generador-id';
import type { Notificador } from '../../domain/ports/notificador';
import type { Reloj } from '../../domain/ports/reloj';
import type { Repositorios, UnidadDeTrabajo } from '../../domain/ports/repositorios';
import type { AlmacenRespaldo } from '../../domain/ports/respaldo';

export type Dependencias = {
  readonly unidad: UnidadDeTrabajo;
  readonly reloj: Reloj;
  readonly generarId: GeneradorId;
  readonly respaldo: AlmacenRespaldo;
  readonly notificador: Notificador;
};

export const CLAVE_HORA_AVISOS = 'hora_avisos';

/** Hora por defecto de los avisos nuevos, en hora de Bogotá. */
export const horaAvisos = (r: Repositorios): string =>
  r.ajustes.obtener(CLAVE_HORA_AVISOS) ?? '08:00';

export function cuentaActiva(r: Repositorios, id: string): Cuenta {
  const cuenta = r.cuentas.obtener(id);
  if (!cuenta) throw new ErrorDominio('CUENTA_NO_ENCONTRADA', 'La cuenta no existe');
  if (cuenta.archivada) throw new ErrorDominio('CUENTA_INVALIDA', 'La cuenta está archivada');
  return cuenta;
}

export function categoriaDeTipo(r: Repositorios, id: string, tipo: TipoCategoria): Categoria {
  const categoria = r.categorias.obtener(id);
  if (!categoria || categoria.archivada || categoria.tipo !== tipo) {
    throw new ErrorDominio('CATEGORIA_INVALIDA', 'La categoría no corresponde al movimiento');
  }
  return categoria;
}
