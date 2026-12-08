import { sql } from 'drizzle-orm';
import { z } from 'zod';

import { TIPOS_CATEGORIA } from '../../domain/entities/categoria';
import { TIPOS_CUENTA } from '../../domain/entities/cuenta';
import { ESTADOS_DEUDA, TIPOS_DEUDA } from '../../domain/entities/deuda';
import { MEDIOS_PAGO, TIPOS_MOVIMIENTO } from '../../domain/entities/movimiento';
import { ESTADOS_OCURRENCIA } from '../../domain/entities/ocurrencia';
import { FRECUENCIAS } from '../../domain/entities/regla-recurrencia';
import { ErrorDominio } from '../../domain/errors/error-dominio';
import type { AlmacenRespaldo } from '../../domain/ports/respaldo';
import { crearFecha } from '../../domain/value-objects/fecha';
import { crearRepositorios } from '../db/repositories/repositorios-drizzle';
import {
  ajuste,
  categoria,
  corteQuincena,
  cuenta,
  deuda,
  meta,
  movimiento,
  notificacionProgramada,
  ocurrencia,
  reglaRecurrencia,
} from '../db/schema';
import { aplicarSemillas } from '../db/semillas';
import type { BaseDatos } from '../db/tipos';

const APP = 'misaldo';
const VERSION_ESQUEMA = 1;
const LOTE = 50; // filas por INSERT, por debajo del límite de variables de SQLite

const texto = z.string();
const opcional = z.string().nullable();
const entero = z.number().int();
const positivo = z.number().int().positive();
const fecha = z.string().refine((valor) => {
  try {
    crearFecha(valor);
    return true;
  } catch {
    return false;
  }
});

const esquema = z.object({
  app: z.literal(APP),
  version_esquema: z.literal(VERSION_ESQUEMA),
  exportado_en: texto,
  data: z.object({
    cuentas: z.array(
      z.object({
        id: texto,
        nombre: texto,
        tipo: z.enum(TIPOS_CUENTA),
        saldoInicial: entero,
        moneda: texto,
        archivada: z.boolean(),
        enQuincena: z.boolean().default(false),
        creadoEn: texto,
        actualizadoEn: texto,
      }),
    ),
    categorias: z.array(
      z.object({
        id: texto,
        nombre: texto,
        tipo: z.enum(TIPOS_CATEGORIA),
        icono: texto,
        orden: entero,
        archivada: z.boolean(),
      }),
    ),
    movimientos: z.array(
      z.object({
        id: texto,
        tipo: z.enum(TIPOS_MOVIMIENTO),
        monto: positivo,
        fecha,
        cuentaId: opcional,
        categoriaId: opcional,
        deudaId: opcional,
        ocurrenciaId: opcional,
        cuentaDestinoId: opcional,
        nota: opcional,
        medioPago: z.enum(MEDIOS_PAGO).nullable(),
        cuotas: positivo.nullable().default(null),
        primeraCuota: opcional.default(null),
        relacionadoId: opcional.default(null),
        creadoEn: texto,
        actualizadoEn: texto,
      }),
    ),
    reglas: z.array(
      z.object({
        id: texto,
        nombre: texto,
        tipoMovimiento: z.enum(TIPOS_MOVIMIENTO),
        monto: positivo,
        cuentaId: opcional,
        categoriaId: opcional,
        deudaId: opcional,
        frecuencia: z.enum(FRECUENCIAS),
        diasMes: opcional,
        intervaloDias: entero.nullable(),
        fechaInicio: fecha,
        fechaFin: fecha.nullable(),
        esSueldo: z.boolean(),
        recordatorioActivo: z.boolean(),
        recordatorioDiasAntes: entero,
        recordatorioHora: texto,
        activa: z.boolean(),
        creadoEn: texto,
        actualizadoEn: texto,
      }),
    ),
    ocurrencias: z.array(
      z.object({
        id: texto,
        reglaId: texto,
        fecha,
        monto: positivo,
        estado: z.enum(ESTADOS_OCURRENCIA),
        movimientoId: opcional,
      }),
    ),
    deudas: z.array(
      z.object({
        id: texto,
        nombre: texto,
        acreedor: opcional,
        tipo: z.enum(TIPOS_DEUDA),
        montoInicial: entero,
        saldoAlRegistrar: entero,
        cuota: entero.nullable(),
        fechaInicio: fecha,
        reglaId: opcional,
        estado: z.enum(ESTADOS_DEUDA),
        // Agregados después de la versión 1: los backups anteriores no los traen.
        refinanciadaEn: fecha.nullable().default(null),
        archivada: z.boolean().default(false),
        cupo: entero.nullable().default(null),
        diaCorte: entero.nullable().default(null),
        creadoEn: texto,
        actualizadoEn: texto,
      }),
    ),
    cortes: z.array(
      z.object({
        id: texto,
        fechaInicio: fecha,
        fechaFin: fecha,
        pagoProgramado: fecha,
        cerradoEn: texto,
      }),
    ),
    ajustes: z.array(z.object({ clave: texto, valor: texto })),
  }),
});

