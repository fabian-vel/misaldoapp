/** @jest-environment node */
import { crearMonto } from '../../domain/value-objects/dinero';
import { crearFecha } from '../../domain/value-objects/fecha';
import { crearConsultas, filtrarMovimientos } from './consultas';
import { crearCasosCuentas } from './cuentas';
import { codigoDe, crearEntorno } from './entorno-prueba';
import { crearCasosMovimientos } from './movimientos';
import { crearCasosQuincena } from './quincena';

const MERCADO = 'cat-gasto-mercado';
const BONO = 'cat-ingreso-bono';
const HORAS = 'cat-ingreso-horas-extra';
const LIBRANZA = 'cat-descuento-libranza';

let entorno: ReturnType<typeof crearEntorno>;
let quincena: ReturnType<typeof crearCasosQuincena>;
let movimientos: ReturnType<typeof crearCasosMovimientos>;

const pendiente = (fecha: string) => {
  const ocurrencia = entorno.repos.ocurrencias.listarPendientes().find((o) => o.fecha === fecha);
  if (!ocurrencia) throw new Error(`Sin pendiente el ${fecha}`);
  return ocurrencia;
};
const fechasPendientes = () => entorno.repos.ocurrencias.listarPendientes().map((o) => o.fecha);

const confirmar = (programada: string, real = programada, monto = 3000000) => {
  entorno.irA(real);
  return quincena.confirmarSueldo({
    ocurrenciaId: pendiente(programada).id,
    monto,
    fechaReal: real,
  });
};
const gastar = (monto: number, fecha?: string) => {
  // Solo se registra dentro de la quincena abierta: el reloj avanza hasta el día del gasto.
  if (fecha) entorno.irA(fecha);
  return movimientos.registrarMovimiento({ tipo: 'GASTO', monto, categoriaId: MERCADO, fecha });
};
const disponible = () => quincena.obtenerResumenQuincena().resumen.disponible;

beforeEach(() => {
  entorno = crearEntorno('2026-11-14');
  quincena = crearCasosQuincena(entorno.dependencias);
  movimientos = crearCasosMovimientos(entorno.dependencias);
  quincena.configurarSueldo({
    medioPago: 'DEBITO',
    montoQuincena: 3000000,
    montoFinDeMes: 3200000,
  });
});
afterEach(() => entorno.cerrar());

describe('configurarSueldo y generarOcurrencias', () => {
  test('crea las quincenas pendientes del 15 y fin de mes con su monto', () => {
    expect(fechasPendientes()).toEqual(['2026-11-15', '2026-11-30', '2026-12-15', '2026-12-31']);
    expect(pendiente('2026-11-15').monto).toBe(3000000);
    expect(pendiente('2026-11-30').monto).toBe(3200000);
    expect(entorno.repos.reglas.listarActivas().every((r) => r.esSueldo)).toBe(true);
  });

  test('no crea movimientos: el sueldo siempre se confirma', () => {
    entorno.irA('2026-12-20');
    quincena.generarOcurrencias();
    expect(entorno.repos.movimientos.listar()).toHaveLength(0);
  });

  test('generar varias veces no duplica', () => {
    quincena.generarOcurrencias();
    quincena.generarOcurrencias();
    expect(fechasPendientes()).toHaveLength(4);
  });

  test('si la app no se abrió en meses no pierde ninguna quincena', () => {
    entorno.irA('2027-03-01');
    quincena.generarOcurrencias();
    expect(fechasPendientes()).toEqual([
      '2026-11-15',
      '2026-11-30',
      '2026-12-15',
      '2026-12-31',
      '2027-01-15',
      '2027-01-31',
      '2027-02-15',
      '2027-02-28',
      '2027-03-15',
      '2027-03-31',
      '2027-04-15',
      '2027-04-30',
    ]);
  });

  test('el nombre opcional renombra la bolsa; vacío la deja igual', () => {
    const base = {
      medioPago: 'BILLETERA' as const,
      montoQuincena: 3000000,
      montoFinDeMes: 3200000,
    };
    quincena.configurarSueldo({ ...base, nombreBolsa: '  Nequi ' });
    expect(entorno.repos.cuentas.obtenerBolsa().nombre).toBe('Nequi');
    expect(quincena.obtenerConfiguracionSueldo()).toMatchObject({
      medioPago: 'BILLETERA',
      nombreBolsa: 'Nequi',
    });
    quincena.configurarSueldo({ ...base, nombreBolsa: '' });
    expect(entorno.repos.cuentas.obtenerBolsa().nombre).toBe('Nequi');
  });

  test('reconfigurar cambia solo las futuras y no crea reglas nuevas', () => {
    confirmar('2026-11-15');
    entorno.irA('2026-11-20');
    quincena.configurarSueldo({
      medioPago: 'DEBITO',
      montoQuincena: 3500000,
      montoFinDeMes: 3600000,
    });

    expect(entorno.repos.reglas.listarActivas()).toHaveLength(2);
    expect(pendiente('2026-11-30').monto).toBe(3600000);
    expect(pendiente('2026-12-15').monto).toBe(3500000);
    const confirmada = entorno.repos.ocurrencias
      .listarEnRango(crearFecha('2026-11-15'), crearFecha('2026-11-15'))
      .at(0);
    expect(confirmada?.monto).toBe(3000000);
  });

  test.each([
    [0, 1000],
    [1000, -1],
    [1.5, 1000],
  ])('rechaza montos %d y %d sin guardar nada a medias', (montoQuincena, montoFinDeMes) => {
    const otro = crearEntorno('2026-11-14');
    const casos = crearCasosQuincena(otro.dependencias);
    expect(
      codigoDe(() => casos.configurarSueldo({ medioPago: 'DEBITO', montoQuincena, montoFinDeMes })),
    ).toBe('MONTO_INVALIDO');
    expect(otro.repos.reglas.listarActivas()).toHaveLength(0);
    otro.cerrar();
  });
});

