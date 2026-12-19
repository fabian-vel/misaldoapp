import { fireEvent, render, screen } from '@testing-library/react-native';

import type { DatosInicio } from '@/application/use-cases/consultas';
import type { ResumenQuincena } from '@/domain/services/resumen-quincena';
import { crearDinero, crearMonto } from '@/domain/value-objects/dinero';
import { crearFecha } from '@/domain/value-objects/fecha';
import { periodoProgramado } from '@/domain/value-objects/periodo';

import { ResumenInicio, totalesQuincena } from './ResumenInicio';

const d = crearDinero;
const resumen = (cambios: Partial<Record<keyof ResumenQuincena, number>>): ResumenQuincena => {
  const base = {
    saldoAnterior: 0,
    ingresos: 0,
    descuentos: 0,
    gastos: 0,
    pagosDeuda: 0,
    transferidoEntrada: 0,
    transferidoSalida: 0,
    sobrante: 0,
    disponible: 0,
    pendientes: 0,
    teQuedaria: 0,
    ...cambios,
  };
  return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, d(v)])) as ResumenQuincena;
};

describe('totalesQuincena', () => {
  test('suma lo que entró y salió y calcula el progreso', () => {
    expect(
      totalesQuincena(
        resumen({
          ingresos: 3000000,
          descuentos: 100000,
          gastos: 900000,
          transferidoSalida: 200000,
        }),
      ),
    ).toEqual({ entro: 3000000, salio: 1200000, progreso: 0.4 });
  });

  test('el saldo anterior positivo cuenta como base', () => {
    expect(totalesQuincena(resumen({ saldoAnterior: 1000, gastos: 500 })).progreso).toBe(0.5);
  });

  test('sin entradas pero con gastos marca la barra llena', () => {
    expect(totalesQuincena(resumen({ saldoAnterior: -2000 })).progreso).toBe(1);
    expect(totalesQuincena(resumen({})).progreso).toBe(0);
  });
});

const hoy = crearFecha('2026-11-22');
const datos = (cambios: Partial<DatosInicio> = {}): DatosInicio => ({
  hoy,
  periodo: periodoProgramado(hoy),
  resumen: resumen({ disponible: 1840500, ingresos: 3200000, gastos: 1359500 }),
  diasParaSueldo: 8,
  sueldoConfigurado: true,
  nombre: 'Fabián',
  cupoTarjetas: null,
  sueldoPorConfirmar: null,
  inicioPendiente: null,
  cuentas: [],
  proximosPagos: [],
  recientes: [],
  ...cambios,
});

const onMovimiento = jest.fn();
const onGuardarNombre = jest.fn();

test('muestra disponible, días para el sueldo y estado vacío', async () => {
  await render(
    <ResumenInicio
      onConfirmar={jest.fn()}
      onVerCuentas={jest.fn()}
      onMoverPlata={jest.fn()}
      onConfigurarSueldo={jest.fn()}
      onVerGastos={jest.fn()}
      onVerMovimientos={jest.fn()}
      onEmpezarQuincena={jest.fn()}
      onMovimiento={onMovimiento}
      onGuardarNombre={onGuardarNombre}
      datos={datos()}
    />,
  );
  expect(screen.getByText('$ 1.840.500')).toBeTruthy();
  expect(screen.getByText('Quedan 8 días · próximo sueldo 30 nov')).toBeTruthy();
  expect(screen.getByText('+ $ 3.200.000')).toBeTruthy();
  expect(screen.getByText('− $ 1.359.500')).toBeTruthy();
  expect(screen.getByText('Aún no hay movimientos')).toBeTruthy();
  expect(screen.queryByText('Mis cuentas')).toBeNull();
  expect(screen.queryByText('Próximos pagos')).toBeNull();
});

