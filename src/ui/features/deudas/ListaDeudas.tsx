import { Plus } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { DeudaResumida } from '@/application/use-cases/deudas';
import { formatearDinero, type Dinero } from '@/domain/value-objects/dinero';
import { Amount } from '@/ui/components/Amount';
import { Card } from '@/ui/components/Card';
import { EmptyState } from '@/ui/components/EmptyState';
import { ProgressBar } from '@/ui/components/ProgressBar';
import { formatearFechaRelativa } from '@/ui/formato';
import type { Fecha } from '@/domain/value-objects/fecha';
import { colores } from '@/ui/theme/tokens';

export const porcentaje = (fraccion: number) => `${Math.round(fraccion * 100)}%`;

function subtitulo(deuda: DeudaResumida, hoy: Fecha): string {
  if (deuda.estado === 'SALDADA') return 'Saldada';
  const partes = [];
  if (deuda.cuota) partes.push(`Cuota ${formatearDinero(deuda.cuota)}`);
  if (deuda.proximoPago) partes.push(formatearFechaRelativa(deuda.proximoPago.fecha, hoy));
  if (partes.length === 0) {
    partes.push(deuda.tipo === 'TARJETA_CREDITO' ? 'Tarjeta de crédito' : 'Sin cuota fija');
  }
  return partes.join(' · ');
}

type Props = {
  hoy: Fecha;
  totalDebe: Dinero;
  totalPagado: Dinero;
  progreso: number;
  deudas: readonly DeudaResumida[];
  onAbrir: (deudaId: string) => void;
  onAgregar: () => void;
};

export function ListaDeudas({
  hoy,
  totalDebe,
  totalPagado,
  progreso,
  deudas,
  onAbrir,
  onAgregar,
}: Props) {
  // La de pago más próximo se resalta.
  const proxima = deudas
    .filter((d) => d.proximoPago)
    .sort((a, b) => (a.proximoPago?.fecha ?? '').localeCompare(b.proximoPago?.fecha ?? ''))[0];

  return (
    <ScrollView contentContainerClassName="gap-4 pb-8 pt-5" showsVerticalScrollIndicator={false}>
      {deudas.length === 0 ? (
        <EmptyState
          titulo="Sin deudas registradas"
          descripcion="Agrega tus préstamos y tarjetas para ver cuánto debes y cuándo pagar."
        />
      ) : (
        <Card grande className="gap-3.5">
          <Text className="font-body text-[13px] text-text-muted">Debes en total</Text>
          <Amount valor={totalDebe} tamano="total" animado />
          <ProgressBar valor={progreso} />
          <View className="flex-row items-center justify-between">
            <Text className="font-body text-[13px] text-text-muted">
              Pagado:{' '}
              <Text className="font-body-semibold text-text">{formatearDinero(totalPagado)}</Text>
            </Text>
            <Text className="font-body-semibold text-[13px] text-accent">
              {porcentaje(progreso)}
            </Text>
          </View>
        </Card>
      )}

      {deudas.map((deuda) => {
        const resaltada = deuda.id === proxima?.id;
        const saldada = deuda.estado === 'SALDADA';
        return (
          <Pressable
            key={deuda.id}
            accessibilityRole="button"
            accessibilityLabel={`${deuda.nombre}, saldo ${formatearDinero(deuda.saldo)}`}
            onPress={() => onAbrir(deuda.id)}
            className={`gap-3 rounded-card border bg-surface p-4 ${
              resaltada ? 'border-accent' : 'border-border-subtle'
            }`}
          >
            <View className="flex-row items-start justify-between gap-3">
              <View className="flex-1 gap-0.5">
                <Text numberOfLines={1} className="font-body-semibold text-[15px] text-text">
                  {deuda.nombre}
                </Text>
                <Text
                  className={`text-[12px] ${
                    resaltada ? 'font-body-semibold text-accent' : 'font-body text-text-muted'
                  }`}
                >
                  {subtitulo(deuda, hoy)}
                </Text>
              </View>
              <Amount
                valor={deuda.saldo}
                tamano="destacado"
                className={saldada ? 'text-text-dim' : 'text-text'}
              />
            </View>
            <ProgressBar valor={deuda.progreso} alto={6} />
            <Text className="font-body text-[12px] text-text-muted">
              {porcentaje(deuda.progreso)} pagado de {formatearDinero(deuda.montoInicial)}
            </Text>
          </Pressable>
        );
      })}

      <Pressable
        accessibilityRole="button"
        onPress={onAgregar}
        className="h-[52px] flex-row items-center justify-center gap-2 rounded-tile border border-dashed border-border"
      >
        <Plus size={18} strokeWidth={2} color={colores['text-muted']} />
        <Text className="font-body-medium text-[14px] text-text-muted">Agregar deuda</Text>
      </Pressable>
    </ScrollView>
  );
}
