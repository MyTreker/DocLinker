import React, { useState, useEffect, useRef } from 'react';
import { FolderPlus, X, Folder } from 'lucide-react';
import type { MainDirectory } from '../types';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';

interface CreateFolderModalProps {
  mainDir: MainDirectory;
  initialParentFolderPath?: string;
  onClose: () => void;
  onCreateFolder: (folderName: string, parentFolderPath?: string) => void;
}

export const CreateFolderModal: React.FC<CreateFolderModalProps> = ({
  mainDir,
  initialParentFolderPath,
  onClose,
  onCreateFolder
}) => {
  const [folderName, setFolderName] = useState<string>('');
  const parentFolder = (initialParentFolderPath || '').replace(/^\//, '');
  const modalRef = useRef<HTMLDivElement>(null);

  useModalFocusTrap({
    isOpen: true,
    containerRef: modalRef,
    onClose,
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const previewFolderName = folderName.trim().replace(/^\/+|\/+$/g, '') || 'new_folder';
  const previewPath = parentFolder
    ? `/${mainDir.name}/${parentFolder}/${previewFolderName}`
    : `/${mainDir.name}/${previewFolderName}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    onCreateFolder(folderName.trim(), parentFolder || undefined);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div ref={modalRef} className="modern-create-modal" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="modern-create-header">
          <div className="modern-create-title">
            <FolderPlus size={15} style={{ color: 'var(--primary)' }} />
            <span>New Folder</span>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} style={{ width: 26, height: 26 }}>
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modern-create-body">
            <div className="modern-create-input-wrap">
              <Folder size={15} style={{ color: 'var(--accent-amber)', flexShrink: 0 }} />
              <input
                type="text"
                className="modern-create-input"
                placeholder="Folder name (e.g. Lesson-01 or assets/images)..."
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                autoFocus
                required
              />
            </div>

            <div className="modern-path-bar" title={previewPath}>
              <span>Location:</span>
              <span style={{ color: 'var(--text-muted)' }}>{previewPath}</span>
            </div>
          </div>

          <div className="modern-create-footer">
            <span className="modern-kbd-hint">Enter to create · Esc to cancel</span>
            <div className="modern-footer-actions">
              <button type="button" className="btn-secondary" style={{ padding: '6px 12px', fontSize: '0.78rem' }} onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" style={{ padding: '6px 14px', fontSize: '0.78rem' }}>
                Create
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
