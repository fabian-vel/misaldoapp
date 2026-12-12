import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { CuentaConSaldo } from '@/application/use-cases/consultas';
import type { EntradaCuenta } from '@/application/use-cases/cuentas';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { crearDinero, formatearDinero, type Dinero } from '@/domain/value-objects/dinero';
import { Amount } from '@/ui/components/Amount';
import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { CampoMonto } from '@/ui/components/CampoMonto';
import { Card } from '@/ui/components/Card';
import { ListRow } from '@/ui/components/ListRow';
import { Segmented } from '@/ui/components/Segmented';
import { iconoPorNombre } from '@/ui/iconos';
import { colores } from '@/ui/theme/tokens';

const TIPOS: { valor: EntradaCuenta['tipo']; etiqueta: string }[] = [
  { valor: 'BILLETERA', etiqueta: 'Billetera' },
  { valor: 'AHORRO', etiqueta: 'Ahorro' },
  { valor: 'EFECTIVO', etiqueta: 'Efectivo' },
];
const SI_NO = [
  { valor: 'si' as const, etiqueta: 'Sí' },
  { valor: 'no' as const, etiqueta: 'No' },
];
const NOMBRE_TIPO = {
  QUINCENA: 'Bolsa de la quincena',
  BILLETERA: 'Billetera',
  AHORRO: 'Cuenta de ahorro',
  EFECTIVO: 'Efectivo',
};

function NuevaCuenta({ onCrear }: { onCrear: (entrada: EntradaCuenta) => void }) {
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<EntradaCuenta['tipo']>('BILLETERA');
  const [saldo, setSaldo] = useState('');
  const [enQuincena, setEnQuincena] = useState<'si' | 'no'>('no');
  const [error, setError] = useState<string | null>(null);

  const crear = () => {
    try {
      onCrear({
        nombre,
        tipo,
        saldoInicial: Number(saldo || '0'),
        enQuincena: enQuincena === 'si',
      });
    } catch (e) {
      if (!(e instanceof ErrorDominio)) console.error(e);
      setError(e instanceof ErrorDominio ? e.message : 'No se pudo crear. Intenta de nuevo.');
    }
  };

  return (
    <Card className="gap-4">
      <View className="gap-1.5">
        <Text className="font-body text-[12px] text-text-muted">Nombre</Text>
        <TextInput
          accessibilityLabel="Nombre"
          placeholder="Ej. Nequi"
          placeholderTextColor={colores.disabled}
          value={nombre}
          onChangeText={setNombre}
          className="h-12 rounded-tile border border-border bg-bg px-4 font-body text-[15px] text-text"
        />
      </View>
      <Segmented
        etiquetaAccesible="Tipo de cuenta"
        opciones={TIPOS}
        valor={tipo}
        onChange={setTipo}
      />
      <CampoMonto etiqueta="Saldo actual" digitos={saldo} onChange={setSaldo} />
      <View className="gap-1.5">
        <Text className="font-body text-[12px] text-text-muted">¿Es plata de la quincena?</Text>
        <Segmented
          etiquetaAccesible="¿Es plata de la quincena?"
          opciones={SI_NO}
          valor={enQuincena}
          onChange={setEnQuincena}
        />
        <Text className="font-body text-[12px] text-text-muted">
          {enQuincena === 'si'
            ? 'Suma a tu disponible y sus gastos cuentan en la quincena. Ej. el efectivo del bolsillo.'
            : 'No suma a tu disponible: pasarle plata es guardarla. Ej. ahorro o efectivo guardado.'}{' '}
          No se puede cambiar después.
        </Text>
      </View>
      {error ? <Text className="font-body text-[13px] text-text">{error}</Text> : null}
      <BotonPrincipal etiqueta="Crear cuenta" onPress={crear} deshabilitado={!nombre.trim()} />
    </Card>
  );
}

/** `saldoReal`: lo que hay de verdad hoy; la diferencia se registra como "Descuadre". */
export type CambiosCuenta = { nombre: string; saldoReal?: number };

