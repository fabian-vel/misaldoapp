import { ArrowLeftRight } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { DatosInicio, MovimientoReciente } from '@/application/use-cases/consultas';
import type { ResumenQuincena } from '@/domain/services/resumen-quincena';
import { crearDinero, formatearDinero } from '@/domain/value-objects/dinero';
import { Amount } from '@/ui/components/Amount';
import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { Card } from '@/ui/components/Card';
import { Chip } from '@/ui/components/Chip';
import { EmptyState } from '@/ui/components/EmptyState';
import { ListRow } from '@/ui/components/ListRow';
import { Logo } from '@/ui/components/Logo';
import { ProgressBar } from '@/ui/components/ProgressBar';
import { formatearFechaCorta, formatearFechaRelativa } from '@/ui/formato';
import { FormularioNombre } from '@/ui/features/perfil/FormularioNombre';
import { iconoPorNombre } from '@/ui/iconos';

/** Entró, salió y qué parte de lo disponible ya se usó. */
export function totalesQuincena(r: ResumenQuincena) {
  const entro = r.ingresos + r.transferidoEntrada;
  const salio = r.descuentos + r.gastos + r.pagosDeuda + r.transferidoSalida;
  const base = entro + Math.max(r.saldoAnterior, 0);
  const usado = salio + Math.max(-r.saldoAnterior, 0);
  return {
    entro: crearDinero(entro),
    salio: crearDinero(salio),
    progreso: base > 0 ? usado / base : usado > 0 ? 1 : 0,
  };
}

function lineaSueldo(datos: DatosInicio): string {
  if (!datos.sueldoConfigurado) return 'Aún sin sueldo configurado';
  const fecha = formatearFechaCorta(datos.periodo.proximoPago);
  if (datos.diasParaSueldo < 0) return `Sueldo pendiente desde el ${fecha}`;
  if (datos.diasParaSueldo === 0) return `Hoy te pagan · ${fecha}`;
  const dias = datos.diasParaSueldo === 1 ? '1 día' : `${datos.diasParaSueldo} días`;
  return `Quedan ${dias} · próximo sueldo ${fecha}`;
}

const Titulo = ({ children }: { children: string }) => (
  <Text className="font-body-semibold text-[16px] text-text">{children}</Text>
);

type Props = {
  datos: DatosInicio;
  onConfirmar: () => void;
  onVerCuentas: () => void;
  /** Abre Transferir: retirar del cajero o pasar plata entre cuentas. */
  onMoverPlata: () => void;
  onConfigurarSueldo: () => void;
  onVerGastos: () => void;
  onEmpezarQuincena: () => void;
  /** Tocar un movimiento reciente: ver y eliminar. */
  onVerMovimientos: () => void;
  onMovimiento: (movimiento: MovimientoReciente) => void;
  /** Tocar un próximo pago: abre Quincena, donde se marca como pagado aunque no haya vencido. */
  onVerPagos?: () => void;
  onGuardarNombre: (nombre: string) => void;
};

