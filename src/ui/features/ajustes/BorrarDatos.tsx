import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { Card } from '@/ui/components/Card';
import { CampoTexto } from '@/ui/features/deudas/FormularioDeuda';

const PALABRA = 'BORRAR';

type Props = {
  onExportar: () => void;
  onBorrar: () => void;
  onCancelar: () => void;
};

/** Confirmación para empezar de cero: sugiere un backup y pide escribir la palabra. */
export function BorrarDatos({ onExportar, onBorrar, onCancelar }: Props) {
  const [texto, setTexto] = useState('');
  return (
    <Card className="mt-4 gap-4">
      <Text className="font-body-semibold text-[15px] text-text">¿Borrar todos los datos?</Text>
      <Text className="font-body text-[13px] text-text-muted">
        Se borran tu sueldo, movimientos, deudas, cuentas y ajustes. La app queda como recién
        instalada. No se puede deshacer.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={onExportar}
        className="h-11 items-center justify-center rounded-tile border border-border"
      >
        <Text className="font-body-medium text-[14px] text-text">Exportar backup primero</Text>
      </Pressable>
      <CampoTexto
        etiqueta={`Escribe ${PALABRA} para confirmar`}
        valor={texto}
        onChange={setTexto}
        placeholder={PALABRA}
      />
      <BotonPrincipal
        etiqueta="Borrar todo"
        onPress={onBorrar}
        deshabilitado={texto.trim().toUpperCase() !== PALABRA}
      />
      <Pressable accessibilityRole="button" onPress={onCancelar} className="items-center py-2">
        <Text className="font-body-medium text-[14px] text-text-muted">Cancelar</Text>
      </Pressable>
    </Card>
  );
}
