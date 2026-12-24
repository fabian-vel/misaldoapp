import { Check, Repeat } from 'lucide-react-native';
import { Fragment, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { DatosQuincena } from '@/application/use-cases/consultas';
import type { CorteQuincena } from '@/domain/services/resumen-quincena';
import { crearDinero, type Dinero } from '@/domain/value-objects/dinero';
import type { Periodo } from '@/domain/value-objects/periodo';
import { Amount } from '@/ui/components/Amount';
import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { CampoMonto } from '@/ui/components/CampoMonto';
import { Card } from '@/ui/components/Card';
import { Chip } from '@/ui/components/Chip';
import { EmptyState } from '@/ui/components/EmptyState';
import { ListRow } from '@/ui/components/ListRow';
import { formatearFechaCorta, formatearFechaRelativa, formatearRango } from '@/ui/formato';
import { iconoPorNombre } from '@/ui/iconos';
import { colores } from '@/ui/theme/tokens';

function Fila({
  etiqueta,
  valor,
  signo,
}: {
  etiqueta: string;
  valor: Dinero;
  signo?: 'ingreso' | 'gasto';
}) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className="font-body text-[14px] text-text-muted">{etiqueta}</Text>
      <Amount valor={valor} signo={signo} />
    </View>
  );
}

function TarjetaCorte({ corte }: { corte: CorteQuincena }) {
  const d = crearDinero;
  return (
    <Card grande className="gap-3">
      <Fila etiqueta="Saldo anterior" valor={corte.saldoAnterior} />
      <Fila etiqueta="Entró" valor={d(corte.ingresos + corte.transferidoEntrada)} signo="ingreso" />
      <Fila
        etiqueta="Gastos y pagos"
        valor={d(corte.gastos + corte.descuentos + corte.pagosDeuda)}
        signo="gasto"
      />
      <Fila etiqueta="Pasado a cuentas" valor={corte.transferidoSalida} signo="gasto" />
      <View className="h-px bg-border" />
      <Text className="font-body text-[13px] text-text-muted">Sobrante que pasó</Text>
      <Amount valor={corte.sobrante} tamano="total" className="text-accent" />
    </Card>
  );
}

type Props = {
  datos: DatosQuincena;
  /** null = quincena actual. */
  seleccion: string | null;
  corte: { periodo: Periodo; corte: CorteQuincena } | null;
  onSeleccionar: (corteId: string | null) => void;
  onPasarSobrante: () => void;
  onConfirmar: () => void;
  onDeshacer: () => void;
  /** `monto`: lo que se pagó de verdad (los servicios cambian cada mes). */
  /** `cuentaId`: de dónde salió la plata (Efectivo, Nequi…); por defecto, la del pago. */
  onMarcar: (ocurrenciaId: string, monto: number, cuentaId: string) => void;
  onDesmarcar: (ocurrenciaId: string) => void;
};

