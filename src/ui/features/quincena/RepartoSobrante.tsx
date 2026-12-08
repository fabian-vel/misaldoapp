import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { Reparto } from '@/application/use-cases/quincena';
import type { Categoria } from '@/domain/entities/categoria';
import { crearDinero, formatearDinero, type Dinero } from '@/domain/value-objects/dinero';
import { Amount } from '@/ui/components/Amount';
import { CampoMonto } from '@/ui/components/CampoMonto';
import { Card } from '@/ui/components/Card';
import { Chip } from '@/ui/components/Chip';
import { ListRow } from '@/ui/components/ListRow';
import { Segmented } from '@/ui/components/Segmented';

export type ParteReparto = Reparto & { clave: number; nombre: string };

type Props = {
  sobrante: Dinero;
  cuentas: readonly { id: string; nombre: string }[];
  categorias: readonly Categoria[];
  partes: readonly ParteReparto[];
  onChange: (partes: ParteReparto[]) => void;
};

export function RepartoSobrante({ sobrante, cuentas, categorias, partes, onChange }: Props) {
  const [tipo, setTipo] = useState<Reparto['tipo']>(cuentas.length > 0 ? 'TRANSFERENCIA' : 'GASTO');
  const [destino, setDestino] = useState<string | null>(null);
  const [digitos, setDigitos] = useState('');

  const repartido = partes.reduce((t, p) => t + p.monto, 0);
  const resto = sobrante - repartido;
  const opciones = tipo === 'TRANSFERENCIA' ? cuentas : categorias;
  const elegido = opciones.find((o) => o.id === destino) ?? opciones[0];
  const monto = Number(digitos || '0');
  const puedeAgregar = !!elegido && monto > 0 && monto <= resto;

  const agregar = () => {
    if (!elegido || !puedeAgregar) return;
    const base = { clave: Date.now(), nombre: elegido.nombre, monto };
    onChange([
      ...partes,
      tipo === 'TRANSFERENCIA'
        ? { ...base, tipo, cuentaDestinoId: elegido.id }
        : { ...base, tipo, categoriaId: elegido.id },
    ]);
    setDigitos('');
  };

  return (
    <View className="gap-3">
      <Text className="font-body-semibold text-[15px] text-text">
        Te sobraron {formatearDinero(sobrante)}, ¿a dónde van?
      </Text>
      {partes.map((p) => (
        <ListRow
          key={p.clave}
          titulo={p.nombre}
          subtitulo={`${p.tipo === 'TRANSFERENCIA' ? 'Pasar a cuenta' : 'Gasto'} · toca para quitar`}
          onPress={() => onChange(partes.filter((x) => x.clave !== p.clave))}
          derecha={<Amount valor={crearDinero(p.monto)} signo="gasto" />}
        />
      ))}
      <Card className="gap-3">
        <Segmented
          etiquetaAccesible="A dónde va"
          valor={tipo}
          onChange={(t) => {
            setTipo(t);
            setDestino(null);
          }}
          opciones={[
            { valor: 'TRANSFERENCIA', etiqueta: 'A una cuenta' },
            { valor: 'GASTO', etiqueta: 'Un gasto' },
          ]}
        />
        {opciones.length === 0 ? (
          <Text className="font-body text-[13px] text-text-muted">
            Crea una cuenta o billetera en Cuentas para pasarle plata.
          </Text>
        ) : (
          <View className="flex-row flex-wrap gap-1.5">
            {opciones.map((o) => (
              <Chip
                key={o.id}
                etiqueta={o.nombre}
                seleccionado={o.id === elegido?.id}
                onPress={() => setDestino(o.id)}
              />
            ))}
          </View>
        )}
        <CampoMonto etiqueta="Valor a repartir" digitos={digitos} onChange={setDigitos} />
        <View className="flex-row gap-2">
          <Pressable
            accessibilityRole="button"
            onPress={() => setDigitos(String(resto))}
            disabled={resto <= 0}
            className="h-11 flex-1 items-center justify-center rounded-tile border border-border"
          >
            <Text className="font-body-medium text-[13px] text-text">Todo lo que queda</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !puedeAgregar }}
            disabled={!puedeAgregar}
            onPress={agregar}
            className="h-11 flex-1 items-center justify-center rounded-tile border border-border"
          >
            <Text
              className={`font-body-semibold text-[13px] ${puedeAgregar ? 'text-text' : 'text-text-dim'}`}
            >
              Agregar
            </Text>
          </Pressable>
        </View>
        {monto > resto ? (
          <Text className="font-body text-[12px] text-text">Supera lo que queda por repartir.</Text>
        ) : null}
      </Card>
      <View className="flex-row items-center justify-between">
        <Text className="font-body text-[13px] text-text-muted">Se queda en la quincena</Text>
        <Amount valor={crearDinero(resto)} className="text-accent" />
      </View>
    </View>
  );
}
