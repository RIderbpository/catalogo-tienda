import { StarIcon } from '../../ui/icons';
import { useIsFavorite } from '../catalog/data';
import { getDB } from '../../db/database';
import { toggleFavorite } from '../../db/repositories/favorites';

/** Estrella para marcar o desmarcar un producto como favorito. */
export function FavoriteButton({ productId }: { productId: string }) {
  const favorite = useIsFavorite(productId);
  return (
    <button
      type="button"
      className={favorite ? 'button favorite on' : 'button secondary favorite'}
      aria-pressed={!!favorite}
      onClick={() => void toggleFavorite(getDB(), productId)}
    >
      <StarIcon fill={favorite ? 'currentColor' : 'none'} />
      {favorite ? 'En favoritos' : 'Agregar a favoritos'}
    </button>
  );
}
