import { fireEvent, render, screen } from '@testing-library/react-native';

import type { DeudaResumida, DetalleDeuda } from '@/application/use-cases/deudas';
import { crearDinero, crearMonto } from '@/domain/value-objects/dinero';
import { crearFecha } from '@/domain/value-objects/fecha';

import { DetalleDeudaVista } from './DetalleDeudaVista';
import { FormularioDeuda } from './FormularioDeuda';
import { ListaDeudas } from './ListaDeudas';

const hoy = crearFecha('2026-11-22');
const resumida = (id: string, cambios: Partial<DeudaResumida> = {}): DeudaResumida => ({
  id,
  nombre: `Deuda ${id}`,
  acreedor: null,
  tipo: 'PRESTAMO',
  estado: 'ACTIVA',
  refinanciadaEn: null,
  saldo: crearDinero(8630000),
  montoInicial: crearDinero(15000000),
  cuota: crearMonto(610000),
  progreso: 0.42,
  cuotasRestantes: 15,
  proximoPago: null,
  cupo: null,
  cupoDisponible: null,
  diaCorte: null,
  ...cambios,
});

describe('ListaDeudas', () => {
  test('muestra el total, resalta el pago más próximo y abre cada deuda', async () => {
    const onAbrir = jest.fn();
    await render(
      <ListaDeudas
        hoy={hoy}
        totalDebe={crearDinero(11980000)}
        totalPagado={crearDinero(9420000)}
        progreso={0.44}
        deudas={[
          resumida('moto', {
            proximoPago: {
              ocurrenciaId: 'o1',
              fecha: crearFecha('2026-12-05'),
              monto: crearMonto(610000),
            },
          }),
          resumida('visa', {
            nombre: 'Tarjeta Visa',
            proximoPago: {
              ocurrenciaId: 'o2',
              fecha: crearFecha('2026-11-23'),
              monto: crearMonto(420000),
            },
          }),
        ]}
        onAbrir={onAbrir}
        onAgregar={jest.fn()}
      />,
    );
    expect(screen.getByText('$ 11.980.000')).toBeTruthy();
    expect(screen.getByText('44%')).toBeTruthy();
    expect(screen.getByText('Cuota $ 610.000 · Mañana')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Tarjeta Visa, saldo $ 8.630.000' }));
    expect(onAbrir).toHaveBeenCalledWith('visa');
  });

  test('sin deudas invita a agregar la primera', async () => {
    const onAgregar = jest.fn();
    await render(
      <ListaDeudas
        hoy={hoy}
        totalDebe={crearDinero(0)}
        totalPagado={crearDinero(0)}
        progreso={0}
        deudas={[]}
        onAbrir={jest.fn()}
        onAgregar={onAgregar}
      />,
    );
    expect(screen.getByText('Sin deudas registradas')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Agregar deuda' }));
    expect(onAgregar).toHaveBeenCalled();
  });
});

describe('FormularioDeuda', () => {
  test('un préstamo calcula el saldo con cuota × cuotas y programa el día', async () => {
    const onCrear = jest.fn();
    await render(<FormularioDeuda onCrear={onCrear} />);
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Préstamo moto');
    await fireEvent.changeText(screen.getByLabelText('Cuota mensual'), '610000');
    await fireEvent.changeText(screen.getByLabelText('Cuotas que faltan'), '15');
    expect(screen.getByText('$ 9.150.000')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Día de pago'), '5');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar deuda' }));
    expect(onCrear).toHaveBeenCalledWith({
      nombre: 'Préstamo moto',
      acreedor: null,
      tipo: 'PRESTAMO',
      saldoActual: 9150000,
      montoInicial: null,
      cuota: 610000,
      diaPago: 5,
    });
  });

  test('una tarjeta pide cupo, corte y día de pago, sin saldo ni cuota', async () => {
    const onCrear = jest.fn();
    await render(<FormularioDeuda onCrear={onCrear} />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Tarjeta' }));
    expect(screen.queryByLabelText('Saldo actual')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Visa');
    await fireEvent.changeText(screen.getByLabelText('Cupo (opcional)'), '5000000');
    await fireEvent.changeText(screen.getByLabelText('Día de corte'), '15');
    const guardar = screen.getByRole('button', { name: 'Guardar deuda' });
    expect(guardar).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Fin de mes' }));
    await fireEvent.press(guardar);
    expect(onCrear).toHaveBeenCalledWith({
      nombre: 'Visa',
      acreedor: null,
      tipo: 'TARJETA_CREDITO',
      saldoActual: 0,
      cupo: 5000000,
      diaCorte: 15,
      diaPago: 'ULTIMO',
    });
  });

  test('no deja guardar sin nombre', async () => {
    await render(<FormularioDeuda onCrear={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Guardar deuda' })).toBeDisabled();
  });
});

describe('DetalleDeudaVista', () => {
  const detalle: DetalleDeuda = {
    ...resumida('moto', {
      nombre: 'Préstamo moto',
      proximoPago: {
        ocurrenciaId: 'o',
        fecha: crearFecha('2026-12-05'),
        monto: crearMonto(610000),
      },
    }),
    diaPago: 5,
    recordatorio: { activo: true, diasAntes: 1, hora: '08:00' },
    historial: [
      {
        id: 'p1',
        tipo: 'PAGO_DEUDA',
        fecha: crearFecha('2026-11-05'),
        monto: crearMonto(610000),
        saldoDespues: crearDinero(8630000),
        cuenta: 'Quincena',
        medioPago: 'DEBITO',
        nota: null,
        cuotas: null,
      },
    ],
  };
  const callbacks = () => ({
    onRecordatorio: jest.fn(),
    onAjustar: jest.fn(),
    onDeshacer: jest.fn(),
    onPagar: jest.fn(),
    onComprar: jest.fn(),
    onEditar: jest.fn(),
    onEliminar: jest.fn(),
    onArchivar: jest.fn(),
    onCompraEnCurso: jest.fn(),
  });

  test('muestra saldo, cuotas e historial y responde a las acciones', async () => {
    const c = callbacks();
    await render(<DetalleDeudaVista detalle={detalle} hoy={hoy} {...c} />);
    expect(screen.getByText('42% pagado')).toBeTruthy();
    expect(screen.getByText('15')).toBeTruthy();
    expect(screen.getByText('Saldo $ 8.630.000 · Quincena · Débito')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Registrar compra' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: '3 días antes' }));
    expect(c.onRecordatorio).toHaveBeenLastCalledWith({ activo: true, diasAntes: 3 });
    await fireEvent.press(screen.getByRole('switch', { name: 'Activar recordatorio' }));
    expect(c.onRecordatorio).toHaveBeenLastCalledWith({ activo: false, diasAntes: 1 });

    await fireEvent.press(screen.getByRole('button', { name: /Pago · 5 nov/ }));
    expect(c.onDeshacer).toHaveBeenCalledWith(detalle.historial[0]);
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar pago' }));
    expect(c.onPagar).toHaveBeenCalled();
  });

  test('ajusta el saldo y una tarjeta permite registrar compras', async () => {
    const c = callbacks();
    await render(
      <DetalleDeudaVista detalle={{ ...detalle, tipo: 'TARJETA_CREDITO' }} hoy={hoy} {...c} />,
    );
    await fireEvent.press(screen.getByRole('button', { name: /Ajustar saldo/ }));
    await fireEvent.changeText(screen.getByLabelText('Saldo según el extracto'), '8500000');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar ajuste' }));
    expect(c.onAjustar).toHaveBeenCalledWith(8500000);
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar compra' }));
    expect(c.onComprar).toHaveBeenCalled();
  });

  test('edita nombre y día; la cuota solo cambia al marcarla refinanciada', async () => {
    const c = callbacks();
    await render(<DetalleDeudaVista detalle={detalle} hoy={hoy} {...c} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Editar deuda' }));
    expect(screen.queryByLabelText('Nueva cuota')).toBeNull();
    expect(screen.getByDisplayValue('5')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Moto AKT');
    await fireEvent.changeText(screen.getByLabelText('Día de pago'), '20');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(c.onEditar).toHaveBeenLastCalledWith({
      nombre: 'Moto AKT',
      acreedor: null,
      diaPago: 20,
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Editar deuda' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Refinanciada' }));
    const guardar = screen.getByRole('button', { name: 'Guardar cambios' });
    expect(guardar).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Nueva cuota'), '500000');
    await fireEvent.press(guardar);
    expect(c.onEditar).toHaveBeenLastCalledWith(
      expect.objectContaining({ diaPago: 5, cuotaRefinanciada: 500000 }),
    );
  });

  test('con historial ofrece archivar; sin historial, eliminar', async () => {
    const c = callbacks();
    const { rerender } = await render(
      <DetalleDeudaVista
        detalle={{ ...detalle, refinanciadaEn: crearFecha('2026-11-20') }}
        hoy={hoy}
        {...c}
      />,
    );
    expect(screen.getByText('Refinanciada el 20 nov')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Archivar deuda' }));
    expect(c.onArchivar).toHaveBeenCalled();

    await rerender(<DetalleDeudaVista detalle={{ ...detalle, historial: [] }} hoy={hoy} {...c} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Eliminar deuda' }));
    expect(c.onEliminar).toHaveBeenCalled();
  });

  describe('tarjeta con corte', () => {
    const tarjeta: DetalleDeuda = {
      ...detalle,
      nombre: 'Visa',
      tipo: 'TARJETA_CREDITO',
      cuota: crearMonto(250000),
      cuotasRestantes: null,
      cupo: crearDinero(2000000),
      cupoDisponible: crearDinero(1550000),
      diaCorte: 15,
      historial: [
        {
          id: 'c1',
          tipo: 'COMPRA_CREDITO',
          fecha: crearFecha('2026-11-20'),
          monto: crearMonto(300000),
          saldoDespues: crearDinero(300000),
          cuenta: null,
          medioPago: null,
          nota: null,
          cuotas: 3,
        },
      ],
    };

    test('muestra cupo disponible, cuota del mes y las cuotas de cada compra', async () => {
      await render(<DetalleDeudaVista detalle={tarjeta} hoy={hoy} {...callbacks()} />);
      expect(screen.getByText('Cupo disponible')).toBeTruthy();
      expect(screen.getByText('$ 1.550.000')).toBeTruthy();
      expect(screen.getByText('Cuota del mes')).toBeTruthy();
      expect(screen.getByText('Saldo $ 300.000 · 3 cuotas')).toBeTruthy();
    });

    test('agrega una compra en curso', async () => {
      const c = callbacks();
      await render(<DetalleDeudaVista detalle={tarjeta} hoy={hoy} {...c} />);
      await fireEvent.press(
        screen.getByRole('button', { name: 'Agregar compra que ya venías pagando' }),
      );
      await fireEvent.changeText(screen.getByLabelText('Valor total de la compra'), '1200000');
      await fireEvent.changeText(screen.getByLabelText('Cuotas totales'), '12');
      await fireEvent.changeText(screen.getByLabelText('Cuotas ya pagadas'), '5');
      await fireEvent.press(screen.getByRole('button', { name: /enero 2027/i }));
      await fireEvent.press(screen.getByRole('button', { name: 'Agregar compra' }));
      expect(c.onCompraEnCurso).toHaveBeenCalledWith({
        montoTotal: 1200000,
        cuotasTotales: 12,
        cuotasPagadas: 5,
        proximaCuota: '2027-01',
      });
    });

    test('edita cupo y corte, sin opción de refinanciar', async () => {
      const c = callbacks();
      await render(<DetalleDeudaVista detalle={tarjeta} hoy={hoy} {...c} />);
      await fireEvent.press(screen.getByRole('button', { name: 'Editar deuda' }));
      expect(screen.queryByRole('button', { name: 'Refinanciada' })).toBeNull();
      await fireEvent.changeText(screen.getByLabelText('Cupo'), '3000000');
      await fireEvent.changeText(screen.getByLabelText('Día de corte'), '20');
      await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
      expect(c.onEditar).toHaveBeenCalledWith({
        nombre: 'Visa',
        acreedor: null,
        diaPago: 5,
        cupo: 3000000,
        diaCorte: 20,
      });
    });

    test('sin corte pide configurarlo y no ofrece compras en curso', async () => {
      await render(
        <DetalleDeudaVista detalle={{ ...tarjeta, diaCorte: null }} hoy={hoy} {...callbacks()} />,
      );
      expect(screen.getByText(/Configura el día de corte/)).toBeTruthy();
      expect(
        screen.queryByRole('button', { name: 'Agregar compra que ya venías pagando' }),
      ).toBeNull();
    });
  });
});
