import { Bell } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { Card } from '@/ui/components/Card';
import { Chip } from '@/ui/components/Chip';
import { colores } from '@/ui/theme/tokens';

const HORAS = ['06:00', '08:00', '12:00', '18:00', '20:00'];

/** `18:00` → `6:00 p. m.` */
export function formatearHora(hora: string): string {
  const [h, m] = hora.split(':').map(Number);
  if (h === 12 && m === 0) return '12:00 m.';
  const sufijo = h < 12 ? 'a. m.' : 'p. m.';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${sufijo}`;
}

type Props = {
  hora: string;
  /** null mientras se consulta. */
  permiso: boolean | null;
  onHora: (hora: string) => void;
  onActivar: () => void;
};

export function AjustesAvisos({ hora, permiso, onHora, onActivar }: Props) {
  return (
    <Card className="gap-3">
      <View className="flex-row items-center gap-3">
        <Bell size={20} strokeWidth={1.8} color={colores.text} />
        <View className="flex-1 gap-0.5">
          <Text className="font-body-semibold text-[15px] text-text">Avisos</Text>
          <Text className="font-body text-[12px] text-text-muted">
            {permiso === false
              ? 'Desactivados: no te llegarán recordatorios'
              : `Te avisamos a las ${formatearHora(hora)}`}
          </Text>
        </View>
      </View>
      {permiso === false ? (
        <BotonPrincipal etiqueta="Activar avisos" onPress={onActivar} />
      ) : (
        <View accessibilityLabel="Hora de los avisos" className="flex-row flex-wrap gap-1.5">
          {HORAS.map((h) => (
            <Chip
              key={h}
              etiqueta={formatearHora(h)}
              seleccionado={h === hora}
              onPress={() => onHora(h)}
            />
          ))}
        </View>
      )}
    </Card>
  );
}
