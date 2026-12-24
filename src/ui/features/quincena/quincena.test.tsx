import { fireEvent, render, screen } from '@testing-library/react-native';

import type { DatosQuincena } from '@/application/use-cases/consultas';
import type { Categoria } from '@/domain/entities/categoria';
import type { CorteQuincena, ResumenQuincena } from '@/domain/services/resumen-quincena';
import { crearDinero, crearMonto } from '@/domain/value-objects/dinero';
import { crearFecha } from '@/domain/value-objects/fecha';
import { abrirPeriodo } from '@/domain/value-objects/periodo';

import { FormularioConfirmacion } from './FormularioConfirmacion';
import { VistaQuincena } from './VistaQuincena';

const f = crearFecha;
const dineros = <T extends string>(valores: Record<T, number>) =>
  Object.fromEntries(
    Object.entries(valores).map(([k, v]) => [k, crearDinero(v as number)]),
  ) as Record<T, ReturnType<typeof crearDinero>>;

const corte: CorteQuincena = dineros({
  saldoAnterior: 120000,
  ingresos: 3080000,
  descuentos: 0,
  gastos: 1513400,
  pagosDeuda: 200000,
  transferidoEntrada: 0,
  transferidoSalida: 200000,
  sobrante: 1286600,
});

const cat = (id: string, nombre: string, tipo: Categoria['tipo']): Categoria => ({
  id,
  nombre,
  tipo,
  icono: '',
  orden: 0,
  archivada: false,
});

