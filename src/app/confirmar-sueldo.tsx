import { router } from 'expo-router';
import { useState } from 'react';

import type { EntradaConfirmacion } from '@/application/use-cases/quincena';
import { casos } from '@/di/contenedor';
import type { Fecha } from '@/domain/value-objects/fecha';
import { EmptyState } from '@/ui/components/EmptyState';
import { Screen } from '@/ui/components/Screen';
import { FormularioConfirmacion } from '@/ui/features/quincena/FormularioConfirmacion';

export default function ConfirmarSueldoScreen() {
  const [preparacion] = useState(() => casos().quincena.prepararConfirmacion());
  const [opciones] = useState(() => casos().consultas.obtenerOpcionesRegistro());

  if (!preparacion) {
    return (
      <Screen titulo="Confirmar quincena" alVolver={() => router.back()}>
        <EmptyState
          titulo="No hay quincenas por confirmar"
          descripcion="Configura tu sueldo en Ajustes para programarlas."
        />
      </Screen>
    );
  }

  const confirmar = (entrada: EntradaConfirmacion) => {
    casos().quincena.confirmarSueldo(entrada);
    router.back();
  };

  return (
    <FormularioConfirmacion
      preparacion={preparacion}
      categorias={opciones.categorias}
      // La bolsa va primero: el sobrante sale de ella.
      cuentas={opciones.cuentas.slice(1)}
      previsualizar={(fecha: Fecha) => casos().quincena.previsualizarCorte(fecha)}
      onConfirmar={confirmar}
      onCerrar={() => router.back()}
    />
  );
}
