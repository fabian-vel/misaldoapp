import type { Deuda, EstadoDeuda, TipoDeuda } from '../../domain/entities/deuda';
import type { MedioPago, Movimiento, TipoMovimiento } from '../../domain/entities/movimiento';
import { ErrorDominio } from '../../domain/errors/error-dominio';
import type { Repositorios } from '../../domain/ports/repositorios';
import {
  fechasEnVentana,
  type DiaMes,
  type ReglaFechas,
} from '../../domain/services/calculadora-recurrencias';
import {
  cuotasRestantes,
  efectoEnDeuda,
  estadoSegunSaldo,
  progresoDeuda,
  saldoDeuda,
} from '../../domain/services/deudas';
import {
  crearDinero,
  crearMonto,
  sumarDinero,
  type Dinero,
} from '../../domain/value-objects/dinero';
import {
  crearFecha,
  sumarDias,
  ultimoDiaDelMes,
  type Fecha,
} from '../../domain/value-objects/fecha';
import { categoriaDeTipo, cuentaActiva, horaAvisos, type Dependencias } from './dependencias';
import { crearCasosQuincena, validarFechaRegistro } from './quincena';

export type EntradaDeuda = {
  readonly nombre: string;
  readonly acreedor?: string | null;
  readonly tipo: TipoDeuda;
  /** Lo que se debe hoy. En un préstamo: cuota × cuotas que faltan. */
  readonly saldoActual: number;
  /** Valor original, para el progreso; por defecto el saldo actual. */
  readonly montoInicial?: number | null;
  readonly cuota?: number | null;
  /** Con cuota y día se programa la cuota mensual. */
  readonly diaPago?: DiaMes | null;
};

export type EdicionDeuda = {
  readonly nombre: string;
  readonly acreedor?: string | null;
  /** Solo si tiene cuota programada. */
  readonly diaPago?: DiaMes;
  /** Nueva cuota: solo al marcarla como refinanciada. Aplica a las cuotas pendientes desde hoy. */
  readonly cuotaRefinanciada?: number;
};

export type EntradaPagoDeuda = {
  readonly deudaId: string;
  readonly monto: number;
  readonly cuentaId?: string;
  readonly medioPago?: MedioPago | null;
  readonly fecha?: string;
  /** La cuota programada que se paga; por defecto la pendiente más antigua. */
  readonly ocurrenciaId?: string;
  /** Cuántas cuotas cubre el pago (las más antiguas); por defecto una. */
  readonly cuotas?: number;
};

export type EntradaCompraCredito = {
  readonly deudaId: string;
  readonly monto: number;
  readonly categoriaId: string;
  readonly fecha?: string;
  readonly nota?: string | null;
};

type ProximoPago = { ocurrenciaId: string; fecha: Fecha; monto: Dinero } | null;

export type DeudaResumida = {
  readonly id: string;
  readonly nombre: string;
  readonly acreedor: string | null;
  readonly tipo: TipoDeuda;
  readonly estado: EstadoDeuda;
  readonly refinanciadaEn: Fecha | null;
  readonly saldo: Dinero;
  readonly montoInicial: Dinero;
  readonly cuota: Dinero | null;
  readonly progreso: number;
  readonly cuotasRestantes: number | null;
  readonly proximoPago: ProximoPago;
};

export type MovimientoDeuda = {
  readonly id: string;
  readonly tipo: TipoMovimiento;
  readonly fecha: Fecha;
  readonly monto: Dinero;
  readonly saldoDespues: Dinero;
  readonly cuenta: string | null;
  readonly medioPago: MedioPago | null;
  readonly nota: string | null;
};

export type DetalleDeuda = DeudaResumida & {
  /** Día de la cuota programada; null si no tiene. */
  readonly diaPago: DiaMes | null;
  readonly recordatorio: { activo: boolean; diasAntes: number; hora: string } | null;
  /** Del más nuevo al más antiguo. */
  readonly historial: readonly MovimientoDeuda[];
};

