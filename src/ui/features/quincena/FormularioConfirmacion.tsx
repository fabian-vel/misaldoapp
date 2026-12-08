import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type {
  EntradaConfirmacion,
  Novedad,
  PreparacionConfirmacion,
} from '@/application/use-cases/quincena';
import type { Categoria } from '@/domain/entities/categoria';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import type { CorteQuincena } from '@/domain/services/resumen-quincena';
import { crearDinero, formatearDinero, type Dinero } from '@/domain/value-objects/dinero';
import { sumarDias, type Fecha } from '@/domain/value-objects/fecha';
import { DIAS_ADELANTO_PAGO } from '@/domain/value-objects/periodo';
import { Amount } from '@/ui/components/Amount';
import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { CampoMonto } from '@/ui/components/CampoMonto';
import { Card } from '@/ui/components/Card';
import { Chip } from '@/ui/components/Chip';
import { ListRow } from '@/ui/components/ListRow';
import { Segmented } from '@/ui/components/Segmented';
import { formatearFechaCorta } from '@/ui/formato';
import { colores } from '@/ui/theme/tokens';

import { RepartoSobrante, type ParteReparto } from './RepartoSobrante';

type NovedadLista = Novedad & { clave: number; nombre: string };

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
      <Text className="font-body text-[13px] text-text-muted">{etiqueta}</Text>
      <Amount valor={valor} signo={signo} />
    </View>
  );
}

function ResumenCorte({ corte }: { corte: CorteQuincena }) {
  const d = crearDinero;
  return (
    <Card className="gap-2">
      <Text className="font-body-semibold text-[14px] text-text">
        Corte de la quincena que termina
      </Text>
      <Fila etiqueta="Saldo anterior" valor={corte.saldoAnterior} />
      <Fila etiqueta="Entró" valor={d(corte.ingresos + corte.transferidoEntrada)} signo="ingreso" />
      <Fila
        etiqueta="Gastos y pagos"
        valor={d(corte.gastos + corte.descuentos + corte.pagosDeuda)}
        signo="gasto"
      />
      <Fila etiqueta="Pasado a cuentas" valor={corte.transferidoSalida} signo="gasto" />
      <View className="my-1 h-px bg-border" />
      <View className="flex-row items-center justify-between">
        <Text className="font-body text-[13px] text-text-muted">Sobrante que pasa</Text>
        <Amount valor={corte.sobrante} tamano="destacado" className="text-accent" />
      </View>
      {corte.sobrante < 0 ? (
        <Text className="font-body text-[12px] text-text">
          Quedó en negativo: ese valor se descuenta de la nueva quincena.
        </Text>
      ) : null}
    </Card>
  );
}

type Props = {
  preparacion: PreparacionConfirmacion;
  categorias: {
    INGRESO: readonly Categoria[];
    DESCUENTO: readonly Categoria[];
    GASTO: readonly Categoria[];
  };
  /** Cuentas a las que se puede pasar el sobrante (sin la bolsa). */
  cuentas: readonly { id: string; nombre: string }[];
  previsualizar: (fechaReal: Fecha) => CorteQuincena | null;
  onConfirmar: (entrada: EntradaConfirmacion) => void;
  onCerrar: () => void;
};

