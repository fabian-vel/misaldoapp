import { router } from 'expo-router';

import type { EntradaCuenta } from '@/application/use-cases/cuentas';
import { casos } from '@/di/contenedor';
import { Screen } from '@/ui/components/Screen';
import { ListaCuentas } from '@/ui/features/cuentas/ListaCuentas';
import { useConsulta } from '@/ui/hooks/use-consulta';

const leerCuentas = () => casos().consultas.obtenerCuentas();

export default function CuentasScreen() {
  const [{ total, cuentas }, recargar] = useConsulta(leerCuentas);

  const crear = (entrada: EntradaCuenta) => {
    casos().cuentas.crearCuenta(entrada);
    recargar();
  };

  const renombrar = (id: string, nombre: string) => {
    casos().cuentas.editarCuenta(id, { nombre });
    recargar();
  };

  return (
    <Screen titulo="Cuentas" alVolver={() => router.back()}>
      <ListaCuentas
        total={total}
        cuentas={cuentas}
        onCrear={crear}
        onTransferir={() => router.push('/transferir')}
        onRenombrar={renombrar}
      />
    </Screen>
  );
}