const TIPOS_DE_DEUDA: readonly TipoMovimiento[] = [
  'PAGO_DEUDA',
  'COMPRA_CREDITO',
  'AJUSTE_DEUDA_MAS',
  'AJUSTE_DEUDA_MENOS',
];

const invalida = (mensaje: string) => new ErrorDominio('DEUDA_INVALIDA', mensaje);

function deudaExistente(r: Repositorios, id: string): Deuda {
  const deuda = r.deudas.obtener(id);
  if (!deuda) throw new ErrorDominio('DEUDA_NO_ENCONTRADA', 'La deuda no existe');
  return deuda;
}

function deudaVigente(r: Repositorios, id: string): Deuda {
  const deuda = deudaExistente(r, id);
  if (deuda.archivada) throw invalida('La deuda está archivada');
  return deuda;
}

/** Recalcula el estado; al saldarla apaga su cuota y quita las pendientes, al reabrirla la enciende. */
function actualizarEstado(r: Repositorios, deudaId: string, ahora: string): void {
  const deuda = deudaExistente(r, deudaId);
  const estado = estadoSegunSaldo(deuda, saldoDeuda(deuda, r.movimientos.listarPorDeuda(deudaId)));
  if (estado !== deuda.estado) r.deudas.guardar({ ...deuda, estado, actualizadoEn: ahora });
  const regla = deuda.reglaId ? r.reglas.obtener(deuda.reglaId) : null;
  if (!regla) return;
  const activa = estado === 'ACTIVA' && !deuda.archivada;
  if (regla.activa !== activa) r.reglas.guardar({ ...regla, activa, actualizadoEn: ahora });
  if (!activa) {
    r.ocurrencias
      .listarPendientes()
      .filter((o) => o.reglaId === regla.id)
      .forEach((o) => r.ocurrencias.eliminar(o.id));
  }
}

function resumir(r: Repositorios, deuda: Deuda): DeudaResumida {
  const saldo = saldoDeuda(deuda, r.movimientos.listarPorDeuda(deuda.id));
  const proxima = deuda.reglaId
    ? r.ocurrencias.listarPendientes().find((o) => o.reglaId === deuda.reglaId)
    : undefined;
  return {
    id: deuda.id,
    nombre: deuda.nombre,
    acreedor: deuda.acreedor,
    tipo: deuda.tipo,
    estado: deuda.estado,
    refinanciadaEn: deuda.refinanciadaEn,
    saldo,
    montoInicial: deuda.montoInicial,
    cuota: deuda.cuota,
    progreso: progresoDeuda(deuda, saldo),
    cuotasRestantes: cuotasRestantes(saldo, deuda.cuota),
    proximoPago: proxima
      ? { ocurrenciaId: proxima.id, fecha: proxima.fecha, monto: proxima.monto }
      : null,
  };
}

function validarDia(dia: DiaMes): void {
  if (dia !== 'ULTIMO' && (!Number.isInteger(dia) || dia < 1 || dia > 31)) {
    throw invalida('El día de pago debe estar entre 1 y 31');
  }
}

/**
 * Las `cantidad` cuotas pendientes más antiguas de la deuda. Si pagan más de las que hay en la
 * ventana, crea las siguientes; así no vuelven a aparecer ni a avisar.
 */
function cuotasPendientes(r: Repositorios, deuda: Deuda, cantidad: number, nuevoId: () => string) {
  const regla = deuda.reglaId ? r.reglas.obtener(deuda.reglaId) : null;
  if (!regla) return [];
  const deLaRegla = () => r.ocurrencias.listarPendientes().filter((o) => o.reglaId === regla.id);
  let pendientes = deLaRegla();
  while (pendientes.length < cantidad) {
    const ultima = r.ocurrencias.ultimaFecha(regla.id);
    const desde = ultima ? sumarDias(ultima, 1) : regla.fechas.fechaInicio;
    const [siguiente] = fechasEnVentana(regla.fechas, desde, sumarDias(desde, 400));
    if (!siguiente) break;
    r.ocurrencias.insertarNuevas([
      {
        id: nuevoId(),
        reglaId: regla.id,
        fecha: siguiente,
        monto: regla.monto,
        estado: 'PENDIENTE',
        movimientoId: null,
      },
    ]);
    pendientes = deLaRegla();
  }
  return pendientes;
}

