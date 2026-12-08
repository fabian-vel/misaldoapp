import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { EntradaCompraEnCurso } from '@/application/use-cases/deudas';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { mesDe, sumarMeses, type Mes } from '@/domain/services/tarjeta';
import { crearFecha, type Fecha } from '@/domain/value-objects/fecha';
import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { CampoMonto } from '@/ui/components/CampoMonto';
import { Card } from '@/ui/components/Card';
import { Chip } from '@/ui/components/Chip';
import { formatearMes } from '@/ui/formato';

import { CampoTexto, soloDigitos } from './FormularioDeuda';

const MESES_A_ELEGIR = 6;

type Props = {
  hoy: Fecha;
  onAgregar: (entrada: Omit<EntradaCompraEnCurso, 'deudaId'>) => void;
  onCancelar: () => void;
};

/** Compra que se venía pagando antes de usar la app: solo cuenta lo que falta. */
export function CompraEnCurso({ hoy, onAgregar, onCancelar }: Props) {
  const meses = Array.from({ length: MESES_A_ELEGIR }, (_, i) => sumarMeses(mesDe(hoy), i));
  const [total, setTotal] = useState('');
  const [cuotas, setCuotas] = useState('');
  const [pagadas, setPagadas] = useState('');
  const [proxima, setProxima] = useState<Mes>(meses[0]);
  const [error, setError] = useState<string | null>(null);
  const valido = total !== '' && cuotas !== '';

  const agregar = () => {
    try {
      onAgregar({
        montoTotal: Number(total),
        cuotasTotales: Number(cuotas),
        cuotasPagadas: Number(pagadas || '0'),
        proximaCuota: proxima,
      });
    } catch (e) {
      if (!(e instanceof ErrorDominio)) console.error(e);
      setError(e instanceof ErrorDominio ? e.message : 'No se pudo guardar. Intenta de nuevo.');
    }
  };

  return (
    <Card className="gap-4">
      <Text className="font-body-semibold text-[14px] text-text">Compra en curso</Text>
      <CampoMonto etiqueta="Valor total de la compra" digitos={total} onChange={setTotal} />
      <View className="flex-row gap-2">
        <View className="flex-1">
          <CampoTexto
            etiqueta="Cuotas totales"
            numerico
            valor={cuotas}
            onChange={(t) => setCuotas(soloDigitos(t, 2))}
          />
        </View>
        <View className="flex-1">
          <CampoTexto
            etiqueta="Cuotas ya pagadas"
            numerico
            placeholder="0"
            valor={pagadas}
            onChange={(t) => setPagadas(soloDigitos(t, 2))}
          />
        </View>
      </View>
      <View className="gap-1.5">
        <Text className="font-body text-[12px] text-text-muted">Próxima cuota</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-1.5"
        >
          {meses.map((mes) => (
            <Chip
              key={mes}
              etiqueta={formatearMes(crearFecha(`${mes}-01`))}
              seleccionado={mes === proxima}
              onPress={() => setProxima(mes)}
            />
          ))}
        </ScrollView>
      </View>
      <Text className="font-body text-[12px] text-text-muted">
        Solo suma al saldo lo que falta por pagar y no toca tu quincena.
      </Text>
      {error ? <Text className="font-body text-[13px] text-text">{error}</Text> : null}
      <BotonPrincipal etiqueta="Agregar compra" onPress={agregar} deshabilitado={!valido} />
      <Pressable accessibilityRole="button" onPress={onCancelar} className="items-center py-2">
        <Text className="font-body-medium text-[14px] text-text-muted">Cancelar</Text>
      </Pressable>
    </Card>
  );
}
