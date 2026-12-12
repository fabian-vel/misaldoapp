import { router } from 'expo-router';

import type { EntradaCuenta } from '@/application/use-cases/cuentas';
import { casos } from '@/di/contenedor';
import { Screen } from '@/ui/components/Screen';
import { ListaCuentas, type CambiosCuenta } from '@/ui/features/cuentas/ListaCuentas';
import { useConsulta } from '@/ui/hooks/use-consulta';

const leerCuentas = () => casos().consultas.obtenerCuentas();

export default function CuentasScreen() {
  const [{ total, cuentas }, recargar] = useConsulta(leerCuentas);

  const crear = (entrada: EntradaCuenta) => {
    casos().cuentas.crearCuenta(entrada);
    recargar();
  };

  const editar = (id: string, cambios: CambiosCuenta) => {
    casos().cuentas.editarCuenta(id, { nombre: cambios.nombre });
    if (cambios.saldoReal !== undefined) casos().movimientos.cuadrarCuenta(id, cambios.saldoReal);
    recargar();
  };

  return (
    <Screen titulo="Cuentas" alVolver={() => router.back()}>
      <ListaCuentas
        total={total}
        cuentas={cuentas}
        onCrear={crear}
        onTransferir={() => router.push('/transferir')}
        onEditar={editar}
      />
    </Screen>
  );
}
