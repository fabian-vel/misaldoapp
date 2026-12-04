import { CalendarDays, CreditCard, Wallet, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { OpcionesRegistro } from '@/application/use-cases/consultas';
import type { EntradaMovimiento } from '@/application/use-cases/movimientos';
import type { MedioPago } from '@/domain/entities/movimiento';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { crearDinero } from '@/domain/value-objects/dinero';
import { sumarDias } from '@/domain/value-objects/fecha';
import { Amount } from '@/ui/components/Amount';
import { Chip } from '@/ui/components/Chip';
import { Keypad } from '@/ui/components/Keypad';
import { Segmented } from '@/ui/components/Segmented';
import { colores } from '@/ui/theme/tokens';

type Tipo = EntradaMovimiento['tipo'];

const TIPOS: { valor: Tipo; etiqueta: string }[] = [
  { valor: 'GASTO', etiqueta: 'Gasto' },
  { valor: 'INGRESO', etiqueta: 'Ingreso' },
  { valor: 'DESCUENTO', etiqueta: 'Descuento' },
];
const PREGUNTA: Record<Tipo, string> = {
  GASTO: '¿Cuánto gastaste?',
  INGRESO: '¿Cuánto recibiste?',
  DESCUENTO: '¿Cuánto te descontaron?',
};
const BOTON: Record<Tipo, string> = {
  GASTO: 'Guardar gasto',
  INGRESO: 'Guardar ingreso',
  DESCUENTO: 'Guardar descuento',
};
const MEDIOS: { valor: MedioPago; etiqueta: string }[] = [
  { valor: 'EFECTIVO', etiqueta: 'Efectivo' },
  { valor: 'DEBITO', etiqueta: 'Débito' },
  { valor: 'TRANSFERENCIA', etiqueta: 'Transferencia' },
  { valor: 'CONSIGNACION', etiqueta: 'Consignación' },
];

type Props = {
  opciones: OpcionesRegistro;
  onGuardar: (entrada: EntradaMovimiento) => void;
  onCerrar: () => void;
};

export function FormularioRegistro({ opciones, onGuardar, onCerrar }: Props) {
  const { top, bottom } = useSafeAreaInsets();
  const [tipo, setTipo] = useState<Tipo>('GASTO');
  const [digitos, setDigitos] = useState('');
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [cuenta, setCuenta] = useState(0);
  const [medio, setMedio] = useState(0);
  const [ayer, setAyer] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categorias = opciones.categorias[tipo];
  const elegida =
    categorias.find((c) => c.id === categoriaId)?.id ??
    opciones.masUsada[tipo] ??
    categorias[0]?.id ??
    null;
  const monto = Number(digitos || '0');
  const valido = monto > 0 && elegida !== null;

  const guardar = () => {
    if (!elegida) return;
    try {
      onGuardar({
        tipo,
        monto,
        categoriaId: elegida,
        fecha: ayer ? sumarDias(opciones.hoy, -1) : opciones.hoy,
        cuentaId: opciones.cuentas[cuenta]?.id,
        medioPago: tipo === 'GASTO' ? MEDIOS[medio].valor : null,
      });
    } catch (e) {
      if (!(e instanceof ErrorDominio)) console.error(e);
      setError(e instanceof ErrorDominio ? e.message : 'No se pudo guardar. Intenta de nuevo.');
    }
  };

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
        <View className="flex-1">
          <Segmented
            acento
            etiquetaAccesible="Tipo de movimiento"
            opciones={TIPOS}
            valor={tipo}
            onChange={(nuevo) => {
              setTipo(nuevo);
              setCategoriaId(null);
              setError(null);
            }}
          />
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="gap-4 py-5">
        <View className="items-center gap-2">
          <Text className="font-body text-[13px] text-text-muted">{PREGUNTA[tipo]}</Text>
          <Amount
            valor={crearDinero(monto)}
            signo={monto > 0 && tipo === 'INGRESO' ? 'ingreso' : undefined}
            tamano="hero"
            className={monto > 0 ? 'text-text' : 'text-disabled'}
          />
        </View>

        <View className="flex-row flex-wrap justify-center gap-1.5">
          <Chip
            etiqueta={ayer ? 'Ayer' : 'Hoy'}
            Icono={CalendarDays}
            onPress={() => setAyer(!ayer)}
          />
          <Chip
            etiqueta={opciones.cuentas[cuenta]?.nombre ?? 'Quincena'}
            Icono={Wallet}
            onPress={() => setCuenta((cuenta + 1) % Math.max(opciones.cuentas.length, 1))}
          />
          {tipo === 'GASTO' ? (
            <Chip
              etiqueta={MEDIOS[medio].etiqueta}
              Icono={CreditCard}
              onPress={() => setMedio((medio + 1) % MEDIOS.length)}
            />
          ) : null}
        </View>

        <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
          {categorias.map((categoria) => {
            const activa = categoria.id === elegida;
            return (
              <Pressable
                key={categoria.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: activa }}
                onPress={() => setCategoriaId(categoria.id)}
                className={`h-11 grow basis-[31%] items-center justify-center rounded-chip border bg-surface ${
                  activa ? 'border-accent' : 'border-border'
                }`}
              >
                <Text
                  numberOfLines={1}
                  className={`font-body-medium text-[13px] ${activa ? 'text-accent' : 'text-text'}`}
                >
                  {categoria.nombre}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View className="gap-3">
        <Keypad valor={digitos} onChange={setDigitos} />
        {error ? (
          <Text accessibilityLiveRegion="polite" className="font-body text-[13px] text-text">
            {error}
          </Text>
        ) : null}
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
            {BOTON[tipo]}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
