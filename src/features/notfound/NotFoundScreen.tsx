import { EmptyState, Screen, ScreenHeader } from '../../ui/components';
import { Link } from 'react-router';

export function NotFoundScreen() {
  return (
    <>
      <ScreenHeader title="Página no encontrada" back />
      <Screen label="Página no encontrada">
        <EmptyState title="Esta pantalla no existe">
          <Link to="/" style={{ color: 'var(--color-primary)', fontWeight: 600 }}>
            Volver al inicio
          </Link>
        </EmptyState>
      </Screen>
    </>
  );
}
