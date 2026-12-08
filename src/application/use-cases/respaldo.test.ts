/** @jest-environment node */
import { crearCasosCuentas } from './cuentas';
import { codigoDe, crearEntorno } from './entorno-prueba';
import { crearCasosMovimientos } from './movimientos';
import { crearCasosQuincena } from './quincena';
import { crearCasosRespaldo } from './respaldo';

const AHORA = '2026-12-04T12:00:00.000Z';

/** Un usuario con sueldo confirmado, corte, billetera, transferencia y gastos. */
function conDatos() {
  const entorno = crearEntorno('2026-11-14');
  const quincena = crearCasosQuincena(entorno.dependencias);
  const movimientos = crearCasosMovimientos(entorno.dependencias);
  quincena.configurarSueldo({
    medioPago: 'DEBITO',
    montoQuincena: 3000000,
    montoFinDeMes: 3200000,
  });
  const confirmar = (real: string) => {
    entorno.irA(real);
    const p = quincena.prepararConfirmacion();
    if (!p) throw new Error('sin quincena');
    quincena.confirmarSueldo({
      ocurrenciaId: p.ocurrencia.id,
      monto: p.ocurrencia.monto,
      fechaReal: real,
      novedades: [{ tipo: 'INGRESO', categoriaId: 'cat-ingreso-bono', monto: 50000, nota: 'x' }],
    });
  };
  confirmar('2026-11-15');
  movimientos.registrarMovimiento({
    tipo: 'GASTO',
    monto: 86400,
    categoriaId: 'cat-gasto-mercado',
    medioPago: 'DEBITO',
  });
  const nequi = crearCasosCuentas(entorno.dependencias).crearCuenta({
    nombre: 'Nequi',
    tipo: 'BILLETERA',
    saldoInicial: 20000,
  });
  movimientos.transferirEntreCuentas({
    monto: 100000,
    cuentaOrigenId: 'cuenta-quincena',
    cuentaDestinoId: nequi.id,
  });
  confirmar('2026-11-29');
  entorno.irA('2026-12-04');
  quincena.generarOcurrencias();
  return entorno;
}

const datosDe = (json: string) => JSON.parse(json).data;

test('exporta JSON versionado con todos los datos', () => {
  const entorno = conDatos();
  const backup = JSON.parse(entorno.dependencias.respaldo.exportar(AHORA));
  expect(backup).toMatchObject({ app: 'misaldo', version_esquema: 1, exportado_en: AHORA });
  expect(backup.data.cuentas).toHaveLength(3);
  expect(backup.data.categorias).toHaveLength(18);
  expect(backup.data.movimientos).toHaveLength(6);
  expect(backup.data.reglas).toHaveLength(2);
  expect(backup.data.cortes).toHaveLength(1);
  entorno.cerrar();
});

test('se restaura igual en una instalación limpia y borra lo que había', () => {
  const origen = conDatos();
  const json = origen.dependencias.respaldo.exportar(AHORA);

  const limpio = crearEntorno('2026-12-04');
  crearCasosMovimientos(limpio.dependencias).registrarMovimiento({
    tipo: 'GASTO',
    monto: 999,
    categoriaId: 'cat-gasto-ocio',
  });

  const resumen = crearCasosRespaldo(limpio.dependencias).importarBackup(json);

  expect(resumen).toEqual({ cuentas: 3, movimientos: 6, reglas: 2, deudas: 0 });
  expect(datosDe(limpio.dependencias.respaldo.exportar(AHORA))).toEqual(datosDe(json));
  const quincena = crearCasosQuincena(limpio.dependencias);
  const original = crearCasosQuincena(origen.dependencias);
  expect(quincena.obtenerResumenQuincena()).toEqual(original.obtenerResumenQuincena());
  expect(quincena.ultimoSueldoConfirmado()).toEqual(original.ultimoSueldoConfirmado());
  origen.cerrar();
  limpio.cerrar();
});

test('el nombre del archivo lleva la fecha de hoy', () => {
  const entorno = crearEntorno('2026-12-04');
  expect(crearCasosRespaldo(entorno.dependencias).exportarBackup().nombreArchivo).toBe(
    'misaldo-backup-2026-12-04.json',
  );
  entorno.cerrar();
});

