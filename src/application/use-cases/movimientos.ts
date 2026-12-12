import { esDeLaQuincena } from '../../domain/entities/cuenta';
import type { MedioPago, Movimiento, TipoMovimiento } from '../../domain/entities/movimiento';
import { ErrorDominio } from '../../domain/errors/error-dominio';
import type { Reloj } from '../../domain/ports/reloj';
import type { Repositorios } from '../../domain/ports/repositorios';
import { saldoCuenta, saldoGrupo } from '../../domain/services/saldos';
import { crearDinero, crearMonto, type Dinero } from '../../domain/value-objects/dinero';
import { crearFecha, type Fecha } from '../../domain/value-objects/fecha';
import { crearCasosDeudas } from './deudas';
import { validarFechaRegistro } from './quincena';
import { categoriaDeTipo, cuentaActiva, type Dependencias } from './dependencias';

type TipoRegistrable = 'GASTO' | 'INGRESO' | 'DESCUENTO';

export type EntradaMovimiento = {
  readonly tipo: TipoRegistrable;
  readonly monto: number;
  readonly categoriaId: string;
  /** Por defecto, hoy. */
  readonly fecha?: string;
  /** Por defecto, la bolsa Quincena. */
  readonly cuentaId?: string;
  readonly nota?: string | null;
  readonly medioPago?: MedioPago | null;
};

export type EntradaTransferencia = {
  readonly monto: number;
  readonly cuentaOrigenId: string;
  readonly cuentaDestinoId: string;
  readonly fecha?: string;
  readonly nota?: string | null;
  readonly medioPago?: MedioPago | null;
};

export type CambiosMovimiento = {
  readonly monto?: number;
  readonly fecha?: string;
  readonly cuentaId?: string;
  readonly cuentaDestinoId?: string;
  readonly categoriaId?: string;
  readonly nota?: string | null;
  readonly medioPago?: MedioPago | null;
};

const EDITABLES: readonly TipoMovimiento[] = ['GASTO', 'INGRESO', 'DESCUENTO', 'TRANSFERENCIA'];

const esPagoPrincipal = (r: Repositorios, m: Movimiento): boolean =>
  m.ocurrenciaId !== null && r.ocurrencias.obtener(m.ocurrenciaId)?.movimientoId === m.id;

function obtenerEditable(r: Repositorios, id: string): Movimiento {
  const movimiento = r.movimientos.obtener(id);
  if (!movimiento) throw new ErrorDominio('MOVIMIENTO_NO_ENCONTRADO', 'El movimiento no existe');
  if (!EDITABLES.includes(movimiento.tipo)) {
    throw new ErrorDominio('MOVIMIENTO_PROTEGIDO', 'Este movimiento se gestiona desde su deuda');
  }
  return movimiento;
}

function validarTransferencia(
  r: Repositorios,
  reloj: Reloj,
  datos: { monto: Dinero; fecha: Fecha; origenId: string; destinoId: string },
  excluirId?: string,
): void {
  if (datos.origenId === datos.destinoId) {
    throw new ErrorDominio('CUENTA_INVALIDA', 'El origen y el destino deben ser distintos');
  }
  const origen = cuentaActiva(r, datos.origenId);
  const destino = cuentaActiva(r, datos.destinoId);
  if (!esDeLaQuincena(origen)) return;

  const hoy = reloj.hoy();
  const limite = datos.fecha > hoy ? datos.fecha : hoy;
  const movimientos = r.movimientos.listar().filter((m) => m.id !== excluirId && m.fecha <= limite);
  // Un retiro no puede sacar más de lo que hay en la cuenta; sacar plata de la quincena
  // tampoco puede superar el disponible.
  const tope = esDeLaQuincena(destino)
    ? saldoCuenta(origen, movimientos)
    : Math.min(
        saldoCuenta(origen, movimientos),
        saldoGrupo(r.cuentas.listarQuincena(), movimientos),
      );
  if (datos.monto > tope) {
    throw new ErrorDominio('DISPONIBLE_INSUFICIENTE', 'El valor supera el disponible');
  }
}

