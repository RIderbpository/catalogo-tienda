import { useDeferredValue, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { EmptyState, Screen, ScreenHeader, Section } from '../../ui/components';
import { SearchIcon } from '../../ui/icons';
import { buildSearchIndex, search } from '../../domain/search';
import { Loading, ProductList } from '../catalog/components';
import { useSearchableProducts, type ProductSummary } from '../catalog/data';

interface Group {
  title: string;
  items: ProductSummary[];
}

/**
 * Buscador: muestra resultados mientras se escribe, agrupados por categoría.
 * El texto buscado queda en la dirección (?q=…), así al volver de una ficha se conservan los resultados.
 */
export function SearchScreen() {
  const [params, setParams] = useSearchParams();
  // El texto vive en el estado de la pantalla; la dirección se actualiza aparte.
  // (Si el campo leyera directo de la dirección, al escribir rápido se perderían letras.)
  const [query, setQuery] = useState(() => params.get('q') ?? '');
  const deferredQuery = useDeferredValue(query);
  const products = useSearchableProducts();
  const index = useMemo(() => (products ? buildSearchIndex(products) : undefined), [products]);

  const groups = useMemo<Group[] | undefined>(() => {
    if (!index || !deferredQuery.trim()) return undefined;
    const hits = search(index, deferredQuery);
    const byCategory = new Map<string, Group>();
    for (const { item } of hits) {
      const title = item.categoryName ?? 'Sin categoría';
      if (!byCategory.has(title)) byCategory.set(title, { title, items: [] });
      byCategory.get(title)!.items.push(item.summary);
    }
    // Las categorías aparecen en el orden de su mejor resultado.
    return [...byCategory.values()];
  }, [index, deferredQuery]);

  const total = groups?.reduce((n, g) => n + g.items.length, 0) ?? 0;

  return (
    <>
      <ScreenHeader title="Buscar" back />
      <Screen label="Buscar">
        <label className="search-field">
          <SearchIcon />
          <span className="visually-hidden">Buscar producto</span>
          <input
            type="search"
            autoFocus
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Nombre, marca, categoría o código"
            value={query}
            onChange={(e) => {
              const value = e.target.value;
              setQuery(value);
              setParams(value ? { q: value } : {}, { replace: true });
            }}
          />
        </label>

        {!query.trim() ? (
          <p className="per">Escribe parte del nombre, por ejemplo «arro». No importan las tildes ni las mayúsculas.</p>
        ) : products === undefined || groups === undefined ? (
          <Loading />
        ) : total === 0 ? (
          <EmptyState icon={<SearchIcon />} title={`«${query.trim()}» no está registrado`}>
            Revisa cómo está escrito o busca por la marca o la categoría.
          </EmptyState>
        ) : (
          <>
            <p className="per" role="status">
              {total === 1 ? '1 producto encontrado' : `${total} productos encontrados`}
            </p>
            {groups.map((group) => (
              <Section key={group.title} title={group.title}>
                <ProductList items={group.items} label={`Resultados en ${group.title}`} />
              </Section>
            ))}
          </>
        )}
      </Screen>
    </>
  );
}
