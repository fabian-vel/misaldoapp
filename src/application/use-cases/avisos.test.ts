/** @jest-environment node */
import { crearCasosAvisos } from './avisos';
import { crearDeudasEnEntorno } from './deudas-prueba';
import { codigoDe } from './entorno-prueba';
import { crearCasosPagosProgramados } from './pagos-programados';
import { crearCasosQuincena } from './quincena';

let p: ReturnType<typeof crearDeudasEnEntorno>;
let avisos: ReturnType<typeof crearCasosAvisos>;

beforeEach(() => {
  p = crearDeudasEnEntorno('2026-11-22');
  avisos = crearCasosAvisos(p.entorno.dependencias);
});
afterEach(() => p.entorno.cerrar());

const prepararDatos = () => {
  crearCasosQuincena(p.entorno.dependencias).configurarSueldo({
    medioPago: 'DEBITO',
    montoQuincena: 3000000,
    montoFinDeMes: 3200000,
  });
  return p.deudas.crearDeuda({
    nombre: 'Visa',
    tipo: 'TARJETA_CREDITO',
    saldoActual: 2150000,
    cuota: 420000,
    diaPago: 25,
  });
};

test('planifica sueldo y cuotas con sus textos y pantallas', () => {
  const visa = prepararDatos();
  const plan = avisos.planificarAvisos();
  expect(plan.slice(0, 2)).toEqual([
    {
      id: expect.any(String),
      titulo: 'Pago próximo',
      cuerpo: 'Mañana vence Visa · $ 420.000',
      disparaEn: '2026-11-24T13:00:00.000Z',
      ruta: `/deudas/${visa.id}`,
    },
    {
      id: expect.any(String),
      titulo: 'Tu quincena',
      cuerpo: 'Mañana te pagan la quincena · $ 3.200.000',
      disparaEn: '2026-11-29T13:00:00.000Z',
      ruta: '/confirmar-sueldo',
    },
  ]);
  expect(plan.at(-1)?.cuerpo).toBe('Abre MiSaldo+ para seguir recibiendo tus avisos');
});

test('respeta recordatorios apagados y días antes de cada deuda', () => {
  const visa = prepararDatos();
  p.deudas.configurarRecordatorio(visa.id, { activo: true, diasAntes: 3 });
  expect(avisos.planificarAvisos()[0].cuerpo).toBe('En 3 días vence Visa · $ 420.000');
  p.deudas.configurarRecordatorio(visa.id, { activo: false, diasAntes: 3 });
  expect(avisos.planificarAvisos().some((a) => a.cuerpo.includes('Visa'))).toBe(false);
});

test('un pago marcado deja de avisarse', () => {
  const pagos = crearCasosPagosProgramados(p.entorno.dependencias);
  const netflix = pagos.crearPagoProgramado({
    nombre: 'Netflix',
    monto: 38900,
    dia: 25,
    categoriaId: 'cat-gasto-ocio',
  });
  const ocurrencia = p.entorno.repos.ocurrencias
    .listarPendientes()
    .find((o) => o.reglaId === netflix.id);
  expect(avisos.planificarAvisos().map((a) => a.id)).toContain(ocurrencia?.id);
  pagos.marcarOcurrenciaPagada(ocurrencia?.id ?? '');
  expect(avisos.planificarAvisos().map((a) => a.id)).not.toContain(ocurrencia?.id);
});

test('la hora de los avisos cambia todos y aplica a los nuevos', () => {
  prepararDatos();
  expect(avisos.obtenerHoraAvisos()).toBe('08:00');
  avisos.configurarHoraAvisos('19:30');
  expect(avisos.obtenerHoraAvisos()).toBe('19:30');
  expect(avisos.planificarAvisos()[0].disparaEn).toBe('2026-11-25T00:30:00.000Z');

  const otra = p.deudas.crearDeuda({
    nombre: 'Moto',
    tipo: 'PRESTAMO',
    saldoActual: 1000,
    cuota: 100,
    diaPago: 5,
  });
  expect(p.entorno.repos.reglas.obtener(otra.reglaId ?? '')?.recordatorioHora).toBe('19:30');
  expect(codigoDe(() => avisos.configurarHoraAvisos('25:00'))).toBe('REGLA_INVALIDA');
});

describe('programación en el teléfono', () => {
  test('sin permiso no programa nada', async () => {
    prepararDatos();
    p.entorno.notificador.permiso = false;
    expect(await avisos.reprogramarAvisos()).toBe(0);
    expect(p.entorno.notificador.programados).toEqual([]);
    expect(await avisos.activarAvisos()).toBe(false);
  });

  test('con permiso reemplaza todo lo programado', async () => {
    prepararDatos();
    const total = await avisos.reprogramarAvisos();
    expect(total).toBeGreaterThan(2);
    expect(p.entorno.notificador.programados).toHaveLength(total);
    expect(await avisos.activarAvisos()).toBe(true);
    expect(p.entorno.notificador.programados).toHaveLength(total);
  });
});
