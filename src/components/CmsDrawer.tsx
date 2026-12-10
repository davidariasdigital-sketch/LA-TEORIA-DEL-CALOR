import React from 'react';
import { BLOCK_LABELS } from '../data/defaults';
import { formatMB } from '../services/storage';
import type {
  BlockId,
  CmsTab,
  Expediente,
  MediaRegistry,
  PortalState,
  TextKey,
  VersionSnapshot,
} from '../types';

interface CmsDrawerProps {
  open: boolean;
  activeTab: CmsTab;
  state: PortalState;
  activeExpIdx: number;
  media: MediaRegistry;
  versions: VersionSnapshot[];
  onClose: () => void;
  onSwitchTab: (tab: CmsTab) => void;
  onChangeText: (key: TextKey, value: string) => void;
  onSelectExp: (idx: number) => void;
  onUpdateExp: (idx: number, patch: Partial<Expediente>) => void;
  onAddExp: () => void;
  onDeleteExp: (idx: number) => void;
  onTriggerUpload: (slot: 'logo' | 'maxPhoto' | 'nevera' | 'sideAd1' | 'sideAd2' | 'customMap' | 'video') => void;
  onRemoveMedia: (id: string) => void;
  onToggleLogoRemoveWhite: (checked: boolean) => void;
  onMoveBlock: (idx: number, dir: -1 | 1) => void;
  onToggleBlockVisibility: (key: BlockId, visible: boolean) => void;
  onOpenSaveVersion: () => void;
  onRestoreVersion: (verId: string) => void;
  onDeleteVersion: (verId: string) => void;
  onExportJson: () => void;
  onTriggerImportJson: () => void;
  onExportMarkdown: () => void;
  onExportHtml: () => void;
  onResetOriginal: () => void;
}

