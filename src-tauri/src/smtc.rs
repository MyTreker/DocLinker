#[cfg(target_os = "windows")]
mod imp {
    use std::sync::{Mutex, OnceLock};
    use tauri::{AppHandle, Emitter, Manager};
    use windows::core::{factory, HSTRING};
    use windows::Foundation::TypedEventHandler;
    use windows::Media::{
        MediaPlaybackStatus, MediaPlaybackType, SystemMediaTransportControls,
        SystemMediaTransportControlsButton, SystemMediaTransportControlsButtonPressedEventArgs,
    };
    use windows::Storage::StorageFile;
    use windows::Storage::Streams::RandomAccessStreamReference;
    use windows::Win32::Foundation::HWND;
    use windows::Win32::Storage::EnhancedStorage::{
        PKEY_AppUserModel_ID, PKEY_AppUserModel_RelaunchDisplayNameResource,
        PKEY_AppUserModel_RelaunchIconResource,
    };
    use windows::Win32::System::Com::StructuredStorage::PROPVARIANT;
    use windows::Win32::System::WinRT::ISystemMediaTransportControlsInterop;
    use windows::Win32::UI::Shell::PropertiesSystem::{IPropertyStore, SHGetPropertyStoreForWindow};

    static SMTC_INSTANCE: OnceLock<Mutex<Option<SystemMediaTransportControls>>> = OnceLock::new();

    fn bind_window_app_id(hwnd: HWND) {
        let Ok(store) = (unsafe { SHGetPropertyStoreForWindow::<IPropertyStore>(hwnd) }) else {
            return;
        };
        unsafe {
            let id_prop = PROPVARIANT::from("com.nodir.app");
            let _ = store.SetValue(&PKEY_AppUserModel_ID, &id_prop);

            let name_prop = PROPVARIANT::from("noDir");
            let _ = store.SetValue(&PKEY_AppUserModel_RelaunchDisplayNameResource, &name_prop);

            if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
                let ico_path = std::path::PathBuf::from(local_app_data)
                    .join("com.nodir.app")
                    .join("nodir-icon.ico");
                if ico_path.exists() {
                    let icon_res = format!("{},0", ico_path.to_string_lossy());
                    let icon_prop = PROPVARIANT::from(icon_res.as_str());
                    let _ = store.SetValue(&PKEY_AppUserModel_RelaunchIconResource, &icon_prop);
                }
            }
            let _ = store.Commit();
        }
    }

    pub fn init_smtc(app: &AppHandle) {
        let Some(window) = app.get_webview_window("main") else {
            return;
        };
        let Ok(raw_hwnd) = window.hwnd() else {
            return;
        };
        let hwnd = HWND(raw_hwnd.0);
        bind_window_app_id(hwnd);

        let Ok(interop) = factory::<SystemMediaTransportControls, ISystemMediaTransportControlsInterop>() else {
            return;
        };
        let Ok(smtc) = (unsafe { interop.GetForWindow::<SystemMediaTransportControls>(hwnd) }) else {
            return;
        };

        let _ = smtc.SetIsEnabled(false);
        let _ = smtc.SetPlaybackStatus(MediaPlaybackStatus::Closed);
        let _ = smtc.SetIsPlayEnabled(true);
        let _ = smtc.SetIsPauseEnabled(true);
        let _ = smtc.SetIsNextEnabled(true);
        let _ = smtc.SetIsPreviousEnabled(true);

        let app_handle = app.clone();
        let handler = TypedEventHandler::<
            SystemMediaTransportControls,
            SystemMediaTransportControlsButtonPressedEventArgs,
        >::new(move |_sender, args| {
            if let Some(args) = args.as_ref() {
                if let Ok(btn) = args.Button() {
                    let action = match btn {
                        SystemMediaTransportControlsButton::Play => Some("play"),
                        SystemMediaTransportControlsButton::Pause => Some("pause"),
                        SystemMediaTransportControlsButton::Next => Some("next"),
                        SystemMediaTransportControlsButton::Previous => Some("prev"),
                        _ => None,
                    };
                    if let Some(act) = action {
                        let _ = app_handle.emit("smtc-action", act);
                    }
                }
            }
            Ok(())
        });

        let _ = smtc.ButtonPressed(&handler);
        let cell = SMTC_INSTANCE.get_or_init(|| Mutex::new(None));
        if let Ok(mut guard) = cell.lock() {
            *guard = Some(smtc);
        }
    }

    pub fn update_smtc(title: &str, artist: &str, album: &str, is_playing: bool, media_type: &str) {
        let Some(cell) = SMTC_INSTANCE.get() else {
            return;
        };
        let Ok(guard) = cell.lock() else {
            return;
        };
        let Some(smtc) = guard.as_ref() else {
            return;
        };

        let _ = smtc.SetIsEnabled(true);
        let status = if is_playing {
            MediaPlaybackStatus::Playing
        } else {
            MediaPlaybackStatus::Paused
        };
        let _ = smtc.SetPlaybackStatus(status);

        if let Ok(updater) = smtc.DisplayUpdater() {
            let kind = if media_type == "video" {
                MediaPlaybackType::Video
            } else {
                MediaPlaybackType::Music
            };
            let _ = updater.SetType(kind);

            if kind == MediaPlaybackType::Video {
                if let Ok(props) = updater.VideoProperties() {
                    let _ = props.SetTitle(&HSTRING::from(title));
                    let _ = props.SetSubtitle(&HSTRING::from(if artist.is_empty() { "noDir" } else { artist }));
                }
            } else if let Ok(props) = updater.MusicProperties() {
                let _ = props.SetTitle(&HSTRING::from(title));
                let _ = props.SetArtist(&HSTRING::from(if artist.is_empty() { "noDir" } else { artist }));
                let _ = props.SetAlbumTitle(&HSTRING::from(if album.is_empty() { "noDir" } else { album }));
            }

            if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
                let icon_dir = std::path::PathBuf::from(local_app_data).join("com.nodir.app");
                let png_path = icon_dir.join("nodir-icon.png");
                let ico_path = icon_dir.join("nodir-icon.ico");
                let icon_path = if png_path.exists() { png_path } else { ico_path };
                if icon_path.exists() {
                    let path_str = icon_path.to_string_lossy().to_string();
                    if let Ok(op) = StorageFile::GetFileFromPathAsync(&HSTRING::from(path_str.as_str())) {
                        if let Ok(file) = op.join() {
                            if let Ok(thumb) = RandomAccessStreamReference::CreateFromFile(&file) {
                                let _ = updater.SetThumbnail(&thumb);
                            }
                        }
                    }
                }
            }

            let _ = updater.Update();
        }
    }

    pub fn clear_smtc() {
        let Some(cell) = SMTC_INSTANCE.get() else {
            return;
        };
        let Ok(guard) = cell.lock() else {
            return;
        };
        if let Some(smtc) = guard.as_ref() {
            let _ = smtc.SetPlaybackStatus(MediaPlaybackStatus::Closed);
            if let Ok(updater) = smtc.DisplayUpdater() {
                let _ = updater.ClearAll();
                let _ = updater.Update();
            }
            let _ = smtc.SetIsEnabled(false);
        }
    }
}

#[cfg(not(target_os = "windows"))]
mod imp {
    use tauri::AppHandle;
    pub fn init_smtc(_app: &AppHandle) {}
    pub fn update_smtc(_title: &str, _artist: &str, _album: &str, _is_playing: bool, _media_type: &str) {}
    pub fn clear_smtc() {}
}

pub use imp::{clear_smtc, init_smtc, update_smtc};
