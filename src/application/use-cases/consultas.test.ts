/** @jest-environment node */
import { crearMonto } from '../../domain/value-objects/dinero';
import { crearFecha } from '../../domain/value-objects/fecha';
import { crearConsultas, filtrarMovimientos } from './consultas';
import { crearCasosCuentas } from './cuentas';
import { crearEntorno } from './entorno-prueba';
import { crearCasosMovimientos } from './movimientos';
import { crearCasosQuincena } from './quincena';

let entorno: ReturnType<typeof crearEntorno>;
let consultas: ReturnType<typeof crearConsultas>;
let movimientos: ReturnType<typeof crearCasosMovimientos>;

beforeEach(() => {
  entorno = crearEntorno('2026-11-22');
  consultas = crearConsultas(entorno.dependencias);
  movimientos = crearCasosMovimientos(entorno.dependencias);
});
afterEach(() => entorno.cerrar());

describe('obtenerOpcionesRegistro', () => {
  test('pone la bolsa primero y lista las categorías por tipo', () => {
    const opciones = consultas.obtenerOpcionesRegistro();
    expect(opciones.hoy).toBe('2026-11-22');
    expect(opciones.cuentas.map((c) => c.nombre)).toEqual(['Quincena', 'Efectivo']);
    expect(opciones.categorias.GASTO).toHaveLength(8);
    expect(opciones.masUsada.GASTO).toBe('cat-gasto-mercado');
    expect(opciones.categorias.INGRESO.map((c) => c.nombre)).not.toContain('Sueldo');
  });

  test('elige la categoría más usada e ignora el sueldo confirmado', () => {
    const gastar = (categoriaId: string) =>
      movimientos.registrarMovimiento({ tipo: 'GASTO', monto: 1000, categoriaId });
    gastar('cat-gasto-comida');
    gastar('cat-gasto-comida');
    gastar('cat-gasto-transporte');
    const quincena = crearCasosQuincena(entorno.dependencias);
    entorno.irA('2026-11-14');
    quincena.configurarSueldo({ medioPago: 'DEBITO', montoQuincena: 1000, montoFinDeMes: 1000 });
    entorno.irA('2026-11-15');
    const pendiente = entorno.repos.ocurrencias.listarPendientes()[0];
    quincena.confirmarSueldo({ ocurrenciaId: pendiente.id, monto: 1000, fechaReal: '2026-11-15' });
    movimientos.registrarMovimiento({
      tipo: 'INGRESO',
      monto: 500,
      categoriaId: 'cat-ingreso-bono',
    });

    const { masUsada } = consultas.obtenerOpcionesRegistro();
    expect(masUsada.GASTO).toBe('cat-gasto-comida');
    expect(masUsada.INGRESO).toBe('cat-ingreso-bono');
  });
});

describe('obtenerInicio', () => {
  test('sin datos muestra la quincena programada y nada pendiente', () => {
    const inicio = consultas.obtenerInicio();
    expect(inicio).toMatchObject({
      hoy: '2026-11-22',
      diasParaSueldo: 8,
      sueldoConfigurado: false,
      cuentas: [{ nombre: 'Efectivo', saldo: 0 }],
      proximosPagos: [],
      recientes: [],
    });
    expect(inicio.resumen.disponible).toBe(0);
  });

  test('refleja movimientos, cuentas y transferencias', () => {
    const cuentas = crearCasosCuentas(entorno.dependencias);
    const nequi = cuentas.crearCuenta({ nombre: 'Nequi', tipo: 'BILLETERA', saldoInicial: 20000 });
    movimientos.registrarMovimiento({
      tipo: 'INGRESO',
      monto: 500000,
      categoriaId: 'cat-ingreso-bono',
      fecha: '2026-11-20',
    });
    movimientos.registrarMovimiento({
      tipo: 'GASTO',
      monto: 86400,
      categoriaId: 'cat-gasto-mercado',
    });
    movimientos.transferirEntreCuentas({
      monto: 100000,
      cuentaOrigenId: 'cuenta-quincena',
      cuentaDestinoId: nequi.id,
    });

    const inicio = consultas.obtenerInicio();
    expect(inicio.resumen.disponible).toBe(313600);
    expect(inicio.cuentas.find((c) => c.id === nequi.id)?.saldo).toBe(120000);
    expect(inicio.recientes.map((m) => [m.titulo, m.cuenta, m.icono])).toEqual([
      ['A Nequi', 'Quincena', 'arrow-left-right'],
      ['Mercado', 'Quincena', 'shopping-cart'],
      ['Bono', 'Quincena', 'gift'],
    ]);
  });

  test('muestra próximos pagos sin incluir el sueldo', () => {
    crearCasosQuincena(entorno.dependencias).configurarSueldo({
      medioPago: 'DEBITO',
      montoQuincena: 1000,
      montoFinDeMes: 1000,
    });
    entorno.repos.reglas.guardar({
      id: 'netflix',
      nombre: 'Netflix',
      tipoMovimiento: 'GASTO',
      monto: crearMonto(38900),
      cuentaId: 'cuenta-quincena',
      categoriaId: 'cat-gasto-servicios',
      deudaId: null,
      fechas: { frecuencia: 'MENSUAL', dia: 25, fechaInicio: crearFecha('2026-11-01') },
      esSueldo: false,
      recordatorioActivo: true,
      recordatorioDiasAntes: 1,
      recordatorioHora: '08:00',
      activa: true,
      creadoEn: 'x',
      actualizadoEn: 'x',
    });
    crearCasosQuincena(entorno.dependencias).generarOcurrencias();

    const inicio = consultas.obtenerInicio();
    expect(inicio.sueldoConfigurado).toBe(true);
    expect(inicio.proximosPagos.map((p) => [p.nombre, p.fecha])).toEqual([
      ['Netflix', '2026-11-25'],
      ['Netflix', '2026-12-25'],
    ]);
  });
});