export const CmsDrawer: React.FC<CmsDrawerProps> = ({
  open,
  activeTab,
  state,
  activeExpIdx,
  media,
  versions,
  onClose,
  onSwitchTab,
  onChangeText,
  onSelectExp,
  onUpdateExp,
  onAddExp,
  onDeleteExp,
  onTriggerUpload,
  onRemoveMedia,
  onToggleLogoRemoveWhite,
  onMoveBlock,
  onToggleBlockVisibility,
  onOpenSaveVersion,
  onRestoreVersion,
  onDeleteVersion,
  onExportJson,
  onTriggerImportJson,
  onExportMarkdown,
  onExportHtml,
  onResetOriginal,
}) => {
  const renderTextField = (label: string, key: TextKey, multiline = false, rows = 3) => (
    <div className="cms-field" key={key}>
      <label>{label}</label>
      {multiline ? (
        <textarea
          rows={rows}
          value={state.texts[key]}
          onChange={(e) => onChangeText(key, e.target.value)}
        />
      ) : (
        <input
          type="text"
          value={state.texts[key]}
          onChange={(e) => onChangeText(key, e.target.value)}
        />
      )}
    </div>
  );

  const renderMediaSlot = (
    id: 'logo' | 'maxPhoto' | 'nevera' | 'sideAd1' | 'sideAd2' | 'customMap',
    title: string,
    desc: string,
    extra?: React.ReactNode
  ) => {
    const rec = media[id];
    return (
      <div className="cms-card" key={id}>
        <strong style={{ color: '#000080' }}>{title}</strong>
        <div style={{ fontSize: 10, color: '#475569' }}>{desc}</div>
        <div style={{ fontSize: 10, color: rec || id === 'maxPhoto' ? '#0f766e' : '#64748b' }}>
          {rec
            ? `✓ Guardado: ${rec.name} (${formatMB(rec.size)})`
            : id === 'maxPhoto'
              ? '✓ Usando fotografía oficial de Max Henríquez.'
              : 'Usando gráfica SVG/HTML por defecto.'}
        </div>
        {extra}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="w98-btn" onClick={() => onTriggerUpload(id)}>
            📷 Subir Imagen
          </button>
          {rec && (
            <button type="button" className="w98-btn" onClick={() => onRemoveMedia(id)}>
              🗑️ Eliminar
            </button>
          )}
        </div>
      </div>
    );
  };

  const safeExpIdx = state.expedientes[activeExpIdx] ? activeExpIdx : 0;
  const activeExp = state.expedientes[safeExpIdx] || state.expedientes[0];
  const activeVideoRec = activeExp ? media[`video_${activeExp.code}`] : undefined;

  const allMediaEntries = Object.entries(media);
  const totalBytes = allMediaEntries.reduce((acc, [, r]) => acc + (r.size || 0), 0);

  return (
    <aside className={`cms-drawer ${open ? 'open' : ''}`} aria-label="Panel CMS Completo">
      <div className="cms-head">
        <span>🛠️ Panel CMS — La Teoría del Calor</span>
        <button type="button" className="w98-tbtn" onClick={onClose} title="Cerrar">
          ×
        </button>
      </div>

      <div className="cms-tabs">
        {(
          [
            ['texts', '1. Textos'],
            ['exp', '2. Expedientes'],
            ['media', '3. Gráficas'],
            ['order', '4. Orden (6)'],
            ['backup', '5. Versiones'],
          ] as Array<[CmsTab, string]>
        ).map(([tabKey, label]) => (
          <button
            type="button"
            key={tabKey}
            className={`cms-tab-btn ${activeTab === tabKey ? 'active' : ''}`}
            onClick={() => onSwitchTab(tabKey)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="cms-body">
        {activeTab === 'texts' && (
          <>
            <details className="cms-accordion" open>
              <summary>1. Header, Marquesina, Menú y Banners Retro</summary>
              <div className="cms-acc-inner">
                {renderTextField('Subtítulo del Header', 'headerSubtitle')}
                {renderTextField('Marquesina de Alerta', 'marquee', true, 2)}
                {renderTextField('Título Menú Lateral', 'sideMenuTitle')}
                {renderTextField('Enlace 1 (Mapa)', 'sideNav1')}
                {renderTextField('Enlace 2 (Max)', 'sideNav2')}
                {renderTextField('Enlace 3 (Expedientes)', 'sideNav3')}
                {renderTextField('Enlace 4 (Tabla)', 'sideNav4')}
                {renderTextField('Enlace 5 (Carta El Sol)', 'sideNav5')}
                {renderTextField('Enlace 6 (Nevera Azul)', 'sideNav6')}
                {renderTextField('Banner 1 — Título Pixel', 'ad1BigTitle')}
                {renderTextField('Banner 1 — Subtítulo', 'ad1Sub')}
                {renderTextField('Banner 2 — Título', 'ad2Title')}
                {renderTextField('Banner 2 — Subtítulo', 'ad2Sub')}
              </div>
            </details>

            <details className="cms-accordion">
              <summary>2. Mapa y Mensaje de Max</summary>
              <div className="cms-acc-inner">
                {renderTextField('Pie del Mapa', 'mapCaption')}
                {renderTextField('Título Mensaje de Max', 'maxWelcomeTitle')}
                {renderTextField('Cuerpo Mensaje de Max', 'maxWelcomeBody', true, 5)}
                {renderTextField('Firma de Max', 'maxWelcomeSig')}
              </div>
            </details>

            <details className="cms-accordion">
              <summary>3. Reproductor, Tabla y Carta El Sol</summary>
              <div className="cms-acc-inner">
                {renderTextField('Título Reproductor', 'playerBlockTitle')}
                {renderTextField('Título Tabla Situación Actual', 'tableTitle')}
                {renderTextField('Sello Rojo Carta', 'cartaStamp')}
                {renderTextField('Título Carta El Sol', 'cartaTitle')}
                {renderTextField('Texto Carta El Sol', 'cartaBody', true, 5)}
                {renderTextField('Firma Carta', 'cartaSignature')}
              </div>
            </details>

            <details className="cms-accordion">
              <summary>4. El Antídoto (HydraPop) y Pie de Página</summary>
              <div className="cms-acc-inner">
                {renderTextField('Título El Antídoto', 'antidoteTitle')}
                {renderTextField('Descripción HydraPop', 'antidotePitch', true, 3)}
                {renderTextField('Electrolito K', 'elec1Name')}
                {renderTextField('Desc K', 'elec1Desc')}
                {renderTextField('Electrolito Na', 'elec2Name')}
                {renderTextField('Desc Na', 'elec2Desc')}
                {renderTextField('Electrolito Mg', 'elec3Name')}
                {renderTextField('Desc Mg', 'elec3Desc')}
                {renderTextField('Electrolito Ca', 'elec4Name')}
                {renderTextField('Desc Ca', 'elec4Desc')}
                {renderTextField('Copyright Footer', 'footerCopy')}
                {renderTextField('Contador Visitantes', 'counterValue')}
              </div>
            </details>
          </>
        )}

        {activeTab === 'exp' && activeExp && (
          <>
            <div className="cms-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ color: '#000080' }}>
                  Seleccionar Expediente ({state.expedientes.length})
                </strong>
                <button type="button" className="w98-btn" onClick={onAddExp}>
                  + Nuevo
                </button>
              </div>
              <select
                style={{ width: '100%', padding: 4 }}
                value={safeExpIdx}
                onChange={(e) => onSelectExp(Number(e.target.value))}
              >
                {state.expedientes.map((e, i) => (
                  <option key={e.code + i} value={i}>
                    {e.code} — {e.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="cms-card">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <div className="cms-field">
                  <label>Código</label>
                  <input
                    type="text"
                    value={activeExp.code}
                    onChange={(e) => onUpdateExp(safeExpIdx, { code: e.target.value })}
                  />
                </div>
                <div className="cms-field">
                  <label>Carpeta</label>
                  <select
                    value={activeExp.folder}
                    onChange={(e) => {
                      const folder = e.target.value === 'B' ? 'B' : 'A';
                      onUpdateExp(safeExpIdx, {
                        folder,
                        duration: folder === 'B' ? '00:10' : '00:50',
                      });
                    }}
                  >
                    <option value="A">Carpeta A (50s)</option>
                    <option value="B">Carpeta B (10s)</option>
                  </select>
                </div>
                <div className="cms-field">
                  <label>Estado</label>
                  <select
                    value={activeExp.status}
                    onChange={(e) =>
                      onUpdateExp(safeExpIdx, {
                        status: e.target.value as Expediente['status'],
                      })
                    }
                  >
                    <option value="ACTIVO">ACTIVO</option>
                    <option value="PRÓXIMAMENTE">PRÓXIMAMENTE</option>
                    <option value="CLASIFICADO">CLASIFICADO</option>
                  </select>
                </div>
                <div className="cms-field">
                  <label>Pérdida Min. (%)</label>
                  <input
                    type="number"
                    min={10}
                    max={100}
                    value={activeExp.loss}
                    onChange={(e) => onUpdateExp(safeExpIdx, { loss: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="cms-field">
                <label>Título del Expediente</label>
                <input
                  type="text"
                  value={activeExp.title}
                  onChange={(e) => onUpdateExp(safeExpIdx, { title: e.target.value })}
                />
              </div>

              <div className="cms-field">
                <label>Resumen / Diagnóstico</label>
                <textarea
                  rows={3}
                  value={activeExp.summary}
                  onChange={(e) => onUpdateExp(safeExpIdx, { summary: e.target.value })}
                />
              </div>

              <div
                style={{
                  background: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  padding: 8,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <strong>🎬 Archivo .MP4 / .WEBM (IndexedDB)</strong>
                <div style={{ fontSize: 10, color: '#334155' }}>
                  {activeVideoRec
                    ? `Guardado: ${activeVideoRec.name} (${formatMB(activeVideoRec.size)})`
                    : 'Sin archivo de video adjunto.'}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="w98-btn"
                    onClick={() => onTriggerUpload('video')}
                  >
                    🎬 Subir .MP4
                  </button>
                  {activeVideoRec && (
                    <button
                      type="button"
                      className="w98-btn"
                      onClick={() => onRemoveMedia(`video_${activeExp.code}`)}
                    >
                      🗑️ Quitar Video
                    </button>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="w98-btn"
                  disabled={state.expedientes.length <= 1}
                  onClick={() => onDeleteExp(safeExpIdx)}
                >
                  🗑️ Eliminar Expediente
                </button>
              </div>
            </div>
          </>
        )}

        {activeTab === 'media' && (
          <>
            {renderMediaSlot(
              'logo',
              'Logo Oficial — La Teoría del Calor',
              'Cabezote principal del portal.',
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 10.5,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={state.logoRemoveWhite}
                  onChange={(e) => onToggleLogoRemoveWhite(e.target.checked)}
                />
                Remover fondo blanco automáticamente (ideal para JPG)
              </label>
            )}
            {renderMediaSlot(
              'maxPhoto',
              'Foto / Retrato de Max Henríquez',
              'Bloque Mensaje de Bienvenida.'
            )}
            {renderMediaSlot(
              'nevera',
              'Foto Oficial — La Nevera Azul (-24°C)',
              'Bloque El Antídoto HydraPop.'
            )}
            {renderMediaSlot(
              'sideAd1',
              'Banner Ad 1 (Vertical 160×320)',
              'Columna izquierda — Publicidad retro.'
            )}
            {renderMediaSlot(
              'sideAd2',
              'Banner Ad 2 (Cuadrado 160×160)',
              'Columna izquierda — Publicidad retro.'
            )}
            {renderMediaSlot(
              'customMap',
              'Mapa Estático Personalizado (Opcional)',
              'Se superpone sobre el mapa Leaflet.'
            )}
            <div className="cms-card">
              <strong style={{ color: '#000080' }}>
                💾 Almacenamiento IndexedDB: {allMediaEntries.length} archivos (
                {formatMB(totalBytes)})
              </strong>
            </div>
          </>
        )}

        {activeTab === 'order' && (
          <div className="cms-card">
            <strong style={{ color: '#000080' }}>
              Orden y Visibilidad de los 6 Bloques Independientes
            </strong>
            {state.order.map((key, idx) => (
              <div className="cms-order-row" key={key}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontSize: 11,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={state.visible[key]}
                    onChange={(e) => onToggleBlockVisibility(key, e.target.checked)}
                  />
                  {BLOCK_LABELS[key] || key}
                </label>
                <div style={{ display: 'flex', gap: 3 }}>
                  <button
                    type="button"
                    className="w98-btn"
                    disabled={idx === 0}
                    onClick={() => onMoveBlock(idx, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="w98-btn"
                    disabled={idx === state.order.length - 1}
                    onClick={() => onMoveBlock(idx, 1)}
                  >
                    ↓
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'backup' && (
          <>
            <div className="cms-card">
              <strong style={{ color: '#000080' }}>
                🕒 Versiones Restaurables ({versions.length})
              </strong>
              <button type="button" className="w98-btn" onClick={onOpenSaveVersion}>
                💾 Guardar Nueva Versión
              </button>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                {versions.length === 0 ? (
                  <div style={{ fontSize: 10.5, color: '#64748b' }}>
                    Aún no hay versiones guardadas.
                  </div>
                ) : (
                  versions.map((v) => (
                    <div className="ver-row" key={v.id}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <strong>{v.name}</strong>
                        <span style={{ fontSize: 9.5, color: '#64748b' }}>{v.createdAt}</span>
                      </div>
                      {v.note && (
                        <div style={{ fontSize: 10, color: '#475569' }}>{v.note}</div>
                      )}
                      <div style={{ display: 'flex', gap: 5, marginTop: 3 }}>
                        <button
                          type="button"
                          className="w98-btn"
                          onClick={() => onRestoreVersion(v.id)}
                        >
                          ↩️ Restaurar
                        </button>
                        <button
                          type="button"
                          className="w98-btn"
                          onClick={() => onDeleteVersion(v.id)}
                        >
                          🗑️ Borrar
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="cms-card">
              <strong style={{ color: '#000080' }}>📦 Exportar e Importar</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <button type="button" className="w98-btn" onClick={onExportJson}>
                  📦 Exportar .JSON
                </button>
                <button type="button" className="w98-btn" onClick={onTriggerImportJson}>
                  📂 Importar .JSON
                </button>
                <button type="button" className="w98-btn" onClick={onExportMarkdown}>
                  📝 Exportar .MD
                </button>
                <button type="button" className="w98-btn" onClick={onExportHtml}>
                  🌐 Exportar .HTML
                </button>
              </div>
            </div>

            <div className="cms-card">
              <strong style={{ color: '#b91c1c' }}>⚠️ Reinicio Seguro</strong>
              <button type="button" className="w98-btn" onClick={onResetOriginal}>
                ♻️ Restaurar Textos Originales
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
