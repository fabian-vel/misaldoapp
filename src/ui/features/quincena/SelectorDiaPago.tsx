import { ScrollView } from 'react-native';

import type { Fecha } from '@/domain/value-objects/fecha';
import { Segmented } from '@/ui/components/Segmented';
import { formatearFechaCorta } from '@/ui/formato';

type Props = {
  /** En orden; se muestran del más reciente al más antiguo. */
  fechas: readonly Fecha[];
  valor: Fecha;
  onChange: (fecha: Fecha) => void;
};

/** Día en que llegó el sueldo. Se desliza: si el pago se retrasa, los días no caben en pantalla. */
export function SelectorDiaPago({ fechas, valor, onChange }: Props) {
  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
    >
      <Segmented
        etiquetaAccesible="Fecha en que llegó el pago"
        valor={valor}
        onChange={onChange}
        opciones={[...fechas].reverse().map((f) => ({
          valor: f,
          etiqueta: `Llegó el ${formatearFechaCorta(f)}`,
        }))}
      />
    </ScrollView>
  );
}
