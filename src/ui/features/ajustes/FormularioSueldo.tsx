import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';

import type { ConfiguracionSueldo, EntradaSueldo } from '@/application/use-cases/quincena';
import type { MedioPago } from '@/domain/entities/movimiento';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { Amount } from '@/ui/components/Amount';
import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { CampoMonto } from '@/ui/components/CampoMonto';
import { Card } from '@/ui/components/Card';
import { Chip } from '@/ui/components/Chip';
import { ListRow } from '@/ui/components/ListRow';
import { formatearFechaCorta } from '@/ui/formato';
import { colores } from '@/ui/theme/tokens';

const MEDIOS: { valor: MedioPago; etiqueta: string }[] = [
  { valor: 'DEBITO', etiqueta: 'Cuenta bancaria' },
  { valor: 'BILLETERA', etiqueta: 'Billetera digital' },
  { valor: 'EFECTIVO', etiqueta: 'Efectivo' },
];

type Props = {
  configuracion: ConfiguracionSueldo;
  onGuardar: (entrada: EntradaSueldo) => void;
};

export function FormularioSueldo({ configuracion, onGuardar }: Props) {
  // Decisión del usuario: los montos arrancan vacíos; los vigentes se ven en "Próximas quincenas".
  const [quincena, setQuincena] = useState('');
  const [finDeMes, setFinDeMes] = useState('');
  const [medio, setMedio] = useState<MedioPago | null>(configuracion.medioPago);
  const [nombre, setNombre] = useState(configuracion.nombreBolsa);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const valido = quincena !== '' && finDeMes !== '' && medio !== null;

  const guardar = () => {
    if (!medio) return;
    try {
      onGuardar({
        montoQuincena: Number(quincena),
        montoFinDeMes: Number(finDeMes),
        medioPago: medio,
        nombreBolsa: nombre,
      });
      // Decisión del usuario: tras guardar, el formulario queda limpio; el vigente se ve abajo.
      setQuincena('');
      setFinDeMes('');
      setMensaje('Guardado. Tus próximas quincenas quedaron programadas.');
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
        Te pagan el 15 y el último día de cada mes. Si llega hasta 3 días antes, lo confirmas con la
        fecha real.
      </Text>
      <CampoMonto etiqueta="Quincena del 15" digitos={quincena} onChange={setQuincena} />
      <CampoMonto etiqueta="Quincena de fin de mes" digitos={finDeMes} onChange={setFinDeMes} />
      <View className="gap-2">
        <Text className="font-body text-[12px] text-text-muted">¿Dónde te llega?</Text>
        <View className="flex-row flex-wrap gap-2">
          {MEDIOS.map((m) => (
            <Chip
              key={m.valor}
              etiqueta={m.etiqueta}
              seleccionado={medio === m.valor}
              onPress={() => setMedio(m.valor)}
            />
          ))}
        </View>
        <Text className="font-body text-[12px] text-text-muted">
          Si lo cambias, aplica desde la próxima quincena que confirmes.
        </Text>
      </View>
      <View className="gap-1.5">
        <Text className="font-body text-[12px] text-text-muted">Nombre</Text>
        <TextInput
          accessibilityLabel="Nombre"
          placeholder="Ej. Débito Bancolombia, Nequi"
          placeholderTextColor={colores.disabled}
          value={nombre}
          onChangeText={setNombre}
          className="h-12 rounded-tile border border-border bg-bg px-4 font-body text-[15px] text-text"
        />
        <Text className="font-body text-[12px] text-text-muted">
          Es el nombre de tu bolsa Quincena en Cuentas y billeteras.
        </Text>
      </View>

      <BotonPrincipal etiqueta="Guardar" onPress={guardar} deshabilitado={!valido} />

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