function EditarCuenta({
  cuenta,
  onGuardar,
  onCancelar,
}: {
  cuenta: CuentaConSaldo;
  onGuardar: (cambios: CambiosCuenta) => void;
  onCancelar: () => void;
}) {
  const [nombre, setNombre] = useState(cuenta.nombre);
  const [saldo, setSaldo] = useState(String(Math.max(cuenta.saldo, 0)));
  const [error, setError] = useState<string | null>(null);
  const saldoReal = Number(saldo || '0');
  const diferencia = saldoReal - cuenta.saldo;

  const guardar = () => {
    try {
      onGuardar(diferencia === 0 ? { nombre } : { nombre, saldoReal });
    } catch (e) {
      if (!(e instanceof ErrorDominio)) console.error(e);
      setError(e instanceof ErrorDominio ? e.message : 'No se pudo guardar. Intenta de nuevo.');
    }
  };

  return (
    <Card className="gap-4">
      <View className="gap-1.5">
        <Text className="font-body text-[12px] text-text-muted">Nuevo nombre</Text>
        <TextInput
          accessibilityLabel="Nuevo nombre"
          value={nombre}
          onChangeText={setNombre}
          className="h-12 rounded-tile border border-border bg-bg px-4 font-body text-[15px] text-text"
        />
      </View>
      <View className="gap-1.5">
        <CampoMonto etiqueta="¿Cuánto tienes de verdad hoy?" digitos={saldo} onChange={setSaldo} />
        <Text className="font-body text-[12px] text-text-muted">
          {diferencia === 0
            ? 'Si no coincide con lo real, escribe lo que tienes y la app registra la diferencia.'
            : `${diferencia < 0 ? 'Faltan' : 'Sobran'} ${formatearDinero(
                crearDinero(Math.abs(diferencia)),
              )}: quedará como ${diferencia < 0 ? 'gasto' : 'ingreso'} "Descuadre" de hoy.`}
        </Text>
      </View>
      {error ? <Text className="font-body text-[13px] text-text">{error}</Text> : null}
      <BotonPrincipal etiqueta="Guardar" onPress={guardar} deshabilitado={!nombre.trim()} />
      <Pressable accessibilityRole="button" onPress={onCancelar} className="items-center py-2">
        <Text className="font-body-medium text-[14px] text-text-muted">Cancelar</Text>
      </Pressable>
    </Card>
  );
}

type Props = {
  total: Dinero;
  cuentas: readonly CuentaConSaldo[];
  onCrear: (entrada: EntradaCuenta) => void;
  onTransferir: () => void;
  onEditar: (id: string, cambios: CambiosCuenta) => void;
};

export function ListaCuentas({ total, cuentas, onCrear, onTransferir, onEditar }: Props) {
  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState<CuentaConSaldo | null>(null);

  return (
    <View className="flex-1">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-4 pb-6 pt-5"
        showsVerticalScrollIndicator={false}
      >
        <Card grande className="gap-1.5">
          <Text className="font-body text-[13px] text-text-muted">Tienes en total</Text>
          <Amount valor={total} tamano="total" />
          <Text className="font-body text-[13px] text-text-muted">Sin contar deudas</Text>
        </Card>

        <Card className="py-1">
          {cuentas.map((cuenta) => (
            <ListRow
              key={cuenta.id}
              titulo={cuenta.nombre}
              subtitulo={
                cuenta.enQuincena && cuenta.tipo !== 'QUINCENA'
                  ? `${NOMBRE_TIPO[cuenta.tipo]} · De la quincena`
                  : NOMBRE_TIPO[cuenta.tipo]
              }
              Icono={iconoPorNombre(cuenta.tipo === 'QUINCENA' ? 'banknote' : 'wallet')}
              onPress={() => setEditando(cuenta)}
              derecha={
                <Amount
                  valor={cuenta.saldo}
                  className={cuenta.tipo === 'QUINCENA' ? 'text-accent' : 'text-text'}
                />
              }
            />
          ))}
        </Card>

        {editando ? (
          <EditarCuenta
            key={editando.id}
            cuenta={editando}
            onGuardar={(cambios) => {
              onEditar(editando.id, cambios);
              setEditando(null);
            }}
            onCancelar={() => setEditando(null)}
          />
        ) : null}

        {creando ? (
          <NuevaCuenta
            onCrear={(entrada) => {
              onCrear(entrada);
              setCreando(false);
            }}
          />
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => setCreando(true)}
            className="h-[52px] flex-row items-center justify-center gap-2 rounded-tile border border-dashed border-border"
          >
            <Plus size={18} strokeWidth={2} color={colores['text-muted']} />
            <Text className="font-body-medium text-[14px] text-text-muted">
              Agregar cuenta o billetera
            </Text>
          </Pressable>
        )}
      </ScrollView>
      <View className="pb-6">
        <BotonPrincipal
          etiqueta="Transferir"
          onPress={onTransferir}
          deshabilitado={cuentas.length < 2}
        />
      </View>
    </View>
  );
}
