import { Button, IconButton, PanelHeader } from '../../../presentation/workbench'
export function ArtifactLibraryHeader({ uploadable, uploading, onUpload, onRefresh, onClose }: { uploadable: boolean; uploading: boolean; onUpload: () => void; onRefresh: () => void; onClose?: () => void }) {
  return <PanelHeader title="Biblioteca de ficheiros" description="Todos os artefactos guardados" icon="package" actions={<>
    {uploadable && <Button tone="primary" icon="plus" aria-label="Carregar ficheiros" title="Carregar ficheiros" disabled={uploading} onClick={onUpload}>
      <span className="sr-only @min-[410px]:not-sr-only">Carregar ficheiros</span>
    </Button>}
    <IconButton label="Atualizar biblioteca" icon="refresh" onClick={onRefresh}/>
    {onClose && <IconButton label="Fechar biblioteca" icon="close" onClick={onClose}/>}
  </>}/>
}