describe('confirmarSueldo', () => {
  test('registra el ingreso con la fecha real y marca la ocurrencia', () => {
    const { periodo, corte } = confirmar('2026-11-15', '2026-11-15', 2950000);
    expect(periodo).toMatchObject({ inicio: '2026-11-15', fin: '2026-11-29' });
    expect(corte).toBeNull();
    const [ingreso] = entorno.repos.movimientos.listar();
    expect(ingreso).toMatchObject({
      tipo: 'INGRESO',
      monto: 2950000,
      fecha: '2026-11-15',
      cuentaId: 'cuenta-quincena',
      categoriaId: 'cat-ingreso-sueldo',
    });
    expect(entorno.repos.ocurrencias.obtener(ingreso.ocurrenciaId ?? '')).toMatchObject({
      estado: 'PAGADA',
      monto: 2950000,
      movimientoId: ingreso.id,
    });
  });

  test('acepta el pago un día antes y deja corta la quincena anterior', () => {
    confirmar('2026-11-15');
    gastar(100000, '2026-11-20');
    const { periodo, corte } = confirmar('2026-11-30', '2026-11-29', 3200000);

    expect(periodo.inicio).toBe('2026-11-29');
    expect(corte?.sobrante).toBe(2900000);
    expect(entorno.repos.cortes.ultimo()).toMatchObject({
      fechaInicio: '2026-11-15',
      fechaFin: '2026-11-28',
      pagoProgramado: '2026-11-15',
    });
    const { resumen } = quincena.obtenerResumenQuincena();
    expect(resumen.saldoAnterior).toBe(2900000);
    expect(resumen.disponible).toBe(6100000);
  });

  test('registra novedades junto con el sueldo', () => {
    entorno.irA('2026-11-15');
    quincena.confirmarSueldo({
      ocurrenciaId: pendiente('2026-11-15').id,
      monto: 3000000,
      fechaReal: '2026-11-15',
      novedades: [
        { tipo: 'INGRESO', categoriaId: HORAS, monto: 180000 },
        { tipo: 'INGRESO', categoriaId: BONO, monto: 250000, nota: 'Navidad' },
        { tipo: 'DESCUENTO', categoriaId: LIBRANZA, monto: 100000 },
      ],
    });
    const { resumen } = quincena.obtenerResumenQuincena();
    expect(resumen.ingresos).toBe(3430000);
    expect(resumen.descuentos).toBe(100000);
    expect(resumen.disponible).toBe(3330000);
  });

  test('otro valor con motivo cambia solo esa quincena, no el sueldo configurado', () => {
    entorno.irA('2026-11-15');
    quincena.confirmarSueldo({
      ocurrenciaId: pendiente('2026-11-15').id,
      monto: 2800000,
      fechaReal: '2026-11-15',
      nota: '  Me descontaron un día  ',
    });
    const [ingreso] = entorno.repos.movimientos.listar();
    expect(ingreso).toMatchObject({ monto: 2800000, nota: 'Me descontaron un día' });
    expect(pendiente('2026-11-30').monto).toBe(3200000);
    expect(quincena.obtenerConfiguracionSueldo().montoQuincena).toBe(3000000);
  });

  test('si una novedad es inválida no guarda nada', () => {
    entorno.irA('2026-11-15');
    const ocurrencia = pendiente('2026-11-15');
    expect(
      codigoDe(() =>
        quincena.confirmarSueldo({
          ocurrenciaId: ocurrencia.id,
          monto: 3000000,
          fechaReal: '2026-11-15',
          novedades: [
            { tipo: 'INGRESO', categoriaId: BONO, monto: 1000 },
            { tipo: 'DESCUENTO', categoriaId: BONO, monto: 1000 },
          ],
        }),
      ),
    ).toBe('CATEGORIA_INVALIDA');
    expect(entorno.repos.movimientos.listar()).toHaveLength(0);
    expect(entorno.repos.ocurrencias.obtener(ocurrencia.id)?.estado).toBe('PENDIENTE');
  });

  test('si falla al cerrar el corte revierte el sueldo', () => {
    confirmar('2026-11-15');
    const ocurrencia = pendiente('2026-11-30');
    entorno.repos.cortes.guardar({
      id: 'choque',
      fechaInicio: crearFecha('2026-11-15'),
      fechaFin: crearFecha('2026-11-20'),
      pagoProgramado: crearFecha('2026-11-15'),
      cerradoEn: 'x',
    });
    entorno.irA('2026-11-30');
    expect(() =>
      quincena.confirmarSueldo({
        ocurrenciaId: ocurrencia.id,
        monto: 3200000,
        fechaReal: '2026-11-30',
      }),
    ).toThrow(/UNIQUE/);
    expect(entorno.repos.movimientos.listar()).toHaveLength(1);
    expect(entorno.repos.ocurrencias.obtener(ocurrencia.id)?.estado).toBe('PENDIENTE');
  });

  test.each([
    ['cuatro días antes', '2026-11-11', '2026-11-11'],
    ['fecha futura', '2026-11-14', '2026-11-15'],
  ])('rechaza %s', (_, hoy, fechaReal) => {
    entorno.irA(hoy);
    expect(
      codigoDe(() =>
        quincena.confirmarSueldo({
          ocurrenciaId: pendiente('2026-11-15').id,
          monto: 3000000,
          fechaReal,
        }),
      ),
    ).toBe('PERIODO_INVALIDO');
  });

  test('no se puede confirmar dos veces', () => {
    const ocurrencia = pendiente('2026-11-15');
    confirmar('2026-11-15');
    expect(
      codigoDe(() =>
        quincena.confirmarSueldo({
          ocurrenciaId: ocurrencia.id,
          monto: 3000000,
          fechaReal: '2026-11-15',
        }),
      ),
    ).toBe('OCURRENCIA_INVALIDA');
    expect(entorno.repos.movimientos.listar()).toHaveLength(1);
  });

  test('exige confirmar antes la quincena anterior', () => {
    entorno.irA('2026-11-30');
    expect(
      codigoDe(() =>
        quincena.confirmarSueldo({
          ocurrenciaId: pendiente('2026-11-30').id,
          monto: 3200000,
          fechaReal: '2026-11-30',
        }),
      ),
    ).toBe('OCURRENCIA_INVALIDA');
  });

  test('rechaza una ocurrencia inexistente o que no es sueldo', () => {
    entorno.irA('2026-11-25');
    expect(
      codigoDe(() =>
        quincena.confirmarSueldo({ ocurrenciaId: 'x', monto: 1000, fechaReal: '2026-11-25' }),
      ),
    ).toBe('OCURRENCIA_NO_ENCONTRADA');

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
    quincena.generarOcurrencias();
    expect(
      codigoDe(() =>
        quincena.confirmarSueldo({
          ocurrenciaId: pendiente('2026-11-25').id,
          monto: 1000,
          fechaReal: '2026-11-25',
        }),
      ),
    ).toBe('OCURRENCIA_INVALIDA');
  });
});

