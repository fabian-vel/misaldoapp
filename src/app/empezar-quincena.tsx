import { router } from 'expo-router';
import { useState } from 'react';

import type { EntradaInicio } from '@/application/use-cases/quincena';
import { casos } from '@/di/contenedor';
import { EmptyState } from '@/ui/components/EmptyState';
import { Screen } from '@/ui/components/Screen';
import { FormularioInicioQuincena } from '@/ui/features/quincena/FormularioInicioQuincena';

export default function EmpezarQuincenaScreen() {
  const [preparacion] = useState(() => casos().quincena.prepararInicio());

  const empezar = (entrada: EntradaInicio) => {
    casos().quincena.iniciarQuincenaEnCurso(entrada);
    router.dismissTo('/');
  };

  return (
    <Screen titulo="Tu quincena" alVolver={() => router.back()}>
      {preparacion ? (
        <FormularioInicioQuincena
          preparacion={preparacion}
          onEmpezar={empezar}
          onTodaviaNo={() => router.dismissTo('/')}
        />
      ) : (
        <EmptyState
          titulo="Ya empezaste"
          descripcion="Tu quincena en curso ya está registrada. Confirma la siguiente cuando llegue."
        />
      )}
    </Screen>
  );
}
