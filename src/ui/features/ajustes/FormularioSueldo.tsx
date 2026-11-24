import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { ConfiguracionSueldo, EntradaSueldo } from '@/application/use-cases/quincena';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { crearDinero, formatearDinero, type Dinero } from '@/domain/value-objects/dinero';
import { Amount } from '@/ui/components/Amount';
import { Card } from '@/ui/components/Card';
import { ListRow } from '@/ui/components/ListRow';
import { formatearFechaCorta } from '@/ui/formato';
import { colores } from '@/ui/theme/tokens';

const aDigitos = (monto: Dinero | null) => (monto ? String(monto) : '');
const limpiar = (texto: string) => texto.replace(/\D/g, '').replace(/^0+/, '').slice(0, 10);

function CampoMonto(props: { etiqueta: string; digitos: string; onChange: (d: string) => void }) {
  return (
    <View className="gap-1.5">
      <Text className="font-body text-[12px] text-text-muted">{props.etiqueta}</Text>
      <TextInput
        accessibilityLabel={props.etiqueta}
        keyboardType="number-pad"
        placeholder="$ 0"
        placeholderTextColor={colores.disabled}
        value={props.digitos ? formatearDinero(crearDinero(Number(props.digitos))) : ''}
        onChangeText={(texto) => props.onChange(limpiar(texto))}
        className="h-14 rounded-tile border border-border bg-surface px-4 font-display text-[20px] text-text"
        style={{ fontVariant: ['tabular-nums'] }}
      />
    </View>
  );
}

type Props = {
  configuracion: ConfiguracionSueldo;
  onGuardar: (entrada: EntradaSueldo) => void;
};

export function FormularioSueldo({ configuracion, onGuardar }: Props) {
  const [quincena, setQuincena] = useState(aDigitos(configuracion.montoQuincena));
  const [finDeMes, setFinDeMes] = useState(aDigitos(configuracion.montoFinDeMes));
  const [mensaje, setMensaje] = useState<string | null>(null);
  const valido = quincena !== '' && finDeMes !== '';

  const guardar = () => {
    try {
      onGuardar({ montoQuincena: Number(quincena), montoFinDeMes: Number(finDeMes) });
      setMensaje('Listo. Tus próximas quincenas quedaron programadas.');
    } catch (error) {
      if (!(error instanceof ErrorDominio)) console.error(error);
      setMensaje(
        error instanceof ErrorDominio ? error.message : 'No se pudo guardar. Intenta de nuevo.',
      );
    }
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="gap-5 pb-10 pt-6"
      showsVerticalScrollIndicator={false}
    >
      <Text className="font-body text-[13px] text-text-muted">
        Te pagan el 15 y el último día de cada mes. Si llega un día antes, lo confirmas con la fecha
        real.
      </Text>
      <CampoMonto etiqueta="Quincena del 15" digitos={quincena} onChange={setQuincena} />
      <CampoMonto etiqueta="Quincena de fin de mes" digitos={finDeMes} onChange={setFinDeMes} />

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !valido }}
        disabled={!valido}
        onPress={guardar}
        className={`h-14 items-center justify-center rounded-tile ${
          valido ? 'bg-accent' : 'bg-surface-2'
        }`}
      >
        <Text
          className={`font-body-semibold text-[16px] ${valido ? 'text-on-accent' : 'text-text-dim'}`}
        >
          Guardar
        </Text>
      </Pressable>

      {mensaje ? (
        <Text accessibilityLiveRegion="polite" className="font-body text-[13px] text-text">
          {mensaje}
        </Text>
      ) : null}

      {configuracion.proximos.length > 0 ? (
        <View className="gap-2">
          <Text className="font-body-semibold text-[16px] text-text">Próximas quincenas</Text>
          <Card className="py-1">
            {configuracion.proximos.map((pago) => (
              <ListRow
                key={pago.id}
                titulo={formatearFechaCorta(pago.fecha)}
                subtitulo="Por confirmar"
                derecha={<Amount valor={pago.monto} signo="ingreso" className="text-accent" />}
              />
            ))}
          </Card>
        </View>
      ) : null}
    </ScrollView>
  );
}