export function VistaQuincena({
  datos,
  seleccion,
  corte,
  onSeleccionar,
  onPasarSobrante,
  onConfirmar,
  onDeshacer,
  onMarcar,
  onDesmarcar,
}: Props) {
  const { resumen, hoy } = datos;
  const [pagando, setPagando] = useState<{
    id: string;
    digitos: string;
    cuentaId: string;
  } | null>(null);
  const viendoCorte = seleccion !== null && corte !== null;

  return (
    <ScrollView contentContainerClassName="gap-5 pb-8 pt-5" showsVerticalScrollIndicator={false}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-1.5"
      >
        <Chip
          etiqueta={`Actual · ${formatearRango(datos.periodo.inicio, datos.periodo.fin)}`}
          seleccionado={!viendoCorte}
          onPress={() => onSeleccionar(null)}
        />
        {datos.cortes.map((c) => (
          <Chip
            key={c.id}
            etiqueta={formatearRango(c.inicio, c.fin)}
            seleccionado={seleccion === c.id}
            onPress={() => onSeleccionar(c.id)}
          />
        ))}
      </ScrollView>

      {viendoCorte ? (
        <TarjetaCorte corte={corte.corte} />
      ) : (
        <>
          <Card grande className="gap-3">
            <Fila etiqueta="Saldo anterior" valor={resumen.saldoAnterior} />
            <Fila etiqueta="Disponible hoy" valor={resumen.disponible} />
            <Fila etiqueta="Pagos pendientes" valor={resumen.pendientes} signo="gasto" />
            <View className="h-px bg-border" />
            <Text className="font-body text-[13px] text-text-muted">Te quedaría para gastar</Text>
            <Amount valor={resumen.teQuedaria} tamano="total" className="text-accent" />
            {resumen.disponible > 0 ? (
              <BotonPrincipal etiqueta="Pasar sobrante a una cuenta" onPress={onPasarSobrante} />
            ) : null}
          </Card>

          <Pressable
            accessibilityRole="button"
            onPress={onConfirmar}
            className={`h-12 items-center justify-center rounded-tile border ${
              datos.sueldoConfirmable ? 'border-accent' : 'border-border'
            }`}
          >
            <Text
              className={`font-body-semibold text-[14px] ${
                datos.sueldoConfirmable ? 'text-accent' : 'text-text'
              }`}
            >
              Ya me pagaron
            </Text>
          </Pressable>

          <View className="gap-1.5">
            <Text className="font-body-semibold text-[16px] text-text">Calendario de pagos</Text>
            {datos.calendario.length === 0 ? (
              <EmptyState
                titulo="Sin pagos pendientes"
                descripcion="Aquí verás el sueldo y tus pagos programados de esta quincena."
              />
            ) : (
              datos.calendario.map((pago) => (
                <Fragment key={pago.id}>
                  <ListRow
                    titulo={pago.esSueldo ? 'Sueldo' : pago.nombre}
                    subtitulo={
                      pago.pagada
                        ? `Pagado · ${formatearFechaRelativa(pago.fecha, hoy)}`
                        : `${formatearFechaRelativa(pago.fecha, hoy)}${
                            pago.esSueldo && datos.sueldoConfirmable ? ' · toca para confirmar' : ''
                          }`
                    }
                    Icono={pago.esSueldo ? Repeat : iconoPorNombre('')}
                    onPress={pago.esSueldo && datos.sueldoConfirmable ? onConfirmar : undefined}
                    derecha={
                      <View className="flex-row items-center gap-1">
                        <Amount
                          valor={pago.monto}
                          signo={pago.esSueldo ? 'ingreso' : 'gasto'}
                          className={
                            pago.esSueldo
                              ? 'text-accent'
                              : pago.pagada
                                ? 'text-text-dim'
                                : 'text-text'
                          }
                        />
                        {pago.esSueldo ? null : (
                          <Pressable
                            accessibilityRole="checkbox"
                            accessibilityLabel={
                              pago.pagada
                                ? `Desmarcar ${pago.nombre}`
                                : `Marcar ${pago.nombre} como pagado`
                            }
                            accessibilityState={{ checked: pago.pagada }}
                            onPress={() =>
                              pago.pagada
                                ? onDesmarcar(pago.id)
                                : setPagando({
                                    id: pago.id,
                                    digitos: String(pago.monto),
                                    cuentaId: pago.cuentaId,
                                  })
                            }
                            className="h-11 w-11 items-center justify-center"
                          >
                            <View
                              className={`h-[30px] w-[30px] items-center justify-center rounded-full ${
                                pago.pagada ? 'bg-accent' : 'border-[1.5px] border-border'
                              }`}
                            >
                              {pago.pagada ? (
                                <Check size={16} strokeWidth={3} color={colores['on-accent']} />
                              ) : null}
                            </View>
                          </Pressable>
                        )}
                      </View>
                    }
                  />
                  {pagando?.id === pago.id ? (
                    <Card className="gap-3">
                      <CampoMonto
                        etiqueta={`¿Cuánto pagaste de ${pago.nombre}?`}
                        digitos={pagando.digitos}
                        onChange={(digitos) => setPagando({ ...pagando, digitos })}
                      />
                      <View className="gap-1.5">
                        <Text className="font-body text-[12px] text-text-muted">
                          ¿De dónde sale la plata?
                        </Text>
                        <View className="flex-row flex-wrap gap-1.5">
                          {datos.cuentas.map((c) => (
                            <Chip
                              key={c.id}
                              etiqueta={c.nombre}
                              seleccionado={c.id === pagando.cuentaId}
                              onPress={() => setPagando({ ...pagando, cuentaId: c.id })}
                            />
                          ))}
                        </View>
                      </View>
                      <BotonPrincipal
                        etiqueta="Marcar pagado"
                        deshabilitado={!pagando.digitos}
                        onPress={() => {
                          onMarcar(pago.id, Number(pagando.digitos), pagando.cuentaId);
                          setPagando(null);
                        }}
                      />
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setPagando(null)}
                        className="items-center py-2"
                      >
                        <Text className="font-body-medium text-[14px] text-text-muted">
                          Cancelar
                        </Text>
                      </Pressable>
                    </Card>
                  ) : null}
                </Fragment>
              ))
            )}
          </View>

          {datos.ultimoSueldo ? (
            <Pressable
              accessibilityRole="button"
              onPress={onDeshacer}
              className="min-h-11 justify-center"
            >
              <Text className="text-center font-body text-[13px] text-text-muted underline">
                Deshacer la confirmación del sueldo del{' '}
                {formatearFechaCorta(datos.ultimoSueldo.fechaReal)}
              </Text>
            </Pressable>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}
