import { router } from 'expo-router';
import { useState } from 'react';

import type { EntradaTransferencia } from '@/application/use-cases/movimientos';
import { casos } from '@/di/contenedor';
import { FormularioTransferencia } from '@/ui/features/cuentas/FormularioTransferencia';

export default function TransferirScreen() {
  const [{ cuentas }] = useState(() => casos().consultas.obtenerCuentas());
  const [{ hoy, fechaMinima }] = useState(() => casos().consultas.obtenerOpcionesRegistro());

  const transferir = (entrada: EntradaTransferencia) => {
    casos().movimientos.transferirEntreCuentas(entrada);
    router.back();
  };

  return (
    <FormularioTransferencia
      cuentas={cuentas}
      hoy={hoy}
      fechaMinima={fechaMinima}
      onTransferir={transferir}
      onCerrar={() => router.back()}
    />
  );
}
