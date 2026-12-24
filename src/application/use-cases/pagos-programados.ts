import type { Movimiento } from '../../domain/entities/movimiento';
import type { ReglaRecurrencia } from '../../domain/entities/regla-recurrencia';
import { ErrorDominio } from '../../domain/errors/error-dominio';
import type { Repositorios } from '../../domain/ports/repositorios';
import type { DiaMes } from '../../domain/services/calculadora-recurrencias';
import { crearMonto, type Dinero } from '../../domain/value-objects/dinero';
import { categoriaDeTipo, cuentaActiva, horaAvisos, type Dependencias } from './dependencias';
import { crearCasosDeudas } from './deudas';
import { crearCasosQuincena } from './quincena';

export type EntradaPagoProgramado = {
  readonly nombre: string;
  readonly monto: number;
  readonly dia: DiaMes;
  readonly categoriaId: string;
  /** Por defecto la bolsa Quincena. */
  readonly cuentaId?: string;
};

export type PagoProgramadoResumen = {
  readonly id: string;
  readonly nombre: string;
  readonly monto: Dinero;
  readonly dia: DiaMes;
  readonly categoria: string;
};

const invalida = (mensaje: string) => new ErrorDominio('REGLA_INVALIDA', mensaje);

/** Pagos recurrentes propios: ni el sueldo ni las cuotas de una deuda. */
const esPagoPropio = (regla: ReglaRecurrencia) => !regla.esSueldo && regla.deudaId === null;

function ocurrenciaDe(r: Repositorios, id: string) {
  const ocurrencia = r.ocurrencias.obtener(id);
  if (!ocurrencia)
    throw new ErrorDominio('OCURRENCIA_NO_ENCONTRADA', 'El pago programado no existe');
  const regla = r.reglas.obtener(ocurrencia.reglaId);
  if (!regla) throw new ErrorDominio('OCURRENCIA_INVALIDA', 'El pago perdió su regla');
  if (regla.esSueldo) {
    throw new ErrorDominio('OCURRENCIA_INVALIDA', 'El sueldo se confirma desde Confirmar quincena');
  }
  return { ocurrencia, regla };
}

