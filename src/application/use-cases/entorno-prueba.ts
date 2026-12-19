import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'path';

import { ErrorDominio } from '../../domain/errors/error-dominio';
import type { Reloj } from '../../domain/ports/reloj';
import type { UnidadDeTrabajo } from '../../domain/ports/repositorios';
import type { Aviso } from '../../domain/services/avisos';
import { crearFecha, type Fecha } from '../../domain/value-objects/fecha';
import { crearAlmacenRespaldo } from '../../infrastructure/backup/respaldo-json';
import {
  crearRepositorios,
  crearUnidadDeTrabajo,
} from '../../infrastructure/db/repositories/repositorios-drizzle';
import * as schema from '../../infrastructure/db/schema';
import { aplicarSemillas } from '../../infrastructure/db/semillas';
import type { Dependencias } from './dependencias';

// Compartida entre entornos para que un backup importado no choque con IDs ya usados.
let secuencia = 0;

/** Base SQLite real en memoria con reloj controlable; solo para pruebas. */
export function crearEntorno(fechaInicial: string) {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  migrate(db, {
    migrationsFolder: path.join(__dirname, '../../infrastructure/db/migrations'),
  });

  let hoy: Fecha = crearFecha(fechaInicial);
  let hora = '12:00';
  const reloj: Reloj = { hoy: () => hoy, ahora: () => `${hoy}T${hora}:00.000Z` };
  aplicarSemillas(db, reloj.ahora());

  // Notificador falso: guarda lo que se programaría en el teléfono.
  const notificador = {
    permiso: true,
    programados: [] as readonly Aviso[],
    tienePermiso: async () => notificador.permiso,
    pedirPermiso: async () => notificador.permiso,
    reemplazarAvisos: async (avisos: readonly Aviso[]) => {
      notificador.programados = avisos;
    },
  };

  // better-sqlite3 acepta transacciones anidadas, pero expo-sqlite no y la app se cierra:
  // aquí también fallan, para que las pruebas lo detecten.
  const unidadReal = crearUnidadDeTrabajo(db);
  let abierta = false;
  const unidad: UnidadDeTrabajo = {
    ejecutar: (trabajo) => {
      if (abierta) throw new Error('Transacción dentro de otra transacción');
      abierta = true;
      try {
        return unidadReal.ejecutar(trabajo);
      } finally {
        abierta = false;
      }
    },
  };

  const dependencias: Dependencias = {
    unidad,
    reloj,
    generarId: () => `id-${++secuencia}`,
    respaldo: crearAlmacenRespaldo(db),
    notificador,
  };
  return {
    dependencias,
    notificador,
    repos: crearRepositorios(db),
    /** `horaUtc` como `15:30`; por defecto, mediodía. */
    irA: (fecha: string, horaUtc = '12:00') => {
      hoy = crearFecha(fecha);
      hora = horaUtc;
    },
    cerrar: () => sqlite.close(),
  };
}

export function codigoDe(accion: () => unknown): string {
  try {
    accion();
  } catch (error) {
    return error instanceof ErrorDominio ? error.codigo : `OTRO_ERROR: ${String(error)}`;
  }
  return 'SIN_ERROR';
}
