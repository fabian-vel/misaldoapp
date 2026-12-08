import { Bell } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type {
  DetalleDeuda,
  EdicionDeuda,
  EntradaCompraEnCurso,
  MovimientoDeuda,
} from '@/application/use-cases/deudas';
import { formatearDinero } from '@/domain/value-objects/dinero';
import type { Fecha } from '@/domain/value-objects/fecha';
import { Amount } from '@/ui/components/Amount';
import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { CampoMonto } from '@/ui/components/CampoMonto';
import { Card } from '@/ui/components/Card';
import { Chip } from '@/ui/components/Chip';
import { ListRow } from '@/ui/components/ListRow';
import { ProgressRing } from '@/ui/components/ProgressRing';
import { formatearFechaCorta, formatearFechaRelativa } from '@/ui/formato';
import { colores } from '@/ui/theme/tokens';

import { CompraEnCurso } from './CompraEnCurso';
import { EditarDeuda } from './EditarDeuda';
import { porcentaje } from './ListaDeudas';

const AVISOS = [
  { dias: 0, etiqueta: 'Mismo día' },
  { dias: 1, etiqueta: '1 día antes' },
  { dias: 3, etiqueta: '3 días antes' },
  { dias: 7, etiqueta: '1 semana antes' },
];
const TITULOS: Record<string, string> = {
  PAGO_DEUDA: 'Pago',
  COMPRA_CREDITO: 'Compra',
  AJUSTE_DEUDA_MAS: 'Ajuste (sube)',
  AJUSTE_DEUDA_MENOS: 'Ajuste (baja)',
};
const MEDIOS: Record<string, string> = {
  EFECTIVO: 'Efectivo',
  DEBITO: 'Débito',
  TRANSFERENCIA: 'Transferencia',
  BILLETERA: 'Billetera digital',
};

function Tile({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View className="flex-1 gap-1 rounded-tile bg-surface p-3">
      <Text className="font-body text-[11px] text-text-muted">{etiqueta}</Text>
      <Text numberOfLines={1} className="font-body-semibold text-[15px] text-text">
        {valor}
      </Text>
    </View>
  );
}

const descripcion = (m: MovimientoDeuda) =>
  [
    `Saldo ${formatearDinero(m.saldoDespues)}`,
    m.cuotas ? `${m.cuotas} cuotas` : null,
    m.cuenta,
    m.medioPago ? MEDIOS[m.medioPago] : null,
  ]
    .filter(Boolean)
    .join(' · ');

type Props = {
  detalle: DetalleDeuda;
  hoy: Fecha;
  onRecordatorio: (cambios: { activo: boolean; diasAntes: number }) => void;
  onAjustar: (saldoReal: number) => void;
  onDeshacer: (movimiento: MovimientoDeuda) => void;
  onPagar: () => void;
  onComprar: () => void;
  onEditar: (cambios: EdicionDeuda) => void;
  /** Sin movimientos se elimina; con historial se archiva. */
  onEliminar: () => void;
  onArchivar: () => void;
  onCompraEnCurso: (entrada: Omit<EntradaCompraEnCurso, 'deudaId'>) => void;
};

