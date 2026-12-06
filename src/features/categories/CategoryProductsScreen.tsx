import { useParams } from 'react-router';
import { Screen, ScreenHeader, StageNotice } from '../../ui/components';

/** Productos de una categoría. */
export function CategoryProductsScreen() {
  const { categoryId } = useParams();
  return (
    <>
      <ScreenHeader title="Categoría" back />
      <Screen label="Productos de la categoría">
        <StageNotice stage={4}>Aquí se listarán los productos de la categoría «{categoryId}».</StageNotice>
      </Screen>
    </>
  );
}
