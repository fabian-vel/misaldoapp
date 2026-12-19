import {
  MEDIOS_PAGO,
  type MedioPago,
  type Movimiento,
  type MovimientoSaldo,
} from '../../domain/entities/movimiento';
import { esDeLaQuincena } from '../../domain/entities/cuenta';
import type { Ocurrencia } from '../../domain/entities/ocurrencia';
import type { RegistroCorte } from '../../domain/entities/registro-corte';
import type { ReglaRecurrencia } from '../../domain/entities/regla-recurrencia';
import { ErrorDominio } from '../../domain/errors/error-dominio';
import type { Repositorios } from '../../domain/ports/repositorios';
import { fechasEnVentana, type DiaMes } from '../../domain/services/calculadora-recurrencias';
import {
  calcularCorte,
  calcularResumenQuincena,
  type CorteQuincena,
  type ResumenQuincena,
} from '../../domain/services/resumen-quincena';
import { crearMonto, type Dinero } from '../../domain/value-objects/dinero';
import {
  crearFecha,
  descomponerFecha,
  diferenciaDias,
  sumarDias,
  ultimoDiaDelMes,
  type Fecha,
} from '../../domain/value-objects/fecha';
import {
  abrirPeriodo,
  DIAS_ADELANTO_PAGO,
  instanteDeCorte,
  periodoProgramado,
  siguientePagoProgramado,
  type Periodo,
} from '../../domain/value-objects/periodo';
import { saldoInicialHoy } from './cuentas';
import { categoriaDeTipo, cuentaActiva, horaAvisos, type Dependencias } from './dependencias';

const VENTANA_DIAS = 60;
const CATEGORIA_SUELDO = 'cat-ingreso-sueldo';
/** Día en que se empezó a usar la app: lo gastado antes ya está en el saldo inicial. */
export const CLAVE_INICIO_REGISTRO = 'inicio_registro';
/** Cómo llega el sueldo (débito, efectivo…); se aplica desde la siguiente confirmación. */
const CLAVE_MEDIO_SUELDO = 'medio_sueldo';

export type EntradaSueldo = {
  readonly montoQuincena: number;
  readonly montoFinDeMes: number;
  readonly medioPago: MedioPago;
  /** Nombre de la bolsa Quincena (ej. "Débito Bancolombia"); vacío la deja como está. */
  readonly nombreBolsa?: string;
};

export type Novedad = {
  readonly tipo: 'INGRESO' | 'DESCUENTO';
  readonly categoriaId: string;
  readonly monto: number;
  readonly nota?: string | null;
};

/** A dónde va el sobrante de la quincena que se cierra; lo no repartido se queda en la bolsa. */
export type Reparto =
  | { readonly tipo: 'TRANSFERENCIA'; readonly cuentaDestinoId: string; readonly monto: number }
  | {
      readonly tipo: 'GASTO';
      readonly categoriaId: string;
      readonly monto: number;
      readonly nota?: string | null;
    };

export type EntradaConfirmacion = {
  readonly ocurrenciaId: string;
  readonly monto: number;
  readonly fechaReal: string;
  readonly novedades?: readonly Novedad[];
  /** Motivo si llegó otro valor; el monto cambia solo esta quincena, no la configuración. */
  readonly nota?: string | null;
  readonly reparto?: readonly Reparto[];
};

export type ConfiguracionSueldo = {
  readonly montoQuincena: Dinero | null;
  readonly montoFinDeMes: Dinero | null;
  readonly medioPago: MedioPago | null;
  readonly nombreBolsa: string;
  readonly proximos: readonly { id: string; fecha: Fecha; monto: Dinero }[];
};

export type EntradaInicio = {
  /** Día en que llegó el último sueldo (el programado o uno antes). */
  readonly fechaReal: string;
  /** Lo que queda hoy en la bolsa Quincena. */
  readonly saldoHoy: number;
  /** Lo que hay hoy en el efectivo de la quincena; opcional. */
  readonly efectivoHoy?: number;
};

