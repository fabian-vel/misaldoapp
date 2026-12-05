import { ErrorDominio } from '../errors/error-dominio';
import { crearMonto } from '../value-objects/dinero';
import { crearFecha } from '../value-objects/fecha';
import { AVISO_FINAL, instanteBogota, planificarAvisos, type ItemAviso } from './avisos';

const f = crearFecha;
const HOY = f('2026-11-22');
const AHORA = '2026-11-22T17:00:00.000Z'; // 12:00 en Bogotá

const item = (cambios: Partial<ItemAviso> = {}): ItemAviso => ({
  ocurrenciaId: 'o1',
  nombre: 'Tarjeta Visa',
  fecha: f('2026-11-24'),
  monto: crearMonto(420000),
  esSueldo: false,
  deudaId: 'visa',
  diasAntes: 1,
  hora: '08:00',
  ...cambios,
});

describe('instanteBogota', () => {
  test.each([
    ['2026-11-23', '08:00', '2026-11-23T13:00:00.000Z'],
    ['2026-11-23', '20:30', '2026-11-24T01:30:00.000Z'],
    ['2026-12-31', '21:00', '2027-01-01T02:00:00.000Z'],
    ['2028-02-29', '00:00', '2028-02-29T05:00:00.000Z'],
  ])('%s a las %s es %s en UTC', (fecha, hora, esperado) => {
    expect(instanteBogota(f(fecha), hora)).toBe(esperado);
  });

  test.each(['8:00', '24:00', '08:60', 'hoy'])('rechaza la hora %s', (hora) => {
    expect(() => instanteBogota(HOY, hora)).toThrow(ErrorDominio);
  });
});

describe('planificarAvisos', () => {
  test('arma el texto de una cuota y abre la deuda', () => {
    expect(planificarAvisos([item()], AHORA, HOY)[0]).toEqual({
      id: 'o1',
      titulo: 'Pago próximo',
      cuerpo: 'Mañana vence Tarjeta Visa · $ 420.000',
      disparaEn: '2026-11-23T13:00:00.000Z',
      ruta: '/deudas/visa',
    });
  });

  test('arma el texto del sueldo y abre la confirmación', () => {
    const [aviso] = planificarAvisos(
      [item({ esSueldo: true, deudaId: null, monto: crearMonto(3200000), fecha: f('2026-11-30') })],
      AHORA,
      HOY,
    );
    expect(aviso.cuerpo).toBe('Mañana te pagan la quincena · $ 3.200.000');
    expect(aviso.ruta).toBe('/confirmar-sueldo');
  });

  test.each([
    [0, 'Hoy vence Netflix · $ 420.000'],
    [3, 'En 3 días vence Netflix · $ 420.000'],
  ])('con %d días antes dice "%s"', (diasAntes, cuerpo) => {
    const [aviso] = planificarAvisos(
      [item({ diasAntes, nombre: 'Netflix', deudaId: null, fecha: f('2026-11-28') })],
      AHORA,
      HOY,
    );
    expect(aviso.cuerpo).toBe(cuerpo);
    expect(aviso.ruta).toBe('/quincena');
  });

  test('omite pagos vencidos y avisos cuya hora ya pasó', () => {
    const avisos = planificarAvisos(
      [
        item({ ocurrenciaId: 'vencido', fecha: f('2026-11-20') }),
        item({ ocurrenciaId: 'paso-hoy-8am', fecha: f('2026-11-23') }),
        item({ ocurrenciaId: 'hoy-20h', fecha: f('2026-11-23'), hora: '20:00' }),
      ],
      AHORA,
      HOY,
    );
    expect(avisos.map((a) => a.id)).toEqual(['hoy-20h', AVISO_FINAL]);
  });

  test('ordena por hora y termina con el aviso para abrir la app', () => {
    const avisos = planificarAvisos(
      [item({ ocurrenciaId: 'tarde', fecha: f('2026-12-05') }), item({ ocurrenciaId: 'pronto' })],
      AHORA,
      HOY,
      '09:30',
    );
    expect(avisos.map((a) => a.id)).toEqual(['pronto', 'tarde', AVISO_FINAL]);
    expect(avisos.at(-1)).toMatchObject({
      cuerpo: 'Abre MiSaldo+ para seguir recibiendo tus avisos',
      disparaEn: '2027-01-16T14:30:00.000Z',
      ruta: '/',
    });
  });

  test('sin pagos no programa nada', () => {
    expect(planificarAvisos([], AHORA, HOY)).toEqual([]);
  });

  test('no pasa de 60 avisos', () => {
    const muchos = Array.from({ length: 80 }, (_, i) =>
      item({ ocurrenciaId: `o${i}`, fecha: f('2026-12-10') }),
    );
    expect(planificarAvisos(muchos, AHORA, HOY)).toHaveLength(60);
  });
});
