import { router } from 'expo-router';
import { useState } from 'react';

import type { EntradaSueldo } from '@/application/use-cases/quincena';
import { activarAvisos, casos } from '@/di/contenedor';
import { Screen } from '@/ui/components/Screen';
import { FormularioSueldo } from '@/ui/features/ajustes/FormularioSueldo';

export default function SueldoScreen() {
  const [configuracion, setConfiguracion] = useState(() =>
    casos().quincena.obtenerConfiguracionSueldo(),
  );

  const guardar = (entrada: EntradaSueldo) => {
    casos().quincena.configurarSueldo(entrada);
    void activarAvisos();
    setConfiguracion(casos().quincena.obtenerConfiguracionSueldo());
    // La primera vez se pregunta por la quincena que ya va en curso.
    if (casos().quincena.prepararInicio()) router.push('/empezar-quincena');
  };

  return (
    <Screen titulo="Sueldo" alVolver={() => router.back()}>
      <FormularioSueldo configuracion={configuracion} onGuardar={guardar} />
    </Screen>
  );
}