export type PreparacionInicio = {
  readonly pagoProgramado: Fecha;
  readonly fechasPosibles: readonly Fecha[];
};

export type PreparacionConfirmacion = {
  readonly ocurrencia: { id: string; fecha: Fecha; monto: Dinero };
  /** Vacía si todavía no se puede confirmar (faltan más de DIAS_ADELANTO_PAGO días). */
  readonly fechasPosibles: readonly Fecha[];
};

/** Del primer día en que puede llegar el sueldo hasta el programado, en orden. */
const diasDePago = (pagoProgramado: Fecha): Fecha[] =>
  Array.from({ length: DIAS_ADELANTO_PAGO + 1 }, (_, i) =>
    sumarDias(pagoProgramado, i - DIAS_ADELANTO_PAGO),
  );

const reglasSueldo = (r: Repositorios): ReglaRecurrencia[] =>
  r.reglas.listarActivas().filter((regla) => regla.esSueldo);

const leerMedioSueldo = (r: Repositorios): MedioPago | null => {
  const valor = r.ajustes.obtener(CLAVE_MEDIO_SUELDO);
  return MEDIOS_PAGO.find((m) => m === valor) ?? null;
};

/** Antes de registrar un sueldo hay que saber cómo llega. */
function medioSueldo(r: Repositorios): MedioPago {
  const medio = leerMedioSueldo(r);
  if (!medio) {
    throw new ErrorDominio(
      'REGLA_INVALIDA',
      'Primero elige cómo te llega el sueldo en Ajustes → Sueldo y días de pago',
    );
  }
  return medio;
}

const reglaSueldoDelDia = (r: Repositorios, dia: DiaMes): ReglaRecurrencia | undefined =>
  reglasSueldo(r).find(
    (regla) => regla.fechas.frecuencia === 'MENSUAL' && regla.fechas.dia === dia,
  );

function ultimaConfirmada(r: Repositorios): { ocurrencia: Ocurrencia; fechaReal: Fecha } | null {
  const ocurrencia = r.ocurrencias.ultimaPagadaDeReglas(reglasSueldo(r).map((regla) => regla.id));
  if (!ocurrencia) return null;
  const movimiento = ocurrencia.movimientoId
    ? r.movimientos.obtener(ocurrencia.movimientoId)
    : null;
  if (!movimiento) {
    throw new ErrorDominio('OCURRENCIA_INVALIDA', 'El sueldo confirmado perdió su movimiento');
  }
  return { ocurrencia, fechaReal: movimiento.fecha };
}

/** Momento del corte que abrió la quincena que empieza en `inicio`; la primera no tiene. */
function aperturaDe(r: Repositorios, inicio: Fecha): string | undefined {
  const anterior = r.cortes.listar().find((c) => sumarDias(c.fechaFin, 1) === inicio);
  return anterior && instanteDeCorte(inicio, anterior.cerradoEn);
}

/** Sigue abierta hasta confirmar el próximo sueldo, aunque este llegue tarde. */
function periodoVigente(r: Repositorios, hoy: Fecha): Periodo {
  const previa = ultimaConfirmada(r);
  if (!previa) return periodoProgramado(hoy);
  const periodo = {
    ...abrirPeriodo(previa.ocurrencia.fecha, previa.fechaReal),
    abiertoEn: aperturaDe(r, previa.fechaReal),
  };
  return hoy > periodo.fin ? { ...periodo, fin: hoy } : periodo;
}

/**
 * Primer día en que se puede registrar un movimiento: el inicio de la quincena abierta, o el
 * día en que se empezó a usar la app si fue después (lo anterior ya está en el saldo inicial).
 */
export function fechaMinimaRegistro(r: Repositorios, hoy: Fecha): Fecha {
  const inicio = periodoVigente(r, hoy).inicio;
  const empezo = r.ajustes.obtener(CLAVE_INICIO_REGISTRO);
  return empezo && empezo > inicio ? crearFecha(empezo) : inicio;
}