export function ResumenInicio({
  datos,
  onConfirmar,
  onVerCuentas,
  onMoverPlata,
  onConfigurarSueldo,
  onVerGastos,
  onVerMovimientos,
  onEmpezarQuincena,
  onMovimiento,
  onVerPagos,
  onGuardarNombre,
}: Props) {
  const { resumen, hoy } = datos;
  const { entro, salio, progreso } = totalesQuincena(resumen);
  const porConfirmar = datos.sueldoPorConfirmar;

  // Lo primero que pide la app es el nombre; el sueldo viene después.
  if (!datos.nombre) {
    return (
      <ScrollView contentContainerClassName="gap-[22px] pb-8 pt-11">
        <View className="items-center">
          <Logo tamano={42} />
        </View>
        <FormularioNombre
          titulo="¿Cómo te llamas?"
          etiquetaBoton="Continuar"
          onGuardar={onGuardarNombre}
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      contentContainerClassName="gap-[22px] pb-8 pt-5"
      showsVerticalScrollIndicator={false}
    >
      {datos.sueldoConfigurado ? null : (
        <View className="pt-6">
          <View className="items-center">
            <Logo tamano={42} />
          </View>
          <EmptyState
            titulo={`Hola, ${datos.nombre}. Bienvenido a MiSaldo+`}
            descripcion="Empieza con tu sueldo: con él armamos tus quincenas del 15 y fin de mes, y te avisamos un día antes del pago."
            accion={{ etiqueta: 'Configurar sueldo', onPress: onConfigurarSueldo }}
          />
        </View>
      )}
      {datos.inicioPendiente && !porConfirmar ? (
        <EmptyState
          titulo={`¿Ya te llegó la quincena del ${formatearFechaCorta(datos.inicioPendiente)}?`}
          descripcion="Cuéntanos cuánto te queda hoy y llevamos la cuenta desde aquí."
          accion={{ etiqueta: 'Empezar', onPress: onEmpezarQuincena }}
        />
      ) : null}
      {porConfirmar ? (
        <Card className="gap-3 border-accent">
          <Text className="font-body text-[14px] text-text">
            ¿Ya te llegó la quincena del {formatearFechaCorta(porConfirmar.fecha)}?
          </Text>
          <BotonPrincipal
            etiqueta={`Ya me pagaron · ${formatearDinero(porConfirmar.monto)}`}
            onPress={onConfirmar}
          />
        </Card>
      ) : null}

      <Card grande className="gap-4">
        <View className="gap-1.5">
          <Text className="font-body text-[13px] text-text-muted">Disponible esta quincena</Text>
          <Amount valor={resumen.disponible} tamano="hero" animado />
          <Text className="font-body text-[13px] text-text-muted">{lineaSueldo(datos)}</Text>
          {resumen.saldoAnterior !== 0 ? (
            <Text className="font-body text-[13px] text-text-muted">
              Incluye {formatearDinero(resumen.saldoAnterior)} de la quincena anterior
            </Text>
          ) : null}
        </View>
        <ProgressBar valor={progreso} />
        <View className="flex-row gap-2.5">
          <View className="flex-1 gap-1 rounded-tile bg-surface-2 px-3.5 py-3">
            <Text className="font-body text-[12px] text-text-muted">Entró</Text>
            <Amount valor={entro} signo="ingreso" />
          </View>
          <View className="flex-1 gap-1 rounded-tile bg-surface-2 px-3.5 py-3">
            <Text className="font-body text-[12px] text-text-muted">Salió</Text>
            <Amount valor={salio} signo="gasto" />
          </View>
        </View>
        {datos.cupoTarjetas !== null ? (
          <View className="flex-row items-center justify-between border-t border-border pt-3">
            <View>
              <Text className="font-body text-[13px] text-text-muted">Cupo en tarjetas</Text>
              <Text className="font-body text-[11px] text-text-dim">
                No se suma a tu disponible
              </Text>
            </View>
            <Amount valor={datos.cupoTarjetas} />
          </View>
        ) : null}
      </Card>

      {datos.cuentas.length > 0 ? (
        <View className="gap-3">
          <View className="flex-row items-center justify-between">
            <Titulo>Mis cuentas</Titulo>
            <Pressable accessibilityRole="button" hitSlop={10} onPress={onVerCuentas}>
              <Text className="font-body text-[13px] text-text-muted">Ver todas</Text>
            </Pressable>
          </View>
          <View className="flex-row flex-wrap gap-2">
            {datos.cuentas.map((cuenta) => (
              <View key={cuenta.id} className="min-w-[30%] grow gap-1 rounded-tile bg-surface p-3">
                <Text numberOfLines={1} className="font-body text-[11px] text-text-muted">
                  {cuenta.nombre}
                </Text>
                <Amount valor={cuenta.saldo} />
              </View>
            ))}
          </View>
          <View className="items-start">
            <Chip etiqueta="Retirar o mover plata" Icono={ArrowLeftRight} onPress={onMoverPlata} />
          </View>
        </View>
      ) : null}

      {datos.proximosPagos.length > 0 ? (
        <View className="gap-3">
          <Titulo>Próximos pagos</Titulo>
          <View className="flex-row gap-2.5">
            {datos.proximosPagos.map((pago, i) => (
              <Pressable
                key={pago.id}
                accessibilityRole="button"
                accessibilityLabel={`Pagar ${pago.nombre}`}
                onPress={onVerPagos}
                className="flex-1"
              >
                <Card className={`gap-2.5 ${i === 0 ? 'border-accent' : ''}`}>
                  <Text
                    className={`self-start rounded-full px-2 py-1 font-body-semibold text-[11px] ${
                      i === 0 ? 'bg-accent text-on-accent' : 'bg-border text-text'
                    }`}
                  >
                    {formatearFechaRelativa(pago.fecha, hoy)}
                  </Text>
                  <Text numberOfLines={1} className="font-body-semibold text-[14px] text-text">
                    {pago.nombre}
                  </Text>
                  <Amount valor={pago.monto} tamano="destacado" />
                </Card>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <View className="gap-1.5">
        <View className="flex-row items-center justify-between">
          <Titulo>Movimientos recientes</Titulo>
          <View className="flex-row gap-4">
            <Pressable accessibilityRole="button" hitSlop={10} onPress={onVerGastos}>
              <Text className="font-body text-[13px] text-text-muted">Por categoría</Text>
            </Pressable>
            <Pressable accessibilityRole="button" hitSlop={10} onPress={onVerMovimientos}>
              <Text className="font-body-medium text-[13px] text-accent">Ver todos</Text>
            </Pressable>
          </View>
        </View>
        {datos.recientes.length === 0 ? (
          <EmptyState
            titulo="Aún no hay movimientos"
            descripcion="Toca + para registrar tu primer gasto."
          />
        ) : (
          datos.recientes.map((m) => (
            <ListRow
              key={m.id}
              titulo={m.titulo}
              subtitulo={`${m.cuenta} · ${formatearFechaRelativa(m.fecha, hoy)}`}
              Icono={iconoPorNombre(m.icono)}
              onPress={() => onMovimiento(m)}
              derecha={
                <Amount
                  valor={m.monto}
                  signo={
                    m.tipo === 'INGRESO'
                      ? 'ingreso'
                      : m.tipo === 'TRANSFERENCIA'
                        ? undefined
                        : 'gasto'
                  }
                />
              }
            />
          ))
        )}
      </View>
    </ScrollView>
  );
}