describe('obtenerGastosDelMes', () => {
  test('agrupa los gastos del mes actual con nombre e ícono', () => {
    movimientos.registrarMovimiento({
      tipo: 'GASTO',
      monto: 1000,
      categoriaId: 'cat-gasto-comida',
    });
    movimientos.registrarMovimiento({
      tipo: 'GASTO',
      monto: 5000,
      categoriaId: 'cat-gasto-mercado',
    });
    movimientos.registrarMovimiento({
      tipo: 'GASTO',
      monto: 2000,
      categoriaId: 'cat-gasto-comida',
    });

    const gastos = consultas.obtenerGastosDelMes();
    expect(gastos).toMatchObject({
      desde: '2026-11-01',
      hasta: '2026-11-30',
      total: 8000,
      anterior: '2026-10-31',
      siguiente: null,
    });
    expect(gastos.categorias.map((c) => [c.nombre, c.total])).toEqual([
      ['Mercado', 5000],
      ['Comida', 3000],
    ]);
  });

  test('un mes anterior sin gastos queda vacío y deja volver al actual', () => {
    const gastos = consultas.obtenerGastosDelMes(crearFecha('2026-10-31'));
    expect(gastos).toMatchObject({ desde: '2026-10-01', total: 0, siguiente: '2026-11-01' });
    expect(gastos.categorias).toEqual([]);
  });
});

describe('obtenerMovimientos', () => {
  test('lista todos, del más nuevo al más viejo, y filtra por tipo, cuenta y periodo', () => {
    movimientos.registrarMovimiento({
      tipo: 'GASTO',
      monto: 30000,
      categoriaId: 'cat-gasto-comida',
      cuentaId: 'cuenta-efectivo',
      fecha: '2026-11-20',
    });
    movimientos.registrarMovimiento({
      tipo: 'INGRESO',
      monto: 50000,
      categoriaId: 'cat-ingreso-bono',
      fecha: '2026-11-21',
    });
    movimientos.transferirEntreCuentas({
      monto: 10000,
      cuentaOrigenId: 'cuenta-quincena',
      cuentaDestinoId: 'cuenta-efectivo',
    });

    const datos = consultas.obtenerMovimientos();
    expect(datos.movimientos.map((m) => [m.fecha, m.titulo])).toEqual([
      ['2026-11-22', 'A Efectivo'],
      ['2026-11-21', 'Bono'],
      ['2026-11-20', 'Comida'],
    ]);
    expect(datos.periodos.mes).toEqual({ desde: '2026-11-01', hasta: '2026-11-30' });
    expect(datos.periodos.anterior).toBeNull();

    const todos = { periodo: 'TODO', tipo: 'TODOS', cuentaId: null } as const;
    expect(filtrarMovimientos(datos, todos)).toMatchObject({ total: null });
    expect(filtrarMovimientos(datos, { ...todos, tipo: 'GASTO' }).total).toBe(30000);
    expect(
      filtrarMovimientos(datos, { ...todos, cuentaId: 'cuenta-efectivo' }).movimientos.map(
        (m) => m.titulo,
      ),
    ).toEqual(['A Efectivo', 'Comida']);
    expect(filtrarMovimientos(datos, { ...todos, periodo: 'MES' }).movimientos).toHaveLength(3);
    expect(filtrarMovimientos(datos, { ...todos, periodo: 'ANTERIOR' }).movimientos).toEqual([]);
  });
});