describe('corte y sobrante', () => {
  test('el sobrante pasa a la siguiente quincena', () => {
    confirmar('2026-11-15');
    gastar(1000000, '2026-11-20');
    const { corte } = confirmar('2026-11-30', '2026-11-30', 3200000);
    expect(corte?.sobrante).toBe(2000000);
    expect(quincena.obtenerResumenQuincena().resumen).toMatchObject({
      saldoAnterior: 2000000,
      disponible: 5200000,
    });
  });

  test('un sobrante negativo también pasa', () => {
    confirmar('2026-11-15', '2026-11-15', 100000);
    gastar(130000, '2026-11-20');
    const { corte } = confirmar('2026-11-30', '2026-11-30', 500000);
    expect(corte?.sobrante).toBe(-30000);
    expect(disponible()).toBe(470000);
  });

  test('pasar sobrante a una billetera lo descuenta del corte', () => {
    const cuentas = crearCasosCuentas(entorno.dependencias);
    confirmar('2026-11-15');
    const nequi = cuentas.crearCuenta({ nombre: 'Nequi', tipo: 'BILLETERA' });
    entorno.irA('2026-11-28');
    movimientos.transferirEntreCuentas({
      monto: 3000000,
      cuentaOrigenId: 'cuenta-quincena',
      cuentaDestinoId: nequi.id,
    });
    expect(disponible()).toBe(0);
    const { corte } = confirmar('2026-11-30', '2026-11-30', 3200000);
    expect(corte).toMatchObject({ transferidoSalida: 3000000, sobrante: 0 });
  });

  test('obtenerCorte recalcula si se corrige un movimiento antiguo', () => {
    confirmar('2026-11-15');
    const gasto = gastar(1000000, '2026-11-20');
    confirmar('2026-11-30', '2026-11-30', 3200000);
    const registro = entorno.repos.cortes.ultimo();
    if (!registro) throw new Error('sin corte');

    movimientos.editarMovimiento(gasto.id, { monto: 1500000 });

    expect(quincena.obtenerCorte(registro.id)?.corte.sobrante).toBe(1500000);
    expect(quincena.obtenerResumenQuincena().resumen.saldoAnterior).toBe(1500000);
    expect(quincena.obtenerCorte('x')).toBeNull();
  });
});

