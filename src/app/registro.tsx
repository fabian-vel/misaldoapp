import { router } from 'expo-router';
import { useState } from 'react';

import type { EntradaMovimiento } from '@/application/use-cases/movimientos';
import { casos } from '@/di/contenedor';
import { FormularioRegistro } from '@/ui/features/registro/FormularioRegistro';

export default function RegistroScreen() {
  const [opciones] = useState(() => casos().consultas.obtenerOpcionesRegistro());

  const guardar = (entrada: EntradaMovimiento) => {
    casos().movimientos.registrarMovimiento(entrada);
    router.back();
  };

  return (
    <FormularioRegistro opciones={opciones} onGuardar={guardar} onCerrar={() => router.back()} />
  );
}
