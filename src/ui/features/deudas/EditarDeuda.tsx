import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { DetalleDeuda, EdicionDeuda } from '@/application/use-cases/deudas';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { formatearDinero } from '@/domain/value-objects/dinero';
import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { CampoMonto } from '@/ui/components/CampoMonto';
import { Card } from '@/ui/components/Card';
import { Chip } from '@/ui/components/Chip';

import { CampoTexto, soloDigitos } from './FormularioDeuda';

type Props = {
  detalle: DetalleDeuda;
  onGuardar: (cambios: EdicionDeuda) => void;
  onCancelar: () => void;
};

export function EditarDeuda({ detalle, onGuardar, onCancelar }: Props) {
  const [nombre, setNombre] = useState(detalle.nombre);
  const [acreedor, setAcreedor] = useState(detalle.acreedor ?? '');
  const [finDeMes, setFinDeMes] = useState(detalle.diaPago === 'ULTIMO');
  const [dia, setDia] = useState(
    typeof detalle.diaPago === 'number' ? String(detalle.diaPago) : '',
  );
  const [refinanciada, setRefinanciada] = useState(false);
  const [cuota, setCuota] = useState('');
  const [error, setError] = useState<string | null>(null);

  const tieneDia = detalle.diaPago !== null;
  const valido =
    nombre.trim() !== '' && (!tieneDia || finDeMes || dia !== '') && (!refinanciada || !!cuota);

  const guardar = () => {
    try {
      onGuardar({
        nombre,
        acreedor: acreedor || null,
        ...(tieneDia ? { diaPago: finDeMes ? 'ULTIMO' : Number(dia) } : {}),
        ...(refinanciada ? { cuotaRefinanciada: Number(cuota) } : {}),
      });
    } catch (e) {
      if (!(e instanceof ErrorDominio)) console.error(e);
      setError(e instanceof ErrorDominio ? e.message : 'No se pudo guardar. Intenta de nuevo.');
    }
  };

  return (
    <Card className="gap-4">
      <CampoTexto etiqueta="Nombre" valor={nombre} onChange={setNombre} />
      <CampoTexto etiqueta="Entidad (opcional)" valor={acreedor} onChange={setAcreedor} />
      {tieneDia ? (
        <View className="gap-2">
          <CampoTexto
            etiqueta="Día de pago"
            numerico
            placeholder="1 a 31"
            valor={finDeMes ? '' : dia}
            onChange={(t) => {
              setFinDeMes(false);
              setDia(soloDigitos(t, 2));
            }}
          />
          <View className="flex-row">
            <Chip
              etiqueta="Fin de mes"
              seleccionado={finDeMes}
              onPress={() => setFinDeMes(!finDeMes)}
            />
          </View>
        </View>
      ) : null}

      <View className="gap-2">
        <View className="flex-row">
          <Chip
            etiqueta="Refinanciada"
            seleccionado={refinanciada}
            onPress={() => setRefinanciada(!refinanciada)}
          />
        </View>
        {refinanciada ? (
          <CampoMonto etiqueta="Nueva cuota" digitos={cuota} onChange={setCuota} />
        ) : (
          <Text className="font-body text-[12px] text-text-muted">
            Cuota {detalle.cuota ? formatearDinero(detalle.cuota) : 'sin definir'}. Solo se cambia
            si marcas la deuda como refinanciada; aplica a las cuotas que faltan.
          </Text>
        )}
      </View>

      {error ? <Text className="font-body text-[13px] text-text">{error}</Text> : null}
      <BotonPrincipal etiqueta="Guardar cambios" onPress={guardar} deshabilitado={!valido} />
      <Pressable accessibilityRole="button" onPress={onCancelar} className="items-center py-2">
        <Text className="font-body-medium text-[14px] text-text-muted">Cancelar</Text>
      </Pressable>
    </Card>
  );
}
