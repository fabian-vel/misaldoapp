/** @jest-environment node */
import { crearConsultas } from './consultas';
import { crearCasosCuentas } from './cuentas';
import { crearEntorno } from './entorno-prueba';
import { crearCasosMovimientos } from './movimientos';
import { crearCasosQuincena } from './quincena';

let entorno: ReturnType<typeof crearEntorno>;
let quincena: ReturnType<typeof crearCasosQuincena>;
let consultas: ReturnType<typeof crearConsultas>;
let movimientos: ReturnType<typeof crearCasosMovimientos>;

beforeEach(() => {
  entorno = crearEntorno('2026-11-14');
  quincena = crearCasosQuincena(entorno.dependencias);
  consultas = crearConsultas(entorno.dependencias);
  movimientos = crearCasosMovimientos(entorno.dependencias);
  quincena.configurarSueldo({
    medioPago: 'DEBITO',
    montoQuincena: 3000000,
    montoFinDeMes: 3200000,
  });
});
afterEach(() => entorno.cerrar());

const confirmar = (programada: string, real: string, monto = 3000000) => {
  entorno.irA(real);
  const preparacion = quincena.prepararConfirmacion();
  if (preparacion?.ocurrencia.fecha !== programada) throw new Error('quincena inesperada');
  quincena.confirmarSueldo({ ocurrenciaId: preparacion.ocurrencia.id, monto, fechaReal: real });
};

describe('prepararConfirmacion', () => {
  test('ofrece los 3 días anteriores y el programado', () => {
    entorno.irA('2026-11-15');
    expect(quincena.prepararConfirmacion()).toMatchObject({
      ocurrencia: { fecha: '2026-11-15', monto: 3000000 },
      fechasPosibles: ['2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15'],
    });
  });

  test('antes del pago solo ofrece los días adelantados hasta hoy', () => {
    expect(quincena.prepararConfirmacion()?.fechasPosibles).toEqual([
      '2026-11-12',
      '2026-11-13',
      '2026-11-14',
    ]);
    entorno.irA('2026-11-12');
    expect(quincena.prepararConfirmacion()?.fechasPosibles).toEqual(['2026-11-12']);
  });

  test('si faltan más de 3 días todavía no se puede confirmar', () => {
    entorno.irA('2026-11-11');
    expect(quincena.prepararConfirmacion()?.fechasPosibles).toEqual([]);
  });

  test('a 5 días tampoco', () => {
    entorno.irA('2026-11-10');
    expect(quincena.prepararConfirmacion()?.fechasPosibles).toEqual([]);
  });

  test('si el pago se retrasó ofrece todos los días hasta hoy', () => {
    entorno.irA('2026-11-18');
    expect(quincena.prepararConfirmacion()?.fechasPosibles).toEqual([
      '2026-11-12',
      '2026-11-13',
      '2026-11-14',
      '2026-11-15',
      '2026-11-16',
      '2026-11-17',
      '2026-11-18',
    ]);
  });

  test('sin sueldo configurado no hay nada que confirmar', () => {
    const otro = crearEntorno('2026-11-14');
    expect(crearCasosQuincena(otro.dependencias).prepararConfirmacion()).toBeNull();
    otro.cerrar();
  });
});

describe('previsualizarCorte', () => {
  test('el primer sueldo no tiene corte', () => {
    expect(quincena.previsualizarCorte('2026-11-15')).toBeNull();
  });

  test('muestra el corte según la fecha real elegida', () => {
    confirmar('2026-11-15', '2026-11-15');
    entorno.irA('2026-11-30');
    movimientos.registrarMovimiento({
      tipo: 'GASTO',
      monto: 100000,
      categoriaId: 'cat-gasto-mercado',
      fecha: '2026-11-29',
    });
    expect(quincena.previsualizarCorte('2026-11-30')?.sobrante).toBe(2900000);
    // Si llegó el 29, el gasto de ese día ya es de la quincena nueva.
    expect(quincena.previsualizarCorte('2026-11-29')?.sobrante).toBe(3000000);
  });
});

test('obtenerCuentas suma el total y pone la bolsa primero', () => {
  const cuentas = crearCasosCuentas(entorno.dependencias);
  cuentas.crearCuenta({ nombre: 'Nequi', tipo: 'BILLETERA', saldoInicial: 320000 });
  confirmar('2026-11-15', '2026-11-15');

  const { total, cuentas: lista } = consultas.obtenerCuentas();
  expect(lista.map((c) => [c.nombre, c.saldo])).toEqual([
    ['Quincena', 3000000],
    ['Efectivo', 0],
    ['Nequi', 320000],
  ]);
  expect(total).toBe(3320000);
});

describe('obtenerQuincena', () => {
  test('lista el sueldo pendiente en el calendario y permite confirmarlo', () => {
    entorno.irA('2026-11-15');
    const datos = consultas.obtenerQuincena();
    expect(datos.calendario.map((p) => [p.fecha, p.esSueldo])).toEqual([
      ['2026-11-15', true],
      ['2026-11-30', true],
    ]);
    expect(datos.sueldoConfirmable).toBe(true);
    expect(datos.ultimoSueldo).toBeNull();
  });

  test('tras confirmar muestra el corte anterior y el último sueldo', () => {
    confirmar('2026-11-15', '2026-11-15');
    confirmar('2026-11-30', '2026-11-29', 3200000);
    entorno.irA('2026-12-02');
    const datos = consultas.obtenerQuincena();
    expect(datos.periodo.inicio).toBe('2026-11-29');
    expect(datos.cortes).toEqual([
      expect.objectContaining({ inicio: '2026-11-15', fin: '2026-11-28' }),
    ]);
    expect(datos.ultimoSueldo?.fechaReal).toBe('2026-11-29');
    expect(datos.calendario.map((p) => p.fecha)).toEqual(['2026-12-15']);
    expect(datos.sueldoConfirmable).toBe(false);
  });
});

test('Inicio avisa cuando el sueldo ya se puede confirmar', () => {
  entorno.irA('2026-11-10');
  expect(consultas.obtenerInicio().sueldoPorConfirmar).toBeNull();
  entorno.irA('2026-11-14');
  expect(consultas.obtenerInicio().sueldoPorConfirmar).toEqual({
    fecha: '2026-11-15',
    monto: 3000000,
  });
});
