import { CalendarDays, CreditCard, Wallet, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { OpcionesRegistro } from '@/application/use-cases/consultas';
import type { EntradaCompraCredito, EntradaPagoDeuda } from '@/application/use-cases/deudas';
import type { EntradaMovimiento } from '@/application/use-cases/movimientos';
import type { MedioPago } from '@/domain/entities/movimiento';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { crearDinero } from '@/domain/value-objects/dinero';
import { diferenciaDias, sumarDias, type Fecha } from '@/domain/value-objects/fecha';
import { Amount } from '@/ui/components/Amount';
import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { Chip } from '@/ui/components/Chip';
import { Keypad } from '@/ui/components/Keypad';
import { Segmented } from '@/ui/components/Segmented';
import { formatearFechaRelativa } from '@/ui/formato';
import { colores } from '@/ui/theme/tokens';

type Tipo = EntradaMovimiento['tipo'] | 'PAGO';

export type EntradaRegistro =
  | { clase: 'movimiento'; datos: EntradaMovimiento }
  | { clase: 'pago'; datos: EntradaPagoDeuda }
  | { clase: 'compra'; datos: EntradaCompraCredito };

const TIPOS: { valor: Tipo; etiqueta: string }[] = [
  { valor: 'GASTO', etiqueta: 'Gasto' },
  { valor: 'INGRESO', etiqueta: 'Ingreso' },
  { valor: 'DESCUENTO', etiqueta: 'Descuento' },
  { valor: 'PAGO', etiqueta: 'Pago' },
];
const PREGUNTA: Record<Tipo, string> = {
  GASTO: '¿Cuánto gastaste?',
  INGRESO: '¿Cuánto recibiste?',
  DESCUENTO: '¿Cuánto te descontaron?',
  PAGO: '¿Cuánto pagaste?',
};
const BOTON: Record<Tipo, string> = {
  GASTO: 'Guardar gasto',
  INGRESO: 'Guardar ingreso',
  DESCUENTO: 'Guardar descuento',
  PAGO: 'Registrar pago',
};
const MEDIOS: { valor: MedioPago; etiqueta: string }[] = [
  { valor: 'EFECTIVO', etiqueta: 'Efectivo' },
  { valor: 'DEBITO', etiqueta: 'Débito' },
  { valor: 'TRANSFERENCIA', etiqueta: 'Transferencia' },
  { valor: 'CONSIGNACION', etiqueta: 'Consignación' },
];

type Props = {
  opciones: OpcionesRegistro;
  /** Abre el formulario listo para pagar una deuda o comprar con una tarjeta. */
  inicial?: { pagarDeudaId?: string; tarjetaId?: string };
  onGuardar: (entrada: EntradaRegistro) => void;
  onCerrar: () => void;
};

function Opcion(props: { etiqueta: string; activa: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: props.activa }}
      onPress={props.onPress}
      className={`h-11 grow basis-[31%] items-center justify-center rounded-chip border bg-surface px-2 ${
        props.activa ? 'border-accent' : 'border-border'
      }`}
    >
      <Text
        numberOfLines={1}
        className={`font-body-medium text-[13px] ${props.activa ? 'text-accent' : 'text-text'}`}
      >
        {props.etiqueta}
      </Text>
    </Pressable>
  );
}