describe('gastos del mismo día en que llega el sueldo', () => {
  const gastarA = (monto: number, fecha: string, hora: string) => {
    entorno.irA(fecha, hora);
    return movimientos.registrarMovimiento({ tipo: 'GASTO', monto, categoriaId: MERCADO });
  };
  const confirmarA = (hora: string, hoy: string, fechaReal = hoy) => {
    entorno.irA(hoy, hora);
    return quincena.confirmarSueldo({
      ocurrenciaId: pendiente('2026-11-30').id,
      monto: 3200000,
      fechaReal,
    });
  };
  beforeEach(() => confirmar('2026-11-15', '2026-11-15', 2928));

  test('lo registrado antes de confirmar sale del corte; lo de después, de la nueva', () => {
    gastarA(2000, '2026-12-02', '15:55');
    entorno.irA('2026-12-02', '16:00');
    expect(quincena.previsualizarCorte('2026-12-02')).toMatchObject({
      gastos: 2000,
      sobrante: 928,
    });

    const { corte } = confirmarA('16:00', '2026-12-02');
    expect(corte).toMatchObject({ gastos: 2000, sobrante: 928 });
    gastarA(5000, '2026-12-02', '17:00');

    expect(quincena.obtenerResumenQuincena().resumen).toMatchObject({
      saldoAnterior: 928,
      ingresos: 3200000,
      gastos: 5000,
      disponible: 3195928,
    });
    const registro = entorno.repos.cortes.ultimo();
    expect(quincena.obtenerCorte(registro?.id ?? '')?.corte).toEqual(corte);

    const datos = crearConsultas(entorno.dependencias).obtenerMovimientos();
    const total = (periodo: 'QUINCENA' | 'ANTERIOR') =>
      filtrarMovimientos(datos, { periodo, tipo: 'GASTO', cuentaId: null }).total;
    expect(total('ANTERIOR')).toBe(2000);
    expect(total('QUINCENA')).toBe(5000);
  });

  test('la siguiente quincena conserva la división al cerrarse', () => {
    gastarA(2000, '2026-11-30', '15:55');
    confirmarA('16:00', '2026-11-30');
    gastarA(5000, '2026-11-30', '17:00');
    const { corte } = confirmar('2026-12-15');
    expect(corte).toMatchObject({ saldoAnterior: 928, gastos: 5000, sobrante: 3195928 });
  });

  test('de noche en Colombia sigue siendo el mismo día aunque en UTC sea el siguiente', () => {
    gastarA(2000, '2026-11-30', '15:55');
    const { reloj } = entorno.dependencias;
    const noche = crearCasosQuincena({
      ...entorno.dependencias,
      reloj: { hoy: reloj.hoy, ahora: () => '2026-12-01T04:59:00.000Z' },
    });
    expect(noche.previsualizarCorte('2026-11-30')?.sobrante).toBe(928);
  });

  test('si se confirma días después, el día de llegada es completo de la nueva', () => {
    gastarA(2000, '2026-11-30', '15:55');
    const { corte } = confirmarA('16:00', '2026-12-02', '2026-11-30');
    expect(corte).toMatchObject({ gastos: 0, sobrante: 2928 });
    expect(disponible()).toBe(3200928);
  });

  test('no deja repartir lo que ya se gastó hoy', () => {
    const nequi = crearCasosCuentas(entorno.dependencias).crearCuenta({
      nombre: 'Nequi',
      tipo: 'BILLETERA',
    });
    gastarA(2000, '2026-11-30', '15:55');
    entorno.irA('2026-11-30', '16:00');
    const repartir = (monto: number) =>
      quincena.confirmarSueldo({
        ocurrenciaId: pendiente('2026-11-30').id,
        monto: 3200000,
        fechaReal: '2026-11-30',
        reparto: [{ tipo: 'TRANSFERENCIA', cuentaDestinoId: nequi.id, monto }],
      });
    expect(codigoDe(() => repartir(929))).toBe('DISPONIBLE_INSUFICIENTE');
    expect(repartir(928).corte?.sobrante).toBe(0);
  });

  test('deshacer devuelve el gasto a la quincena reabierta', () => {
    gastarA(2000, '2026-11-30', '15:55');
    confirmarA('16:00', '2026-11-30');
    quincena.deshacerConfirmacionSueldo(quincena.ultimoSueldoConfirmado()?.ocurrenciaId ?? '');
    expect(quincena.obtenerResumenQuincena().resumen).toMatchObject({
      gastos: 2000,
      disponible: 928,
    });
  });
});