export function FormularioConfirmacion({
  preparacion,
  categorias,
  cuentas,
  previsualizar,
  onConfirmar,
  onCerrar,
}: Props) {
  const { top, bottom } = useSafeAreaInsets();
  const { ocurrencia, fechasPosibles } = preparacion;
  const [digitos, setDigitos] = useState(String(ocurrencia.monto));
  const [fecha, setFecha] = useState<Fecha | undefined>(
    fechasPosibles.includes(ocurrencia.fecha) ? ocurrencia.fecha : fechasPosibles.at(-1),
  );
  const [novedades, setNovedades] = useState<NovedadLista[]>([]);
  const [tipoNueva, setTipoNueva] = useState<Novedad['tipo']>('INGRESO');
  const [categoriaNueva, setCategoriaNueva] = useState<string | null>(null);
  const [montoNuevo, setMontoNuevo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [otroValor, setOtroValor] = useState(false);
  const [nota, setNota] = useState('');
  const [partes, setPartes] = useState<ParteReparto[]>([]);

  const corte = fecha ? previsualizar(fecha) : null;
  const monto = Number(digitos || '0');
  const repartido = partes.reduce((t, p) => t + p.monto, 0);
  const neto = novedades.reduce((t, n) => t + (n.tipo === 'INGRESO' ? n.monto : -n.monto), 0);
  const listaNueva = categorias[tipoNueva];
  const elegidaNueva = listaNueva.find((c) => c.id === categoriaNueva) ?? listaNueva[0];

  const agregar = () => {
    if (!elegidaNueva || !montoNuevo) return;
    setNovedades([
      ...novedades,
      {
        clave: Date.now(),
        tipo: tipoNueva,
        categoriaId: elegidaNueva.id,
        nombre: elegidaNueva.nombre,
        monto: Number(montoNuevo),
      },
    ]);
    setMontoNuevo('');
  };

  const confirmar = () => {
    if (!fecha) return;
    try {
      onConfirmar({
        ocurrenciaId: ocurrencia.id,
        monto,
        fechaReal: fecha,
        nota: otroValor ? nota : null,
        reparto: partes.map(({ clave: _c, nombre: _n, ...parte }) => parte),
        novedades: novedades.map(({ tipo, categoriaId, monto: valor }) => ({
          tipo,
          categoriaId,
          monto: valor,
        })),
      });
    } catch (e) {
      if (!(e instanceof ErrorDominio)) console.error(e);
      setError(e instanceof ErrorDominio ? e.message : 'No se pudo confirmar. Intenta de nuevo.');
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
        <View>
          <Text accessibilityRole="header" className="font-body-semibold text-[18px] text-text">
            Confirmar quincena
          </Text>
          <Text className="font-body text-[12px] text-text-muted">
            Programada para el {formatearFechaCorta(ocurrencia.fecha)}
          </Text>
        </View>
      </View>

      {!fecha ? (
        <Text className="mt-6 font-body text-[15px] text-text-muted">
          Podrás confirmarla desde el{' '}
          {formatearFechaCorta(sumarDias(ocurrencia.fecha, -DIAS_ADELANTO_PAGO))}.
        </Text>
      ) : (
        <>
          <ScrollView
            className="flex-1"
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="gap-5 py-5"
            showsVerticalScrollIndicator={false}
          >
            {otroValor ? (
              <View className="gap-2">
                <CampoMonto etiqueta="¿Cuánto te llegó?" digitos={digitos} onChange={setDigitos} />
                <Text className="font-body text-[12px] text-text-muted">
                  Solo cambia esta quincena; tu sueldo configurado sigue igual.
                </Text>
              </View>
            ) : (
              <Card grande className="items-center gap-1.5">
                <Text className="font-body text-[15px] text-text-muted">¿Recibiste</Text>
                <Amount valor={ocurrencia.monto} tamano="total" />
                <Text className="font-body text-[15px] text-text-muted">en tu quincena?</Text>
              </Card>
            )}
            <Segmented
              etiquetaAccesible="Fecha real del pago"
              valor={fecha}
              onChange={(nueva) => {
                setFecha(nueva);
                setPartes([]); // otro día cambia el sobrante
              }}
              opciones={fechasPosibles.map((f) => ({
                valor: f,
                etiqueta: `Llegó el ${formatearFechaCorta(f)}`,
              }))}
            />

            {otroValor ? (
              <View className="gap-1.5">
                <Text className="font-body text-[12px] text-text-muted">Motivo (opcional)</Text>
                <TextInput
                  accessibilityLabel="Motivo"
                  placeholder="Ej. me descontaron un día"
                  placeholderTextColor={colores.disabled}
                  value={nota}
                  onChangeText={setNota}
                  className="h-12 rounded-tile border border-border bg-bg px-4 font-body text-[15px] text-text"
                />
              </View>
            ) : null}

            {otroValor ? (
              <View className="gap-3">
                <Text className="font-body-semibold text-[15px] text-text">Novedades</Text>
                {novedades.map((n) => (
                  <ListRow
                    key={n.clave}
                    titulo={n.nombre}
                    subtitulo="Toca para quitar"
                    onPress={() => setNovedades(novedades.filter((x) => x.clave !== n.clave))}
                    derecha={
                      <Amount
                        valor={crearDinero(n.monto)}
                        signo={n.tipo === 'INGRESO' ? 'ingreso' : 'gasto'}
                      />
                    }
                  />
                ))}
                <Card className="gap-3">
                  <Segmented
                    etiquetaAccesible="Tipo de novedad"
                    valor={tipoNueva}
                    onChange={(tipo) => {
                      setTipoNueva(tipo);
                      setCategoriaNueva(null);
                    }}
                    opciones={[
                      { valor: 'INGRESO', etiqueta: 'Ingreso extra' },
                      { valor: 'DESCUENTO', etiqueta: 'Descuento' },
                    ]}
                  />
                  <View className="flex-row flex-wrap gap-1.5">
                    {listaNueva.map((c) => (
                      <Chip
                        key={c.id}
                        etiqueta={c.nombre}
                        seleccionado={c.id === elegidaNueva?.id}
                        onPress={() => setCategoriaNueva(c.id)}
                      />
                    ))}
                  </View>
                  <CampoMonto
                    etiqueta="Valor de la novedad"
                    digitos={montoNuevo}
                    onChange={setMontoNuevo}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: !montoNuevo }}
                    disabled={!montoNuevo}
                    onPress={agregar}
                    className="h-11 items-center justify-center rounded-tile border border-border"
                  >
                    <Text
                      className={`font-body-semibold text-[14px] ${montoNuevo ? 'text-text' : 'text-text-dim'}`}
                    >
                      Agregar novedad
                    </Text>
                  </Pressable>
                </Card>
              </View>
            ) : null}

            {corte ? <ResumenCorte corte={corte} /> : null}
            {corte && corte.sobrante > 0 ? (
              <RepartoSobrante
                sobrante={corte.sobrante}
                cuentas={cuentas}
                categorias={categorias.GASTO}
                partes={partes}
                onChange={setPartes}
              />
            ) : null}
          </ScrollView>

          <View className="gap-2">
            {corte ? (
              <Text className="text-center font-body text-[13px] text-text-muted">
                Nueva quincena:{' '}
                <Text className="font-body-semibold text-text">
                  {formatearDinero(crearDinero(corte.sobrante - repartido + monto + neto))}
                </Text>
              </Text>
            ) : null}
            {error ? <Text className="font-body text-[13px] text-text">{error}</Text> : null}
            {otroValor ? (
              <BotonPrincipal
                etiqueta={corte ? 'Confirmar y hacer corte' : 'Confirmar quincena'}
                onPress={confirmar}
                deshabilitado={monto <= 0}
              />
            ) : (
              <>
                <BotonPrincipal etiqueta="Sí, confirmar" onPress={confirmar} />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setOtroValor(true)}
                  className="h-12 items-center justify-center rounded-tile border border-border"
                >
                  <Text className="font-body-semibold text-[14px] text-text">No, otro valor</Text>
                </Pressable>
              </>
            )}
          </View>
        </>
      )}
    </View>
  );
}
