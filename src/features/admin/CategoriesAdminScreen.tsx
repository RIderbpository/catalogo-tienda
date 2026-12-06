/**
 * Administración de categorías y subcategorías: crear, cambiar nombre o icono, ordenar y eliminar.
 * Para eliminar una categoría con productos, primero se mueven a otra.
 */
import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Screen, ScreenHeader, Section } from '../../ui/components';
import { ConfirmDialog } from '../../ui/Dialog';
import { Loading } from '../catalog/components';
import { useCategoryTree, type CategoryNode } from '../catalog/data';
import { Field, errorMessage, invalidProps } from './Field';
import { getDB } from '../../db/database';
import type { Category } from '../../db/types';
import {
  clearSubcategory,
  createCategory,
  deleteCategory,
  moveProducts,
  reorderCategories,
  updateCategory,
} from '../../db/repositories/categories';

/** Iconos sugeridos. También se puede escribir cualquier emoji. */
const ICONS = ['🍚', '🥫', '🫒', '🧂', '🍬', '🥛', '🧀', '🥚', '🥩', '🍗', '🐟', '🍞', '🍝', '🥤', '🍺', '🧃', '☕', '🍪', '🥔', '🍎', '🧼', '🧻', '🧴', '🐶', '🍼', '🕯️', '📦'];

type Editing = { mode: 'new'; parentId?: string } | { mode: 'edit'; category: Category };

export function CategoriesAdminScreen() {
  const tree = useCategoryTree();
  // Cantidad de productos (activos e inactivos) por categoría y subcategoría.
  const counts = useLiveQuery(async () => {
    const map = new Map<string, number>();
    for (const p of await getDB().products.toArray()) {
      map.set(p.categoryId, (map.get(p.categoryId) ?? 0) + 1);
      if (p.subcategoryId) map.set(p.subcategoryId, (map.get(p.subcategoryId) ?? 0) + 1);
    }
    return map;
  });
  const [editing, setEditing] = useState<Editing>();
  const [deleting, setDeleting] = useState<Category>();
  const [message, setMessage] = useState<string>();

  if (!tree || !counts) {
    return (
      <>
        <ScreenHeader title="Categorías" back />
        <Screen label="Categorías">
          <Loading />
        </Screen>
      </>
    );
  }

  /** Sube o baja una categoría entre sus hermanas y guarda el orden completo. */
  async function move(list: Category[], index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    const ids = list.map((c) => c.id);
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    // Orden global: categorías principales y, debajo de cada una, sus subcategorías.
    const all = tree!.flatMap((n) => [n.category.id, ...n.subcategories.map((s) => s.id)]);
    const set = new Set(ids);
    const others = all.filter((id) => !set.has(id));
    const firstPos = all.findIndex((id) => set.has(id));
    const ordered = [...others.slice(0, firstPos), ...ids, ...others.slice(firstPos)];
    await reorderCategories(getDB(), ordered);
  }

  const mains = tree.map((n) => n.category);

  return (
    <>
      <ScreenHeader title="Categorías" back />
      <Screen label="Categorías">
        <button type="button" className="button" onClick={() => setEditing({ mode: 'new' })}>
          Nueva categoría
        </button>
        {message && (
          <p className="status-message" role="status">
            {message}
          </p>
        )}

        <ul className="product-list" aria-label="Lista de categorías">
          {tree.map((node, i) => (
            <CategoryItem
              key={node.category.id}
              node={node}
              count={counts.get(node.category.id) ?? 0}
              counts={counts}
              first={i === 0}
              last={i === tree.length - 1}
              onMove={(delta) => void move(mains, i, delta)}
              onMoveSub={(j, delta) => void move(node.subcategories, j, delta)}
              onEdit={(category) => setEditing({ mode: 'edit', category })}
              onDelete={setDeleting}
              onAddSub={() => setEditing({ mode: 'new', parentId: node.category.id })}
            />
          ))}
        </ul>
      </Screen>

      {editing && (
        <CategoryEditor
          editing={editing}
          parentName={editing.mode === 'new' && editing.parentId ? mains.find((c) => c.id === editing.parentId)?.name : undefined}
          onClose={(text) => {
            setEditing(undefined);
            if (text) setMessage(text);
          }}
        />
      )}

      {deleting && (
        <DeleteCategoryDialog
          category={deleting}
          productCount={counts.get(deleting.id) ?? 0}
          subcategoryCount={tree.find((n) => n.category.id === deleting.id)?.subcategories.length ?? 0}
          targets={mains.filter((c) => c.id !== deleting.id)}
          onClose={(text) => {
            setDeleting(undefined);
            if (text) setMessage(text);
          }}
        />
      )}
    </>
  );
}