describe('cuentas de la quincena', () => {
  const EFECTIVO = 'cuenta-efectivo';
  beforeEach(() => confirmar('2026-11-15'));
  const mover = (monto: number, origen: string, destino: string) =>
    movimientos.transferirEntreCuentas({
      monto,
      cuentaOrigenId: origen,
      cuentaDestinoId: destino,
    });

  test('un retiro al efectivo no cambia el disponible y el gasto en efectivo sí cuenta', () => {
    mover(400000, 'cuenta-quincena', EFECTIVO);
    expect(disponible()).toBe(3000000);
    movimientos.registrarMovimiento({
      tipo: 'GASTO',
      monto: 50000,
      categoriaId: MERCADO,
      cuentaId: EFECTIVO,
    });
    expect(quincena.obtenerResumenQuincena().resumen).toMatchObject({
      disponible: 2950000,
      gastos: 50000,
      transferidoSalida: 0,
    });
  });

  test('guardar en una cuenta fuera de la quincena baja el disponible y traerla lo sube', () => {
    const guardado = crearCasosCuentas(entorno.dependencias).crearCuenta({
      nombre: 'Efectivo guardado',
      tipo: 'EFECTIVO',
    });
    mover(400000, 'cuenta-quincena', EFECTIVO);
    mover(100000, EFECTIVO, guardado.id);
    expect(disponible()).toBe(2900000);
    mover(30000, guardado.id, 'cuenta-quincena');
    expect(quincena.obtenerResumenQuincena().resumen).toMatchObject({
      disponible: 2930000,
      transferidoSalida: 100000,
      transferidoEntrada: 30000,
    });
  });

  test('el sobrante del corte incluye el efectivo', () => {
    mover(400000, 'cuenta-quincena', EFECTIVO);
    const { corte } = confirmar('2026-11-30');
    expect(corte?.sobrante).toBe(3000000);
  });

  test('un retiro no saca más de lo que hay en la cuenta de origen', () => {
    expect(codigoDe(() => mover(1, EFECTIVO, 'cuenta-quincena'))).toBe('DISPONIBLE_INSUFICIENTE');
    expect(codigoDe(() => mover(3000001, 'cuenta-quincena', EFECTIVO))).toBe(
      'DISPONIBLE_INSUFICIENTE',
    );
  });

  test('una cuenta nueva marcada como de la quincena suma al disponible', () => {
    crearCasosCuentas(entorno.dependencias).crearCuenta({
      nombre: 'Nequi diario',
      tipo: 'BILLETERA',
      saldoInicial: 70000,
      enQuincena: true,
    });
    expect(disponible()).toBe(3070000);
  });
});

