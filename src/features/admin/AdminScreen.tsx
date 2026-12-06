import { useNavigate } from 'react-router';
import { MenuRow, Screen, ScreenHeader, Section } from '../../ui/components';
import { ArchiveIcon, BoxIcon, CatalogIcon, ClockIcon, EyeOffIcon, GearIcon, LockIcon, PlusIcon, RulerIcon, TagIcon } from '../../ui/icons';
import { APP_VERSION } from '../../app/appInfo';
import { adminSession } from '../../services/adminSession';

/** Panel de administración (protegido con PIN por AdminGate). */
export function AdminScreen() {
  const navigate = useNavigate();
  return (
    <>
      <ScreenHeader title="Administrar" />
      <Screen label="Administrar">
        <Section title="Productos y precios">
          <ul className="menu-list">
            <li><MenuRow to="/admin/producto/nuevo" icon={<PlusIcon />} label="Nuevo producto" /></li>
            <li><MenuRow to="/admin/productos" icon={<BoxIcon />} label="Editar productos" /></li>
            <li><MenuRow to="/admin/precios" icon={<TagIcon />} label="Cambiar precios" /></li>
            <li><MenuRow to="/admin/categorias" icon={<CatalogIcon />} label="Categorías" /></li>
            <li><MenuRow to="/admin/inactivos" icon={<EyeOffIcon />} label="Productos inactivos" /></li>
            <li><MenuRow to="/admin/historial" icon={<ClockIcon />} label="Historial de precios" /></li>
            <li><MenuRow to="/admin/unidades" icon={<RulerIcon />} label="Unidades de medida" /></li>
          </ul>
        </Section>

        <Section title="App">
          <ul className="menu-list">
            <li><MenuRow to="/admin/configuracion" icon={<GearIcon />} label="Configuración" /></li>
            <li><MenuRow to="/admin/pin" icon={<LockIcon />} label="Cambiar PIN" /></li>
            <li><MenuRow to="/admin/copias" icon={<ArchiveIcon />} label="Copias de seguridad" /></li>
          </ul>
        </Section>

        <button
          type="button"
          className="button secondary"
          onClick={() => {
            adminSession.lock();
            navigate('/admin', { replace: true });
          }}
        >
          <LockIcon /> Cerrar panel
        </button>

        <p className="app-version">Versión {APP_VERSION}</p>
      </Screen>
    </>
  );
}
