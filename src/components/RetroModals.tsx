import React, { useEffect, useState } from 'react';

interface FanModalProps {
  open: boolean;
  onClose: () => void;
  onGoToNevera: () => void;
}

export const FanTrapModal: React.FC<FanModalProps> = ({ open, onClose, onGoToNevera }) => {
  if (!open) return null;
  return (
    <div
      className="w95-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w95-dialog" role="dialog" aria-modal="true" aria-labelledby="fanModalTitle">
        <div className="w98-bar">
          <span id="fanModalTitle">⚠️ Error Térmico 404 — Advertencia de Max</span>
          <button type="button" className="w98-tbtn" onClick={onClose} title="Cerrar">
            ×
          </button>
        </div>
        <div className="w95-dialog-body">
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <div style={{ fontSize: 32, lineHeight: 1 }}>🛑</div>
            <div>
              <strong style={{ color: '#b91c1c' }}>ERROR TÉRMICO 404</strong>
              <p style={{ margin: '6px 0 0' }}>
                Una cosa es refrescar y otra muy distinta es reponer. Pararse frente a un ventilador
                no devuelve los electrolitos perdidos. <strong>Busque la Nevera Azul.</strong>
              </p>
            </div>
          </div>
          <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="w98-btn" onClick={onClose}>
              Aceptar
            </button>
            <button
              type="button"
              className="w98-btn"
              onClick={() => {
                onClose();
                onGoToNevera();
              }}
            >
              ❄️ Ir a La Nevera Azul
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SaveVersionModalProps {
  open: boolean;
  defaultName: string;
  onClose: () => void;
  onSave: (name: string, note: string) => void;
}

export const SaveVersionModal: React.FC<SaveVersionModalProps> = ({
  open,
  defaultName,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(defaultName);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) {
      setName(defaultName);
      setNote('');
    }
  }, [open, defaultName]);

  if (!open) return null;

  return (
    <div
      className="w95-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w95-dialog" role="dialog" aria-modal="true" aria-labelledby="saveVerTitle">
        <div className="w98-bar">
          <span id="saveVerTitle">💾 Guardar Versión Restaurable</span>
          <button type="button" className="w98-tbtn" onClick={onClose} title="Cerrar">
            ×
          </button>
        </div>
        <div className="w95-dialog-body">
          <p style={{ margin: '0 0 8px' }}>
            Guarda una copia completa de tus textos, expedientes y orden de bloques en IndexedDB para
            restaurarla cuando necesites.
          </p>
          <div className="cms-field" style={{ marginBottom: 8 }}>
            <label htmlFor="versionNameInput">Nombre de la versión:</label>
            <input
              id="versionNameInput"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Textos aprobados v1"
            />
          </div>
          <div className="cms-field">
            <label htmlFor="versionNoteInput">Nota opcional:</label>
            <input
              id="versionNoteInput"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ej: Antes de reordenar bloques"
            />
          </div>
          <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="w98-btn" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="button"
              className="w98-btn"
              onClick={() => onSave(name.trim() || defaultName, note.trim())}
            >
              💾 Guardar Versión
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  onClose: () => void;
  onConfirm: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  message,
  onClose,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div
      className="w95-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w95-dialog" role="dialog" aria-modal="true" aria-labelledby="confirmModalTitle">
        <div className="w98-bar">
          <span id="confirmModalTitle">{title}</span>
          <button type="button" className="w98-tbtn" onClick={onClose} title="Cerrar">
            ×
          </button>
        </div>
        <div className="w95-dialog-body">
          <p style={{ margin: '0 0 12px' }}>{message}</p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="w98-btn" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="button"
              className="w98-btn"
              onClick={() => {
                onClose();
                onConfirm();
              }}
            >
              Confirmar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
