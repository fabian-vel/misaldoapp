import {
  TIPOS_CATEGORIA,
  type Categoria,
  type TipoCategoria,
} from '../../domain/entities/categoria';
import { esDeLaQuincena, type TipoCuenta } from '../../domain/entities/cuenta';
import type { Movimiento, TipoMovimiento } from '../../domain/entities/movimiento';
import type { RegistroCorte } from '../../domain/entities/registro-corte';
import type { Repositorios } from '../../domain/ports/repositorios';
import { saldoDeuda } from '../../domain/services/deudas';
import { gastosPorCategoria } from '../../domain/services/gastos-por-categoria';
import type { ResumenQuincena } from '../../domain/services/resumen-quincena';
import { saldoCuenta } from '../../domain/services/saldos';
import { crearDinero, type Dinero } from '../../domain/value-objects/dinero';
import {
  crearFecha,
  diferenciaDias,
  sumarDias,
  ultimoDiaDelMes,
  type Fecha,
} from '../../domain/value-objects/fecha';
import { esAnteriorA, esHastaElFinDe, type Periodo } from '../../domain/value-objects/periodo';
import type { Dependencias } from './dependencias';
import { CLAVE_NOMBRE } from './perfil';
import { crearCasosQuincena, fechaMinimaRegistro, periodoDelCorte } from './quincena';

export type CuentaConSaldo = {
  readonly id: string;
  readonly nombre: string;
  readonly tipo: TipoCuenta;
  readonly enQuincena: boolean;
  readonly saldo: Dinero;
};

