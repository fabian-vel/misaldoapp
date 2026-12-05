import { crearCasosDeUso, type CasosDeUso } from '@/application/use-cases/casos-de-uso';
import { crearAlmacenRespaldo } from '@/infrastructure/backup/respaldo-json';
import { crearSystemClock } from '@/infrastructure/clock/system-clock';
import { abrirBaseDatos } from '@/infrastructure/db/client';
import { crearUnidadDeTrabajo } from '@/infrastructure/db/repositories/repositorios-drizzle';
import { aplicarSemillas } from '@/infrastructure/db/semillas';
import { generarUuid } from '@/infrastructure/id/generador-uuid';

export type Contenedor = { readonly casos: CasosDeUso };

let inicio: Promise<Contenedor> | null = null;
let listo: Contenedor | null = null;

/** Casos de uso para las pantallas; el layout raíz solo las muestra cuando la app ya inició. */
export function casos(): CasosDeUso {
  if (!listo) throw new Error('La app aún no termina de iniciar');
  return listo.casos;
}

async function construir(): Promise<Contenedor> {
  const reloj = crearSystemClock();
  const db = await abrirBaseDatos();
  aplicarSemillas(db, reloj.ahora());
  const casos = crearCasosDeUso({
    unidad: crearUnidadDeTrabajo(db),
    reloj,
    generarId: generarUuid,
    respaldo: crearAlmacenRespaldo(db),
  });
  casos.quincena.generarOcurrencias();
  listo = { casos };
  return listo;
}

/** Abre la base una sola vez; si falla, el siguiente intento vuelve a probar. */
export function iniciarAplicacion(): Promise<Contenedor> {
  inicio ??= construir().catch((error: unknown) => {
    inicio = null;
    throw error;
  });
  return inicio;
}