test('pide configurar el sueldo si no existe', async () => {
  const onConfigurarSueldo = jest.fn();
  await render(
    <ResumenInicio
      onConfirmar={jest.fn()}
      onVerCuentas={jest.fn()}
      onMoverPlata={jest.fn()}
      onConfigurarSueldo={onConfigurarSueldo}
      onVerGastos={jest.fn()}
      onVerMovimientos={jest.fn()}
      onEmpezarQuincena={jest.fn()}
      onMovimiento={onMovimiento}
      onGuardarNombre={onGuardarNombre}
      datos={datos({ sueldoConfigurado: false })}
    />,
  );
  expect(screen.getByText('Aún sin sueldo configurado')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Configurar sueldo' }));
  expect(onConfigurarSueldo).toHaveBeenCalled();
});

test('avisa si el sueldo está atrasado', async () => {
  await render(
    <ResumenInicio
      onConfirmar={jest.fn()}
      onVerCuentas={jest.fn()}
      onMoverPlata={jest.fn()}
      onConfigurarSueldo={jest.fn()}
      onVerGastos={jest.fn()}
      onVerMovimientos={jest.fn()}
      onEmpezarQuincena={jest.fn()}
      onMovimiento={onMovimiento}
      onGuardarNombre={onGuardarNombre}
      datos={datos({ diasParaSueldo: -2 })}
    />,
  );
  expect(screen.getByText('Sueldo pendiente desde el 30 nov')).toBeTruthy();
});

test('lista cuentas, próximos pagos y movimientos', async () => {
  const onMoverPlata = jest.fn();
  const onVerPagos = jest.fn();
  await render(
    <ResumenInicio
      onConfirmar={jest.fn()}
      onVerCuentas={jest.fn()}
      onMoverPlata={onMoverPlata}
      onConfigurarSueldo={jest.fn()}
      onVerGastos={jest.fn()}
      onVerMovimientos={jest.fn()}
      onEmpezarQuincena={jest.fn()}
      onMovimiento={onMovimiento}
      onVerPagos={onVerPagos}
      onGuardarNombre={onGuardarNombre}
      datos={datos({
        cuentas: [
          { id: 'n', nombre: 'Nequi', tipo: 'BILLETERA', enQuincena: false, saldo: d(320000) },
        ],
        proximosPagos: [
          { id: 'p', nombre: 'Netflix', fecha: crearFecha('2026-11-23'), monto: crearMonto(38900) },
        ],
        recientes: [
          {
            id: 'm',
            tipo: 'GASTO',
            titulo: 'Mercado',
            cuenta: 'Quincena',
            icono: 'shopping-cart',
            fecha: hoy,
            monto: crearMonto(86400),
          },
        ],
      })}
    />,
  );
  expect(screen.getByText('Nequi')).toBeTruthy();
  expect(screen.getByText('$ 320.000')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Retirar o mover plata' }));
  expect(onMoverPlata).toHaveBeenCalled();
  expect(screen.getByText('Mañana')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Pagar Netflix' }));
  expect(onVerPagos).toHaveBeenCalled();
  expect(screen.getByText('Netflix')).toBeTruthy();
  expect(screen.getByText('Quincena · Hoy')).toBeTruthy();
  expect(screen.getByText('− $ 86.400')).toBeTruthy();
  await fireEvent.press(screen.getByText('Mercado'));
  expect(onMovimiento).toHaveBeenCalledWith(expect.objectContaining({ id: 'm' }));
});

test('ofrece confirmar la quincena cuando ya llegó', async () => {
  const onConfirmar = jest.fn();
  await render(
    <ResumenInicio
      onConfirmar={onConfirmar}
      onVerCuentas={jest.fn()}
      onMoverPlata={jest.fn()}
      onConfigurarSueldo={jest.fn()}
      onVerGastos={jest.fn()}
      onVerMovimientos={jest.fn()}
      onEmpezarQuincena={jest.fn()}
      onMovimiento={onMovimiento}
      onGuardarNombre={onGuardarNombre}
      datos={datos({
        sueldoPorConfirmar: { fecha: crearFecha('2026-11-30'), monto: crearMonto(3200000) },
      })}
    />,
  );
  expect(screen.getByText('¿Ya te llegó la quincena del 30 nov?')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Ya me pagaron · $ 3.200.000' }));
  expect(onConfirmar).toHaveBeenCalled();
});

test('ofrece empezar con la quincena en curso', async () => {
  const onEmpezarQuincena = jest.fn();
  await render(
    <ResumenInicio
      onConfirmar={jest.fn()}
      onVerCuentas={jest.fn()}
      onMoverPlata={jest.fn()}
      onConfigurarSueldo={jest.fn()}
      onVerGastos={jest.fn()}
      onVerMovimientos={jest.fn()}
      onEmpezarQuincena={onEmpezarQuincena}
      onMovimiento={onMovimiento}
      onGuardarNombre={onGuardarNombre}
      datos={datos({ inicioPendiente: crearFecha('2026-11-15') })}
    />,
  );
  expect(screen.getByText('¿Ya te llegó la quincena del 15 nov?')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Empezar' }));
  expect(onEmpezarQuincena).toHaveBeenCalled();
});

test('la primera vez pide el nombre antes que el sueldo', async () => {
  await render(
    <ResumenInicio
      onConfirmar={jest.fn()}
      onVerCuentas={jest.fn()}
      onMoverPlata={jest.fn()}
      onConfigurarSueldo={jest.fn()}
      onVerGastos={jest.fn()}
      onVerMovimientos={jest.fn()}
      onEmpezarQuincena={jest.fn()}
      onMovimiento={onMovimiento}
      onGuardarNombre={onGuardarNombre}
      datos={datos({ nombre: null, sueldoConfigurado: false })}
    />,
  );
  expect(screen.queryByRole('button', { name: 'Configurar sueldo' })).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Tu nombre'), 'Fabián');
  await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
  expect(onGuardarNombre).toHaveBeenCalledWith('Fabián');
});

test('muestra el cupo de las tarjetas aparte del disponible', async () => {
  await render(
    <ResumenInicio
      onConfirmar={jest.fn()}
      onVerCuentas={jest.fn()}
      onMoverPlata={jest.fn()}
      onConfigurarSueldo={jest.fn()}
      onVerGastos={jest.fn()}
      onVerMovimientos={jest.fn()}
      onEmpezarQuincena={jest.fn()}
      onMovimiento={onMovimiento}
      onGuardarNombre={onGuardarNombre}
      datos={datos({ cupoTarjetas: d(1850000) })}
    />,
  );
  expect(screen.getByText('Cupo en tarjetas')).toBeTruthy();
  expect(screen.getByText('$ 1.850.000')).toBeTruthy();
});