/** Un movimiento solo puede caer en la quincena abierta: lo anterior ya se cerró. */
export function validarFechaRegistro(r: Repositorios, hoy: Fecha, fecha: Fecha): void {
  const minima = fechaMinimaRegistro(r, hoy);
  if (fecha >= minima && fecha <= hoy) return;
  const { dia, mes } = descomponerFecha(minima);
  throw new ErrorDominio(
    'FECHA_INVALIDA',
    fecha > hoy
      ? 'No puedes registrar movimientos con fecha futura'
      : `Solo puedes registrar desde el ${dia}/${mes}, inicio de tu quincena`,
  );
}

/** La quincena que empezó en `inicio` y se cierra porque el sueldo siguiente llegó en `fechaReal`. */
/** Las fechas de un corte guardado, con los instantes que parten sus días de pago. */
export const periodoDelCorte = (r: Repositorios, registro: RegistroCorte): Periodo =>
  periodoDeCorte(
    r,
    registro.fechaInicio,
    registro.pagoProgramado,
    sumarDias(registro.fechaFin, 1),
    registro.cerradoEn,
  );

const periodoDeCorte = (
  r: Repositorios,
  inicio: Fecha,
  pagoProgramado: Fecha,
  fechaReal: Fecha,
  confirmadoEn: string,
): Periodo => ({
  inicio,
  fin: sumarDias(fechaReal, -1),
  pagoProgramado,
  proximoPago: siguientePagoProgramado(pagoProgramado),
  abiertoEn: aperturaDe(r, inicio),
  cerradoEn: instanteDeCorte(fechaReal, confirmadoEn),
});