describe('reparto del sobrante al confirmar', () => {
  const OCIO = 'cat-gasto-ocio';
  let nequi: string;
  const confirmarRepartiendo = (
    reparto: Parameters<typeof quincena.confirmarSueldo>[0]['reparto'],
  ) => {
    entorno.irA('2026-11-30');
    return quincena.confirmarSueldo({
      ocurrenciaId: pendiente('2026-11-30').id,
      monto: 3200000,
      fechaReal: '2026-11-30',
      reparto,
    });
  };
  beforeEach(() => {
    nequi = crearCasosCuentas(entorno.dependencias).crearCuenta({
      nombre: 'Nequi',
      tipo: 'BILLETERA',
    }).id;
    confirmar('2026-11-15');
    gastar(1000000, '2026-11-20');
  });

  test('pasa parte a una billetera y otra a un gasto; el resto sigue en la quincena', () => {
    const { corte } = confirmarRepartiendo([
      { tipo: 'TRANSFERENCIA', cuentaDestinoId: nequi, monto: 1200000 },
      { tipo: 'GASTO', categoriaId: OCIO, monto: 300000, nota: 'Cine' },
    ]);
    expect(corte).toMatchObject({ transferidoSalida: 1200000, sobrante: 500000 });
    expect(quincena.obtenerResumenQuincena().resumen).toMatchObject({
      saldoAnterior: 500000,
      disponible: 3700000,
    });
    const saldos = crearConsultas(entorno.dependencias).obtenerCuentas().cuentas;
    expect(saldos.find((c) => c.id === nequi)?.saldo).toBe(1200000);
    const gasto = entorno.repos.movimientos.listar().find((m) => m.nota === 'Cine');
    expect(gasto).toMatchObject({ fecha: '2026-11-29', cuentaId: 'cuenta-quincena' });
  });

  test('no deja repartir más que el sobrante y no guarda nada', () => {
    expect(
      codigoDe(() =>
        confirmarRepartiendo([{ tipo: 'TRANSFERENCIA', cuentaDestinoId: nequi, monto: 2000001 }]),
      ),
    ).toBe('DISPONIBLE_INSUFICIENTE');
    expect(pendiente('2026-11-30').estado).toBe('PENDIENTE');
    expect(entorno.repos.movimientos.listar()).toHaveLength(2);
  });

  test('un sobrante negativo no se reparte', () => {
    gastar(2500000, '2026-11-25');
    expect(
      codigoDe(() => confirmarRepartiendo([{ tipo: 'GASTO', categoriaId: OCIO, monto: 1000 }])),
    ).toBe('DISPONIBLE_INSUFICIENTE');
  });

  test('rechaza cuentas de la quincena como destino y categorías que no son de gasto', () => {
    for (const destino of ['cuenta-quincena', 'cuenta-efectivo']) {
      expect(
        codigoDe(() =>
          confirmarRepartiendo([{ tipo: 'TRANSFERENCIA', cuentaDestinoId: destino, monto: 1000 }]),
        ),
      ).toBe('CUENTA_INVALIDA');
    }
    expect(
      codigoDe(() => confirmarRepartiendo([{ tipo: 'GASTO', categoriaId: BONO, monto: 1000 }])),
    ).toBe('CATEGORIA_INVALIDA');
  });

  test('deshacer la confirmación también deshace el reparto', () => {
    confirmarRepartiendo([{ tipo: 'TRANSFERENCIA', cuentaDestinoId: nequi, monto: 500000 }]);
    quincena.deshacerConfirmacionSueldo(quincena.ultimoSueldoConfirmado()?.ocurrenciaId ?? '');
    expect(entorno.repos.movimientos.listar()).toHaveLength(2);
    expect(disponible()).toBe(2000000);
  });
});

describe('resumen de la quincena vigente', () => {
  test('sin sueldo confirmado usa la quincena programada', () => {
    entorno.irA('2026-11-22');
    expect(quincena.obtenerResumenQuincena().periodo).toMatchObject({
      inicio: '2026-11-15',
      fin: '2026-11-29',
    });
  });

  test('si el sueldo se retrasa la quincena sigue abierta y cuenta los gastos', () => {
    confirmar('2026-11-15');
    entorno.irA('2026-12-02');
    gastar(50000);
    const { periodo, resumen } = quincena.obtenerResumenQuincena();
    expect(periodo).toMatchObject({ inicio: '2026-11-15', fin: '2026-12-02' });
    expect(resumen.gastos).toBe(50000);
    expect(resumen.disponible).toBe(2950000);
  });

  test('los sueldos pendientes no restan de lo que te quedaría', () => {
    confirmar('2026-11-15');
    expect(quincena.obtenerResumenQuincena().resumen).toMatchObject({
      pendientes: 0,
      teQuedaria: 3000000,
    });
  });
});

