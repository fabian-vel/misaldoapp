import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CuentaConSaldo } from '@/application/use-cases/consultas';
import type { EntradaTransferencia } from '@/application/use-cases/movimientos';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { crearDinero, formatearDinero } from '@/domain/value-objects/dinero';
import type { Fecha } from '@/domain/value-objects/fecha';
import { Amount } from '@/ui/components/Amount';
import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { Chip } from '@/ui/components/Chip';
import { EmptyState } from '@/ui/components/EmptyState';
import { Keypad } from '@/ui/components/Keypad';
import { SelectorFecha } from '@/ui/components/SelectorFecha';
import { colores } from '@/ui/theme/tokens';

function FilaCuentas(props: {
  titulo: string;
  cuentas: readonly CuentaConSaldo[];
  elegida: string;
  onElegir: (id: string) => void;
}) {
  return (
    <View className="gap-2">
      <Text className="font-body text-[12px] text-text-muted">{props.titulo}</Text>
      <View className="flex-row flex-wrap gap-1.5">
        {props.cuentas.map((cuenta) => (
          <Chip
            key={cuenta.id}
            etiqueta={cuenta.nombre}
            seleccionado={cuenta.id === props.elegida}
            onPress={() => props.onElegir(cuenta.id)}
          />
        ))}
      </View>
    </View>
  );
}

type Props = {
  cuentas: readonly CuentaConSaldo[];
  hoy: Fecha;
  /** Inicio de la quincena abierta: no se pasa plata a una quincena cerrada. */
  fechaMinima: Fecha;
  onTransferir: (entrada: EntradaTransferencia) => void;
  onCerrar: () => void;
};

export function FormularioTransferencia({
  cuentas,
  hoy,
  fechaMinima,
  onTransferir,
  onCerrar,
}: Props) {
  const { top, bottom } = useSafeAreaInsets();
  const [origenId, setOrigenId] = useState(cuentas[0]?.id ?? '');
  const [destinoId, setDestinoId] = useState(cuentas[1]?.id ?? '');
  const [digitos, setDigitos] = useState('');
  const [fecha, setFecha] = useState<Fecha>(hoy);
  const [error, setError] = useState<string | null>(null);

  const origen = cuentas.find((c) => c.id === origenId);
  const destino = cuentas.find((c) => c.id === destinoId && c.id !== origenId);
  const monto = Number(digitos || '0');
  const limitado = origen?.enQuincena === true;
  const excede = limitado && origen !== undefined && monto > origen.saldo;
  const valido = monto > 0 && !excede && destino !== undefined;

  const elegirOrigen = (id: string) => {
    setOrigenId(id);
    if (id === destinoId) setDestinoId(cuentas.find((c) => c.id !== id)?.id ?? '');
  };

  const transferir = () => {
    if (!origen || !destino) return;
    try {
      onTransferir({ monto, cuentaOrigenId: origen.id, cuentaDestinoId: destino.id, fecha });
    } catch (e) {
      if (!(e instanceof ErrorDominio)) console.error(e);
      setError(e instanceof ErrorDominio ? e.message : 'No se pudo transferir. Intenta de nuevo.');
    }
  };

  const ayuda = !origen
    ? ''
    : excede
      ? 'Supera lo disponible'
      : limitado
        ? `Quedarían ${formatearDinero(crearDinero(origen.saldo - monto))} en ${origen.nombre}`
        : `Saldo en ${origen.nombre}: ${formatearDinero(origen.saldo)}`;

  return (
    <View
      className="flex-1 bg-bg px-5"
      style={{ paddingTop: top + 12, paddingBottom: bottom + 12 }}
    >
      <View className="flex-row items-center gap-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
          onPress={onCerrar}
          className="h-11 w-11 items-center justify-center rounded-full border border-border bg-surface"
        >
          <X size={20} strokeWidth={1.8} color={colores.text} />
        </Pressable>
        <Text accessibilityRole="header" className="font-body-semibold text-[18px] text-text">
          Pasar plata
        </Text>
      </View>

      {cuentas.length < 2 ? (
        <EmptyState
          titulo="Necesitas otra cuenta"
          descripcion="Crea una billetera o cuenta de ahorro en Cuentas para pasarle plata."
        />
      ) : (
        <>
          <ScrollView className="flex-1" contentContainerClassName="gap-4 py-5">
            <View className="items-center gap-2">
              <Text className="font-body text-[13px] text-text-muted">¿Cuánto vas a pasar?</Text>
              <Amount
                valor={crearDinero(monto)}
                tamano="hero"
                className={monto > 0 ? 'text-text' : 'text-disabled'}
              />
              <Text
                accessibilityLiveRegion="polite"
                className="font-body text-[13px] text-text-muted"
              >
                {ayuda}
              </Text>
              {limitado && origen && origen.saldo > 0 ? (
                <Chip
                  etiqueta="Todo el disponible"
                  onPress={() => setDigitos(String(origen.saldo))}
                />
              ) : null}
            </View>
            <SelectorFecha hoy={hoy} fechaMinima={fechaMinima} valor={fecha} onChange={setFecha} />
            <FilaCuentas
              titulo="Desde"
              cuentas={cuentas}
              elegida={origenId}
              onElegir={elegirOrigen}
            />
            <FilaCuentas
              titulo="Hacia"
              cuentas={cuentas.filter((c) => c.id !== origenId)}
              elegida={destinoId}
              onElegir={setDestinoId}
            />
          </ScrollView>
          <View className="gap-3">
            <Keypad valor={digitos} onChange={setDigitos} />
            {error ? <Text className="font-body text-[13px] text-text">{error}</Text> : null}
            <BotonPrincipal
              etiqueta={destino ? `Pasar a ${destino.nombre}` : 'Elige el destino'}
              onPress={transferir}
              deshabilitado={!valido}
            />
          </View>
        </>
      )}
    </View>
  );
}
