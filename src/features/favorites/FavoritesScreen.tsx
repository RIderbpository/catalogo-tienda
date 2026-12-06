import { EmptyState, Screen, ScreenHeader, Section, StageNotice } from '../../ui/components';
import { ChartIcon, StarIcon } from '../../ui/icons';

/** Favoritos y productos más consultados. */
export function FavoritesScreen() {
  return (
    <>
      <ScreenHeader title="Favoritos" />
      <Screen label="Favoritos">
        <Section title="Mis favoritos">
          <EmptyState icon={<StarIcon />} title="Aún no tienes favoritos" />
        </Section>
        <Section title="Más consultados">
          <EmptyState icon={<ChartIcon />} title="Aún no hay consultas" />
        </Section>
        <StageNotice stage={9}>Podrás marcar favoritos con la estrella de cada producto.</StageNotice>
      </Screen>
    </>
  );
}