export function DetalleDeudaVista({
  detalle,
  hoy,
  onRecordatorio,
  onAjustar,
  onDeshacer,
  onPagar,
  onComprar,
  onEditar,
  onEliminar,
  onArchivar,
  onCompraEnCurso,
}: Props) {
  const [agregandoEnCurso, setAgregandoEnCurso] = useState(false);
  const [ajustando, setAjustando] = useState(false);
  const [editando, setEditando] = useState(false);
  const [saldoReal, setSaldoReal] = useState('');
  const { recordatorio } = detalle;
  const esTarjeta = detalle.tipo === 'TARJETA_CREDITO';

  return (
    <View className="flex-1">
      <ScrollView contentContainerClassName="gap-4 pb-6 pt-5" showsVerticalScrollIndicator={false}>
        <View className="items-center py-1">
          <ProgressRing valor={detalle.progreso}>
            <Text className="font-body text-[12px] text-text-muted">Saldo</Text>
            <Amount valor={detalle.saldo} tamano="destacado" animado />
            <Text className="font-body-semibold text-[12px] text-accent">
              {porcentaje(detalle.progreso)} pagado
            </Text>
          </ProgressRing>
        </View>

        {esTarjeta ? (
          <View className="flex-row gap-2">
            <Tile
              etiqueta="Cupo disponible"
              valor={
                detalle.cupoDisponible === null ? '—' : formatearDinero(detalle.cupoDisponible)
              }
            />
            <Tile
              etiqueta="Cuota del mes"
              valor={detalle.cuota ? formatearDinero(detalle.cuota) : '—'}
            />
            <Tile
              etiqueta="Próximo pago"
              valor={
                detalle.proximoPago ? formatearFechaRelativa(detalle.proximoPago.fecha, hoy) : '—'
              }
            />
          </View>
        ) : (
          <View className="flex-row gap-2">
            <Tile etiqueta="Cuota" valor={detalle.cuota ? formatearDinero(detalle.cuota) : '—'} />
            <Tile
              etiqueta="Próximo pago"
              valor={
                detalle.proximoPago ? formatearFechaRelativa(detalle.proximoPago.fecha, hoy) : '—'
              }
            />
            <Tile
              etiqueta="Cuotas faltan"
              valor={detalle.cuotasRestantes === null ? '—' : String(detalle.cuotasRestantes)}
            />
          </View>
        )}

        {esTarjeta && detalle.diaCorte === null ? (
          <Text className="font-body text-[12px] text-text-muted">
            Configura el día de corte y de pago en Editar deuda para calcular la cuota de cada mes
            con tus compras.
          </Text>
        ) : null}
        {esTarjeta && detalle.diaCorte !== null ? (
          agregandoEnCurso ? (
            <CompraEnCurso
              hoy={hoy}
              onAgregar={(entrada) => {
                onCompraEnCurso(entrada);
                setAgregandoEnCurso(false);
              }}
              onCancelar={() => setAgregandoEnCurso(false)}
            />
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => setAgregandoEnCurso(true)}
              className="min-h-11 justify-center"
            >
              <Text className="font-body-medium text-[13px] text-text underline">
                Agregar compra que ya venías pagando
              </Text>
            </Pressable>
          )
        ) : null}

        {detalle.refinanciadaEn ? (
          <Text className="font-body text-[12px] text-text-muted">
            Refinanciada el {formatearFechaCorta(detalle.refinanciadaEn)}
          </Text>
        ) : null}

        {editando ? (
          <EditarDeuda
            detalle={detalle}
            onGuardar={(cambios) => {
              onEditar(cambios);
              setEditando(false);
            }}
            onCancelar={() => setEditando(false)}
          />
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => setEditando(true)}
            className="min-h-11 justify-center"
          >
            <Text className="font-body-medium text-[13px] text-text underline">Editar deuda</Text>
          </Pressable>
        )}

        {recordatorio ? (
          <Card className="gap-3.5">
            <View className="flex-row items-center gap-3">
              <Bell size={20} strokeWidth={1.8} color={colores.text} />
              <View className="flex-1 gap-0.5">
                <Text className="font-body-semibold text-[14px] text-text">Recordatorio</Text>
                <Text className="font-body text-[12px] text-text-muted">
                  {recordatorio.activo
                    ? `${AVISOS.find((a) => a.dias === recordatorio.diasAntes)?.etiqueta ?? `${recordatorio.diasAntes} días antes`} · ${recordatorio.hora}`
                    : 'Desactivado'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="switch"
                accessibilityLabel="Activar recordatorio"
                accessibilityState={{ checked: recordatorio.activo }}
                onPress={() =>
                  onRecordatorio({
                    activo: !recordatorio.activo,
                    diasAntes: recordatorio.diasAntes,
                  })
                }
                className={`h-8 w-[52px] justify-center rounded-full px-[3px] ${
                  recordatorio.activo ? 'items-end bg-accent' : 'items-start bg-border'
                }`}
              >
                <View
                  className={`h-[26px] w-[26px] rounded-full ${
                    recordatorio.activo ? 'bg-on-accent' : 'bg-text-muted'
                  }`}
                />
              </Pressable>
            </View>
            {recordatorio.activo ? (
              <View className="flex-row flex-wrap gap-1.5">
                {AVISOS.map((aviso) => (
                  <Chip
                    key={aviso.dias}
                    etiqueta={aviso.etiqueta}
                    seleccionado={aviso.dias === recordatorio.diasAntes}
                    onPress={() => onRecordatorio({ activo: true, diasAntes: aviso.dias })}
                  />
                ))}
              </View>
            ) : null}
          </Card>
        ) : null}

        {ajustando ? (
          <Card className="gap-3">
            <CampoMonto
              etiqueta="Saldo según el extracto"
              digitos={saldoReal}
              onChange={setSaldoReal}
            />
            <BotonPrincipal
              etiqueta="Guardar ajuste"
              deshabilitado={saldoReal === ''}
              onPress={() => {
                onAjustar(Number(saldoReal));
                setAjustando(false);
                setSaldoReal('');
              }}
            />
          </Card>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => setAjustando(true)}
            className="min-h-11 justify-center"
          >
            <Text className="font-body text-[13px] text-text-muted underline">
              ¿El saldo no coincide con tu extracto? Ajustar saldo
            </Text>
          </Pressable>
        )}

        <View className="gap-1">
          <Text className="font-body-semibold text-[15px] text-text">Movimientos</Text>
          {detalle.historial.length === 0 ? (
            <Text className="font-body text-[13px] text-text-muted">
              Aún no hay pagos registrados.
            </Text>
          ) : (
            detalle.historial.map((m) => (
              <ListRow
                key={m.id}
                titulo={`${TITULOS[m.tipo] ?? 'Movimiento'} · ${formatearFechaCorta(m.fecha)}`}
                subtitulo={descripcion(m)}
                onPress={() => onDeshacer(m)}
                derecha={
                  <Amount
                    valor={m.monto}
                    signo={
                      m.tipo === 'PAGO_DEUDA' || m.tipo === 'AJUSTE_DEUDA_MENOS'
                        ? 'gasto'
                        : 'ingreso'
                    }
                  />
                }
              />
            ))
          )}
          {detalle.historial.length > 0 ? (
            <Text className="font-body text-[12px] text-text-dim">
              Toca un movimiento para deshacerlo.
            </Text>
          ) : null}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={detalle.historial.length === 0 ? onEliminar : onArchivar}
          className="min-h-11 justify-center"
        >
          <Text className="font-body text-[13px] text-text-muted underline">
            {detalle.historial.length === 0 ? 'Eliminar deuda' : 'Archivar deuda'}
          </Text>
        </Pressable>
      </ScrollView>

      <View className="gap-2 pb-6">
        {esTarjeta ? <BotonPrincipal etiqueta="Registrar compra" onPress={onComprar} /> : null}
        <BotonPrincipal etiqueta="Registrar pago" onPress={onPagar} />
      </View>
    </View>
  );
}
