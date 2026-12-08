import { CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { diferenciaDias, sumarDias, type Fecha } from '@/domain/value-objects/fecha';
import { formatearFechaRelativa } from '@/ui/formato';

import { Chip } from './Chip';

type Props = {
  hoy: Fecha;
  /** Primer día permitido: el inicio de la quincena abierta. */
  fechaMinima: Fecha;
  valor: Fecha;
  onChange: (fecha: Fecha) => void;
};

/** Chip con la fecha elegida; al tocarlo muestra los días de la quincena abierta, de hoy hacia atrás. */
export function SelectorFecha({ hoy, fechaMinima, valor, onChange }: Props) {
  const [abierto, setAbierto] = useState(false);
  const fechas = Array.from({ length: Math.max(diferenciaDias(fechaMinima, hoy), 0) + 1 }, (_, i) =>
    sumarDias(hoy, -i),
  );
  return (
    <View className="items-center gap-2">
      <Chip
        etiqueta={`${formatearFechaRelativa(valor, hoy)} · cambiar`}
        Icono={CalendarDays}
        seleccionado={abierto}
        onPress={() => setAbierto(!abierto)}
      />
      {abierto ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-1.5"
        >
          {fechas.map((f) => (
            <Chip
              key={f}
              etiqueta={formatearFechaRelativa(f, hoy)}
              seleccionado={f === valor}
              onPress={() => {
                onChange(f);
                setAbierto(false);
              }}
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}
