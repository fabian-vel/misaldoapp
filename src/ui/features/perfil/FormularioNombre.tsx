import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { ErrorDominio } from '@/domain/errors/error-dominio';
import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { Card } from '@/ui/components/Card';
import { CampoTexto } from '@/ui/features/deudas/FormularioDeuda';

type Props = {
  titulo: string;
  inicial?: string;
  etiquetaBoton: string;
  onGuardar: (nombre: string) => void;
  onCancelar?: () => void;
};

export function FormularioNombre({
  titulo,
  inicial = '',
  etiquetaBoton,
  onGuardar,
  onCancelar,
}: Props) {
  const [nombre, setNombre] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const guardar = () => {
    try {
      onGuardar(nombre);
    } catch (e) {
      if (!(e instanceof ErrorDominio)) console.error(e);
      setError(e instanceof ErrorDominio ? e.message : 'No se pudo guardar. Intenta de nuevo.');
    }
  };
  return (
    <Card className="gap-4">
      <Text className="font-body-semibold text-[15px] text-text">{titulo}</Text>
      <CampoTexto etiqueta="Tu nombre" valor={nombre} onChange={setNombre} />
      {error ? <Text className="font-body text-[13px] text-text">{error}</Text> : null}
      <BotonPrincipal
        etiqueta={etiquetaBoton}
        onPress={guardar}
        deshabilitado={nombre.trim() === ''}
      />
      {onCancelar ? (
        <Pressable accessibilityRole="button" onPress={onCancelar} className="items-center py-2">
          <Text className="font-body-medium text-[14px] text-text-muted">Cancelar</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}