export function crearCasosPagosProgramados(dependencias: Dependencias) {
  const { unidad, reloj, generarId } = dependencias;
  const quincena = crearCasosQuincena(dependencias);
  const deudas = crearCasosDeudas(dependencias);

  return {
    crearPagoProgramado: (entrada: EntradaPagoProgramado): ReglaRecurrencia => {
      const regla = unidad.ejecutar((r) => {
        const nombre = entrada.nombre.trim();
        if (!nombre) throw invalida('El pago necesita un nombre');
        if (
          entrada.dia !== 'ULTIMO' &&
          (!Number.isInteger(entrada.dia) || entrada.dia < 1 || entrada.dia > 31)
        ) {
          throw invalida('El día debe estar entre 1 y 31');
        }
        categoriaDeTipo(r, entrada.categoriaId, 'GASTO');
        const cuentaId = entrada.cuentaId ?? r.cuentas.obtenerBolsa().id;
        cuentaActiva(r, cuentaId);
        const ahora = reloj.ahora();
        const nueva: ReglaRecurrencia = {
          id: generarId(),
          nombre,
          tipoMovimiento: 'GASTO',
          monto: crearMonto(entrada.monto),
          cuentaId,
          categoriaId: entrada.categoriaId,
          deudaId: null,
          fechas: { frecuencia: 'MENSUAL', dia: entrada.dia, fechaInicio: reloj.hoy() },
          esSueldo: false,
          recordatorioActivo: true,
          recordatorioDiasAntes: 1,
          recordatorioHora: horaAvisos(r),
          activa: true,
          creadoEn: ahora,
          actualizadoEn: ahora,
        };
        r.reglas.guardar(nueva);
        return nueva;
      });
      quincena.generarOcurrencias();
      return regla;
    },

    listarPagosProgramados: (): PagoProgramadoResumen[] =>
      unidad.ejecutar((r) =>
        r.reglas
          .listarActivas()
          .filter(esPagoPropio)
          .map((regla) => ({
            id: regla.id,
            nombre: regla.nombre,
            monto: regla.monto,
            dia: regla.fechas.frecuencia === 'MENSUAL' ? regla.fechas.dia : 1,
            categoria: regla.categoriaId
              ? (r.categorias.obtener(regla.categoriaId)?.nombre ?? '')
              : '',
          })),
      ),

    /** Deja de repetirlo y quita sus pendientes; lo ya pagado se conserva. */
    desactivarPagoProgramado: (reglaId: string): void =>
      unidad.ejecutar((r) => {
        const regla = r.reglas.obtener(reglaId);
        if (!regla || !esPagoPropio(regla)) throw invalida('Ese pago programado no existe');
        r.reglas.guardar({ ...regla, activa: false, actualizadoEn: reloj.ahora() });
        r.ocurrencias
          .listarPendientes()
          .filter((o) => o.reglaId === reglaId)
          .forEach((o) => r.ocurrencias.eliminar(o.id));
      }),

    /**
     * Registra el pago hoy por `monto` (por defecto, el esperado) desde `cuentaId` (por defecto,
     * la del pago programado); ambos cambian solo este pago, no la regla. Si es la cuota de una
     * deuda, también baja la deuda.
     */
    marcarOcurrenciaPagada: (
      ocurrenciaId: string,
      monto?: number,
      cuentaId?: string,
    ): Movimiento => {
      const { ocurrencia, regla } = unidad.ejecutar((r) => ocurrenciaDe(r, ocurrenciaId));
      if (ocurrencia.estado !== 'PENDIENTE') {
        throw new ErrorDominio('OCURRENCIA_INVALIDA', 'Este pago ya no está pendiente');
      }
      const pagado = crearMonto(monto ?? ocurrencia.monto);
      if (regla.deudaId) {
        return deudas.registrarPagoDeuda({
          deudaId: regla.deudaId,
          monto: pagado,
          cuentaId: cuentaId ?? regla.cuentaId ?? undefined,
          ocurrenciaId,
        });
      }
      return unidad.ejecutar((r) => {
        const origen = cuentaId ?? regla.cuentaId ?? r.cuentas.obtenerBolsa().id;
        cuentaActiva(r, origen);
        const ahora = reloj.ahora();
        const movimiento: Movimiento = {
          id: generarId(),
          tipo: 'GASTO',
          monto: pagado,
          fecha: reloj.hoy(),
          cuentaId: origen,
          cuentaDestinoId: null,
          categoriaId: regla.categoriaId,
          deudaId: null,
          ocurrenciaId,
          nota: regla.nombre,
          medioPago: null,
          creadoEn: ahora,
          actualizadoEn: ahora,
        };
        r.movimientos.guardar(movimiento);
        r.ocurrencias.guardar({
          ...ocurrencia,
          monto: pagado,
          estado: 'PAGADA',
          movimientoId: movimiento.id,
        });
        return movimiento;
      });
    },

    /** Deshace el pago: borra su movimiento y lo deja pendiente otra vez. */
    desmarcarOcurrencia: (ocurrenciaId: string): void => {
      const { ocurrencia, regla } = unidad.ejecutar((r) => ocurrenciaDe(r, ocurrenciaId));
      if (ocurrencia.estado !== 'PAGADA' || !ocurrencia.movimientoId) {
        throw new ErrorDominio('OCURRENCIA_INVALIDA', 'Este pago no está marcado como pagado');
      }
      if (regla.deudaId) {
        deudas.eliminarMovimientoDeuda(ocurrencia.movimientoId);
        return;
      }
      unidad.ejecutar((r) => {
        r.movimientos.eliminar(ocurrencia.movimientoId ?? '');
        r.ocurrencias.guardar({ ...ocurrencia, estado: 'PENDIENTE', movimientoId: null });
      });
    },
  };
}