function CategoryItem({
  node,
  count,
  counts,
  first,
  last,
  onMove,
  onMoveSub,
  onEdit,
  onDelete,
  onAddSub,
}: {
  node: CategoryNode;
  count: number;
  counts: Map<string, number>;
  first: boolean;
  last: boolean;
  onMove: (delta: -1 | 1) => void;
  onMoveSub: (index: number, delta: -1 | 1) => void;
  onEdit: (c: Category) => void;
  onDelete: (c: Category) => void;
  onAddSub: () => void;
}) {
  const { category: c, subcategories } = node;
  return (
    <li className="admin-item" aria-label={c.name}>
      <div className="admin-item-head">
        <span className="category-icon" aria-hidden="true">
          {c.icon ?? '📦'}
        </span>
        <strong>
          {c.name}
          <span className="product-row-sub"> · {count === 1 ? '1 producto' : `${count} productos`}</span>
        </strong>
        <button type="button" className="icon-button" onClick={() => onMove(-1)} disabled={first} aria-label={`Subir ${c.name}`}>
          ↑
        </button>
        <button type="button" className="icon-button" onClick={() => onMove(1)} disabled={last} aria-label={`Bajar ${c.name}`}>
          ↓
        </button>
      </div>
      <div className="row-actions">
        <button type="button" className="button secondary small" onClick={() => onEdit(c)} aria-label={`Editar ${c.name}`}>
          Editar
        </button>
        <button type="button" className="button secondary small" onClick={onAddSub} aria-label={`Agregar subcategoría a ${c.name}`}>
          + Subcategoría
        </button>
        <button type="button" className="button danger small" onClick={() => onDelete(c)} aria-label={`Eliminar ${c.name}`}>
          Eliminar
        </button>
      </div>
      {subcategories.length > 0 && (
        <ul className="menu-list" aria-label={`Subcategorías de ${c.name}`}>
          {subcategories.map((s, j) => (
            <li key={s.id} className="admin-item">
              <div className="admin-item-head">
                <strong>
                  {s.name}
                  <span className="product-row-sub"> · {counts.get(s.id) ?? 0}</span>
                </strong>
                <button type="button" className="icon-button" onClick={() => onMoveSub(j, -1)} disabled={j === 0} aria-label={`Subir ${s.name}`}>
                  ↑
                </button>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => onMoveSub(j, 1)}
                  disabled={j === subcategories.length - 1}
                  aria-label={`Bajar ${s.name}`}
                >
                  ↓
                </button>
              </div>
              <div className="row-actions">
                <button type="button" className="button secondary small" onClick={() => onEdit(s)} aria-label={`Editar ${s.name}`}>
                  Editar
                </button>
                <button type="button" className="button danger small" onClick={() => onDelete(s)} aria-label={`Eliminar ${s.name}`}>
                  Eliminar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function CategoryEditor({
  editing,
  parentName,
  onClose,
}: {
  editing: Editing;
  parentName?: string;
  onClose: (message?: string) => void;
}) {
  const current = editing.mode === 'edit' ? editing.category : undefined;
  const isSub = editing.mode === 'edit' ? !!editing.category.parentId : !!editing.parentId;
  const [name, setName] = useState(current?.name ?? '');
  const [icon, setIcon] = useState(current?.icon ?? '');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function save(event?: FormEvent) {
    event?.preventDefault();
    setSaving(true);
    try {
      const db = getDB();
      if (current) {
        await updateCategory(db, current.id, { name, icon: icon || undefined });
        onClose(`Categoría «${name.trim()}» actualizada.`);
      } else {
        const created = await createCategory(db, {
          name,
          icon: icon || undefined,
          parentId: editing.mode === 'new' ? editing.parentId : undefined,
        });
        onClose(`Categoría «${created.name}» creada.`);
      }
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  const title = current ? `Editar «${current.name}»` : parentName ? `Nueva subcategoría de ${parentName}` : 'Nueva categoría';
  return (
    <ConfirmDialog title={title} confirmLabel="Guardar" busy={saving} onCancel={() => onClose()} onConfirm={() => void save()}>
      <form className="form" onSubmit={(e) => void save(e)}>
        <Field id="cat-name" label="Nombre" error={error}>
          <input id="cat-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="off" {...invalidProps('cat-name', error)} />
        </Field>
        {!isSub && (
          <Section title="Icono">
            <div className="chips" role="group" aria-label="Icono">
              {ICONS.map((emoji) => (
                <button key={emoji} type="button" className="chip" aria-pressed={icon === emoji} onClick={() => setIcon(emoji)}>
                  {emoji}
                </button>
              ))}
            </div>
            <Field id="cat-icon" label="U otro emoji">
              <input id="cat-icon" value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={8} />
            </Field>
          </Section>
        )}
      </form>
    </ConfirmDialog>
  );
}

function DeleteCategoryDialog({
  category,
  productCount,
  subcategoryCount,
  targets,
  onClose,
}: {
  category: Category;
  productCount: number;
  subcategoryCount: number;
  targets: Category[];
  onClose: (message?: string) => void;
}) {
  const isSub = !!category.parentId;
  const [targetId, setTargetId] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const blocked = subcategoryCount > 0;
  const needsTarget = !isSub && productCount > 0;

  async function confirm() {
    setBusy(true);
    try {
      const db = getDB();
      if (isSub) await clearSubcategory(db, category.id);
      else if (needsTarget) await moveProducts(db, category.id, targetId);
      await deleteCategory(db, category.id);
      onClose(`Categoría «${category.name}» eliminada.`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <ConfirmDialog
      title={`¿Eliminar «${category.name}»?`}
      confirmLabel={blocked ? 'Entendido' : 'Eliminar'}
      danger={!blocked}
      busy={busy}
      confirmDisabled={!blocked && needsTarget && !targetId}
      onCancel={() => onClose()}
      onConfirm={() => (blocked ? onClose() : void confirm())}
    >
      {blocked ? (
        <p>Tiene {subcategoryCount} subcategoría(s). Elimínalas primero.</p>
      ) : isSub ? (
        <p>
          {productCount > 0
            ? `Sus ${productCount} producto(s) seguirán en la categoría principal, sin subcategoría.`
            : 'No tiene productos.'}
        </p>
      ) : needsTarget ? (
        <Field id="move-target" label={`Mover sus ${productCount} producto(s) a`}>
          <select id="move-target" value={targetId} onChange={(e) => setTargetId(e.target.value)}>
            <option value="">Elige una categoría</option>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.icon ? `${t.icon} ` : ''}
                {t.name}
              </option>
            ))}
          </select>
        </Field>
      ) : (
        <p>No tiene productos.</p>
      )}
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
    </ConfirmDialog>
  );
}
