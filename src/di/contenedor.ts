import { crearCasosDeUso, type CasosDeUso } from '@/application/use-cases/casos-de-uso';
import type { Fecha } from '@/domain/value-objects/fecha';
import { crearAlmacenRespaldo } from '@/infrastructure/backup/respaldo-json';
import { crearSystemClock } from '@/infrastructure/clock/system-clock';
import { abrirBaseDatos } from '@/infrastructure/db/client';
import { crearUnidadDeTrabajo } from '@/infrastructure/db/repositories/repositorios-drizzle';
import { aplicarSemillas } from '@/infrastructure/db/semillas';
import { generarUuid } from '@/infrastructure/id/generador-uuid';
import { crearExpoNotificador } from '@/infrastructure/notifications/expo-notificador';

export { escucharToquesDeAviso } from '@/infrastructure/notifications/expo-notificador';

export type Contenedor = { readonly casos: CasosDeUso };

let inicio: Promise<Contenedor> | null = null;
let listo: Contenedor | null = null;
let ultimoDia: Fecha | null = null;

/** Casos de uso para las pantallas; el layout raíz solo las muestra cuando la app ya inició. */
export function casos(): CasosDeUso {
  if (!listo) throw new Error('La app aún no termina de iniciar');
  return listo.casos;
}

// Grupos que no tocan pagos ni fechas: no hace falta reprogramar los avisos.
const SIN_AVISOS = new Set(['avisos', 'perfil', 'seguridad']);
const SOLO_LECTURA = /^(obtener|listar|preparar|previsualizar|exportar|ultimo|planificar)/;

/**
 * Tras cualquier cambio de datos reprograma los avisos, para que ninguna pantalla tenga que
 * acordarse. Los avisos dependen de casi todo: sueldo, cuotas, pagos marcados, backups…
 */
function conAvisos(casosDeUso: CasosDeUso, reprogramar: () => void): CasosDeUso {
  const envolver = (grupo: object) =>
    Object.fromEntries(
      Object.entries(grupo).map(([nombre, caso]) => [
        nombre,
        typeof caso === 'function' && !SOLO_LECTURA.test(nombre)
          ? (...args: unknown[]) => {
              const resultado = (caso as (...a: unknown[]) => unknown)(...args);
              reprogramar();
              return resultado;
            }
          : caso,
      ]),
    );
  return Object.fromEntries(
    Object.entries(casosDeUso).map(([nombre, grupo]) => [
      nombre,
      SIN_AVISOS.has(nombre) ? grupo : envolver(grupo),
    ]),
  ) as CasosDeUso;
}

async function construir(): Promise<Contenedor> {
  const reloj = crearSystemClock();
  const db = await abrirBaseDatos();
  aplicarSemillas(db, reloj.ahora());
  const base = crearCasosDeUso({
    unidad: crearUnidadDeTrabajo(db),
    reloj,
    generarId: generarUuid,
    respaldo: crearAlmacenRespaldo(db),
    notificador: crearExpoNotificador(),
  });
  const reprogramar = () => {
    base.avisos
      .reprogramarAvisos()
      .catch((error: unknown) => console.warn('No se pudieron programar los avisos', error));
  };
  const casosDeUso = conAvisos(base, reprogramar);
  casosDeUso.quincena.generarOcurrencias();
  ultimoDia = reloj.hoy();
  listo = { casos: casosDeUso };
  return listo;
}

/** Pide el permiso de avisos tras crear un pago, que es cuando la pregunta tiene sentido. */
export function activarAvisos(): Promise<boolean> {
  return casos()
    .avisos.activarAvisos()
    .catch((error: unknown) => {
      console.warn('No se pudieron activar los avisos', error);
      return false;
    });
}

/** Al volver a la app otro día genera las ocurrencias nuevas (y con ellas los avisos). */
export function refrescarSiCambioElDia(): void {
  if (!listo) return;
  const hoy = crearSystemClock().hoy();
  if (hoy === ultimoDia) return;
  ultimoDia = hoy;
  listo.casos.quincena.generarOcurrencias();
}

/** Abre la base una sola vez; si falla, el siguiente intento vuelve a probar. */
export function iniciarAplicacion(): Promise<Contenedor> {
  inicio ??= construir().catch((error: unknown) => {
    inicio = null;
    throw error;
  });
  return inicio;
}