const invalido = (mensaje: string) => new ErrorDominio('RESPALDO_INVALIDO', mensaje);

function leer(textoJson: string): z.infer<typeof esquema> {
  let crudo: unknown;
  try {
    crudo = JSON.parse(textoJson);
  } catch {
    throw invalido('El archivo no es un backup válido.');
  }
  const cabecera = crudo as { app?: unknown; version_esquema?: unknown } | null;
  if (cabecera?.app !== APP) throw invalido('Este archivo no es un backup de MiSaldo+.');
  if (typeof cabecera.version_esquema === 'number' && cabecera.version_esquema > VERSION_ESQUEMA) {
    throw invalido('Este backup se hizo con una versión más nueva de la app. Actualízala primero.');
  }
  const resultado = esquema.safeParse(crudo);
  if (!resultado.success) throw invalido('El backup está dañado o incompleto. No se cambió nada.');
  return resultado.data;
}

function vaciar(tx: BaseDatos): void {
  for (const tabla of [
    notificacionProgramada,
    movimiento,
    ocurrencia,
    corteQuincena,
    deuda,
    reglaRecurrencia,
    categoria,
    cuenta,
    ajuste,
  ]) {
    tx.delete(tabla).run();
  }
}

export function crearAlmacenRespaldo(db: BaseDatos): AlmacenRespaldo {
  return {
    borrarTodo: (ahora) =>
      db.transaction((tx) => {
        vaciar(tx);
        // Sin la marca de semillas ni la última generación, todo arranca como el primer día.
        tx.delete(meta).run();
        aplicarSemillas(tx, ahora);
      }),

    exportar: (exportadoEn) =>
      JSON.stringify(
        {
          app: APP,
          version_esquema: VERSION_ESQUEMA,
          exportado_en: exportadoEn,
          data: {
            cuentas: db.select().from(cuenta).all(),
            categorias: db.select().from(categoria).all(),
            movimientos: db.select().from(movimiento).all(),
            reglas: db.select().from(reglaRecurrencia).all(),
            ocurrencias: db.select().from(ocurrencia).all(),
            deudas: db.select().from(deuda).all(),
            cortes: db.select().from(corteQuincena).all(),
            ajustes: db.select().from(ajuste).all(),
          },
        },
        null,
        2,
      ),

    importar: (textoJson) => {
      const { data } = leer(textoJson);
      try {
        db.transaction((tx) => {
          // Las referencias se revisan al final: el orden de inserción no importa.
          tx.run(sql`PRAGMA defer_foreign_keys = ON`);
          vaciar(tx);
          const insertar = <T extends Record<string, unknown>>(
            filas: T[],
            guardar: (lote: T[]) => void,
          ) => {
            for (let i = 0; i < filas.length; i += LOTE) guardar(filas.slice(i, i + LOTE));
          };
          insertar(data.cuentas, (l) => tx.insert(cuenta).values(l).run());
          insertar(data.categorias, (l) => tx.insert(categoria).values(l).run());
          insertar(data.reglas, (l) => tx.insert(reglaRecurrencia).values(l).run());
          insertar(data.deudas, (l) => tx.insert(deuda).values(l).run());
          insertar(data.ocurrencias, (l) => tx.insert(ocurrencia).values(l).run());
          insertar(data.movimientos, (l) => tx.insert(movimiento).values(l).run());
          insertar(data.cortes, (l) => tx.insert(corteQuincena).values(l).run());
          insertar(data.ajustes, (l) => tx.insert(ajuste).values(l).run());

          if (tx.all(sql`PRAGMA foreign_key_check`).length > 0) {
            throw invalido('El backup tiene referencias rotas.');
          }
          // Leerlo todo con el dominio confirma que los datos son coherentes antes de guardar.
          const repos = crearRepositorios(tx);
          repos.cuentas.obtenerBolsa();
          repos.reglas.listarActivas();
          repos.movimientos.listar();
          repos.ocurrencias.listarPendientes();
          repos.cortes.listar();
          repos.deudas.listar();
        });
      } catch (error) {
        if (error instanceof ErrorDominio && error.codigo === 'RESPALDO_INVALIDO') throw error;
        throw invalido('El backup tiene datos inconsistentes. No se cambió nada.');
      }
      return {
        cuentas: data.cuentas.length,
        movimientos: data.movimientos.length,
        reglas: data.reglas.length,
        deudas: data.deudas.length,
      };
    },
  };
}