export type OpcionesRegistro = {
  readonly hoy: Fecha;
  /** Primer día que se puede elegir: el inicio de la quincena abierta. */
  readonly fechaMinima: Fecha;
  /** La bolsa Quincena va primero: es la cuenta por defecto. */
  readonly cuentas: readonly {
    id: string;
    nombre: string;
    tipo: TipoCuenta;
    enQuincena: boolean;
  }[];
  readonly categorias: Readonly<Record<TipoCategoria, readonly Categoria[]>>;
  readonly masUsada: Readonly<Record<TipoCategoria, string | null>>;
  /** Deudas activas, para la pestaña Pago. */
  readonly deudas: readonly { id: string; nombre: string; cuota: Dinero | null; saldo: Dinero }[];
  /** Tarjetas de crédito activas, que sirven como cuenta de un gasto. */
  readonly tarjetas: readonly { id: string; nombre: string; aCuotas: boolean }[];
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

export type DatosGastos = {
  /** Primer y último día del mes. */
  readonly desde: Fecha;
  readonly hasta: Fecha;
  readonly total: Dinero;
  readonly categorias: readonly { id: string; nombre: string; icono: string; total: Dinero }[];
  /** Un día del mes anterior y del siguiente; `null` si el siguiente aún no empieza. */
  readonly anterior: Fecha;
  readonly siguiente: Fecha | null;
};

/** Un movimiento de la lista completa, con lo necesario para filtrarlo. */
export type MovimientoListado = MovimientoReciente & {
  readonly nota: string | null;
  /** Timestamp ISO UTC del registro, para ver la hora. */
  readonly creadoEn: string;
  /** Cuentas que toca: origen y, en una transferencia, destino. */
  readonly cuentaIds: readonly string[];
};

export type RangoFechas = Pick<Periodo, 'inicio' | 'fin' | 'abiertoEn' | 'cerradoEn'>;

export type DatosMovimientos = {
  readonly hoy: Fecha;
  /** Del más nuevo al más viejo. */
  readonly movimientos: readonly MovimientoListado[];
  readonly cuentas: readonly { id: string; nombre: string }[];
  readonly periodos: {
    readonly quincena: RangoFechas;
    /** La última quincena cerrada; null si aún no hay cortes. */
    readonly anterior: RangoFechas | null;
    readonly mes: RangoFechas;
  };
};

export type PeriodoFiltro = 'QUINCENA' | 'ANTERIOR' | 'MES' | 'TODO';
export type TipoFiltro =
  'TODOS' | 'GASTO' | 'INGRESO' | 'DESCUENTO' | 'TRANSFERENCIA' | 'PAGO_DEUDA' | 'COMPRA_CREDITO';
export type FiltroMovimientos = {
  readonly periodo: PeriodoFiltro;
  readonly tipo: TipoFiltro;
  /** null = todas las cuentas. */
  readonly cuentaId: string | null;
};

/** Aplica el filtro; el total solo tiene sentido con un tipo elegido. */
export function filtrarMovimientos(
  datos: DatosMovimientos,
  filtro: FiltroMovimientos,
): { movimientos: readonly MovimientoListado[]; total: Dinero | null } {
  const rango =
    filtro.periodo === 'QUINCENA'
      ? datos.periodos.quincena
      : filtro.periodo === 'MES'
        ? datos.periodos.mes
        : filtro.periodo === 'ANTERIOR'
          ? datos.periodos.anterior
          : null;
  const movimientos = datos.movimientos.filter(
    (m) =>
      (filtro.periodo === 'TODO' ||
        (rango !== null && !esAnteriorA(m, rango) && esHastaElFinDe(m, rango))) &&
      (filtro.tipo === 'TODOS' || m.tipo === filtro.tipo) &&
      (filtro.cuentaId === null || m.cuentaIds.includes(filtro.cuentaId)),
  );
  const total =
    filtro.tipo === 'TODOS' ? null : crearDinero(movimientos.reduce((t, m) => t + m.monto, 0));
  return { movimientos, total };
}

/** Título, cuenta e ícono con que se muestra un movimiento. */
function describirMovimiento(
  r: Repositorios,
  m: Movimiento,
  nombres: ReadonlyMap<string, string>,
): MovimientoReciente {
  const categoria = m.categoriaId ? r.categorias.obtener(m.categoriaId) : null;
  const deuda = m.deudaId ? r.deudas.obtener(m.deudaId)?.nombre : undefined;
  const destino = m.cuentaDestinoId ? nombres.get(m.cuentaDestinoId) : undefined;
  return {
    id: m.id,
    tipo: m.tipo,
    titulo:
      m.tipo === 'TRANSFERENCIA'
        ? `A ${destino ?? 'otra cuenta'}`
        : m.tipo === 'PAGO_DEUDA'
          ? `Pago ${deuda ?? 'deuda'}`
          : (categoria?.nombre ?? 'Movimiento'),
    cuenta: (m.cuentaId && nombres.get(m.cuentaId)) || deuda || 'Tarjeta',
    icono:
      m.tipo === 'TRANSFERENCIA'
        ? 'arrow-left-right'
        : m.tipo === 'PAGO_DEUDA'
          ? 'credit-card'
          : (categoria?.icono ?? ''),
    fecha: m.fecha,
    monto: m.monto,
  };
}

type PagoProgramado = { id: string; nombre: string; fecha: Fecha; monto: Dinero };

function cupoTarjetas(r: Repositorios): Dinero | null {
  const tarjetas = r.deudas
    .listar()
    .filter((d) => d.tipo === 'TARJETA_CREDITO' && !d.archivada && d.cupo !== null);
  if (tarjetas.length === 0) return null;
  return crearDinero(
    tarjetas.reduce(
      (total, d) => total + (d.cupo ?? 0) - saldoDeuda(d, r.movimientos.listarPorDeuda(d.id)),
      0,
    ),
  );
}

export type DatosInicio = {
  readonly hoy: Fecha;
  readonly periodo: Periodo;
  readonly resumen: ResumenQuincena;
  readonly diasParaSueldo: number;
  readonly sueldoConfigurado: boolean;
  /** Nombre de quien usa la app; null hasta que lo escriba la primera vez. */
  readonly nombre: string | null;
  /** Cupo libre sumado de las tarjetas con cupo; aparte del disponible, porque es plata prestada. */
  readonly cupoTarjetas: Dinero | null;
  /** Presente desde DIAS_ADELANTO_PAGO días antes del pago, mientras no se confirme. */
  readonly sueldoPorConfirmar: { fecha: Fecha; monto: Dinero } | null;
  /** Pago con el que se puede empezar la quincena en curso; null si ya se empezó. */
  readonly inicioPendiente: Fecha | null;
  readonly cuentas: readonly CuentaConSaldo[];
  readonly proximosPagos: readonly PagoProgramado[];
  readonly recientes: readonly MovimientoReciente[];
};

export type DatosQuincena = {
  readonly hoy: Fecha;
  readonly periodo: Periodo;
  readonly resumen: ResumenQuincena;
  readonly cortes: readonly { id: string; inicio: Fecha; fin: Fecha }[];
  /** Pendientes de la quincena (y vencidas) más las ya pagadas en ella. */
  readonly calendario: readonly (PagoProgramado & {
    esSueldo: boolean;
    pagada: boolean;
    /** De dónde sale por defecto: la cuenta del pago programado. */
    cuentaId: string;
  })[];
  /** Cuentas desde las que se puede pagar; la bolsa va primero. */
  readonly cuentas: readonly { id: string; nombre: string }[];
  readonly sueldoConfirmable: boolean;
  readonly ultimoSueldo: { ocurrenciaId: string; fechaReal: Fecha } | null;
};

/** Pendientes con el nombre de su regla, en orden de fecha. */
function pendientesConNombre(r: Repositorios) {
  const reglas = new Map(r.reglas.listarActivas().map((regla) => [regla.id, regla]));
  return r.ocurrencias.listarPendientes().flatMap((o) => {
    const regla = reglas.get(o.reglaId);
    return regla ? [{ id: o.id, nombre: regla.nombre, fecha: o.fecha, monto: o.monto, regla }] : [];
  });
}

export function crearConsultas(dependencias: Dependencias) {
  const { unidad, reloj } = dependencias;
  const quincena = crearCasosQuincena(dependencias);

  const sueldoConfirmable = () => {
    const preparacion = quincena.prepararConfirmacion();
    return preparacion && preparacion.fechasPosibles.length > 0 ? preparacion.ocurrencia : null;
  };

  return {
    /** Gastos del mes de `referencia` (por defecto, el actual) agrupados por categoría. */
    obtenerGastosDelMes: (referencia?: Fecha): DatosGastos =>
      unidad.ejecutar((r) => {
        const hoy = reloj.hoy();
        const desde = crearFecha(`${(referencia ?? hoy).slice(0, 7)}-01`);
        const hasta = ultimoDiaDelMes(desde);
        const grupos = gastosPorCategoria(r.movimientos.listar(), desde, hasta);
        const siguiente = sumarDias(hasta, 1);
        return {
          desde,
          hasta,
          total: crearDinero(grupos.reduce((suma, g) => suma + g.total, 0)),
          categorias: grupos.map((g) => {
            const categoria = g.categoriaId ? r.categorias.obtener(g.categoriaId) : null;
            return {
              id: g.categoriaId ?? 'sin-categoria',
              nombre: categoria?.nombre ?? 'Sin categoría',
              icono: categoria?.icono ?? 'circle',
              total: g.total,
            };
          }),
          anterior: sumarDias(desde, -1),
          siguiente: siguiente > hoy ? null : siguiente,
        };
      }),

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
          .map((c) => ({
            id: c.id,
            nombre: c.nombre,
            tipo: c.tipo,
            enQuincena: esDeLaQuincena(c),
          }));
        const activas = r.deudas.listar().filter((d) => d.estado === 'ACTIVA' && !d.archivada);
        return {
          hoy: reloj.hoy(),
          fechaMinima: fechaMinimaRegistro(r, reloj.hoy()),
          cuentas,
          categorias,
          masUsada,
          deudas: activas.map((d) => ({
            id: d.id,
            nombre: d.nombre,
            // En una tarjeta con corte, la cuota es la del próximo extracto que falta pagar.
            cuota:
              d.tipo === 'TARJETA_CREDITO' && d.diaCorte !== null
                ? (r.ocurrencias.listarPendientes().find((o) => o.reglaId === d.reglaId)?.monto ??
                  null)
                : d.cuota,
            saldo: saldoDeuda(d, r.movimientos.listarPorDeuda(d.id)),
          })),
          tarjetas: activas
            .filter((d) => d.tipo === 'TARJETA_CREDITO')
            .map(({ id, nombre, diaCorte }) => ({ id, nombre, aCuotas: diaCorte !== null })),
        };
      }),

    /** Todas las cuentas activas con su saldo a hoy; la bolsa va primero. */
    obtenerCuentas: (): { total: Dinero; cuentas: CuentaConSaldo[] } =>
      unidad.ejecutar((r) => {
        const hoy = reloj.hoy();
        const movimientos = r.movimientos.listar().filter((m) => m.fecha <= hoy);
        const cuentas = r.cuentas
          .listar()
          .sort((a, b) => Number(b.tipo === 'QUINCENA') - Number(a.tipo === 'QUINCENA'))
          .map((c) => ({
            id: c.id,
            nombre: c.nombre,
            tipo: c.tipo,
            enQuincena: esDeLaQuincena(c),
            saldo: saldoCuenta(c, movimientos),
          }));
        return {
          total: crearDinero(cuentas.reduce((total, c) => total + c.saldo, 0)),
          cuentas,
        };
      }),

    obtenerInicio: (): DatosInicio => {
      const { periodo, resumen } = quincena.obtenerResumenQuincena();
      const porConfirmar = sueldoConfirmable();
      const inicio = quincena.prepararInicio();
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
            enQuincena: esDeLaQuincena(c),
            saldo: saldoCuenta(c, movimientos),
          }));

        const pendientes = pendientesConNombre(r);
        const proximosPagos = pendientes
          .filter((p) => !p.regla.esSueldo && p.regla.tipoMovimiento !== 'INGRESO')
          .slice(0, 2)
          .map(({ id, nombre, fecha, monto }) => ({ id, nombre, fecha, monto }));

        const nombres = new Map(r.cuentas.listar().map((c) => [c.id, c.nombre]));
        const recientes = r.movimientos
          .listarRecientes(5)
          .map((m) => describirMovimiento(r, m, nombres));

        return {
          hoy,
          periodo,
          resumen,
          diasParaSueldo: diferenciaDias(hoy, periodo.proximoPago),
          sueldoConfigurado: r.reglas.listarActivas().some((regla) => regla.esSueldo),
          nombre: r.ajustes.obtener(CLAVE_NOMBRE),
          cupoTarjetas: cupoTarjetas(r),
          sueldoPorConfirmar: porConfirmar
            ? { fecha: porConfirmar.fecha, monto: porConfirmar.monto }
            : null,
          inicioPendiente: inicio?.pagoProgramado ?? null,
          cuentas,
          proximosPagos,
          recientes,
        };
      });
    },

    /** Todos los movimientos, para revisarlos y filtrarlos. */
    obtenerMovimientos: (): DatosMovimientos => {
      const { periodo } = quincena.obtenerResumenQuincena();
      return unidad.ejecutar((r) => {
        const hoy = reloj.hoy();
        const cuentas = r.cuentas.listar();
        const nombres = new Map(cuentas.map((c) => [c.id, c.nombre]));
        const movimientos = r.movimientos
          .listar()
          .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creadoEn.localeCompare(a.creadoEn))
          .map((m): MovimientoListado => ({
            ...describirMovimiento(r, m, nombres),
            nota: m.nota,
            creadoEn: m.creadoEn,
            cuentaIds: [m.cuentaId, m.cuentaDestinoId].filter((id): id is string => !!id),
          }));
        const ultimo = r.cortes
          .listar()
          .reduce<RegistroCorte | null>(
            (u, c) => (!u || c.fechaInicio > u.fechaInicio ? c : u),
            null,
          );
        // En el mismo trabajo: en el celular, una transacción dentro de otra cierra la app.
        const anterior = ultimo ? periodoDelCorte(r, ultimo) : null;
        return {
          hoy,
          movimientos,
          cuentas: cuentas.map((c) => ({ id: c.id, nombre: c.nombre })),
          periodos: {
            quincena: periodo,
            anterior,
            mes: { inicio: crearFecha(`${hoy.slice(0, 7)}-01`), fin: ultimoDiaDelMes(hoy) },
          },
        };
      });
    },

    obtenerQuincena: (): DatosQuincena => {
      const { periodo, resumen } = quincena.obtenerResumenQuincena();
      const confirmable = sueldoConfirmable() !== null;
      const ultimoSueldo = quincena.ultimoSueldoConfirmado();
      return unidad.ejecutar((r) => {
        // Si el sueldo se retrasó, la quincena llega hasta hoy.
        const finReal = sumarDias(periodo.fin, 1);
        const limite = finReal > periodo.proximoPago ? finReal : periodo.proximoPago;
        const bolsa = r.cuentas.obtenerBolsa().id;
        const pendientes = pendientesConNombre(r)
          .filter((p) => p.fecha < limite || (p.regla.esSueldo && p.fecha === limite))
          .map(({ id, nombre, fecha, monto, regla }) => ({
            id,
            nombre,
            fecha,
            monto,
            esSueldo: regla.esSueldo,
            pagada: false,
            cuentaId: regla.cuentaId ?? bolsa,
          }));
        const pagadas = r.ocurrencias
          .listarEnRango(periodo.inicio, sumarDias(limite, -1))
          .flatMap((o) => {
            const regla = o.estado === 'PAGADA' ? r.reglas.obtener(o.reglaId) : null;
            return regla && !regla.esSueldo
              ? [
                  {
                    id: o.id,
                    nombre: regla.nombre,
                    fecha: o.fecha,
                    monto: o.monto,
                    esSueldo: false,
                    pagada: true,
                    cuentaId: regla.cuentaId ?? bolsa,
                  },
                ]
              : [];
          });
        const calendario = [...pendientes, ...pagadas].sort((a, b) =>
          a.fecha.localeCompare(b.fecha),
        );
        return {
          hoy: reloj.hoy(),
          periodo,
          resumen,
          cortes: r.cortes
            .listar()
            .map((c) => ({ id: c.id, inicio: c.fechaInicio, fin: c.fechaFin })),
          calendario,
          cuentas: r.cuentas
            .listar()
            .sort((a, b) => Number(b.tipo === 'QUINCENA') - Number(a.tipo === 'QUINCENA'))
            .map(({ id, nombre }) => ({ id, nombre })),
          sueldoConfirmable: confirmable,
          ultimoSueldo,
        };
      });
    },
  };
}
