import { Screen, ScreenHeader, StageNotice } from '../../ui/components';

/** Copias de seguridad y exportación. */
export function BackupScreen() {
  return (
    <>
      <ScreenHeader title="Copias de seguridad" back />
      <Screen label="Copias de seguridad">
        <StageNotice stage={10}>
          Exportar a CSV (para Excel), crear una copia completa y restaurarla en este u otro iPhone.
        </StageNotice>
      </Screen>
    </>
  );
}
