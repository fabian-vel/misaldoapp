import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import {
  filtrarMovimientos,
  type DatosMovimientos,
  type MovimientoListado,
  type PeriodoFiltro,
  type TipoFiltro,
} from '@/application/use-cases/consultas';
import { Amount } from '@/ui/components/Amount';
import { Chip } from '@/ui/components/Chip';
import { EmptyState } from '@/ui/components/EmptyState';
import { ListRow } from '@/ui/components/ListRow';
import { Segmented } from '@/ui/components/Segmented';
import { formatearFechaLarga, formatearHoraRegistro } from '@/ui/formato';
import { iconoPorNombre } from '@/ui/iconos';

const TIPOS: readonly { valor: TipoFiltro; etiqueta: string }[] = [
  { valor: 'TODOS', etiqueta: 'Todos' },
  { valor: 'GASTO', etiqueta: 'Gastos' },
  { valor: 'INGRESO', etiqueta: 'Ingresos' },
  { valor: 'DESCUENTO', etiqueta: 'Descuentos' },
  { valor: 'TRANSFERENCIA', etiqueta: 'Transferencias' },
  { valor: 'PAGO_DEUDA', etiqueta: 'Pagos de deuda' },
  { valor: 'COMPRA_CREDITO', etiqueta: 'Con tarjeta' },
];

type Props = { datos: DatosMovimientos; onMovimiento: (m: MovimientoListado) => void };

export function MovimientosVista({ datos, onMovimiento }: Props) {
  const [periodo, setPeriodo] = useState<PeriodoFiltro>('QUINCENA');
  const [tipo, setTipo] = useState<TipoFiltro>('TODOS');
  const [cuentaId, setCuentaId] = useState<string | null>(null);
  const { movimientos, total } = filtrarMovimientos(datos, { periodo, tipo, cuentaId });

  const periodos: { valor: PeriodoFiltro; etiqueta: string }[] = [
    { valor: 'QUINCENA', etiqueta: 'Quincena' },
    ...(datos.periodos.anterior ? [{ valor: 'ANTERIOR' as const, etiqueta: 'Anterior' }] : []),
    { valor: 'MES', etiqueta: 'Mes' },
    { valor: 'TODO', etiqueta: 'Todo' },
  ];
  const dias = [...new Set(movimientos.map((m) => m.fecha))];

  return (
    <ScrollView contentContainerClassName="gap-4 pb-8 pt-5" showsVerticalScrollIndicator={false}>
      <Segmented
        opciones={periodos}
        valor={periodo}
        onChange={setPeriodo}
        etiquetaAccesible="Periodo"
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2"
      >
        {TIPOS.map((t) => (
          <Chip
            key={t.valor}
            etiqueta={t.etiqueta}
            seleccionado={tipo === t.valor}
            onPress={() => setTipo(t.valor)}
          />
        ))}
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2"
      >
        <Chip
          etiqueta="Todas las cuentas"
          seleccionado={cuentaId === null}
          onPress={() => setCuentaId(null)}
        />
        {datos.cuentas.map((c) => (
          <Chip
            key={c.id}
            etiqueta={c.nombre}
            seleccionado={cuentaId === c.id}
            onPress={() => setCuentaId(c.id)}
          />
        ))}
      </ScrollView>

      <View className="flex-row items-center justify-between">
        <Text className="font-body text-[13px] text-text-muted">
          {movimientos.length === 1 ? '1 movimiento' : `${movimientos.length} movimientos`}
        </Text>
        {total !== null ? <Amount valor={total} tamano="destacado" /> : null}
      </View>

      {movimientos.length === 0 ? (
        <EmptyState titulo="No hay movimientos" descripcion="Prueba con otro periodo o filtro." />
      ) : (
        dias.map((dia) => (
          <View key={dia} className="gap-1">
            <Text className="font-body-semibold text-[12px] uppercase text-text-dim">
              {formatearFechaLarga(dia)}
            </Text>
            {movimientos
              .filter((m) => m.fecha === dia)
              .map((m) => (
                <ListRow
                  key={m.id}
                  titulo={m.titulo}
                  subtitulo={[m.cuenta, formatearHoraRegistro(m.creadoEn), m.nota]
                    .filter(Boolean)
                    .join(' · ')}
                  Icono={iconoPorNombre(m.icono)}
                  onPress={() => onMovimiento(m)}
                  derecha={
                    <Amount
                      valor={m.monto}
                      signo={
                        m.tipo === 'INGRESO'
                          ? 'ingreso'
                          : m.tipo === 'TRANSFERENCIA'
                            ? undefined
                            : 'gasto'
                      }
                    />
                  }
                />
              ))}
          </View>
        ))
      )}
    </ScrollView>
  );
}