export function FormularioRegistro({ opciones, inicial, onGuardar, onCerrar }: Props) {
  const { top, bottom } = useSafeAreaInsets();
  const deudaInicial = opciones.deudas.find((d) => d.id === inicial?.pagarDeudaId);
  const tarjetaInicial = opciones.tarjetas.findIndex((t) => t.id === inicial?.tarjetaId);

  const [tipo, setTipo] = useState<Tipo>(deudaInicial ? 'PAGO' : 'GASTO');
  const [digitos, setDigitos] = useState(deudaInicial?.cuota ? String(deudaInicial.cuota) : '');
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [deudaId, setDeudaId] = useState<string | null>(deudaInicial?.id ?? null);
  const [cuenta, setCuenta] = useState(
    tarjetaInicial >= 0 ? opciones.cuentas.length + tarjetaInicial : 0,
  );
  const [medio, setMedio] = useState(0);
  const [fecha, setFecha] = useState<Fecha>(opciones.hoy);
  const [eligiendoFecha, setEligiendoFecha] = useState(false);
  // De hoy hacia atrás, hasta el inicio de la quincena abierta.
  const fechas = Array.from(
    { length: Math.max(diferenciaDias(opciones.fechaMinima, opciones.hoy), 0) + 1 },
    (_, i) => sumarDias(opciones.hoy, -i),
  );
  const [error, setError] = useState<string | null>(null);
  const [modoPago, setModoPago] = useState<'una' | 'varias' | 'todo'>('una');
  const [nCuotas, setNCuotas] = useState(2);
  const [cuotasCompra, setCuotasCompra] = useState(1);

  const esPago = tipo === 'PAGO';
  const deuda = opciones.deudas.find((d) => d.id === deudaId) ?? opciones.deudas[0];
  // Un gasto o un pago con tarjeta es una compra a crédito; una tarjeta no se paga con ella misma.
  const cuentas = [
    ...opciones.cuentas.map((c) => ({ ...c, credito: false })),
    ...(tipo === 'GASTO' || esPago
      ? opciones.tarjetas
          .filter((t) => !esPago || t.id !== deuda?.id)
          .map((t) => ({
            id: t.id,
            nombre: `${t.nombre} (crédito)`,
            credito: true,
            aCuotas: t.aCuotas,
          }))
      : []),
  ];
  const cuentaElegida = cuentas[cuenta] ?? cuentas[0];
  const conMedio = (esPago || tipo === 'GASTO') && !cuentaElegida?.credito;

  const categorias = esPago ? [] : opciones.categorias[tipo];
  const categoria =
    categorias.find((c) => c.id === categoriaId)?.id ??
    (esPago ? null : opciones.masUsada[tipo]) ??
    categorias[0]?.id ??
    null;
  const monto = Number(digitos || '0');
  // En una tarjeta con corte, el pago cubre las cuotas en orden: no se pagan "varias cuotas".
  const esTarjeta = opciones.tarjetas.some((t) => t.id === deuda?.id && t.aCuotas);
  const restantes =
    deuda?.cuota && !esTarjeta ? Math.ceil(Math.max(deuda.saldo, 0) / deuda.cuota) : 0;
  const compraACuotas =
    tipo === 'GASTO' && !!cuentaElegida && 'aCuotas' in cuentaElegida && cuentaElegida.aCuotas;

  const elegirModo = (modo: typeof modoPago, n = nCuotas) => {
    setModoPago(modo);
    setNCuotas(n);
    if (!deuda) return;
    const valor = modo === 'todo' ? deuda.saldo : (deuda.cuota ?? 0) * (modo === 'varias' ? n : 1);
    setDigitos(valor > 0 ? String(valor) : '');
  };
  const valido = monto > 0 && (esPago ? deuda !== undefined : categoria !== null);

  const guardar = () => {
    const medioPago = conMedio ? MEDIOS[medio].valor : null;
    try {
      if (esPago) {
        if (!deuda) return;
        onGuardar({
          clase: 'pago',
          datos: {
            deudaId: deuda.id,
            monto,
            ...(cuentaElegida?.credito
              ? { tarjetaId: cuentaElegida.id }
              : { cuentaId: cuentaElegida?.id, medioPago }),
            fecha,
            ...(modoPago === 'varias' ? { cuotas: nCuotas } : {}),
          },
        });
      } else if (!categoria) {
        return;
      } else if (cuentaElegida?.credito) {
        onGuardar({
          clase: 'compra',
          datos: {
            deudaId: cuentaElegida.id,
            monto,
            categoriaId: categoria,
            fecha,
            ...(compraACuotas ? { cuotas: cuotasCompra } : {}),
          },
        });
      } else {
        onGuardar({
          clase: 'movimiento',
          datos: {
            tipo,
            monto,
            categoriaId: categoria,
            fecha,
            cuentaId: cuentaElegida?.id,
            medioPago,
          },
        });
      }
    } catch (e) {
      if (!(e instanceof ErrorDominio)) console.error(e);
      setError(e instanceof ErrorDominio ? e.message : 'No se pudo guardar. Intenta de nuevo.');
    }
  };

  const elegirDeuda = (id: string) => {
    setDeudaId(id);
    setModoPago('una');
    setCuenta(0);
    const cuota = opciones.deudas.find((d) => d.id === id)?.cuota;
    if (!digitos && cuota) setDigitos(String(cuota));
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
              setCuenta(0);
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
            etiqueta={formatearFechaRelativa(fecha, opciones.hoy)}
            Icono={CalendarDays}
            seleccionado={eligiendoFecha}
            onPress={() => setEligiendoFecha(!eligiendoFecha)}
          />
          {esPago ? null : (
            <Chip
              etiqueta={cuentaElegida?.nombre ?? 'Quincena'}
              Icono={Wallet}
              onPress={() => setCuenta((cuenta + 1) % Math.max(cuentas.length, 1))}
            />
          )}
          {conMedio && !esPago ? (
            <Chip
              etiqueta={MEDIOS[medio].etiqueta}
              Icono={CreditCard}
              onPress={() => setMedio((medio + 1) % MEDIOS.length)}
            />
          ) : null}
        </View>

        {eligiendoFecha ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-1.5"
          >
            {fechas.map((f) => (
              <Chip
                key={f}
                etiqueta={formatearFechaRelativa(f, opciones.hoy)}
                seleccionado={f === fecha}
                onPress={() => {
                  setFecha(f);
                  setEligiendoFecha(false);
                }}
              />
            ))}
          </ScrollView>
        ) : null}

        {esPago && opciones.deudas.length === 0 ? (
          <Text className="text-center font-body text-[13px] text-text-muted">
            No tienes deudas activas. Agrégalas en la pestaña Deudas.
          </Text>
        ) : null}

        <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
          {esPago
            ? opciones.deudas.map((d) => (
                <Opcion
                  key={d.id}
                  etiqueta={d.nombre}
                  activa={d.id === deuda?.id}
                  onPress={() => elegirDeuda(d.id)}
                />
              ))
            : categorias.map((c) => (
                <Opcion
                  key={c.id}
                  etiqueta={c.nombre}
                  activa={c.id === categoria}
                  onPress={() => setCategoriaId(c.id)}
                />
              ))}
        </View>
        {compraACuotas ? (
          <View className="flex-row items-center justify-center gap-4">
            <Chip etiqueta="−" onPress={() => setCuotasCompra(Math.max(cuotasCompra - 1, 1))} />
            <Text className="font-body-semibold text-[15px] text-text">
              {cuotasCompra === 1 ? 'A 1 cuota' : `A ${cuotasCompra} cuotas`}
            </Text>
            <Chip etiqueta="+" onPress={() => setCuotasCompra(Math.min(cuotasCompra + 1, 72))} />
          </View>
        ) : null}

        {esPago && deuda ? (
          <View className="gap-3">
            <Fila titulo="¿De dónde sale la plata?">
              {cuentas.map((c, i) => (
                <Chip
                  key={c.id}
                  etiqueta={c.nombre}
                  seleccionado={c.id === cuentaElegida?.id}
                  onPress={() => setCuenta(i)}
                />
              ))}
            </Fila>
            {conMedio ? (
              <Fila titulo="¿Cómo pagaste?">
                {MEDIOS.map((m, i) => (
                  <Chip
                    key={m.valor}
                    etiqueta={m.etiqueta}
                    seleccionado={i === medio}
                    onPress={() => setMedio(i)}
                  />
                ))}
              </Fila>
            ) : (
              <Text className="font-body text-[12px] text-text-muted">
                Queda como compra en la tarjeta y no toca tu quincena.
              </Text>
            )}
          </View>
        ) : null}

        {esPago && deuda && deuda.saldo > 0 ? (
          <View className="gap-2">
            <View className="flex-row flex-wrap gap-1.5">
              {deuda.cuota ? (
                <Chip
                  etiqueta={esTarjeta ? 'Cuota del mes' : '1 cuota'}
                  seleccionado={modoPago === 'una'}
                  onPress={() => elegirModo('una')}
                />
              ) : null}
              {restantes > 1 ? (
                <Chip
                  etiqueta="Varias cuotas"
                  seleccionado={modoPago === 'varias'}
                  onPress={() => elegirModo('varias', Math.min(nCuotas, restantes))}
                />
              ) : null}
              <Chip
                etiqueta="Todo el saldo"
                seleccionado={modoPago === 'todo'}
                onPress={() => elegirModo('todo')}
              />
            </View>
            {modoPago === 'varias' ? (
              <View className="flex-row items-center justify-center gap-4">
                <Chip etiqueta="−" onPress={() => elegirModo('varias', Math.max(nCuotas - 1, 2))} />
                <Text className="font-body-semibold text-[15px] text-text">{nCuotas} cuotas</Text>
                <Chip
                  etiqueta="+"
                  onPress={() => elegirModo('varias', Math.min(nCuotas + 1, restantes))}
                />
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <View className="gap-3">
        <Keypad valor={digitos} onChange={setDigitos} />
        {error ? (
          <Text accessibilityLiveRegion="polite" className="font-body text-[13px] text-text">
            {error}
          </Text>
        ) : null}
        <BotonPrincipal
          etiqueta={cuentaElegida?.credito && tipo === 'GASTO' ? 'Guardar en tarjeta' : BOTON[tipo]}
          onPress={guardar}
          deshabilitado={!valido}
        />
      </View>
    </View>
  );
}

function Fila({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View className="gap-1.5">
      <Text className="font-body text-[12px] text-text-muted">{titulo}</Text>
      <View className="flex-row flex-wrap gap-1.5">{children}</View>
    </View>
  );
}
