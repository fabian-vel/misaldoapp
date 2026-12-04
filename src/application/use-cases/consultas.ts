import {
  TIPOS_CATEGORIA,
  type Categoria,
  type TipoCategoria,
} from '../../domain/entities/categoria';
import type { TipoCuenta } from '../../domain/entities/cuenta';
import type { TipoMovimiento } from '../../domain/entities/movimiento';
import type { ResumenQuincena } from '../../domain/services/resumen-quincena';
import { saldoCuenta } from '../../domain/services/saldos';
import type { Dinero } from '../../domain/value-objects/dinero';
import { diferenciaDias, type Fecha } from '../../domain/value-objects/fecha';
import type { Periodo } from '../../domain/value-objects/periodo';
import type { Dependencias } from './dependencias';
import { crearCasosQuincena } from './quincena';

export type OpcionesRegistro = {
  readonly hoy: Fecha;
  /** La bolsa Quincena va primero: es la cuenta por defecto. */
  readonly cuentas: readonly { id: string; nombre: string }[];
  readonly categorias: Readonly<Record<TipoCategoria, readonly Categoria[]>>;
  readonly masUsada: Readonly<Record<TipoCategoria, string | null>>;
};

export type MovimientoReciente = {
  readonly id: string;
  readonly tipo: TipoMovimiento;
  readonly titulo: string;
  readonly cuenta: string;
  readonly icono: string;
  readonly fecha: Fecha;
  readonly monto: Dinero;
};

export type DatosInicio = {
  readonly hoy: Fecha;
  readonly periodo: Periodo;
  readonly resumen: ResumenQuincena;
  readonly diasParaSueldo: number;
  readonly sueldoConfigurado: boolean;
  readonly cuentas: readonly { id: string; nombre: string; tipo: TipoCuenta; saldo: Dinero }[];
  readonly proximosPagos: readonly { id: string; nombre: string; fecha: Fecha; monto: Dinero }[];
  readonly recientes: readonly MovimientoReciente[];
};

export function crearConsultas(dependencias: Dependencias) {
  const { unidad, reloj } = dependencias;
  const quincena = crearCasosQuincena(dependencias);

  return {
    obtenerOpcionesRegistro: (): OpcionesRegistro =>
      unidad.ejecutar((r) => {
        const usos = new Map<string, number>();
        for (const m of r.movimientos.listar()) {
          // El sueldo confirmado no cuenta: no se registra desde aquí.
          if (m.categoriaId && !m.ocurrenciaId) {
            usos.set(m.categoriaId, (usos.get(m.categoriaId) ?? 0) + 1);
          }
        }
        const categorias = {} as Record<TipoCategoria, Categoria[]>;
        const masUsada = {} as Record<TipoCategoria, string | null>;
        for (const tipo of TIPOS_CATEGORIA) {
          // El sueldo solo entra al confirmar la quincena, para no contarlo dos veces.
          const lista = r.categorias.listar(tipo).filter((c) => c.id !== 'cat-ingreso-sueldo');
          categorias[tipo] = lista;
          masUsada[tipo] =
            lista.reduce<Categoria | null>(
              (mejor, c) =>
                !mejor || (usos.get(c.id) ?? 0) > (usos.get(mejor.id) ?? 0) ? c : mejor,
              null,
            )?.id ?? null;
        }
        const cuentas = r.cuentas
          .listar()
          .sort((a, b) => Number(b.tipo === 'QUINCENA') - Number(a.tipo === 'QUINCENA'))
          .map(({ id, nombre }) => ({ id, nombre }));
        return { hoy: reloj.hoy(), cuentas, categorias, masUsada };
      }),

    obtenerInicio: (): DatosInicio => {
      const { periodo, resumen } = quincena.obtenerResumenQuincena();
      return unidad.ejecutar((r) => {
        const hoy = reloj.hoy();
        const movimientos = r.movimientos.listar();
        const cuentas = r.cuentas
          .listar()
          .filter((c) => c.tipo !== 'QUINCENA')
          .map((c) => ({
            id: c.id,
            nombre: c.nombre,
            tipo: c.tipo,
            saldo: saldoCuenta(c, movimientos),
          }));

        const reglas = new Map(r.reglas.listarActivas().map((regla) => [regla.id, regla]));
        const proximosPagos = r.ocurrencias
          .listarPendientes()
          .flatMap((o) => {
            const regla = reglas.get(o.reglaId);
            return regla && !regla.esSueldo && regla.tipoMovimiento !== 'INGRESO'
              ? [{ id: o.id, nombre: regla.nombre, fecha: o.fecha, monto: o.monto }]
              : [];
          })
          .slice(0, 2);

        const nombres = new Map(r.cuentas.listar().map((c) => [c.id, c.nombre]));
        const recientes = r.movimientos.listarRecientes(5).map((m): MovimientoReciente => {
          const categoria = m.categoriaId ? r.categorias.obtener(m.categoriaId) : null;
          const destino = m.cuentaDestinoId ? nombres.get(m.cuentaDestinoId) : undefined;
          return {
            id: m.id,
            tipo: m.tipo,
            titulo:
              m.tipo === 'TRANSFERENCIA'
                ? `A ${destino ?? 'otra cuenta'}`
                : (categoria?.nombre ?? 'Movimiento'),
            cuenta: (m.cuentaId && nombres.get(m.cuentaId)) || 'Tarjeta',
            icono: m.tipo === 'TRANSFERENCIA' ? 'arrow-left-right' : (categoria?.icono ?? ''),
            fecha: m.fecha,
            monto: m.monto,
          };
        });

        return {
          hoy,
          periodo,
          resumen,
          diasParaSueldo: diferenciaDias(hoy, periodo.proximoPago),
          sueldoConfigurado: [...reglas.values()].some((regla) => regla.esSueldo),
          cuentas,
          proximosPagos,
          recientes,
        };
      });
    },
  };
}
