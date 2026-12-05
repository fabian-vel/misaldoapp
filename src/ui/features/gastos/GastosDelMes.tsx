import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { DatosGastos } from '@/application/use-cases/consultas';
import type { Fecha } from '@/domain/value-objects/fecha';
import { Amount } from '@/ui/components/Amount';
import { Card } from '@/ui/components/Card';
import { EmptyState } from '@/ui/components/EmptyState';
import { ProgressBar } from '@/ui/components/ProgressBar';
import { formatearMes } from '@/ui/formato';
import { iconoPorNombre } from '@/ui/iconos';
import { colores } from '@/ui/theme/tokens';

function Flecha({
  etiqueta,
  destino,
  onIr,
}: {
  etiqueta: string;
  destino: Fecha | null;
  onIr: (f: Fecha) => void;
}) {
  const Icono = etiqueta === 'Mes anterior' ? ChevronLeft : ChevronRight;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: !destino }}
      disabled={!destino}
      onPress={() => destino && onIr(destino)}
      className="h-11 w-11 items-center justify-center rounded-full border border-border bg-surface"
    >
      <Icono size={20} strokeWidth={1.8} color={destino ? colores.text : colores.disabled} />
    </Pressable>
  );
}

type Props = { datos: DatosGastos; onIrAMes: (fecha: Fecha) => void };

export function GastosDelMes({ datos, onIrAMes }: Props) {
  // Las barras se comparan con la categoría más alta para que se note la diferencia.
  const mayor = datos.categorias[0]?.total ?? 0;
  return (
    <ScrollView contentContainerClassName="gap-4 pb-8 pt-5" showsVerticalScrollIndicator={false}>
      <View className="flex-row items-center justify-between">
        <Flecha etiqueta="Mes anterior" destino={datos.anterior} onIr={onIrAMes} />
        <Text className="font-body-semibold text-[16px] text-text">
          {formatearMes(datos.desde)}
        </Text>
        <Flecha etiqueta="Mes siguiente" destino={datos.siguiente} onIr={onIrAMes} />
      </View>

      <Card grande className="gap-1">
        <Text className="font-body text-[13px] text-text-muted">Gastaste este mes</Text>
        <Amount valor={datos.total} tamano="total" animado />
        <Text className="font-body text-[12px] text-text-dim">
          Incluye compras con tarjeta; los pagos de deudas no se suman.
        </Text>
      </Card>

      {datos.categorias.length === 0 ? (
        <EmptyState titulo="Sin gastos este mes" descripcion="Toca + para registrar un gasto." />
      ) : (
        <Card className="gap-4">
          {datos.categorias.map((c) => {
            const Icono = iconoPorNombre(c.icono);
            const parte = datos.total > 0 ? Math.round((c.total / datos.total) * 100) : 0;
            return (
              <View key={c.id} className="gap-2">
                <View className="flex-row items-center gap-3">
                  <Icono size={18} strokeWidth={1.8} color={colores['text-muted']} />
                  <Text numberOfLines={1} className="flex-1 font-body text-[15px] text-text">
                    {c.nombre}
                  </Text>
                  <Text className="font-body text-[12px] text-text-muted">{parte}%</Text>
                  <Amount valor={c.total} />
                </View>
                <ProgressBar valor={mayor > 0 ? c.total / mayor : 0} alto={6} />
              </View>
            );
          })}
        </Card>
      )}
    </ScrollView>
  );
}