describe('deshacer confirmación', () => {
  test('restaura el sueldo, sus novedades y reabre la quincena', () => {
    confirmar('2026-11-15');
    gastar(100000, '2026-11-20');
    entorno.irA('2026-11-30');
    const ocurrencia = pendiente('2026-11-30');
    quincena.confirmarSueldo({
      ocurrenciaId: ocurrencia.id,
      monto: 2000000,
      fechaReal: '2026-11-30',
      novedades: [{ tipo: 'INGRESO', categoriaId: BONO, monto: 50000 }],
    });

    quincena.deshacerConfirmacionSueldo(ocurrencia.id);

    expect(entorno.repos.ocurrencias.obtener(ocurrencia.id)).toMatchObject({
      estado: 'PENDIENTE',
      monto: 3200000,
      movimientoId: null,
    });
    expect(entorno.repos.cortes.ultimo()).toBeNull();
    expect(entorno.repos.movimientos.listar()).toHaveLength(2);
    expect(quincena.obtenerResumenQuincena().periodo.inicio).toBe('2026-11-15');
    expect(disponible()).toBe(2900000);
  });

  test('después de deshacer se puede confirmar con otra fecha', () => {
    confirmar('2026-11-15');
    const ocurrencia = pendiente('2026-11-30');
    confirmar('2026-11-30');
    quincena.deshacerConfirmacionSueldo(ocurrencia.id);
    const { periodo } = quincena.confirmarSueldo({
      ocurrenciaId: ocurrencia.id,
      monto: 3200000,
      fechaReal: '2026-11-29',
    });
    expect(periodo.inicio).toBe('2026-11-29');
    expect(entorno.repos.cortes.ultimo()?.fechaFin).toBe('2026-11-28');
  });

  test('solo permite deshacer el último sueldo', () => {
    const primera = pendiente('2026-11-15');
    confirmar('2026-11-15');
    confirmar('2026-11-30');
    expect(codigoDe(() => quincena.deshacerConfirmacionSueldo(primera.id))).toBe(
      'OCURRENCIA_INVALIDA',
    );
    expect(entorno.repos.cortes.listar()).toHaveLength(1);
  });
});

describe('movimientos del sueldo', () => {
  const ingresoPrincipal = () => {
    const movimiento = entorno.repos.movimientos
      .listar()
      .find((m) => m.categoriaId === 'cat-ingreso-sueldo');
    if (!movimiento) throw new Error('sin sueldo');
    return movimiento;
  };

  test('no se borra ni cambia de fecha directamente', () => {
    confirmar('2026-11-15');
    const sueldo = ingresoPrincipal();
    expect(codigoDe(() => movimientos.eliminarMovimiento(sueldo.id))).toBe('MOVIMIENTO_PROTEGIDO');
    expect(codigoDe(() => movimientos.editarMovimiento(sueldo.id, { fecha: '2026-11-16' }))).toBe(
      'MOVIMIENTO_PROTEGIDO',
    );
  });

  test('corregir su monto actualiza también la ocurrencia', () => {
    confirmar('2026-11-15');
    const sueldo = ingresoPrincipal();
    movimientos.editarMovimiento(sueldo.id, { monto: 2800000 });
    expect(entorno.repos.ocurrencias.obtener(sueldo.ocurrenciaId ?? '')?.monto).toBe(2800000);
    expect(disponible()).toBe(2800000);
  });

  test('una novedad sí se puede borrar', () => {
    entorno.irA('2026-11-15');
    quincena.confirmarSueldo({
      ocurrenciaId: pendiente('2026-11-15').id,
      monto: 3000000,
      fechaReal: '2026-11-15',
      novedades: [{ tipo: 'INGRESO', categoriaId: BONO, monto: 50000 }],
    });
    const bono = entorno.repos.movimientos.listar().find((m) => m.categoriaId === BONO);
    movimientos.eliminarMovimiento(bono?.id ?? '');
    expect(disponible()).toBe(3000000);
  });
});

