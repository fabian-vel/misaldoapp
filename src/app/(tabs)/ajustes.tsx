import { router, useFocusEffect } from 'expo-router';
import { Banknote, ChevronRight } from 'lucide-react-native';
import { useCallback, useState } from 'react';

import { casos } from '@/di/contenedor';
import { formatearDinero } from '@/domain/value-objects/dinero';
import { Card } from '@/ui/components/Card';
import { ListRow } from '@/ui/components/ListRow';
import { Screen } from '@/ui/components/Screen';
import { colores } from '@/ui/theme/tokens';

export default function AjustesScreen() {
  const [configuracion, setConfiguracion] = useState(() =>
    casos().quincena.obtenerConfiguracionSueldo(),
  );
  useFocusEffect(
    useCallback(() => setConfiguracion(casos().quincena.obtenerConfiguracionSueldo()), []),
  );

  const { montoQuincena, montoFinDeMes } = configuracion;
  const resumen =
    montoQuincena && montoFinDeMes
      ? `${formatearDinero(montoQuincena)} y ${formatearDinero(montoFinDeMes)}`
      : 'Sin configurar';

  return (
    <Screen titulo="Ajustes">
      <Card className="mt-5 py-1">
        <ListRow
          titulo="Sueldo y días de pago"
          subtitulo={resumen}
          Icono={Banknote}
          derecha={<ChevronRight size={18} strokeWidth={1.8} color={colores['text-dim']} />}
          onPress={() => router.push('/sueldo')}
        />
      </Card>
    </Screen>
  );
}
