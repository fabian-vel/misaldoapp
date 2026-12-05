import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { casos } from '@/di/contenedor';
import { vibrarAlGuardar } from '@/ui/haptico';
import {
  FormularioRegistro,
  type EntradaRegistro,
} from '@/ui/features/registro/FormularioRegistro';

export default function RegistroScreen() {
  const { pagar, tarjeta } = useLocalSearchParams<{ pagar?: string; tarjeta?: string }>();
  const [opciones] = useState(() => casos().consultas.obtenerOpcionesRegistro());

  const guardar = (entrada: EntradaRegistro) => {
    if (entrada.clase === 'pago') casos().deudas.registrarPagoDeuda(entrada.datos);
    else if (entrada.clase === 'compra') casos().deudas.registrarCompraCredito(entrada.datos);
    else casos().movimientos.registrarMovimiento(entrada.datos);
    vibrarAlGuardar();
    router.back();
  };

  return (
    <FormularioRegistro
      opciones={opciones}
      inicial={{ pagarDeudaId: pagar, tarjetaId: tarjeta }}
      onGuardar={guardar}
      onCerrar={() => router.back()}
    />
  );
}
