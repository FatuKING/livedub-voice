//! LiveDub Voice core: real-time voice translation for calls and games on Windows.

pub mod audio;
pub mod commands;
pub mod credentials;
pub mod error;
pub mod hotkeys;
pub mod logging;
pub mod overlay;
pub mod persist;
pub mod pipeline;
pub mod settings;
pub mod translator;
pub mod tray;
mod updates;
pub mod usage;

use std::sync::Arc;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let result = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(updates::PendingUpdate::default())
        // Global shortcuts (RegisterHotKey: no hooks, nothing injected); see `hotkeys`.
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(hotkeys::on_shortcut)
                .build(),
        )
        .setup(|app| {
            let log_dir = app.path().app_log_dir()?;
            let log_guard = logging::init(&log_dir)?;
            app.manage(log_guard);

            tracing::info!(
                version = env!("CARGO_PKG_VERSION"),
                log_dir = %log_dir.display(),
                "LiveDub Voice starting"
            );

            let config_dir = app.path().app_config_dir()?;
            let settings_path = config_dir.join(settings::SETTINGS_FILE_NAME);
            let store = settings::SettingsStore::load(settings_path);
            tracing::info!(path = %store.path().display(), "settings loaded");
            let loaded = store.get()?;
            let cap = loaded.spending_cap;
            app.manage(store);

            // Usage history: written every FLUSH_INTERVAL while it changes (and when a session
            // ends, and on exit).
            let meter = Arc::new(usage::UsageMeter::new(
                Some(config_dir.join(usage::USAGE_FILE_NAME)),
                Arc::new(usage::SystemClock),
                cap,
            ));
            app.manage(Arc::clone(&meter));
            tauri::async_runtime::spawn(async move {
                let mut tick = tokio::time::interval(usage::FLUSH_INTERVAL);
                loop {
                    tick.tick().await;
                    let meter = Arc::clone(&meter);
                    let flushed = tauri::async_runtime::spawn_blocking(move || meter.flush()).await;
                    if let Ok(Err(error)) = flushed {
                        tracing::warn!(%error, "could not write the usage history");
                    }
                }
            });

            app.manage(credentials::Credentials::system());
            app.manage(credentials::validation::KeyValidator::new()?);
            app.manage(commands::MonitorState::default());
            app.manage(pipeline::PipelineManager::new());

            // App volumes a previous run left ducked (it crashed while translating incoming
            // audio) get their volume back.
            let journal = config_dir.join(audio::ducking::JOURNAL_FILE_NAME);
            let recovery = journal.clone();
            std::thread::spawn(move || {
                if let Err(error) = audio::ducking::recover(&recovery) {
                    tracing::warn!(%error, "could not restore app volumes left ducked");
                }
            });
            app.manage(commands::DuckingJournal(journal));

            // The tray icon: closing the window hides it there (see `tray`). Without it,
            // closing quits as before.
            app.manage(tray::Tray::default());
            if let Err(error) = tray::create(app.handle()) {
                tracing::warn!(%error, "could not create the tray icon; closing the window quits");
            }

            // Global shortcuts: what Windows refuses is reported in Settings.
            app.manage(hotkeys::Hotkeys::default());
            hotkeys::register_at_startup(app.handle(), &loaded);

            // The captions overlay, if it was on.
            app.manage(overlay::Overlay::default());
            if let Err(error) = overlay::sync(app.handle(), &loaded.overlay) {
                tracing::warn!(%error, "could not show the captions overlay");
            }

            // Ctrl+C in the console (`tauri dev`) closes the app like its window does, so the
            // translations shut down cleanly instead of the process being killed.
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                if tokio::signal::ctrl_c().await.is_ok() {
                    tracing::info!("Ctrl+C: closing LiveDub Voice");
                    handle.exit(0);
                }
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == overlay::CAPTIONS_WINDOW {
                overlay::on_window_event(window, event);
            } else if let tauri::WindowEvent::CloseRequested { api, .. } = event
                && window.label() == tray::MAIN_WINDOW
            {
                on_close_requested(window, api);
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::app_info,
            updates::check_for_update,
            updates::install_update,
            commands::get_settings,
            commands::save_settings,
            commands::get_api_key_status,
            commands::save_api_key,
            commands::validate_api_key,
            commands::delete_api_key,
            commands::list_audio_devices,
            commands::list_audio_apps,
            commands::start_monitor,
            commands::stop_monitor,
            commands::start_outgoing,
            commands::stop_outgoing,
            commands::get_outgoing_status,
            commands::start_incoming,
            commands::stop_incoming,
            commands::get_incoming_status,
            commands::get_usage,
            commands::override_spending_cap,
            commands::set_tray_labels,
            commands::hide_to_tray,
            commands::complete_onboarding,
            commands::get_hotkey_status,
            commands::set_hotkeys_suspended,
            commands::check_hotkey,
            commands::set_overlay,
            commands::reset_overlay_position,
            commands::quit_app
        ])
        .build(tauri::generate_context!());

    let app = match result {
        Ok(app) => app,
        Err(error) => {
            eprintln!("error while running tauri application: {error}");
            std::process::exit(1);
        }
    };
    app.run(|app, event| match event {
        tauri::RunEvent::ExitRequested { code, .. } => {
            tracing::info!(?code, "exit requested");
        }
        tauri::RunEvent::Exit => {
            // The window closed, Ctrl+C, or anything calling `exit`: close both translations
            // (session.close, devices released, ducked apps restored) within a bounded time.
            commands::shut_down_pipelines(app);
            tracing::info!("LiveDub Voice exiting");
        }
        _ => {}
    });
}

/// The window's close button: quit, hide to the tray, or (the first time) keep it open while
/// the panel explains the tray. See [`tray::close_action`].
fn on_close_requested(window: &tauri::Window, api: &tauri::CloseRequestApi) {
    use tauri::Emitter;

    let app = window.app_handle();
    let settings = match app.state::<settings::SettingsStore>().get() {
        Ok(settings) => settings,
        Err(error) => {
            tracing::warn!(%error, "could not read the settings; closing quits");
            return;
        }
    };
    let has_tray = app.state::<tray::Tray>().exists();
    match tray::close_action(&settings, has_tray) {
        tray::CloseAction::Quit => {
            tracing::info!("window closed: quitting");
            // Explicitly: the captions overlay may still be open, which would keep the app
            // running without its window.
            app.exit(0);
        }
        tray::CloseAction::HideToTray => {
            api.prevent_close();
            tracing::info!("window closed: hidden to the tray");
            tray::hide_window(app);
        }
        tray::CloseAction::ExplainTray => {
            api.prevent_close();
            tracing::info!("window closed for the first time: explaining the tray");
            if let Err(error) = app.emit(tray::CLOSE_TO_TRAY_NOTICE_EVENT, ()) {
                tracing::warn!(%error, "could not ask the panel to explain the tray; hiding");
                tray::hide_window(app);
            }
        }
    }
}
