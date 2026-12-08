import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';

import type { EntradaDeuda } from '@/application/use-cases/deudas';
import type { TipoDeuda } from '@/domain/entities/deuda';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { crearDinero } from '@/domain/value-objects/dinero';
import { Amount } from '@/ui/components/Amount';
import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { CampoMonto } from '@/ui/components/CampoMonto';
import { Card } from '@/ui/components/Card';
import { Chip } from '@/ui/components/Chip';
import { Segmented } from '@/ui/components/Segmented';
import { colores } from '@/ui/theme/tokens';

const TIPOS: { valor: TipoDeuda; etiqueta: string }[] = [
  { valor: 'PRESTAMO', etiqueta: 'Préstamo' },
  { valor: 'TARJETA_CREDITO', etiqueta: 'Tarjeta' },
  { valor: 'OTRA', etiqueta: 'Otra' },
];

export const soloDigitos = (texto: string, max: number) => texto.replace(/\D/g, '').slice(0, max);

export function CampoTexto(props: {
  etiqueta: string;
  valor: string;
  onChange: (valor: string) => void;
  placeholder?: string;
  numerico?: boolean;
}) {
  return (
    <View className="gap-1.5">
      <Text className="font-body text-[12px] text-text-muted">{props.etiqueta}</Text>
      <TextInput
        accessibilityLabel={props.etiqueta}
        placeholder={props.placeholder}
        placeholderTextColor={colores.disabled}
        keyboardType={props.numerico ? 'number-pad' : 'default'}
        value={props.valor}
        onChangeText={props.onChange}
        className="h-12 rounded-tile border border-border bg-surface px-4 font-body text-[15px] text-text"
      />
    </View>
  );
}

export function FormularioDeuda({ onCrear }: { onCrear: (entrada: EntradaDeuda) => void }) {
  const [nombre, setNombre] = useState('');
  const [acreedor, setAcreedor] = useState('');
  const [tipo, setTipo] = useState<TipoDeuda>('PRESTAMO');
  const [cuota, setCuota] = useState('');
  const [cuotas, setCuotas] = useState('');
  const [saldo, setSaldo] = useState('');
  const [original, setOriginal] = useState('');
  const [dia, setDia] = useState('');
  const [finDeMes, setFinDeMes] = useState(false);
  const [cupo, setCupo] = useState('');
  const [corte, setCorte] = useState('');
  const [error, setError] = useState<string | null>(null);

  const esPrestamo = tipo === 'PRESTAMO';
  const esTarjeta = tipo === 'TARJETA_CREDITO';
  const saldoActual = esPrestamo
    ? Number(cuota || '0') * Number(cuotas || '0')
    : Number(saldo || '0');
  const diaPago = finDeMes ? 'ULTIMO' : dia ? Number(dia) : null;
  const valido =
    nombre.trim() !== '' &&
    (esTarjeta
      ? corte !== '' && diaPago !== null
      : esPrestamo
        ? cuota !== '' && cuotas !== ''
        : saldo !== '');

  const guardar = () => {
    try {
      if (esTarjeta) {
        onCrear({
          nombre,
          acreedor: acreedor || null,
          tipo,
          saldoActual: 0,
          cupo: cupo ? Number(cupo) : null,
          diaCorte: Number(corte),
          diaPago,
        });
        return;
      }
      onCrear({
        nombre,
        acreedor: acreedor || null,
        tipo,
        saldoActual,
        montoInicial: original ? Number(original) : null,
        cuota: cuota ? Number(cuota) : null,
        diaPago: cuota ? diaPago : null,
      });
    } catch (e) {
      if (!(e instanceof ErrorDominio)) console.error(e);
      setError(e instanceof ErrorDominio ? e.message : 'No se pudo guardar. Intenta de nuevo.');
    }
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="gap-4 pb-10 pt-5"
      showsVerticalScrollIndicator={false}
    >
      <Segmented
        etiquetaAccesible="Tipo de deuda"
        opciones={TIPOS}
        valor={tipo}
        onChange={setTipo}
      />
      <CampoTexto
        etiqueta="Nombre"
        placeholder="Ej. Préstamo moto"
        valor={nombre}
        onChange={setNombre}
      />
      <CampoTexto
        etiqueta="Entidad (opcional)"
        placeholder="Ej. Banco"
        valor={acreedor}
        onChange={setAcreedor}
      />

      {esPrestamo ? (
        <>
          <CampoMonto etiqueta="Cuota mensual" digitos={cuota} onChange={setCuota} />
          <CampoTexto
            etiqueta="Cuotas que faltan"
            numerico
            valor={cuotas}
            onChange={(t) => setCuotas(soloDigitos(t, 3))}
          />
          <Card className="gap-1">
            <Text className="font-body text-[13px] text-text-muted">Saldo a registrar</Text>
            <Amount valor={crearDinero(saldoActual)} tamano="total" />
            <Text className="font-body text-[12px] text-text-muted">
              Cuota × cuotas que faltan. Ya incluye intereses.
            </Text>
          </Card>
        </>
      ) : esTarjeta ? (
        <>
          <CampoMonto etiqueta="Cupo (opcional)" digitos={cupo} onChange={setCupo} />
          <CampoTexto
            etiqueta="Día de corte"
            numerico
            placeholder="1 a 31"
            valor={corte}
            onChange={(t) => setCorte(soloDigitos(t, 2))}
          />
          <Text className="font-body text-[12px] text-text-muted">
            La cuota de cada mes se calcula con tus compras y su número de cuotas. Las compras que
            ya vienes pagando las agregas después en la tarjeta, como compras en curso.
          </Text>
        </>
      ) : (
        <>
          <CampoMonto etiqueta="Saldo actual" digitos={saldo} onChange={setSaldo} />
          <CampoMonto etiqueta="Cuota mensual (opcional)" digitos={cuota} onChange={setCuota} />
        </>
      )}

      {esTarjeta ? null : (
        <CampoMonto
          etiqueta="Valor original (opcional)"
          digitos={original}
          onChange={setOriginal}
        />
      )}

      {cuota || esTarjeta ? (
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
          <Text className="font-body text-[12px] text-text-muted">
            Con el día de pago, la cuota aparece en tu quincena y te avisamos un día antes.
          </Text>
        </View>
      ) : null}

      {error ? <Text className="font-body text-[13px] text-text">{error}</Text> : null}
      <BotonPrincipal etiqueta="Guardar deuda" onPress={guardar} deshabilitado={!valido} />
    </ScrollView>
  );
}
