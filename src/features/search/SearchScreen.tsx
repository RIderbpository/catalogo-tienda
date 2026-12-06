import { useState } from 'react';
import { Screen, ScreenHeader, StageNotice } from '../../ui/components';
import { SearchIcon } from '../../ui/icons';

/** Buscador: resultados mientras se escribe (se implementa en la Etapa 5). */
export function SearchScreen() {
  const [query, setQuery] = useState('');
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
            placeholder="Nombre, marca o código"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <StageNotice stage={5}>
          Buscará por nombre, marca, categoría, código y sinónimos, sin importar mayúsculas, tildes ni pequeños errores
          de escritura.
        </StageNotice>
      </Screen>
    </>
  );
}
