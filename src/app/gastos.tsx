import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import { casos } from '@/di/contenedor';
import type { Fecha } from '@/domain/value-objects/fecha';
import { Screen } from '@/ui/components/Screen';
import { GastosDelMes } from '@/ui/features/gastos/GastosDelMes';
import { useConsulta } from '@/ui/hooks/use-consulta';

export default function GastosScreen() {
  const [mes, setMes] = useState<Fecha | undefined>(undefined);
  const leer = useCallback(() => casos().consultas.obtenerGastosDelMes(mes), [mes]);
  const [datos] = useConsulta(leer);
  return (
    <Screen titulo="Gastos" alVolver={() => router.back()}>
      <GastosDelMes datos={datos} onIrAMes={setMes} />
    </Screen>
  );
}