describe('FormularioConfirmacion', () => {
  const preparacion = {
    ocurrencia: { id: 'o30', fecha: f('2026-11-30'), monto: crearMonto(3000000) },
    fechasPosibles: [f('2026-11-29'), f('2026-11-30')],
  };
  const categorias = {
    INGRESO: [cat('horas', 'Horas extra', 'INGRESO'), cat('bono', 'Bono', 'INGRESO')],
    DESCUENTO: [cat('libranza', 'Libranza', 'DESCUENTO')],
    GASTO: [cat('ocio', 'Ocio', 'GASTO')],
  };
  const cuentas = [{ id: 'nequi', nombre: 'Nequi' }];

  test('confirma con fecha real y novedades, mostrando el corte', async () => {
    const onConfirmar = jest.fn();
    const previsualizar = jest.fn(() => corte);
    await render(
      <FormularioConfirmacion
        preparacion={preparacion}
        categorias={categorias}
        cuentas={cuentas}
        previsualizar={previsualizar}
        onConfirmar={onConfirmar}
        onCerrar={jest.fn()}
      />,
    );
    expect(screen.getAllByText('$ 1.286.600')).toHaveLength(2);
    await fireEvent.press(screen.getByRole('button', { name: 'No, otro valor' }));
    expect(screen.getByDisplayValue('$ 3.000.000')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Motivo'), 'Bono de fin de año');

    await fireEvent.press(screen.getByRole('radio', { name: 'Llegó el 29 nov' }));
    expect(previsualizar).toHaveBeenLastCalledWith('2026-11-29');

    await fireEvent.press(screen.getByRole('button', { name: 'Bono' }));
    await fireEvent.changeText(screen.getByLabelText('Valor de la novedad'), '250000');
    await fireEvent.press(screen.getByRole('button', { name: 'Agregar novedad' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Descuento' }));
    await fireEvent.changeText(screen.getByLabelText('Valor de la novedad'), '100000');
    await fireEvent.press(screen.getByRole('button', { name: 'Agregar novedad' }));
    expect(screen.getByText('$ 4.436.600')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar y hacer corte' }));
    expect(onConfirmar).toHaveBeenCalledWith({
      ocurrenciaId: 'o30',
      monto: 3000000,
      fechaReal: '2026-11-29',
      nota: 'Bono de fin de año',
      reparto: [],
      novedades: [
        { tipo: 'INGRESO', categoriaId: 'bono', monto: 250000 },
        { tipo: 'DESCUENTO', categoriaId: 'libranza', monto: 100000 },
      ],
    });
  });

  test('si recibió lo esperado, confirma con un solo toque', async () => {
    const onConfirmar = jest.fn();
    await render(
      <FormularioConfirmacion
        preparacion={preparacion}
        categorias={categorias}
        cuentas={cuentas}
        previsualizar={() => corte}
        onConfirmar={onConfirmar}
        onCerrar={jest.fn()}
      />,
    );
    expect(screen.getByText('$ 3.000.000')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Sí, confirmar' }));
    expect(onConfirmar).toHaveBeenCalledWith({
      ocurrenciaId: 'o30',
      monto: 3000000,
      fechaReal: '2026-11-30',
      nota: null,
      reparto: [],
      novedades: [],
    });
  });

  test('si el pago se retrasó, empieza en hoy y muestra primero los días recientes', async () => {
    const onConfirmar = jest.fn();
    await render(
      <FormularioConfirmacion
        preparacion={{
          ...preparacion,
          fechasPosibles: [f('2026-11-30'), f('2026-12-01'), f('2026-12-02')],
        }}
        categorias={categorias}
        cuentas={cuentas}
        previsualizar={() => corte}
        onConfirmar={onConfirmar}
        onCerrar={jest.fn()}
      />,
    );
    expect(screen.getAllByText(/^Llegó el/).map((t) => t.props.children)).toEqual([
      'Llegó el 2 dic',
      'Llegó el 1 dic',
      'Llegó el 30 nov',
    ]);
    await fireEvent.press(screen.getByRole('button', { name: 'Sí, confirmar' }));
    expect(onConfirmar).toHaveBeenCalledWith(expect.objectContaining({ fechaReal: '2026-12-02' }));
  });

  test('reparte el sobrante entre una cuenta y un gasto', async () => {
    const onConfirmar = jest.fn();
    await render(
      <FormularioConfirmacion
        preparacion={preparacion}
        categorias={categorias}
        cuentas={cuentas}
        previsualizar={() => corte}
        onConfirmar={onConfirmar}
        onCerrar={jest.fn()}
      />,
    );
    expect(screen.getByText('Te sobraron $ 1.286.600, ¿a dónde van?')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Valor a repartir'), '2000000');
    expect(screen.getByText('Supera lo que queda por repartir.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Valor a repartir'), '1000000');
    await fireEvent.press(screen.getByRole('button', { name: 'Agregar' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Un gasto' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Todo lo que queda' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Agregar' }));
    expect(screen.getByText('$ 0')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Sí, confirmar' }));
    expect(onConfirmar).toHaveBeenCalledWith(
      expect.objectContaining({
        reparto: [
          { tipo: 'TRANSFERENCIA', cuentaDestinoId: 'nequi', monto: 1000000 },
          { tipo: 'GASTO', categoriaId: 'ocio', monto: 286600 },
        ],
      }),
    );
  });

  test('el primer sueldo se confirma sin corte', async () => {
    await render(
      <FormularioConfirmacion
        preparacion={preparacion}
        categorias={categorias}
        cuentas={cuentas}
        previsualizar={() => null}
        onConfirmar={jest.fn()}
        onCerrar={jest.fn()}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'No, otro valor' }));
    expect(screen.getByRole('button', { name: 'Confirmar quincena' })).toBeTruthy();
    expect(screen.queryByText('Corte de la quincena que termina')).toBeNull();
  });

  test('si todavía no se puede, dice desde cuándo', async () => {
    await render(
      <FormularioConfirmacion
        preparacion={{ ...preparacion, fechasPosibles: [] }}
        categorias={categorias}
        cuentas={cuentas}
        previsualizar={() => null}
        onConfirmar={jest.fn()}
        onCerrar={jest.fn()}
      />,
    );
    expect(screen.getByText('Podrás confirmarla desde el 27 nov.')).toBeTruthy();
  });
});

describe('VistaQuincena', () => {
  const resumen = {
    ...corte,
    ...dineros({ disponible: 1840500, pendientes: 553900, teQuedaria: 1286600 }),
  } as ResumenQuincena;
  const datos: DatosQuincena = {
    hoy: f('2026-11-22'),
    periodo: abrirPeriodo(f('2026-11-15'), f('2026-11-15')),
    resumen,
    cortes: [{ id: 'c1', inicio: f('2026-10-31'), fin: f('2026-11-14') }],
    calendario: [
      {
        id: 'p1',
        nombre: 'Netflix',
        fecha: f('2026-11-25'),
        monto: crearMonto(38900),
        esSueldo: false,
        pagada: false,
        cuentaId: 'q',
      },
      {
        id: 's',
        nombre: 'Sueldo fin de mes',
        fecha: f('2026-11-30'),
        monto: crearMonto(3200000),
        esSueldo: true,
        pagada: false,
        cuentaId: 'q',
      },
    ],
    cuentas: [
      { id: 'q', nombre: 'Quincena' },
      { id: 'nequi', nombre: 'Nequi' },
    ],
    sueldoConfirmable: false,
    ultimoSueldo: { ocurrenciaId: 'o15', fechaReal: f('2026-11-15') },
  };

  test('muestra lo que te quedaría, el calendario y permite deshacer', async () => {
    const onDeshacer = jest.fn();
    const onPasarSobrante = jest.fn();
    const onMarcar = jest.fn();
    const onConfirmar = jest.fn();
    await render(
      <VistaQuincena
        datos={datos}
        seleccion={null}
        corte={null}
        onSeleccionar={jest.fn()}
        onPasarSobrante={onPasarSobrante}
        onConfirmar={onConfirmar}
        onDeshacer={onDeshacer}
        onMarcar={onMarcar}
        onDesmarcar={jest.fn()}
      />,
    );
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Marcar Netflix como pagado' }));
    expect(onMarcar).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('¿Cuánto pagaste de Netflix?'), '41900');
    await fireEvent.press(screen.getByRole('button', { name: 'Marcar pagado' }));
    expect(onMarcar).toHaveBeenCalledWith('p1', 41900, 'q');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Marcar Netflix como pagado' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Nequi' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Marcar pagado' }));
    expect(onMarcar).toHaveBeenLastCalledWith('p1', 38900, 'nequi');
    expect(screen.queryByRole('checkbox', { name: /Sueldo/ })).toBeNull();
    expect(screen.getByText('$ 1.286.600')).toBeTruthy();
    expect(screen.getByText('− $ 553.900')).toBeTruthy();
    expect(screen.getByText('Netflix')).toBeTruthy();
    expect(screen.getByText('+ $ 3.200.000')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Pasar sobrante a una cuenta' }));
    expect(onPasarSobrante).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Ya me pagaron' }));
    expect(onConfirmar).toHaveBeenCalled();
    await fireEvent.press(
      screen.getByRole('button', { name: 'Deshacer la confirmación del sueldo del 15 nov' }),
    );
    expect(onDeshacer).toHaveBeenCalled();
  });

  test('permite elegir una quincena anterior y ver su corte', async () => {
    const onSeleccionar = jest.fn();
    const { rerender } = await render(
      <VistaQuincena
        datos={datos}
        seleccion={null}
        corte={null}
        onSeleccionar={onSeleccionar}
        onPasarSobrante={jest.fn()}
        onConfirmar={jest.fn()}
        onDeshacer={jest.fn()}
        onMarcar={jest.fn()}
        onDesmarcar={jest.fn()}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: '31 oct – 14 nov' }));
    expect(onSeleccionar).toHaveBeenCalledWith('c1');

    await rerender(
      <VistaQuincena
        datos={datos}
        seleccion="c1"
        corte={{ periodo: datos.periodo, corte }}
        onSeleccionar={onSeleccionar}
        onPasarSobrante={jest.fn()}
        onConfirmar={jest.fn()}
        onDeshacer={jest.fn()}
        onMarcar={jest.fn()}
        onDesmarcar={jest.fn()}
      />,
    );
    expect(screen.getByText('Sobrante que pasó')).toBeTruthy();
    expect(screen.queryByText('Calendario de pagos')).toBeNull();
  });
});
