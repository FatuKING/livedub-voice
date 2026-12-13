//! Only the main panel may check or approve an update. The installer URL and
//! signature stay here, alongside the version the user was actually offered.
use std::{sync::Arc, time::Duration};

use serde::Serialize;
use tauri::{AppHandle, Manager, State, WebviewWindow, ipc::Channel};
use tauri_plugin_updater::{Error, Update, UpdaterExt};
use tokio::sync::Mutex;

use crate::{
    commands::MonitorState, pipeline::PipelineManager, tray::MAIN_WINDOW, usage::UsageMeter,
};

#[derive(Default)]
pub struct PendingUpdate(Mutex<Option<Update>>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Offer {
    version: String,
    notes: Option<String>,
    notes_es: Option<String>,
}

fn expected_url(version: &str) -> String {
    format!(
        "https://github.com/FatuKING/livedub-voice/releases/download/v{version}/LiveDub-Voice_{version}_x64-setup.exe"
    )
}

#[tauri::command]
pub async fn check_for_update(
    window: WebviewWindow,
    pending: State<'_, PendingUpdate>,
) -> Result<Option<Offer>, &'static str> {
    if window.label() != MAIN_WINDOW {
        return Err("denied");
    }
    let mut slot = pending.0.try_lock().map_err(|_| "pending")?;
    *slot = None;
    let updater = window
        .app_handle()
        .updater_builder()
        .timeout(Duration::from_secs(12))
        .version_comparator(|current, release| {
            release.version.pre.is_empty() && release.version > current
        })
        .restart_after_install(true)
        .build()
        .map_err(|_| "check")?;
    let Some(mut update) = updater.check().await.map_err(|_| "check")? else {
        return Ok(None);
    };
    if update.download_url.as_str() != expected_url(&update.version) || update.signature.is_empty()
    {
        return Err("verify");
    }
    update.timeout = Some(Duration::from_secs(180));
    let offer = Offer {
        version: update.version.clone(),
        notes: update.body.clone(),
        notes_es: update
            .raw_json
            .get("notes_es")
            .and_then(|value| value.as_str())
            .map(str::to_owned),
    };
    *slot = Some(update);
    Ok(Some(offer))
}

fn while_idle<T>(app: &AppHandle, action: impl FnOnce() -> T) -> Result<T, &'static str> {
    app.state::<PipelineManager>()
        .while_idle(|| app.state::<MonitorState>().while_idle(action))
        .flatten()
        .ok_or("busy")
}

fn download_error(error: Error) -> &'static str {
    match error {
        Error::Minisign(_)
        | Error::Base64(_)
        | Error::SignatureUtf8(_)
        | Error::SignedVersionMismatch { .. }
        | Error::MissingSignedVersion => "verify",
        _ => "download",
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase", tag = "phase", content = "percent")]
pub enum Progress {
    Downloading(u8),
    Verifying,
    Installing,
}

#[tauri::command]
pub async fn install_update(
    window: WebviewWindow,
    version: String,
    progress: Channel<Progress>,
    pending: State<'_, PendingUpdate>,
) -> Result<(), &'static str> {
    if window.label() != MAIN_WINDOW {
        return Err("denied");
    }
    let slot = pending.0.try_lock().map_err(|_| "pending")?;
    let update = slot
        .as_ref()
        .filter(|item| item.version == version)
        .ok_or("check")?
        .clone();
    let app = window.app_handle().clone();
    while_idle(&app, || ())?;

    let mut received = 0u64;
    let mut last = 0;
    let bytes = update
        .download(
            |chunk, total| {
                received += chunk as u64;
                if let Some(total) = total.filter(|n| *n > 0) {
                    let percent = (received.saturating_mul(100) / total).min(100) as u8;
                    if percent > last {
                        last = percent;
                        let _ = progress.send(Progress::Downloading(percent));
                    }
                }
            },
            || {
                let _ = progress.send(Progress::Verifying);
            },
        )
        .await
        .map_err(download_error)?;

    // A shortcut may have started a translation during the download.
    // On Windows, Tauri exits the process when it hands off to NSIS.
    tauri::async_runtime::spawn_blocking(move || {
        while_idle(&app, || {
            app.state::<Arc<UsageMeter>>()
                .flush()
                .map_err(|_| "install")?;
            let _ = progress.send(Progress::Installing);
            update.install(bytes).map_err(|_| "install")
        })?
    })
    .await
    .map_err(|_| "install")?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn packaged_config_requires_a_versioned_signature() -> serde_json::Result<()> {
        let config: serde_json::Value = serde_json::from_str(include_str!("../tauri.conf.json"))?;
        let updater: tauri_plugin_updater::Config =
            serde_json::from_value(config["plugins"]["updater"].clone())?;
        assert!(updater.require_signed_version);
        assert!(!updater.allow_downgrades);
        assert_eq!(updater.endpoints.len(), 1);
        assert_eq!(
            updater.endpoints[0].as_str(),
            "https://github.com/FatuKING/livedub-voice/releases/latest/download/latest.json"
        );
        Ok(())
    }

    #[test]
    fn installer_is_versioned_and_tampering_is_reported() {
        assert_eq!(
            expected_url("1.2.3"),
            "https://github.com/FatuKING/livedub-voice/releases/download/v1.2.3/LiveDub-Voice_1.2.3_x64-setup.exe"
        );
        assert_eq!(download_error(Error::MissingSignedVersion), "verify");
        assert_eq!(
            download_error(Error::SignedVersionMismatch {
                signed: "1.0.0".into(),
                announced: "1.2.3".into()
            }),
            "verify"
        );
        assert_eq!(download_error(Error::Network(String::new())), "download");
    }
}
