import React from 'react';
import { 
  Folder, 
  Moon, 
  Sun, 
  BookOpen,
  Terminal,
  Settings as SettingsIcon
} from 'lucide-react';
import type { FileItem, ReadingSettings, ViewMode } from '../types';

interface HeaderBarProps {
  mainDirName: string;
  activeFile: FileItem | null;
  viewMode: ViewMode;
  onSetViewMode: (mode: ViewMode) => void;
  settings: ReadingSettings;
  onUpdateSettings: (newSettings: Partial<ReadingSettings>) => void;
  onGoToDashboard: () => void;
  isSidebarVisible?: boolean;
  onToggleSidebar?: () => void;
  onOpenSettings?: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  mainDirName,
  activeFile: _activeFile,
  viewMode: _viewMode,
  onSetViewMode: _onSetViewMode,
  settings,
  onUpdateSettings,
  onGoToDashboard,
  onOpenSettings
}) => {

  return (
    <header className="header-bar uniform-header">
      {/* Left: Vault Breadcrumb */}
      <div className="header-left-group">
        <div className="header-breadcrumb" onClick={onGoToDashboard} title="Go to Vault Dashboard">
          <Folder size={15} className="breadcrumb-vault-icon" />
          <span className="breadcrumb-vault-title">{mainDirName || 'Main Vault'}</span>
        </div>
      </div>

      {/* Right: Settings & Themes */}
      <div className="header-right-group">

        {/* Settings Modal Toggle */}
        <button
          className="header-btn settings-btn"
          onClick={onOpenSettings}
          title="Open App Settings"
          aria-label="Open App Settings"
          style={{ width: 28, height: 28, padding: 0, justifyContent: 'center' }}
        >
          <SettingsIcon size={15} />
        </button>

        {/* Segmented Theme Picker */}
        <div className="header-theme-segmented">
          <button 
            className={`theme-pill ${settings.theme === 'full-black' ? 'active' : ''}`} 
            onClick={() => onUpdateSettings({ theme: 'full-black' })}
            title="Terminal Black & Blue"
          >
            <Terminal size={13} />
          </button>
          <button 
            className={`theme-pill ${settings.theme === 'dark' ? 'active' : ''}`} 
            onClick={() => onUpdateSettings({ theme: 'dark' })}
            title="Dark Theme"
          >
            <Moon size={13} />
          </button>
          <button 
            className={`theme-pill ${settings.theme === 'sepia' ? 'active' : ''}`} 
            onClick={() => onUpdateSettings({ theme: 'sepia' })}
            title="Sepia Reading"
          >
            <BookOpen size={13} />
          </button>
          <button 
            className={`theme-pill ${settings.theme === 'light' ? 'active' : ''}`} 
            onClick={() => onUpdateSettings({ theme: 'light' })}
            title="Light Theme"
          >
            <Sun size={13} />
          </button>
        </div>
      </div>
    </header>
  );
};
