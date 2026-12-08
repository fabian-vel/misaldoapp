/** @jest-environment node */
import { crearConsultas } from './consultas';
import { crearDeudasEnEntorno } from './deudas-prueba';

test('Registro ofrece deudas activas y tarjetas; Inicio muestra pagos y compras', () => {
  const p = crearDeudasEnEntorno('2026-11-22');
  const consultas = crearConsultas(p.entorno.dependencias);
  const moto = p.deudas.crearDeuda({
    nombre: 'Moto',
    tipo: 'PRESTAMO',
    saldoActual: 1000000,
    cuota: 100000,
    diaPago: 5,
  });
  const visa = p.deudas.crearDeuda({ nombre: 'Visa', tipo: 'TARJETA_CREDITO', saldoActual: 0 });
  const tio = p.deudas.crearDeuda({ nombre: 'Tío', tipo: 'OTRA', saldoActual: 1000 });
  p.deudas.registrarPagoDeuda({ deudaId: tio.id, monto: 1000 });

  const opciones = consultas.obtenerOpcionesRegistro();
  expect(opciones.deudas).toEqual([
    { id: moto.id, nombre: 'Moto', cuota: 100000, saldo: 1000000 },
    { id: visa.id, nombre: 'Visa', cuota: null, saldo: 0 },
  ]);
  expect(opciones.tarjetas).toEqual([{ id: visa.id, nombre: 'Visa', aCuotas: false }]);

  p.deudas.registrarPagoDeuda({ deudaId: moto.id, monto: 100000 });
  p.deudas.registrarCompraCredito({
    deudaId: visa.id,
    monto: 38900,
    categoriaId: 'cat-gasto-ocio',
  });

  const recientes = consultas.obtenerInicio().recientes.map((m) => [m.titulo, m.cuenta, m.icono]);
  expect(recientes).toEqual([
    ['Ocio', 'Visa', 'ticket'],
    ['Pago Moto', 'Quincena', 'credit-card'],
    ['Pago Tío', 'Quincena', 'credit-card'],
  ]);
  // La cuota del 5 dic ya se pagó; en la ventana de 60 días solo queda la de enero.
  expect(consultas.obtenerInicio().proximosPagos.map((x) => [x.nombre, x.fecha])).toEqual([
    ['Moto', '2027-01-05'],
  ]);
  p.entorno.cerrar();
});
