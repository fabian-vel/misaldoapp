import type { ResumenRespaldo } from '../../domain/ports/respaldo';
import type { Dependencias } from './dependencias';
import { crearCasosQuincena } from './quincena';

export function crearCasosRespaldo(dependencias: Dependencias) {
  const { respaldo, reloj } = dependencias;
  const quincena = crearCasosQuincena(dependencias);

  return {
    exportarBackup: (): { nombreArchivo: string; contenido: string } => ({
      nombreArchivo: `misaldo-backup-${reloj.hoy()}.json`,
      contenido: respaldo.exportar(reloj.ahora()),
    }),

    borrarTodo: (): void => respaldo.borrarTodo(reloj.ahora()),

    importarBackup: (texto: string): ResumenRespaldo => {
      const resumen = respaldo.importar(texto);
      quincena.generarOcurrencias();
      return resumen;
    },
  };
}