export function crearCasosMovimientos(dependencias: Dependencias) {
  const { unidad, reloj, generarId } = dependencias;
  const deudas = crearCasosDeudas(dependencias);
  const registrarMovimiento = (entrada: EntradaMovimiento): Movimiento =>
    unidad.ejecutar((r) => {
      const cuentaId = entrada.cuentaId ?? r.cuentas.obtenerBolsa().id;
      cuentaActiva(r, cuentaId);
      categoriaDeTipo(r, entrada.categoriaId, entrada.tipo);
      const fecha = entrada.fecha ? crearFecha(entrada.fecha) : reloj.hoy();
      validarFechaRegistro(r, reloj.hoy(), fecha);
      const ahora = reloj.ahora();
      const movimiento: Movimiento = {
        id: generarId(),
        tipo: entrada.tipo,
        monto: crearMonto(entrada.monto),
        fecha,
        cuentaId,
        cuentaDestinoId: null,
        categoriaId: entrada.categoriaId,
        deudaId: null,
        ocurrenciaId: null,
        nota: entrada.nota ?? null,
        medioPago: entrada.medioPago ?? null,
        creadoEn: ahora,
        actualizadoEn: ahora,
      };
      r.movimientos.guardar(movimiento);
      return movimiento;
    });

  return {
    registrarMovimiento,

    /**
     * Deja la cuenta con lo que hay de verdad: registra la diferencia hoy como gasto
     * (falta plata) o ingreso (sobra) con la nota "Descuadre". Sin diferencia, no hace nada.
     */
    cuadrarCuenta: (cuentaId: string, saldoReal: number): Movimiento | null => {
      const real = crearDinero(saldoReal);
      if (real < 0) throw new ErrorDominio('MONTO_INVALIDO', 'El saldo no puede ser negativo');
      const actual = unidad.ejecutar((r) =>
        saldoCuenta(cuentaActiva(r, cuentaId), r.movimientos.listar()),
      );
      const diferencia = real - actual;
      if (diferencia === 0) return null;
      return registrarMovimiento({
        tipo: diferencia < 0 ? 'GASTO' : 'INGRESO',
        monto: Math.abs(diferencia),
        categoriaId: diferencia < 0 ? 'cat-gasto-otro' : 'cat-ingreso-otro',
        cuentaId,
        nota: 'Descuadre',
      });
    },

    transferirEntreCuentas: (entrada: EntradaTransferencia): Movimiento =>
      unidad.ejecutar((r) => {
        const monto = crearMonto(entrada.monto);
        const fecha = entrada.fecha ? crearFecha(entrada.fecha) : reloj.hoy();
        if (fecha !== reloj.hoy()) validarFechaRegistro(r, reloj.hoy(), fecha);
        validarTransferencia(r, reloj, {
          monto,
          fecha,
          origenId: entrada.cuentaOrigenId,
          destinoId: entrada.cuentaDestinoId,
        });
        const ahora = reloj.ahora();
        const movimiento: Movimiento = {
          id: generarId(),
          tipo: 'TRANSFERENCIA',
          monto,
          fecha,
          cuentaId: entrada.cuentaOrigenId,
          cuentaDestinoId: entrada.cuentaDestinoId,
          categoriaId: null,
          deudaId: null,
          ocurrenciaId: null,
          nota: entrada.nota ?? null,
          medioPago: entrada.medioPago ?? null,
          creadoEn: ahora,
          actualizadoEn: ahora,
        };
        r.movimientos.guardar(movimiento);
        return movimiento;
      }),

    editarMovimiento: (id: string, cambios: CambiosMovimiento): Movimiento =>
      unidad.ejecutar((r) => {
        const actual = obtenerEditable(r, id);
        const monto = cambios.monto === undefined ? actual.monto : crearMonto(cambios.monto);
        const fecha = cambios.fecha === undefined ? actual.fecha : crearFecha(cambios.fecha);
        const principal = esPagoPrincipal(r, actual);
        if (principal && fecha !== actual.fecha) {
          throw new ErrorDominio(
            'MOVIMIENTO_PROTEGIDO',
            'Para cambiar la fecha del sueldo, deshaz la confirmación',
          );
        }
        if (fecha !== actual.fecha) validarFechaRegistro(r, reloj.hoy(), fecha);

        const cuentaId = cambios.cuentaId ?? actual.cuentaId;
        const cuentaDestinoId = cambios.cuentaDestinoId ?? actual.cuentaDestinoId;
        if (actual.tipo === 'TRANSFERENCIA') {
          validarTransferencia(
            r,
            reloj,
            { monto, fecha, origenId: cuentaId ?? '', destinoId: cuentaDestinoId ?? '' },
            id,
          );
        } else {
          if (cambios.cuentaId && cambios.cuentaId !== actual.cuentaId) {
            cuentaActiva(r, cambios.cuentaId);
          }
          if (cambios.categoriaId && cambios.categoriaId !== actual.categoriaId) {
            categoriaDeTipo(r, cambios.categoriaId, actual.tipo as TipoRegistrable);
          }
        }

        const movimiento: Movimiento = {
          ...actual,
          monto,
          fecha,
          cuentaId,
          cuentaDestinoId,
          categoriaId: cambios.categoriaId ?? actual.categoriaId,
          nota: cambios.nota === undefined ? actual.nota : cambios.nota,
          medioPago: cambios.medioPago === undefined ? actual.medioPago : cambios.medioPago,
          actualizadoEn: reloj.ahora(),
        };
        r.movimientos.guardar(movimiento);
        if (principal && actual.ocurrenciaId) {
          const ocurrencia = r.ocurrencias.obtener(actual.ocurrenciaId);
          if (ocurrencia) r.ocurrencias.guardar({ ...ocurrencia, monto });
        }
        return movimiento;
      }),

    /** Punto único para borrar cualquier movimiento; los de deudas usan su propio deshacer. */
    eliminarMovimiento: (id: string): void => {
      const tipo = unidad.ejecutar((r) => r.movimientos.obtener(id)?.tipo);
      if (tipo && !EDITABLES.includes(tipo)) {
        deudas.eliminarMovimientoDeuda(id);
        return;
      }
      unidad.ejecutar((r) => {
        const movimiento = obtenerEditable(r, id);
        if (esPagoPrincipal(r, movimiento)) {
          const ocurrencia = r.ocurrencias.obtener(movimiento.ocurrenciaId ?? '');
          if (!ocurrencia || r.reglas.obtener(ocurrencia.reglaId)?.esSueldo) {
            throw new ErrorDominio(
              'MOVIMIENTO_PROTEGIDO',
              'Para borrar el sueldo, deshaz la confirmación',
            );
          }
          // Un pago programado vuelve a quedar pendiente, como al desmarcarlo.
          r.ocurrencias.guardar({ ...ocurrencia, estado: 'PENDIENTE', movimientoId: null });
        }
        r.movimientos.eliminar(id);
      });
    },
  };
}
