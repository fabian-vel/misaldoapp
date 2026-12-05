import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';

import type {
  EntradaPagoProgramado,
  PagoProgramadoResumen,
} from '@/application/use-cases/pagos-programados';
import type { Categoria } from '@/domain/entities/categoria';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { Amount } from '@/ui/components/Amount';
import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { CampoMonto } from '@/ui/components/CampoMonto';
import { Card } from '@/ui/components/Card';
import { Chip } from '@/ui/components/Chip';
import { ListRow } from '@/ui/components/ListRow';
import { colores } from '@/ui/theme/tokens';

const textoDia = (dia: PagoProgramadoResumen['dia']) =>
  dia === 'ULTIMO' ? 'Fin de mes' : `Día ${dia}`;

type Props = {
  pagos: readonly PagoProgramadoResumen[];
  categorias: readonly Categoria[];
  onCrear: (entrada: EntradaPagoProgramado) => void;
  onQuitar: (pago: PagoProgramadoResumen) => void;
};

export function PagosProgramados({ pagos, categorias, onCrear, onQuitar }: Props) {
  const servicios = categorias.find((c) => c.nombre === 'Servicios') ?? categorias[0];
  const [nombre, setNombre] = useState('');
  const [monto, setMonto] = useState('');
  const [dia, setDia] = useState('');
  const [finDeMes, setFinDeMes] = useState(false);
  const [categoriaId, setCategoriaId] = useState(servicios?.id ?? '');
  const [mensaje, setMensaje] = useState<string | null>(null);
  const valido = nombre.trim() !== '' && monto !== '' && (finDeMes || dia !== '') && !!categoriaId;

  const crear = () => {
    try {
      onCrear({
        nombre,
        monto: Number(monto),
        dia: finDeMes ? 'ULTIMO' : Number(dia),
        categoriaId,
      });
      setNombre('');
      setMonto('');
      setDia('');
      setFinDeMes(false);
      setMensaje('Listo. Aparecerá en el calendario de tu quincena.');
    } catch (e) {
      if (!(e instanceof ErrorDominio)) console.error(e);
      setMensaje(e instanceof ErrorDominio ? e.message : 'No se pudo guardar. Intenta de nuevo.');
    }
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="gap-5 pb-10 pt-5"
      showsVerticalScrollIndicator={false}
    >
      <Text className="font-body text-[13px] text-text-muted">
        Pagos que se repiten cada mes, como servicios o suscripciones. Las cuotas de tus deudas se
        programan desde cada deuda.
      </Text>

      {pagos.length > 0 ? (
        <Card className="py-1">
          {pagos.map((pago) => (
            <ListRow
              key={pago.id}
              titulo={pago.nombre}
              subtitulo={`${textoDia(pago.dia)} · ${pago.categoria} · toca para quitar`}
              onPress={() => onQuitar(pago)}
              derecha={<Amount valor={pago.monto} />}
            />
          ))}
        </Card>
      ) : null}

      <Card className="gap-4">
        <Text className="font-body-semibold text-[15px] text-text">Nuevo pago</Text>
        <View className="gap-1.5">
          <Text className="font-body text-[12px] text-text-muted">Nombre</Text>
          <TextInput
            accessibilityLabel="Nombre"
            placeholder="Ej. Netflix"
            placeholderTextColor={colores.disabled}
            value={nombre}
            onChangeText={setNombre}
            className="h-12 rounded-tile border border-border bg-bg px-4 font-body text-[15px] text-text"
          />
        </View>
        <CampoMonto etiqueta="Valor" digitos={monto} onChange={setMonto} />
        <View className="gap-1.5">
          <Text className="font-body text-[12px] text-text-muted">Día del mes</Text>
          <View className="flex-row items-center gap-2">
            <TextInput
              accessibilityLabel="Día del mes"
              keyboardType="number-pad"
              placeholder="1 a 31"
              placeholderTextColor={colores.disabled}
              value={finDeMes ? '' : dia}
              onChangeText={(t) => {
                setFinDeMes(false);
                setDia(t.replace(/\D/g, '').slice(0, 2));
              }}
              className="h-12 flex-1 rounded-tile border border-border bg-bg px-4 font-body text-[15px] text-text"
            />
            <Chip
              etiqueta="Fin de mes"
              seleccionado={finDeMes}
              onPress={() => setFinDeMes(!finDeMes)}
            />
          </View>
        </View>
        <View className="flex-row flex-wrap gap-1.5">
          {categorias.map((c) => (
            <Chip
              key={c.id}
              etiqueta={c.nombre}
              seleccionado={c.id === categoriaId}
              onPress={() => setCategoriaId(c.id)}
            />
          ))}
        </View>
        {mensaje ? <Text className="font-body text-[13px] text-text">{mensaje}</Text> : null}
        <BotonPrincipal etiqueta="Agregar pago" onPress={crear} deshabilitado={!valido} />
      </Card>
    </ScrollView>
  );
}