describe('empezar con la quincena en curso', () => {
  // El sueldo se configura el 4 dic: no existe el pago del 30 nov.
  beforeEach(() => {
    entorno.cerrar();
    entorno = crearEntorno('2026-12-04');
    quincena = crearCasosQuincena(entorno.dependencias);
    movimientos = crearCasosMovimientos(entorno.dependencias);
    quincena.configurarSueldo({
      medioPago: 'DEBITO',
      montoQuincena: 3000000,
      montoFinDeMes: 3200000,
    });
  });

  test('ofrece el último pago antes de hoy y sus fechas posibles', () => {
    expect(quincena.prepararInicio()).toEqual({
      pagoProgramado: '2026-11-30',
      fechasPosibles: ['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30'],
    });
  });

  test('abre la quincena desde ese pago con lo que queda hoy', () => {
    const periodo = quincena.iniciarQuincenaEnCurso({ fechaReal: '2026-11-30', saldoHoy: 850000 });
    expect(periodo).toMatchObject({ inicio: '2026-11-30', fin: '2026-12-14' });
    expect(disponible()).toBe(850000);
    expect(quincena.obtenerResumenQuincena().periodo.inicio).toBe('2026-11-30');
    expect(quincena.prepararInicio()).toBeNull();
    expect(entorno.repos.ajustes.obtener('inicio_registro')).toBe('2026-12-04');
  });

  test('también registra lo que hay en efectivo y lo suma al disponible', () => {
    quincena.iniciarQuincenaEnCurso({
      fechaReal: '2026-11-30',
      saldoHoy: 850000,
      efectivoHoy: 120000,
    });
    expect(disponible()).toBe(970000);
    const efectivo = crearConsultas(entorno.dependencias)
      .obtenerCuentas()
      .cuentas.find((c) => c.id === 'cuenta-efectivo');
    expect(efectivo?.saldo).toBe(120000);
  });

  test('el siguiente sueldo cierra esa quincena con su sobrante', () => {
    quincena.iniciarQuincenaEnCurso({ fechaReal: '2026-11-29', saldoHoy: 850000 });
    gastar(50000);
    const { corte } = confirmar('2026-12-15', '2026-12-14');
    expect(corte).toMatchObject({ sobrante: 800000 });
    expect(disponible()).toBe(3800000);
  });

  test('deshacer el inicio deja confirmar el siguiente sueldo', () => {
    quincena.iniciarQuincenaEnCurso({ fechaReal: '2026-11-30', saldoHoy: 850000 });
    const inicio = quincena.ultimoSueldoConfirmado();
    quincena.deshacerConfirmacionSueldo(inicio!.ocurrenciaId);
    expect(disponible()).toBe(0);
    expect(fechasPendientes()).not.toContain('2026-11-30');
    expect(quincena.prepararInicio()).not.toBeNull();
    expect(() => confirmar('2026-12-15')).not.toThrow();
  });

  test.each([
    ['saldo en cero', { fechaReal: '2026-11-30', saldoHoy: 0 }, 'MONTO_INVALIDO'],
    ['fecha fuera del pago', { fechaReal: '2026-11-26', saldoHoy: 1000 }, 'PERIODO_INVALIDO'],
  ])('rechaza %s', (_caso, entrada, codigo) => {
    expect(codigoDe(() => quincena.iniciarQuincenaEnCurso(entrada))).toBe(codigo);
    expect(quincena.prepararInicio()).not.toBeNull();
  });

  test('no deja registrar antes del día en que se empezó', () => {
    quincena.iniciarQuincenaEnCurso({ fechaReal: '2026-11-30', saldoHoy: 850000 });
    const gasto = (fecha: string) =>
      movimientos.registrarMovimiento({ tipo: 'GASTO', monto: 1000, categoriaId: MERCADO, fecha });
    expect(codigoDe(() => gasto('2026-12-02'))).toBe('FECHA_INVALIDA');
    gasto('2026-12-04');
    expect(disponible()).toBe(849000);
    const consultas = crearConsultas(entorno.dependencias);
    expect(consultas.obtenerOpcionesRegistro().fechaMinima).toBe('2026-12-04');
  });

  test('no se puede empezar dos veces', () => {
    quincena.iniciarQuincenaEnCurso({ fechaReal: '2026-11-30', saldoHoy: 850000 });
    expect(
      codigoDe(() => quincena.iniciarQuincenaEnCurso({ fechaReal: '2026-11-30', saldoHoy: 1 })),
    ).toBe('OCURRENCIA_INVALIDA');
  });
});

describe('cómo llega el sueldo', () => {
  test('el sueldo confirmado queda con el medio configurado', () => {
    confirmar('2026-11-15');
    const sueldo = entorno.repos.movimientos.listar().find((m) => m.tipo === 'INGRESO');
    expect(sueldo?.medioPago).toBe('DEBITO');
  });

  test('sin medio no se puede confirmar ni empezar una quincena', () => {
    // Sueldos configurados antes de existir el medio (datos ya guardados en el celular).
    entorno.repos.ajustes.guardar('medio_sueldo', '');
    expect(codigoDe(() => confirmar('2026-11-15'))).toBe('REGLA_INVALIDA');
    entorno.irA('2026-11-20');
    expect(
      codigoDe(() => quincena.iniciarQuincenaEnCurso({ fechaReal: '2026-11-15', saldoHoy: 1 })),
    ).toBe('REGLA_INVALIDA');
  });

  test('la bolsa se puede renombrar pero no archivar', () => {
    const cuentas = crearCasosCuentas(entorno.dependencias);
    const bolsa = entorno.repos.cuentas.obtenerBolsa();
    cuentas.editarCuenta(bolsa.id, { nombre: 'Débito Bancolombia' });
    expect(entorno.repos.cuentas.obtenerBolsa().nombre).toBe('Débito Bancolombia');
    expect(codigoDe(() => cuentas.archivarCuenta(bolsa.id))).toBe('CUENTA_INVALIDA');
  });
});