export function crearCasosDeudas(dependencias: Dependencias) {
  const { unidad, reloj, generarId } = dependencias;
  const quincena = crearCasosQuincena(dependencias);

  const movimientoBase = (ahora: string) => ({
    cuentaDestinoId: null,
    ocurrenciaId: null,
    nota: null,
    medioPago: null,
    creadoEn: ahora,
    actualizadoEn: ahora,
  });

  return {
    crearDeuda: (entrada: EntradaDeuda): Deuda => {
      const deuda = unidad.ejecutar((r) => {
        const nombre = entrada.nombre.trim();
        if (!nombre) throw invalida('La deuda necesita un nombre');
        const saldo = crearDinero(entrada.saldoActual);
        if (saldo < 0) throw invalida('El saldo no puede ser negativo');
        if (saldo === 0 && entrada.tipo !== 'TARJETA_CREDITO') {
          throw invalida('El saldo debe ser mayor que cero');
        }
        const montoInicial = crearDinero(entrada.montoInicial ?? saldo);
        if (montoInicial < 0) throw invalida('El valor original no puede ser negativo');
        const cuota = entrada.cuota ? crearMonto(entrada.cuota) : null;
        if (entrada.diaPago != null) {
          if (!cuota) throw invalida('Para programar la cuota indica su valor');
          validarDia(entrada.diaPago);
        }

        const ahora = reloj.ahora();
        const hoy = reloj.hoy();
        const nueva: Deuda = {
          id: generarId(),
          nombre,
          acreedor: entrada.acreedor?.trim() || null,
          tipo: entrada.tipo,
          montoInicial,
          saldoAlRegistrar: saldo,
          cuota,
          fechaInicio: hoy,
          reglaId: null,
          estado: 'ACTIVA',
          refinanciadaEn: null,
          archivada: false,
          creadoEn: ahora,
          actualizadoEn: ahora,
        };
        r.deudas.guardar(nueva);
        if (!cuota || entrada.diaPago == null) return nueva;

        const reglaId = generarId();
        r.reglas.guardar({
          id: reglaId,
          nombre,
          tipoMovimiento: 'PAGO_DEUDA',
          monto: cuota,
          cuentaId: r.cuentas.obtenerBolsa().id,
          categoriaId: null,
          deudaId: nueva.id,
          fechas: { frecuencia: 'MENSUAL', dia: entrada.diaPago, fechaInicio: hoy },
          esSueldo: false,
          recordatorioActivo: true,
          recordatorioDiasAntes: 1,
          recordatorioHora: horaAvisos(r),
          activa: true,
          creadoEn: ahora,
          actualizadoEn: ahora,
        });
        const conCuota = { ...nueva, reglaId };
        r.deudas.guardar(conCuota);
        return conCuota;
      });
      quincena.generarOcurrencias();
      return deuda;
    },

    /** Nombre, acreedor y día de pago; la cuota solo cambia si se refinancia. El saldo se ajusta aparte. */
    editarDeuda: (deudaId: string, cambios: EdicionDeuda): Deuda => {
      const editada = unidad.ejecutar((r) => {
        const deuda = deudaVigente(r, deudaId);
        const nombre = cambios.nombre.trim();
        if (!nombre) throw invalida('La deuda necesita un nombre');
        const ahora = reloj.ahora();
        const hoy = reloj.hoy();
        const refinancia = cambios.cuotaRefinanciada != null;
        const cuota = refinancia ? crearMonto(cambios.cuotaRefinanciada ?? 0) : deuda.cuota;
        const nueva: Deuda = {
          ...deuda,
          nombre,
          acreedor: cambios.acreedor?.trim() || null,
          cuota,
          refinanciadaEn: refinancia ? hoy : deuda.refinanciadaEn,
          actualizadoEn: ahora,
        };
        r.deudas.guardar(nueva);

        const regla = deuda.reglaId ? r.reglas.obtener(deuda.reglaId) : null;
        if (!regla) {
          if (cambios.diaPago !== undefined) {
            throw invalida('Esta deuda no tiene una cuota programada');
          }
          return nueva;
        }
        const pendientes = r.ocurrencias.listarPendientes().filter((o) => o.reglaId === regla.id);
        let fechas: ReglaFechas = regla.fechas;
        if (
          cambios.diaPago !== undefined &&
          fechas.frecuencia === 'MENSUAL' &&
          cambios.diaPago !== fechas.dia
        ) {
          validarDia(cambios.diaPago);
          pendientes.forEach((o) => r.ocurrencias.eliminar(o.id));
          // Una cuota por mes: las nuevas empiezan el mes siguiente a la última pagada u omitida.
          const ultima = r.ocurrencias.ultimaFecha(regla.id);
          fechas = {
            ...fechas,
            dia: cambios.diaPago,
            fechaInicio: ultima ? sumarDias(ultimoDiaDelMes(ultima), 1) : fechas.fechaInicio,
          };
        } else if (refinancia && cuota) {
          pendientes
            .filter((o) => o.fecha >= hoy)
            .forEach((o) => r.ocurrencias.guardar({ ...o, monto: cuota }));
        }
        r.reglas.guardar({
          ...regla,
          nombre,
          monto: cuota ?? regla.monto,
          fechas,
          actualizadoEn: ahora,
        });
        return nueva;
      });
      quincena.generarOcurrencias();
      return editada;
    },

    /** Solo sin movimientos; con historial se archiva. */
    eliminarDeuda: (deudaId: string): void =>
      unidad.ejecutar((r) => {
        const deuda = deudaExistente(r, deudaId);
        if (r.movimientos.listarPorDeuda(deudaId).length > 0) {
          throw invalida('Tiene movimientos: archívala para conservar el historial');
        }
        if (deuda.reglaId) r.reglas.eliminar(deuda.reglaId);
        r.deudas.eliminar(deudaId);
      }),

    /** La oculta de las listas, apaga su cuota y conserva el historial. */
    archivarDeuda: (deudaId: string): void =>
      unidad.ejecutar((r) => {
        const deuda = deudaExistente(r, deudaId);
        const ahora = reloj.ahora();
        r.deudas.guardar({ ...deuda, archivada: true, actualizadoEn: ahora });
        actualizarEstado(r, deudaId, ahora);
      }),

    registrarPagoDeuda: (entrada: EntradaPagoDeuda): Movimiento => {
      const pago = unidad.ejecutar((r) => {
        const deuda = deudaVigente(r, entrada.deudaId);
        const cuentaId = entrada.cuentaId ?? r.cuentas.obtenerBolsa().id;
        cuentaActiva(r, cuentaId);
        const cantidad = entrada.cuotas ?? 1;
        if (!Number.isInteger(cantidad) || cantidad < 1) {
          throw invalida('El número de cuotas debe ser un entero mayor que cero');
        }
        const restantes = cuotasRestantes(
          saldoDeuda(deuda, r.movimientos.listarPorDeuda(deuda.id)),
          deuda.cuota,
        );
        if (cantidad > 1 && (restantes === null || cantidad > restantes)) {
          throw invalida(`Solo faltan ${restantes ?? 0} cuotas`);
        }
        const pendientes = cuotasPendientes(r, deuda, cantidad, generarId);
        const ocurrencia = entrada.ocurrenciaId
          ? pendientes.find((o) => o.id === entrada.ocurrenciaId)
          : pendientes[0];
        if (entrada.ocurrenciaId && !ocurrencia) {
          throw new ErrorDominio('OCURRENCIA_INVALIDA', 'Esa cuota no está pendiente');
        }
        const cubiertas = entrada.ocurrenciaId ? [ocurrencia] : pendientes.slice(0, cantidad);
        const fecha = entrada.fecha ? crearFecha(entrada.fecha) : reloj.hoy();
        validarFechaRegistro(r, reloj.hoy(), fecha);
        const ahora = reloj.ahora();
        const movimiento: Movimiento = {
          ...movimientoBase(ahora),
          id: generarId(),
          tipo: 'PAGO_DEUDA',
          monto: crearMonto(entrada.monto),
          fecha,
          cuentaId,
          categoriaId: null,
          deudaId: deuda.id,
          ocurrenciaId: ocurrencia?.id ?? null,
          medioPago: entrada.medioPago ?? null,
        };
        r.movimientos.guardar(movimiento);
        for (const cuota of cubiertas) {
          if (cuota) {
            r.ocurrencias.guardar({ ...cuota, estado: 'PAGADA', movimientoId: movimiento.id });
          }
        }
        actualizarEstado(r, deuda.id, ahora);
        return movimiento;
      });
      return pago;
    },

    registrarCompraCredito: (entrada: EntradaCompraCredito): Movimiento =>
      unidad.ejecutar((r) => {
        const deuda = deudaVigente(r, entrada.deudaId);
        if (deuda.tipo !== 'TARJETA_CREDITO') {
          throw invalida('Solo se registran compras en tarjetas de crédito');
        }
        categoriaDeTipo(r, entrada.categoriaId, 'GASTO');
        const ahora = reloj.ahora();
        const movimiento: Movimiento = {
          ...movimientoBase(ahora),
          id: generarId(),
          tipo: 'COMPRA_CREDITO',
          monto: crearMonto(entrada.monto),
          fecha: entrada.fecha ? crearFecha(entrada.fecha) : reloj.hoy(),
          cuentaId: null,
          categoriaId: entrada.categoriaId,
          deudaId: deuda.id,
          nota: entrada.nota ?? null,
        };
        r.movimientos.guardar(movimiento);
        actualizarEstado(r, deuda.id, ahora);
        return movimiento;
      }),

    /** Deshace un pago, compra o ajuste; si pagaba una cuota, la vuelve a dejar pendiente. */
    eliminarMovimientoDeuda: (movimientoId: string): void => {
      unidad.ejecutar((r) => {
        const movimiento = r.movimientos.obtener(movimientoId);
        if (!movimiento) {
          throw new ErrorDominio('MOVIMIENTO_NO_ENCONTRADO', 'El movimiento no existe');
        }
        if (!TIPOS_DE_DEUDA.includes(movimiento.tipo) || !movimiento.deudaId) {
          throw new ErrorDominio('MOVIMIENTO_PROTEGIDO', 'Este movimiento no es de una deuda');
        }
        // Se leen antes de borrar: la base deja su `movimiento_id` en null.
        const cubiertas = r.ocurrencias.listarPorMovimiento(movimiento.id);
        r.movimientos.eliminar(movimiento.id);
        for (const ocurrencia of cubiertas) {
          r.ocurrencias.guardar({ ...ocurrencia, estado: 'PENDIENTE', movimientoId: null });
        }
        actualizarEstado(r, movimiento.deudaId, reloj.ahora());
      });
      quincena.generarOcurrencias();
    },

    /** Corrige el saldo según el extracto con un movimiento de ajuste. */
    ajustarSaldo: (deudaId: string, saldoReal: number): Movimiento | null => {
      const ajuste = unidad.ejecutar((r) => {
        const deuda = deudaExistente(r, deudaId);
        const actual = saldoDeuda(deuda, r.movimientos.listarPorDeuda(deudaId));
        const diferencia = crearDinero(saldoReal) - actual;
        if (diferencia === 0) return null;
        const ahora = reloj.ahora();
        const movimiento: Movimiento = {
          ...movimientoBase(ahora),
          id: generarId(),
          tipo: diferencia > 0 ? 'AJUSTE_DEUDA_MAS' : 'AJUSTE_DEUDA_MENOS',
          monto: crearMonto(Math.abs(diferencia)),
          fecha: reloj.hoy(),
          cuentaId: null,
          categoriaId: null,
          deudaId,
          nota: 'Ajuste según extracto',
        };
        r.movimientos.guardar(movimiento);
        actualizarEstado(r, deudaId, ahora);
        return movimiento;
      });
      quincena.generarOcurrencias();
      return ajuste;
    },

    configurarRecordatorio: (deudaId: string, cambios: { activo: boolean; diasAntes: number }) =>
      unidad.ejecutar((r) => {
        const deuda = deudaExistente(r, deudaId);
        const regla = deuda.reglaId ? r.reglas.obtener(deuda.reglaId) : null;
        if (!regla) throw invalida('Esta deuda no tiene una cuota programada');
        if (
          !Number.isInteger(cambios.diasAntes) ||
          cambios.diasAntes < 0 ||
          cambios.diasAntes > 30
        ) {
          throw invalida('El aviso puede ser de 0 a 30 días antes');
        }
        r.reglas.guardar({
          ...regla,
          recordatorioActivo: cambios.activo,
          recordatorioDiasAntes: cambios.diasAntes,
          actualizadoEn: reloj.ahora(),
        });
      }),

    obtenerResumenDeudas: () =>
      unidad.ejecutar((r) => {
        const deudas = r.deudas
          .listar()
          .filter((d) => !d.archivada)
          .map((d) => resumir(r, d));
        const activas = deudas.filter((d) => d.estado === 'ACTIVA');
        const original = activas.reduce((t, d) => t + d.montoInicial, 0);
        const pagado = activas.reduce(
          (t, d) => t + Math.min(Math.max(d.montoInicial - d.saldo, 0), d.montoInicial),
          0,
        );
        return {
          totalDebe: crearDinero(activas.reduce((t, d) => t + Math.max(d.saldo, 0), 0)),
          totalPagado: crearDinero(pagado),
          progreso: original > 0 ? pagado / original : 0,
          deudas: [...activas, ...deudas.filter((d) => d.estado === 'SALDADA')],
        };
      }),

    obtenerDetalleDeuda: (deudaId: string): DetalleDeuda =>
      unidad.ejecutar((r) => {
        const deuda = deudaExistente(r, deudaId);
        const nombres = new Map(r.cuentas.listar().map((c) => [c.id, c.nombre]));
        let saldo = deuda.saldoAlRegistrar;
        const historial = r.movimientos.listarPorDeuda(deudaId).map((m): MovimientoDeuda => {
          saldo = sumarDinero(saldo, efectoEnDeuda(m, deudaId));
          return {
            id: m.id,
            tipo: m.tipo,
            fecha: m.fecha,
            monto: m.monto,
            saldoDespues: saldo,
            cuenta: m.cuentaId ? (nombres.get(m.cuentaId) ?? null) : null,
            medioPago: m.medioPago,
            nota: m.nota,
          };
        });
        const regla = deuda.reglaId ? r.reglas.obtener(deuda.reglaId) : null;
        return {
          ...resumir(r, deuda),
          diaPago: regla?.fechas.frecuencia === 'MENSUAL' ? regla.fechas.dia : null,
          recordatorio: regla
            ? {
                activo: regla.recordatorioActivo,
                diasAntes: regla.recordatorioDiasAntes,
                hora: regla.recordatorioHora,
              }
            : null,
          historial: historial.reverse(),
        };
      }),
  };
}