export function crearCasosQuincena({ unidad, reloj, generarId }: Dependencias) {
  const generar = (r: Repositorios): void => {
    const limite = sumarDias(reloj.hoy(), VENTANA_DIAS);
    for (const regla of r.reglas.listarActivas()) {
      // La cuota de una tarjeta con corte sale de su plan de pagos, no de la regla.
      const deuda = regla.deudaId ? r.deudas.obtener(regla.deudaId) : null;
      if (deuda?.tipo === 'TARJETA_CREDITO' && deuda.diaCorte !== null) continue;
      const ultima = r.ocurrencias.ultimaFecha(regla.id);
      // Continúa desde la última generada para no perder fechas si la app estuvo sin abrirse.
      const desde = ultima ? sumarDias(ultima, 1) : regla.fechas.fechaInicio;
      r.ocurrencias.insertarNuevas(
        fechasEnVentana(regla.fechas, desde, limite).map((fecha) => ({
          id: generarId(),
          reglaId: regla.id,
          fecha,
          monto: regla.monto,
          estado: 'PENDIENTE' as const,
          movimientoId: null,
        })),
      );
    }
  };

  const guardarReglaSueldo = (r: Repositorios, dia: DiaMes, monto: Dinero): void => {
    const hoy = reloj.hoy();
    const ahora = reloj.ahora();
    const existente = reglaSueldoDelDia(r, dia);
    if (existente) {
      r.reglas.guardar({ ...existente, monto, actualizadoEn: ahora });
      r.ocurrencias
        .listarPendientes()
        .filter((o) => o.reglaId === existente.id && o.fecha >= hoy)
        .forEach((o) => r.ocurrencias.guardar({ ...o, monto }));
      return;
    }
    r.reglas.guardar({
      id: generarId(),
      nombre: dia === 'ULTIMO' ? 'Sueldo fin de mes' : 'Sueldo quincena',
      tipoMovimiento: 'INGRESO',
      monto,
      cuentaId: r.cuentas.obtenerBolsa().id,
      categoriaId: CATEGORIA_SUELDO,
      deudaId: null,
      fechas: { frecuencia: 'MENSUAL', dia, fechaInicio: hoy },
      esSueldo: true,
      recordatorioActivo: true,
      recordatorioDiasAntes: 1,
      recordatorioHora: horaAvisos(r),
      activa: true,
      creadoEn: ahora,
      actualizadoEn: ahora,
    });
  };

  return {
    generarOcurrencias: (): void => unidad.ejecutar(generar),

    configurarSueldo: (entrada: EntradaSueldo): void =>
      unidad.ejecutar((r) => {
        if (!MEDIOS_PAGO.includes(entrada.medioPago)) {
          throw new ErrorDominio('REGLA_INVALIDA', 'Elige cómo te llega el sueldo');
        }
        r.ajustes.guardar(CLAVE_MEDIO_SUELDO, entrada.medioPago);
        const nombre = entrada.nombreBolsa?.trim();
        const bolsa = r.cuentas.obtenerBolsa();
        if (nombre && nombre !== bolsa.nombre) {
          r.cuentas.guardar({ ...bolsa, nombre, actualizadoEn: reloj.ahora() });
        }
        guardarReglaSueldo(r, 15, crearMonto(entrada.montoQuincena));
        guardarReglaSueldo(r, 'ULTIMO', crearMonto(entrada.montoFinDeMes));
        generar(r);
      }),

    /** El último pago anterior a hoy, si aún no se ha empezado ninguna quincena. */
    prepararInicio: (): PreparacionInicio | null =>
      unidad.ejecutar((r) => {
        if (reglasSueldo(r).length === 0 || ultimaConfirmada(r)) return null;
        const hoy = reloj.hoy();
        const { pagoProgramado } = periodoProgramado(hoy);
        const fechasPosibles = diasDePago(pagoProgramado).filter((fecha) => fecha <= hoy);
        return { pagoProgramado, fechasPosibles };
      }),

    /**
     * Empieza a usar la app a mitad de quincena: marca como recibido el último sueldo y deja en
     * la bolsa lo que queda hoy. Lo gastado antes de hoy ya está descontado de ese saldo.
     */
    iniciarQuincenaEnCurso: (entrada: EntradaInicio): Periodo =>
      unidad.ejecutar((r) => {
        if (ultimaConfirmada(r)) {
          throw new ErrorDominio('OCURRENCIA_INVALIDA', 'Ya empezaste con una quincena');
        }
        const hoy = reloj.hoy();
        const ahora = reloj.ahora();
        const saldo = crearMonto(entrada.saldoHoy);
        const fechaReal = crearFecha(entrada.fechaReal);
        const { pagoProgramado } = periodoProgramado(hoy);
        if (fechaReal > hoy) {
          throw new ErrorDominio('PERIODO_INVALIDO', 'El pago no puede tener fecha futura');
        }
        const periodo = abrirPeriodo(pagoProgramado, fechaReal);
        const dia: DiaMes = pagoProgramado === ultimoDiaDelMes(pagoProgramado) ? 'ULTIMO' : 15;
        const regla = reglaSueldoDelDia(r, dia);
        if (!regla) throw new ErrorDominio('REGLA_INVALIDA', 'Primero configura tu sueldo');

        // Las reglas empiezan el día en que se configuran: el pago anterior no existe aún.
        const existente = r.ocurrencias
          .listarEnRango(pagoProgramado, pagoProgramado)
          .find((o) => o.reglaId === regla.id);
        const ocurrencia: Ocurrencia = existente ?? {
          id: generarId(),
          reglaId: regla.id,
          fecha: pagoProgramado,
          monto: regla.monto,
          estado: 'PENDIENTE',
          movimientoId: null,
        };
        const movimiento: Movimiento = {
          id: generarId(),
          tipo: 'INGRESO',
          monto: saldo,
          fecha: fechaReal,
          cuentaId: regla.cuentaId ?? r.cuentas.obtenerBolsa().id,
          cuentaDestinoId: null,
          categoriaId: regla.categoriaId,
          deudaId: null,
          ocurrenciaId: ocurrencia.id,
          nota: 'Saldo al empezar a usar MiSaldo+',
          medioPago: medioSueldo(r),
          creadoEn: ahora,
          actualizadoEn: ahora,
        };
        if (!existente) r.ocurrencias.insertarNuevas([ocurrencia]);
        r.movimientos.guardar(movimiento);
        r.ocurrencias.guardar({ ...ocurrencia, estado: 'PAGADA', movimientoId: movimiento.id });
        if (entrada.efectivoHoy) {
          const efectivo = r.cuentas
            .listar()
            .find((c) => c.tipo === 'EFECTIVO' && esDeLaQuincena(c));
          if (!efectivo) {
            throw new ErrorDominio('CUENTA_INVALIDA', 'No tienes una cuenta de efectivo');
          }
          r.cuentas.guardar({
            ...efectivo,
            saldoInicial: saldoInicialHoy(r, efectivo, entrada.efectivoHoy, hoy),
            actualizadoEn: ahora,
          });
        }
        r.ajustes.guardar(CLAVE_INICIO_REGISTRO, hoy);
        return periodo;
      }),

    /** El sueldo pendiente más antiguo y las fechas reales con las que hoy se puede confirmar. */
    prepararConfirmacion: (): PreparacionConfirmacion | null =>
      unidad.ejecutar((r) => {
        const hoy = reloj.hoy();
        const ids = reglasSueldo(r).map((regla) => regla.id);
        const ocurrencia = r.ocurrencias.listarPendientes().find((o) => ids.includes(o.reglaId));
        if (!ocurrencia) return null;
        const desde = sumarDias(ocurrencia.fecha, -DIAS_ADELANTO_PAGO);
        const candidatas = Array.from(
          { length: Math.max(diferenciaDias(desde, hoy) + 1, 0) },
          (_, i) => sumarDias(desde, i),
        );
        const fechasPosibles = candidatas.filter((fecha) => {
          try {
            abrirPeriodo(ocurrencia.fecha, fecha);
            return true;
          } catch {
            return false;
          }
        });
        const { id, fecha, monto } = ocurrencia;
        return { ocurrencia: { id, fecha, monto }, fechasPosibles };
      }),

    /** El corte que se haría si el sueldo llegó en `fechaReal`; null si es el primero. */
    previsualizarCorte: (fechaReal: string): CorteQuincena | null =>
      unidad.ejecutar((r) => {
        const previa = ultimaConfirmada(r);
        if (!previa) return null;
        return calcularCorte(
          r.cuentas.listarQuincena(),
          periodoDeCorte(
            r,
            previa.fechaReal,
            previa.ocurrencia.fecha,
            crearFecha(fechaReal),
            reloj.ahora(),
          ),
          r.movimientos.listar(),
        );
      }),

    ultimoSueldoConfirmado: (): { ocurrenciaId: string; fechaReal: Fecha } | null =>
      unidad.ejecutar((r) => {
        const previa = ultimaConfirmada(r);
        return previa ? { ocurrenciaId: previa.ocurrencia.id, fechaReal: previa.fechaReal } : null;
      }),

    obtenerConfiguracionSueldo: (): ConfiguracionSueldo =>
      unidad.ejecutar((r) => {
        const ids = reglasSueldo(r).map((regla) => regla.id);
        return {
          montoQuincena: reglaSueldoDelDia(r, 15)?.monto ?? null,
          montoFinDeMes: reglaSueldoDelDia(r, 'ULTIMO')?.monto ?? null,
          medioPago: leerMedioSueldo(r),
          nombreBolsa: r.cuentas.obtenerBolsa().nombre,
          proximos: r.ocurrencias
            .listarPendientes()
            .filter((o) => ids.includes(o.reglaId))
            .slice(0, 4)
            .map(({ id, fecha, monto }) => ({ id, fecha, monto })),
        };
      }),

    confirmarSueldo: (
      entrada: EntradaConfirmacion,
    ): { periodo: Periodo; corte: CorteQuincena | null } =>
      unidad.ejecutar((r) => {
        const hoy = reloj.hoy();
        const ahora = reloj.ahora();
        const monto = crearMonto(entrada.monto);
        const fechaReal = crearFecha(entrada.fechaReal);

        const ocurrencia = r.ocurrencias.obtener(entrada.ocurrenciaId);
        if (!ocurrencia) {
          throw new ErrorDominio('OCURRENCIA_NO_ENCONTRADA', 'El pago programado no existe');
        }
        const regla = r.reglas.obtener(ocurrencia.reglaId);
        if (!regla?.esSueldo || ocurrencia.estado !== 'PENDIENTE') {
          throw new ErrorDominio('OCURRENCIA_INVALIDA', 'Este sueldo no se puede confirmar');
        }
        if (fechaReal > hoy) {
          throw new ErrorDominio('PERIODO_INVALIDO', 'El pago no puede tener fecha futura');
        }
        const periodo = abrirPeriodo(ocurrencia.fecha, fechaReal);

        const idsSueldo = reglasSueldo(r).map((s) => s.id);
        const hayAnterior = r.ocurrencias
          .listarPendientes()
          .some((o) => idsSueldo.includes(o.reglaId) && o.fecha < ocurrencia.fecha);
        if (hayAnterior) {
          throw new ErrorDominio('OCURRENCIA_INVALIDA', 'Primero confirma el sueldo anterior');
        }

        const previa = ultimaConfirmada(r);
        if (previa && ocurrencia.fecha <= previa.ocurrencia.fecha) {
          throw new ErrorDominio('OCURRENCIA_INVALIDA', 'Ya hay un sueldo posterior confirmado');
        }

        const cuentaId = regla.cuentaId ?? r.cuentas.obtenerBolsa().id;
        const base = {
          fecha: fechaReal,
          cuentaId,
          cuentaDestinoId: null,
          deudaId: null,
          ocurrenciaId: ocurrencia.id,
          medioPago: null,
          creadoEn: ahora,
          actualizadoEn: ahora,
        };
        const principal: Movimiento = {
          ...base,
          id: generarId(),
          tipo: 'INGRESO',
          monto,
          categoriaId: regla.categoriaId,
          nota: entrada.nota?.trim() || null,
          medioPago: medioSueldo(r),
        };
        r.movimientos.guardar(principal);
        for (const novedad of entrada.novedades ?? []) {
          categoriaDeTipo(r, novedad.categoriaId, novedad.tipo);
          r.movimientos.guardar({
            ...base,
            id: generarId(),
            tipo: novedad.tipo,
            monto: crearMonto(novedad.monto),
            categoriaId: novedad.categoriaId,
            nota: novedad.nota ?? null,
          });
        }
        r.ocurrencias.guardar({
          ...ocurrencia,
          monto,
          estado: 'PAGADA',
          movimientoId: principal.id,
        });

        const reparto = entrada.reparto ?? [];
        if (!previa) {
          if (reparto.length > 0) {
            throw new ErrorDominio('DISPONIBLE_INSUFICIENTE', 'No hay sobrante para repartir');
          }
          return { periodo, corte: null };
        }
        const periodoCerrado = periodoDeCorte(
          r,
          previa.fechaReal,
          previa.ocurrencia.fecha,
          fechaReal,
          ahora,
        );
        const fechaFin = periodoCerrado.fin;
        if (reparto.length > 0) {
          const bolsa = r.cuentas.obtenerBolsa();
          const { sobrante } = calcularCorte(
            r.cuentas.listarQuincena(),
            periodoCerrado,
            r.movimientos.listar(),
          );
          const total = reparto.reduce((t, parte) => t + crearMonto(parte.monto), 0);
          if (total > sobrante) {
            throw new ErrorDominio('DISPONIBLE_INSUFICIENTE', 'Lo repartido supera el sobrante');
          }
          // Va en el último día de la quincena que se cierra y ligado al sueldo: sale en ese
          // corte y deshacer la confirmación también lo borra.
          const comun = { ...base, fecha: fechaFin, cuentaId: bolsa.id, medioPago: null };
          for (const parte of reparto) {
            if (parte.tipo === 'TRANSFERENCIA') {
              // Pasarla a otra cuenta de la quincena no la saca de la quincena.
              if (esDeLaQuincena(cuentaActiva(r, parte.cuentaDestinoId))) {
                throw new ErrorDominio(
                  'CUENTA_INVALIDA',
                  'Elige una cuenta que no sea de la quincena',
                );
              }
              r.movimientos.guardar({
                ...comun,
                id: generarId(),
                tipo: 'TRANSFERENCIA',
                monto: crearMonto(parte.monto),
                cuentaDestinoId: parte.cuentaDestinoId,
                categoriaId: null,
                nota: null,
              });
            } else {
              categoriaDeTipo(r, parte.categoriaId, 'GASTO');
              r.movimientos.guardar({
                ...comun,
                id: generarId(),
                tipo: 'GASTO',
                monto: crearMonto(parte.monto),
                categoriaId: parte.categoriaId,
                nota: parte.nota?.trim() || null,
              });
            }
          }
        }
        r.cortes.guardar({
          id: generarId(),
          fechaInicio: previa.fechaReal,
          fechaFin,
          pagoProgramado: previa.ocurrencia.fecha,
          cerradoEn: ahora,
        });
        const corte = calcularCorte(
          r.cuentas.listarQuincena(),
          periodoCerrado,
          r.movimientos.listar(),
        );
        return { periodo, corte };
      }),

    /** Solo se puede deshacer el último sueldo confirmado; reabre la quincena anterior. */
    deshacerConfirmacionSueldo: (ocurrenciaId: string): void =>
      unidad.ejecutar((r) => {
        const previa = ultimaConfirmada(r);
        if (previa?.ocurrencia.id !== ocurrenciaId) {
          throw new ErrorDominio('OCURRENCIA_INVALIDA', 'Solo se puede deshacer el último sueldo');
        }
        const regla = r.reglas.obtener(previa.ocurrencia.reglaId);
        r.movimientos
          .listarPorOcurrencia(ocurrenciaId)
          .forEach((movimiento) => r.movimientos.eliminar(movimiento.id));
        // La creó `iniciarQuincenaEnCurso`: si quedara pendiente, bloquearía el siguiente sueldo.
        if (regla && previa.ocurrencia.fecha < regla.fechas.fechaInicio) {
          r.ocurrencias.eliminar(ocurrenciaId);
          return;
        }
        r.ocurrencias.guardar({
          ...previa.ocurrencia,
          monto: regla?.monto ?? previa.ocurrencia.monto,
          estado: 'PENDIENTE',
          movimientoId: null,
        });
        const corte = r.cortes.ultimo();
        if (corte && sumarDias(corte.fechaFin, 1) === previa.fechaReal) {
          r.cortes.eliminar(corte.id);
        }
      }),

    obtenerResumenQuincena: (): { periodo: Periodo; resumen: ResumenQuincena } =>
      unidad.ejecutar((r) => {
        const periodo = periodoVigente(r, reloj.hoy());
        const pendientes: MovimientoSaldo[] = r.ocurrencias.listarPendientes().flatMap((o) => {
          const regla = r.reglas.obtener(o.reglaId);
          return regla
            ? [
                {
                  tipo: regla.tipoMovimiento,
                  monto: o.monto,
                  fecha: o.fecha,
                  cuentaId: regla.cuentaId,
                },
              ]
            : [];
        });
        // Si el sueldo se retrasó, lo vencido hasta hoy también cuenta como pendiente.
        const resumen = calcularResumenQuincena(
          r.cuentas.listarQuincena(),
          { ...periodo, proximoPago: sumarDias(periodo.fin, 1) },
          r.movimientos.listar(),
          pendientes,
        );
        return { periodo, resumen };
      }),

    obtenerCorte: (id: string): { periodo: Periodo; corte: CorteQuincena } | null =>
      unidad.ejecutar((r) => {
        const registro = r.cortes.listar().find((c) => c.id === id);
        if (!registro) return null;
        const periodo = periodoDelCorte(r, registro);
        return {
          periodo,
          corte: calcularCorte(r.cuentas.listarQuincena(), periodo, r.movimientos.listar()),
        };
      }),
  };
}
