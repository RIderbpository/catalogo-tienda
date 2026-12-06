/** Unidades de medida: las incluidas (solo lectura) y las propias de la tienda (crear y eliminar). */
import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Screen, ScreenHeader, Section } from '../../ui/components';
import { ConfirmDialog } from '../../ui/Dialog';
import { Field, errorMessage, invalidProps } from './Field';
import { getDB } from '../../db/database';
import { createCustomUnit, customUnitUsage, deleteCustomUnit, spanishPlural } from '../../db/repositories/units';
import { BUILTIN_UNITS, DIMENSION_LABEL } from '../../domain/pricing';
import type { CustomUnit } from '../../db/types';
import { Loading } from '../catalog/components';

export function UnitsScreen() {
  const custom = useLiveQuery(async () => {
    const db = getDB();
    const units = (await db.customUnits.toArray()).sort((a, b) => a.name.localeCompare(b.name, 'es'));
    return Promise.all(units.map(async (unit) => ({ unit, used: await customUnitUsage(db, unit.code) })));
  });
  const [name, setName] = useState('');
  const [plural, setPlural] = useState('');
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState<string>();
  const [toDelete, setToDelete] = useState<CustomUnit>();

  async function create(event: FormEvent) {
    event.preventDefault();
    try {
      const unit = await createCustomUnit(getDB(), { name, plural });
      setMessage(`Unidad «${unit.name}» creada. Ya puedes usarla en las presentaciones.`);
      setName('');
      setPlural('');
      setError(undefined);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function remove() {
    if (!toDelete) return;
    try {
      await deleteCustomUnit(getDB(), toDelete.id);
      setMessage(`Unidad «${toDelete.name}» eliminada.`);
    } catch (e) {
      setMessage(errorMessage(e));
    }
    setToDelete(undefined);
  }

  const groups = (['mass', 'volume', 'count', 'commercial'] as const).map((dimension) => ({
    dimension,
    units: BUILTIN_UNITS.filter((u) => u.dimension === dimension),
  }));

  return (
    <>
      <ScreenHeader title="Unidades de medida" back />
      <Screen label="Unidades de medida">
        {message && (
          <p className="status-message" role="status">
            {message}
          </p>
        )}

        <Section title="Unidades propias">
          <p className="hint">
            Para empaques que no están en la lista (fardo, tira, atado…). Se usan como caja o saco: el precio es por
            empaque completo.
          </p>
          {custom === undefined ? (
            <Loading />
          ) : custom.length === 0 ? (
            <p>Todavía no creaste unidades propias.</p>
          ) : (
            <ul className="menu-list" aria-label="Unidades propias">
              {custom.map(({ unit, used }) => (
                <li key={unit.id} className="admin-item">
                  <div className="admin-item-head">
                    <strong>
                      {unit.name} <span className="product-row-sub">· {unit.plural}</span>
                    </strong>
                    <button type="button" className="button danger small" onClick={() => setToDelete(unit)} aria-label={`Eliminar ${unit.name}`}>
                      Eliminar
                    </button>
                  </div>
                  <span className="hint">{used === 0 ? 'Sin usar' : used === 1 ? 'La usa 1 presentación' : `La usan ${used} presentaciones`}</span>
                </li>
              ))}
            </ul>
          )}
          <form className="form" onSubmit={create} aria-label="Nueva unidad">
            <Field id="un-name" label="Nueva unidad (en singular)" error={error}>
              <input id="un-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} autoComplete="off" {...invalidProps('un-name', error)} />
            </Field>
            <Field id="un-plural" label="Plural" hint={name.trim() ? `Si lo dejas vacío: «${spanishPlural(name.trim().toLowerCase())}».` : 'Opcional.'}>
              <input id="un-plural" value={plural} onChange={(e) => setPlural(e.target.value)} maxLength={30} autoComplete="off" />
            </Field>
            <button type="submit" className="button">
              Crear unidad
            </button>
          </form>
        </Section>

        <Section title="Unidades incluidas">
          {groups.map(({ dimension, units }) => (
            <p key={dimension}>
              <strong>{DIMENSION_LABEL[dimension][0]!.toUpperCase() + DIMENSION_LABEL[dimension].slice(1)}:</strong>{' '}
              {units.map((u) => u.name).join(', ')}
            </p>
          ))}
          <p className="hint">Peso con peso, volumen con volumen y cantidad con cantidad se convierten solos en la calculadora.</p>
        </Section>
      </Screen>

      {toDelete && (
        <ConfirmDialog
          title={`¿Eliminar «${toDelete.name}»?`}
          confirmLabel="Eliminar"
          danger
          onCancel={() => setToDelete(undefined)}
          onConfirm={() => void remove()}
        >
          <p>Solo se puede eliminar si ninguna presentación la usa.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
