import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { EntradaInicio, PreparacionInicio } from '@/application/use-cases/quincena';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import type { Fecha } from '@/domain/value-objects/fecha';
import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { CampoMonto } from '@/ui/components/CampoMonto';
import { Segmented } from '@/ui/components/Segmented';
import { formatearFechaCorta } from '@/ui/formato';

type Props = {
  preparacion: PreparacionInicio;
  onEmpezar: (entrada: EntradaInicio) => void;
  onTodaviaNo: () => void;
};

export function FormularioInicioQuincena({ preparacion, onEmpezar, onTodaviaNo }: Props) {
  const { pagoProgramado, fechasPosibles } = preparacion;
  const [fecha, setFecha] = useState<Fecha>(
    fechasPosibles.includes(pagoProgramado) ? pagoProgramado : fechasPosibles[0],
  );
  const [digitos, setDigitos] = useState('');
  const [efectivo, setEfectivo] = useState('');
  const [error, setError] = useState<string | null>(null);

  const empezar = () => {
    try {
      onEmpezar({
        fechaReal: fecha,
        saldoHoy: Number(digitos),
        ...(efectivo ? { efectivoHoy: Number(efectivo) } : {}),
      });
    } catch (e) {
      if (!(e instanceof ErrorDominio)) console.error(e);
      setError(e instanceof ErrorDominio ? e.message : 'No se pudo guardar. Intenta de nuevo.');
    }
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="gap-5 pb-8 pt-5"
      showsVerticalScrollIndicator={false}
    >
      <View className="gap-1">
        <Text className="font-body-semibold text-[18px] text-text">
          ¿Ya te llegó la quincena del {formatearFechaCorta(pagoProgramado)}?
        </Text>
        <Text className="font-body text-[13px] text-text-muted">
          Así llevamos la cuenta desde hoy. Lo que ya gastaste no hace falta registrarlo: queda
          descontado de lo que te queda.
        </Text>
      </View>
      {fechasPosibles.length > 1 ? (
        <Segmented
          etiquetaAccesible="Fecha en que llegó el pago"
          valor={fecha}
          onChange={setFecha}
          opciones={fechasPosibles.map((f) => ({
            valor: f,
            etiqueta: `Llegó el ${formatearFechaCorta(f)}`,
          }))}
        />
      ) : null}
      <CampoMonto
        etiqueta="¿Cuánto te queda hoy en la cuenta del sueldo?"
        digitos={digitos}
        onChange={setDigitos}
      />
      <CampoMonto etiqueta="¿Y en efectivo? (opcional)" digitos={efectivo} onChange={setEfectivo} />
      {error ? <Text className="font-body text-[13px] text-text">{error}</Text> : null}
      <BotonPrincipal etiqueta="Empezar" onPress={empezar} deshabilitado={!digitos} />
      <Pressable
        accessibilityRole="button"
        onPress={onTodaviaNo}
        className="h-11 items-center justify-center"
      >
        <Text className="font-body text-[14px] text-text-muted">Todavía no me llega</Text>
      </Pressable>
    </ScrollView>
  );
}