describe('rechaza backups inválidos sin tocar los datos', () => {
  let origen: ReturnType<typeof crearEntorno>;
  let destino: ReturnType<typeof crearEntorno>;
  let valido: ReturnType<typeof JSON.parse>;

  beforeAll(() => {
    origen = conDatos();
    valido = JSON.parse(origen.dependencias.respaldo.exportar(AHORA));
  });
  afterAll(() => origen.cerrar());
  beforeEach(() => {
    destino = crearEntorno('2026-12-04');
    crearCasosMovimientos(destino.dependencias).registrarMovimiento({
      tipo: 'GASTO',
      monto: 999,
      categoriaId: 'cat-gasto-ocio',
    });
  });
  afterEach(() => destino.cerrar());

  const conCambio = (cambiar: (copia: typeof valido) => void) => {
    const copia = structuredClone(valido);
    cambiar(copia);
    return JSON.stringify(copia);
  };

  test.each<[string, () => string, string]>([
    ['texto que no es JSON', () => 'hola', 'no es un backup válido'],
    ['backup de otra app', () => conCambio((c) => (c.app = 'otra')), 'no es un backup de MiSaldo+'],
    ['versión más nueva', () => conCambio((c) => (c.version_esquema = 2)), 'versión más nueva'],
    ['monto cero', () => conCambio((c) => (c.data.movimientos[0].monto = 0)), 'dañado'],
    ['monto decimal', () => conCambio((c) => (c.data.movimientos[0].monto = 1.5)), 'dañado'],
    [
      'fecha inválida',
      () => conCambio((c) => (c.data.movimientos[0].fecha = '2026-02-30')),
      'dañado',
    ],
    ['tipo desconocido', () => conCambio((c) => (c.data.movimientos[0].tipo = 'REGALO')), 'dañado'],
    ['falta una tabla', () => conCambio((c) => delete c.data.cuentas), 'dañado'],
    [
      'referencia rota',
      () => conCambio((c) => (c.data.movimientos[0].cuentaId = 'no-existe')),
      'referencias rotas',
    ],
    [
      'sin bolsa Quincena',
      () =>
        conCambio((c) => {
          c.data.cuentas = c.data.cuentas.filter((x: { tipo: string }) => x.tipo !== 'QUINCENA');
          c.data.movimientos = [];
          c.data.reglas = [];
          c.data.ocurrencias = [];
        }),
      'inconsistentes',
    ],
    [
      'regla con días dañados',
      () => conCambio((c) => (c.data.reglas[0].diasMes = 'nada')),
      'inconsistentes',
    ],
  ])('%s', (_, crear, mensaje) => {
    const respaldo = crearCasosRespaldo(destino.dependencias);
    let error: unknown;
    try {
      respaldo.importarBackup(crear());
    } catch (e) {
      error = e;
    }
    expect(
      codigoDe(() => {
        throw error;
      }),
    ).toBe('RESPALDO_INVALIDO');
    expect(String((error as Error).message)).toContain(mensaje);
    const movimientos = destino.repos.movimientos.listar();
    expect(movimientos).toHaveLength(1);
    expect(movimientos[0].monto).toBe(999);
  });
});

test('borrar todo deja la app como recién instalada y se puede volver a empezar', () => {
  const entorno = conDatos();
  const quincena = crearCasosQuincena(entorno.dependencias);
  crearCasosRespaldo(entorno.dependencias).borrarTodo();

  const data = datosDe(entorno.dependencias.respaldo.exportar(AHORA));
  expect(data.cuentas.map((c: { id: string }) => c.id).sort()).toEqual([
    'cuenta-efectivo',
    'cuenta-quincena',
  ]);
  expect(data.categorias.length).toBeGreaterThan(0);
  for (const tabla of ['movimientos', 'reglas', 'ocurrencias', 'deudas', 'cortes', 'ajustes']) {
    expect(data[tabla]).toEqual([]);
  }
  expect(quincena.obtenerConfiguracionSueldo().montoQuincena).toBeNull();

  quincena.configurarSueldo({
    medioPago: 'DEBITO',
    montoQuincena: 1000000,
    montoFinDeMes: 1000000,
  });
  expect(entorno.repos.ocurrencias.listarPendientes().length).toBeGreaterThan(0);
});
