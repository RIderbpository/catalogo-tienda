import { MenuRow, Screen, ScreenHeader, Section, StageNotice } from '../../ui/components';
import { ArchiveIcon, CatalogIcon, ClockIcon, EyeOffIcon, GearIcon, PlusIcon, RulerIcon, TagIcon } from '../../ui/icons';
import { APP_VERSION } from '../../app/appInfo';

/** Panel de administración. Quedará protegido con PIN en la Etapa 7. */
export function AdminScreen() {
  return (
    <>
      <ScreenHeader title="Administrar" />
      <Screen label="Administrar">
        <StageNotice stage={7}>El panel pedirá un PIN y se bloqueará solo tras 5 minutos sin uso.</StageNotice>

        <Section title="Productos y precios">
          <ul className="menu-list">
            <li><MenuRow icon={<PlusIcon />} label="Nuevo producto" stage={7} /></li>
            <li><MenuRow icon={<TagIcon />} label="Cambiar precios" stage={7} /></li>
            <li><MenuRow icon={<CatalogIcon />} label="Categorías" stage={7} /></li>
            <li><MenuRow icon={<RulerIcon />} label="Unidades de medida" stage={9} /></li>
            <li><MenuRow icon={<EyeOffIcon />} label="Productos inactivos" stage={7} /></li>
            <li><MenuRow icon={<ClockIcon />} label="Historial de precios" stage={8} /></li>
          </ul>
        </Section>

        <Section title="App">
          <ul className="menu-list">
            <li><MenuRow to="/admin/configuracion" icon={<GearIcon />} label="Configuración" /></li>
            <li><MenuRow to="/admin/copias" icon={<ArchiveIcon />} label="Copias de seguridad" /></li>
          </ul>
        </Section>

        <p className="app-version">Versión {APP_VERSION}</p>
      </Screen>
    </>
  );
}
