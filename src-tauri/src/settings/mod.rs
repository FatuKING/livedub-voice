//! User settings.
//!
//! The settings (panel language, language direction, devices, source app, ducking volume,
//! spending cap, voice detection, push-to-talk, keyboard shortcuts, closing to the tray,
//! first-run setup, captions overlay) are stored as a JSON file (`settings.json`) in Tauri's app config dir
//! (`%APPDATA%\io.github.fatuking.livedubvoice`). The OpenAI API key is never part of this file:
//! it lives only in Windows Credential Manager.
//!
//! File I/O works on plain paths ([`load`], [`save`]) so it can be tested without a Tauri
//! `AppHandle`; [`SettingsStore`] wraps it with the in-memory copy kept in Tauri managed state.

use std::collections::BTreeMap;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde::{Deserialize, Serialize};

use crate::error::{AppError, AppResult};
use crate::hotkeys::{self, HotkeyAction};
use crate::persist::{with_suffix, write_atomic};

/// Current version of the settings file format. Bump it when the shape changes, and add the
/// step from the previous version to [`migrate`].
///
/// History: 1 = initial format; 2 = adds `uiLanguage`; 3 = adds `spendingCap`; 4 = adds
/// `voiceActivity`, `closeQuitsApp` and `trayNoticeShown`; 5 = adds `onboardingCompleted`;
/// 6 = adds `hotkeys` and `outgoing.talkMode`; 7 = adds `overlay` and the `toggleOverlay`
/// shortcut; 8 = adds captionsOnly per direction, off by default.
pub const SETTINGS_VERSION: u32 = 8;

/// Name of the settings file inside the app config dir.
pub const SETTINGS_FILE_NAME: &str = "settings.json";

/// Highest allowed original-audio volume (percent).
pub const MAX_ORIGINAL_VOLUME: u8 = 100;

/// Highest spending cap accepted, in US dollars (per day or per month).
pub const MAX_SPENDING_CAP_USD: f64 = 10_000.0;

/// Longest auto-off time accepted, in minutes.
pub const MAX_AUTO_OFF_MINUTES: u32 = 240;

/// Default auto-off time, in minutes.
pub const DEFAULT_AUTO_OFF_MINUTES: u32 = 5;

/// Smallest and largest caption text size of the overlay, in CSS pixels.
pub const OVERLAY_FONT_SIZE_RANGE: std::ops::RangeInclusive<u32> = 16..=64;

/// Default caption text size of the overlay, in CSS pixels.
pub const DEFAULT_OVERLAY_FONT_SIZE: u32 = 28;

/// Default opacity of the overlay's dark plate behind the text, in percent.
pub const DEFAULT_OVERLAY_OPACITY: u8 = 70;

/// A target language of the translator (`session.audio.output.language`).
///
/// These are the output languages `gpt-realtime-translate` supports, with the codes the API
/// expects, as listed in OpenAI's realtime translation guide
/// (<https://developers.openai.com/cookbook/examples/voice_solutions/realtime_translation_guide>).
/// The source language is auto-detected by the model, so only the target is ever chosen.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum Language {
    #[serde(rename = "es")]
    Spanish,
    #[serde(rename = "en")]
    English,
    #[serde(rename = "pt")]
    Portuguese,
    #[serde(rename = "fr")]
    French,
    #[serde(rename = "ja")]
    Japanese,
    #[serde(rename = "ru")]
    Russian,
    #[serde(rename = "zh")]
    Chinese,
    #[serde(rename = "de")]
    German,
    #[serde(rename = "ko")]
    Korean,
    #[serde(rename = "hi")]
    Hindi,
    #[serde(rename = "id")]
    Indonesian,
    #[serde(rename = "vi")]
    Vietnamese,
    #[serde(rename = "it")]
    Italian,
}

impl Language {
    /// Every target language, Spanish and English first.
    pub const ALL: [Language; 13] = [
        Language::Spanish,
        Language::English,
        Language::Portuguese,
        Language::French,
        Language::Japanese,
        Language::Russian,
        Language::Chinese,
        Language::German,
        Language::Korean,
        Language::Hindi,
        Language::Indonesian,
        Language::Vietnamese,
        Language::Italian,
    ];

    /// The code the API expects (and `settings.json` stores), e.g. `"es"`.
    pub const fn code(self) -> &'static str {
        match self {
            Language::Spanish => "es",
            Language::English => "en",
            Language::Portuguese => "pt",
            Language::French => "fr",
            Language::Japanese => "ja",
            Language::Russian => "ru",
            Language::Chinese => "zh",
            Language::German => "de",
            Language::Korean => "ko",
            Language::Hindi => "hi",
            Language::Indonesian => "id",
            Language::Vietnamese => "vi",
            Language::Italian => "it",
        }
    }

    /// The language with this API code, if the translator supports it.
    pub fn from_code(code: &str) -> Option<Self> {
        Self::ALL
            .into_iter()
            .find(|language| language.code() == code)
    }
}

/// Language of the panel itself.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
pub enum UiLanguage {
    /// Follow the Windows display language (Spanish for any `es*`, English otherwise).
    #[default]
    #[serde(rename = "system")]
    System,
    #[serde(rename = "en")]
    English,
    #[serde(rename = "es")]
    Spanish,
}

/// Audio the incoming direction captures.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum SourceApp {
    /// Every app on the system except LiveDub Voice itself (avoids feedback loops).
    AllExceptSelf,
    /// A specific process (and its children), by executable name, e.g. `Discord.exe`.
    Process { name: String },
}

/// Incoming direction: other participants → the user's headphones.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct IncomingSettings {
    pub enabled: bool,
    pub captions_only: bool,
    /// Language the user hears.
    pub target_language: Language,
    pub source_app: SourceApp,
    /// Playback device for the translation; `None` means the system default.
    pub output_device_id: Option<String>,
    /// Volume of the original (untranslated) audio mixed under the translation, 0–100.
    pub original_volume: u8,
}

impl Default for IncomingSettings {
    fn default() -> Self {
        Self {
            enabled: false,
            captions_only: false,
            target_language: Language::Spanish,
            source_app: SourceApp::AllExceptSelf,
            output_device_id: None,
            original_volume: 20,
        }
    }
}

/// What the outgoing direction sends to OpenAI while it runs.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum TalkMode {
    /// What voice detection hears (see [`VoiceActivitySettings`]).
    #[default]
    VoiceDetection,
    /// Only while the push-to-talk key is held (plus the usual tail after it).
    PushToTalk,
}

/// Outgoing direction: the user's microphone → a virtual cable used as mic by the call/game app.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct OutgoingSettings {
    pub enabled: bool,
    pub captions_only: bool,
    /// Language the other participants hear.
    pub target_language: Language,
    /// Microphone to capture; `None` means the system default.
    pub input_device_id: Option<String>,
    /// Playback device to write the translation to (normally a virtual cable); `None` means
    /// not chosen yet.
    pub output_device_id: Option<String>,
    /// Voice detection, or push-to-talk (with the `pushToTalk` shortcut).
    pub talk_mode: TalkMode,
}

impl Default for OutgoingSettings {
    fn default() -> Self {
        Self {
            enabled: false,
            captions_only: false,
            target_language: Language::English,
            input_device_id: None,
            output_device_id: None,
            talk_mode: TalkMode::VoiceDetection,
        }
    }
}

/// The in-app spending cap: translations stop when the estimated cost of the day or the month
/// reaches it (see [`crate::usage`]). Off by default.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct SpendingCapSettings {
    /// Most to spend per local calendar day, in US dollars; `None` = no daily cap.
    pub daily_usd: Option<f64>,
    /// Most to spend per local calendar month, in US dollars; `None` = no monthly cap.
    pub monthly_usd: Option<f64>,
}

/// Local voice detection, for both directions (see [`crate::pipeline::voice`]).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct VoiceActivitySettings {
    /// Stop sending audio to OpenAI while nobody speaks (silence that is not sent is not
    /// billed). On by default.
    pub pause_when_silent: bool,
    /// Stop a direction after this many minutes without speech; `None` = never.
    pub auto_off_minutes: Option<u32>,
}

impl Default for VoiceActivitySettings {
    fn default() -> Self {
        Self {
            pause_when_silent: true,
            auto_off_minutes: Some(DEFAULT_AUTO_OFF_MINUTES),
        }
    }
}

/// Global keyboard shortcuts (see [`crate::hotkeys`]).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct HotkeySettings {
    /// The shortcut of each action (`"Ctrl+Alt+KeyI"`); `null` = none. An action missing from
    /// the map uses its default ([`HotkeyAction::default_binding`]).
    pub bindings: BTreeMap<HotkeyAction, Option<String>>,
    /// A short, quiet sound in the headphones when a shortcut turns a direction on or off.
    pub sound_cues: bool,
}

impl Default for HotkeySettings {
    fn default() -> Self {
        Self {
            bindings: HotkeyAction::ALL
                .into_iter()
                .map(|action| (action, action.default_binding().map(str::to_owned)))
                .collect(),
            sound_cues: true,
        }
    }
}

impl HotkeySettings {
    /// `action`'s shortcut as stored (`None` = none), its default when it is not stored.
    pub fn binding(&self, action: HotkeyAction) -> Option<&str> {
        match self.bindings.get(&action) {
            Some(binding) => binding.as_deref(),
            None => action.default_binding(),
        }
    }
}

/// Which translations the captions overlay shows.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum OverlayDirections {
    /// What others say, translated (what the user hears).
    #[default]
    Incoming,
    /// What the user says, translated (what others hear).
    Outgoing,
    Both,
}

/// Where the overlay window was last, in physical pixels of the virtual screen (see
/// [`crate::overlay`]).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OverlayBounds {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    /// Name of the monitor it was on (Windows' device name, such as `\\.\DISPLAY2`); `None`
    /// when unknown.
    pub monitor: Option<String>,
}

/// The floating captions overlay: an always-on-top, click-through window that shows the live
/// captions over a call or a game (see [`crate::overlay`]). Owned by the core: it changes through
/// `set_overlay` and window moves, never through a panel save.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct OverlaySettings {
    /// The overlay window is shown. Off by default.
    pub enabled: bool,
    pub directions: OverlayDirections,
    /// Caption text size, in CSS pixels ([`OVERLAY_FONT_SIZE_RANGE`]).
    pub font_size: u32,
    /// Opacity of the dark plate behind the text, 0–100 %.
    pub background_opacity: u8,
    /// Locked = clicks go through it to the app below; unlocked = it can be moved and resized.
    pub locked: bool,
    /// Its last position and size; `None` = the default place (bottom center of the main
    /// monitor).
    pub bounds: Option<OverlayBounds>,
}

impl Default for OverlaySettings {
    fn default() -> Self {
        Self {
            enabled: false,
            directions: OverlayDirections::Incoming,
            font_size: DEFAULT_OVERLAY_FONT_SIZE,
            background_opacity: DEFAULT_OVERLAY_OPACITY,
            locked: true,
            bounds: None,
        }
    }
}

/// All user settings, as stored in `settings.json`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Settings {
    /// File format version, for future migrations.
    pub version: u32,
    /// Language of the panel (not of the translation).
    pub ui_language: UiLanguage,
    pub incoming: IncomingSettings,
    pub outgoing: OutgoingSettings,
    pub spending_cap: SpendingCapSettings,
    pub voice_activity: VoiceActivitySettings,
    pub hotkeys: HotkeySettings,
    pub overlay: OverlaySettings,
    /// Closing the window quits the app (stopping the translations). Off by default: the
    /// window hides to the tray and the translations keep running.
    pub close_quits_app: bool,
    /// The one-off notice that closing hides to the tray was shown. Owned by the core: a save
    /// from the panel never turns it back off.
    pub tray_notice_shown: bool,
    /// The first-run setup (onboarding) was finished or skipped. Owned by the core: a save from
    /// the panel never changes it; only `complete_onboarding` sets it.
    pub onboarding_completed: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            version: SETTINGS_VERSION,
            ui_language: UiLanguage::default(),
            incoming: IncomingSettings::default(),
            outgoing: OutgoingSettings::default(),
            spending_cap: SpendingCapSettings::default(),
            voice_activity: VoiceActivitySettings::default(),
            hotkeys: HotkeySettings::default(),
            overlay: OverlaySettings::default(),
            close_quits_app: false,
            tray_notice_shown: false,
            onboarding_completed: false,
        }
    }
}

impl Settings {
    /// Checks that the settings are usable, returning [`AppError::InvalidSettings`] otherwise.
    pub fn validate(&self) -> AppResult<()> {
        if self.version != SETTINGS_VERSION {
            return Err(invalid(format!(
                "unsupported settings version {} (expected {SETTINGS_VERSION})",
                self.version
            )));
        }
        if self.incoming.original_volume > MAX_ORIGINAL_VOLUME {
            return Err(invalid(format!(
                "original audio volume must be between 0 and {MAX_ORIGINAL_VOLUME}, got {}",
                self.incoming.original_volume
            )));
        }
        if let SourceApp::Process { name } = &self.incoming.source_app
            && name.trim().is_empty()
        {
            return Err(invalid("source app process name must not be empty".into()));
        }
        check_device_id("incoming output device", &self.incoming.output_device_id)?;
        check_device_id("outgoing input device", &self.outgoing.input_device_id)?;
        check_device_id("outgoing output device", &self.outgoing.output_device_id)?;
        check_cap("daily spending cap", self.spending_cap.daily_usd)?;
        check_cap("monthly spending cap", self.spending_cap.monthly_usd)?;
        if let Some(minutes) = self.voice_activity.auto_off_minutes
            && !(1..=MAX_AUTO_OFF_MINUTES).contains(&minutes)
        {
            return Err(invalid(format!(
                "auto-off must be between 1 and {MAX_AUTO_OFF_MINUTES} minutes, got {minutes}"
            )));
        }
        hotkeys::check_bindings(&self.hotkeys).map_err(|problem| invalid(problem.to_string()))?;
        if self.outgoing.talk_mode == TalkMode::PushToTalk
            && self.hotkeys.binding(HotkeyAction::PushToTalk).is_none()
        {
            return Err(invalid("push-to-talk needs a shortcut".into()));
        }
        let overlay = &self.overlay;
        if !OVERLAY_FONT_SIZE_RANGE.contains(&overlay.font_size) {
            return Err(invalid(format!(
                "overlay font size must be between {} and {} px, got {}",
                OVERLAY_FONT_SIZE_RANGE.start(),
                OVERLAY_FONT_SIZE_RANGE.end(),
                overlay.font_size
            )));
        }
        if overlay.background_opacity > 100 {
            return Err(invalid(format!(
                "overlay background opacity must be between 0 and 100, got {}",
                overlay.background_opacity
            )));
        }
        if let Some(bounds) = &overlay.bounds
            && (bounds.width == 0 || bounds.height == 0)
        {
            return Err(invalid("overlay size must not be empty".into()));
        }
        Ok(())
    }
}

fn check_cap(label: &str, cap: Option<f64>) -> AppResult<()> {
    match cap {
        Some(usd) if !(usd.is_finite() && usd > 0.0 && usd <= MAX_SPENDING_CAP_USD) => {
            Err(invalid(format!(
                "{label} must be more than 0 and at most {MAX_SPENDING_CAP_USD} USD, got {usd}"
            )))
        }
        _ => Ok(()),
    }
}

fn invalid(message: String) -> AppError {
    AppError::InvalidSettings(message)
}

fn check_device_id(label: &str, id: &Option<String>) -> AppResult<()> {
    match id {
        Some(id) if id.trim().is_empty() => Err(invalid(format!(
            "{label} id must not be empty (use null for the default device)"
        ))),
        _ => Ok(()),
    }
}

/// Upgrades a settings file read from disk to [`SETTINGS_VERSION`], one version at a time.
///
/// A file without `version` is taken as current (fields it lacks get their defaults). A version
/// newer than this build knows is left alone, so [`Settings::validate`] rejects it.
pub fn migrate(value: &mut serde_json::Value) -> Result<(), String> {
    let Some(object) = value.as_object_mut() else {
        return Err("settings file is not a JSON object".into());
    };
    let Some(version) = object.get("version") else {
        return Ok(());
    };
    let mut version = version
        .as_u64()
        .and_then(|version| u32::try_from(version).ok())
        .ok_or_else(|| format!("invalid settings version {version}"))?;

    if version == 1 {
        // 1 → 2: the panel language setting, following the OS by default.
        object
            .entry("uiLanguage")
            .or_insert_with(|| serde_json::json!("system"));
        version = 2;
    }
    if version == 2 {
        // 2 → 3: the spending cap, off.
        object
            .entry("spendingCap")
            .or_insert_with(|| serde_json::json!({ "dailyUsd": null, "monthlyUsd": null }));
        version = 3;
    }
    if version == 3 {
        // 3 → 4: voice detection on (pause while silent, auto-off after 5 minutes), closing
        // the window hides to the tray, the tray notice not shown yet.
        object.entry("voiceActivity").or_insert_with(|| {
            serde_json::json!({
                "pauseWhenSilent": true,
                "autoOffMinutes": DEFAULT_AUTO_OFF_MINUTES,
            })
        });
        object
            .entry("closeQuitsApp")
            .or_insert_with(|| serde_json::json!(false));
        object
            .entry("trayNoticeShown")
            .or_insert_with(|| serde_json::json!(false));
        version = 4;
    }
    if version == 4 {
        // 4 → 5: the first-run setup, not done yet. The panel shows existing users who already
        // have an API key a shorter version (privacy and the quick guide only).
        object
            .entry("onboardingCompleted")
            .or_insert_with(|| serde_json::json!(false));
        version = 5;
    }
    if version == 5 {
        // 5 → 6: the global shortcuts with their defaults (see `hotkeys`) and sound cues on;
        // the outgoing direction keeps voice detection.
        object
            .entry("hotkeys")
            .or_insert_with(|| serde_json::json!(HotkeySettings::default()));
        if let Some(outgoing) = object.get_mut("outgoing").and_then(|o| o.as_object_mut()) {
            outgoing
                .entry("talkMode")
                .or_insert_with(|| serde_json::json!("voiceDetection"));
        }
        version = 6;
    }
    if version == 6 {
        // 6 → 7: the captions overlay, off; its shortcut gets its default unless another action
        // already uses that combination (then none, rather than a conflict that would discard
        // the whole file).
        object
            .entry("overlay")
            .or_insert_with(|| serde_json::json!(OverlaySettings::default()));
        add_new_default_binding(object, HotkeyAction::ToggleOverlay);
        version = 7;
    }
    if version == 7 {
        for direction in ["incoming", "outgoing"] {
            if let Some(route) = object
                .get_mut(direction)
                .and_then(serde_json::Value::as_object_mut)
            {
                route.entry("captionsOnly").or_insert(false.into());
            }
        }
        version = 8;
    }

    object.insert("version".into(), version.into());
    Ok(())
}

/// Gives `action` (new in this version) its default shortcut in a migrated file, or none when
/// another action already has that combination. A file without `hotkeys` gets every default.
fn add_new_default_binding(
    object: &mut serde_json::Map<String, serde_json::Value>,
    action: HotkeyAction,
) {
    let Some(bindings) = object
        .get_mut("hotkeys")
        .and_then(|hotkeys| hotkeys.get_mut("bindings"))
        .and_then(|bindings| bindings.as_object_mut())
    else {
        return;
    };
    let Some(default) = action.default_binding() else {
        return;
    };
    let wanted = hotkeys::Hotkey::parse(default).ok();
    // An action missing from the map uses its default.
    let taken = HotkeyAction::ALL
        .into_iter()
        .filter(|other| *other != action)
        .filter_map(|other| match bindings.get(other.name()) {
            Some(value) => value.as_str().map(str::to_owned),
            None => other.default_binding().map(str::to_owned),
        })
        .any(|text| hotkeys::Hotkey::parse(&text).ok() == wanted);
    bindings.entry(action.name()).or_insert_with(|| {
        if taken {
            tracing::info!(
                action = action.name(),
                shortcut = default,
                "default shortcut already used, leaving it unset"
            );
            serde_json::Value::Null
        } else {
            default.into()
        }
    });
}

/// Resets a target language this build does not know (e.g. one written by a newer version) to
/// that direction's default, with a warning, instead of discarding the whole file.
fn reset_unknown_languages(value: &mut serde_json::Value) {
    let defaults = [
        ("incoming", IncomingSettings::default().target_language),
        ("outgoing", OutgoingSettings::default().target_language),
    ];
    for (direction, default) in defaults {
        let Some(slot) = value
            .get_mut(direction)
            .and_then(|settings| settings.get_mut("targetLanguage"))
        else {
            continue;
        };
        if slot.as_str().and_then(Language::from_code).is_none() {
            tracing::warn!(
                direction,
                language = %slot,
                default = default.code(),
                "unknown target language in settings, using the default"
            );
            *slot = default.code().into();
        }
    }
}

/// Turns a shortcut this build cannot use (a key a newer version knows, a hand-edited file) into
/// "none", with a warning, instead of discarding the whole file; actions this build does not
/// know are dropped. A push-to-talk mode left without its key goes back to voice detection.
fn reset_unusable_hotkeys(value: &mut serde_json::Value) {
    let Some(bindings) = value
        .get_mut("hotkeys")
        .and_then(|hotkeys| hotkeys.get_mut("bindings"))
        .and_then(|bindings| bindings.as_object_mut())
    else {
        return;
    };
    bindings.retain(|action, _| {
        let known = serde_json::from_value::<HotkeyAction>(action.as_str().into()).is_ok();
        if !known {
            tracing::warn!(action, "unknown shortcut action in settings, ignoring it");
        }
        known
    });
    for (action, binding) in bindings.iter_mut() {
        let usable = match binding {
            serde_json::Value::Null => true,
            serde_json::Value::String(text) => hotkeys::Hotkey::parse(text).is_ok(),
            _ => false,
        };
        if !usable {
            tracing::warn!(action, shortcut = %binding, "unusable shortcut in settings, clearing it");
            *binding = serde_json::Value::Null;
        }
    }
    let push_to_talk_cleared = bindings
        .get("pushToTalk")
        .is_some_and(serde_json::Value::is_null);
    if push_to_talk_cleared
        && let Some(mode) = value
            .get_mut("outgoing")
            .and_then(|outgoing| outgoing.get_mut("talkMode"))
        && mode == "pushToTalk"
    {
        tracing::warn!("push-to-talk has no shortcut, using voice detection");
        *mode = "voiceDetection".into();
    }
}

/// Loads settings from `path`.
///
/// Files from older versions are migrated (see [`migrate`]); the upgraded file is written on the
/// next save. Never fails: a missing file yields the defaults, and a file that cannot be read,
/// parsed or validated is moved aside to `<file>.bak` (best effort) and the defaults are returned.
pub fn load(path: &Path) -> Settings {
    let text = match fs::read_to_string(path) {
        Ok(text) => text,
        Err(error) if error.kind() == io::ErrorKind::NotFound => {
            tracing::info!(path = %path.display(), "no settings file, using defaults");
            return Settings::default();
        }
        Err(error) => {
            tracing::warn!(path = %path.display(), %error, "could not read settings, using defaults");
            return Settings::default();
        }
    };

    let parsed = serde_json::from_str::<serde_json::Value>(&text)
        .map_err(|error| error.to_string())
        .and_then(|mut value| {
            migrate(&mut value)?;
            reset_unknown_languages(&mut value);
            reset_unusable_hotkeys(&mut value);
            serde_json::from_value::<Settings>(value).map_err(|error| error.to_string())
        })
        .and_then(|settings| {
            settings
                .validate()
                .map(|()| settings)
                .map_err(|error| error.to_string())
        });

    match parsed {
        Ok(settings) => settings,
        Err(error) => {
            let backup = backup_path(path);
            match fs::rename(path, &backup) {
                Ok(()) => tracing::warn!(
                    path = %path.display(),
                    backup = %backup.display(),
                    %error,
                    "invalid settings file, backed it up and using defaults"
                ),
                Err(rename_error) => tracing::warn!(
                    path = %path.display(),
                    %error,
                    %rename_error,
                    "invalid settings file, could not back it up; using defaults"
                ),
            }
            Settings::default()
        }
    }
}

/// Saves `settings` to `path` atomically: writes a temp file in the same directory, flushes it
/// to disk and renames it over the target. Creates the parent directory if needed.
pub fn save(path: &Path, settings: &Settings) -> AppResult<()> {
    let mut json = serde_json::to_string_pretty(settings)
        .map_err(|error| AppError::Internal(format!("could not serialize settings: {error}")))?;
    json.push('\n');
    write_atomic(path, json.as_bytes())?;
    Ok(())
}

/// Path of the backup kept for an invalid settings file.
pub fn backup_path(path: &Path) -> PathBuf {
    with_suffix(path, ".bak")
}

/// Settings file location plus the current settings, kept in Tauri managed state.
#[derive(Debug)]
pub struct SettingsStore {
    path: PathBuf,
    current: Mutex<Settings>,
}

impl SettingsStore {
    /// Loads the settings from `path` (see [`load`]).
    pub fn load(path: PathBuf) -> Self {
        let current = load(&path);
        Self {
            path,
            current: Mutex::new(current),
        }
    }

    /// Path of the settings file.
    pub fn path(&self) -> &Path {
        &self.path
    }

    /// A copy of the current settings.
    pub fn get(&self) -> AppResult<Settings> {
        Ok(self.lock()?.clone())
    }

    /// Saves settings coming from the panel: like [`save`](Self::save), but fields the core
    /// owns (`trayNoticeShown`, `onboardingCompleted`, `overlay`) keep their current value (the
    /// panel may hold a copy older than them).
    pub fn save_from_panel(&self, settings: Settings) -> AppResult<Settings> {
        self.update(|current| {
            let tray_notice_shown = current.tray_notice_shown;
            let onboarding_completed = current.onboarding_completed;
            let overlay = std::mem::take(&mut current.overlay);
            *current = settings;
            current.tray_notice_shown = tray_notice_shown;
            current.onboarding_completed = onboarding_completed;
            current.overlay = overlay;
        })
    }

    /// Changes the current settings with `change`, validates and saves them (all under the
    /// lock, so concurrent changes are not lost).
    pub fn update(&self, change: impl FnOnce(&mut Settings)) -> AppResult<Settings> {
        let mut current = self.lock()?;
        let mut settings = current.clone();
        change(&mut settings);
        settings.validate()?;
        save(&self.path, &settings)?;
        *current = settings.clone();
        tracing::info!(path = %self.path.display(), "settings saved");
        Ok(settings)
    }

    /// Validates `settings`, writes them to disk and makes them current.
    pub fn save(&self, settings: Settings) -> AppResult<Settings> {
        self.update(|current| *current = settings)
    }

    fn lock(&self) -> AppResult<std::sync::MutexGuard<'_, Settings>> {
        self.current
            .lock()
            .map_err(|_| AppError::Internal("settings lock poisoned".into()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn settings_path(dir: &tempfile::TempDir) -> PathBuf {
        dir.path().join("nested").join(SETTINGS_FILE_NAME)
    }

    #[test]
    fn default_json_shape_is_stable() {
        assert_eq!(
            serde_json::to_value(Settings::default()).unwrap(),
            json!({
                "version": 8,
                "uiLanguage": "system",
                "incoming": {
                    "enabled": false,
                    "captionsOnly": false,
                    "targetLanguage": "es",
                    "sourceApp": { "kind": "allExceptSelf" },
                    "outputDeviceId": null,
                    "originalVolume": 20
                },
                "outgoing": {
                    "enabled": false,
                    "captionsOnly": false,
                    "targetLanguage": "en",
                    "inputDeviceId": null,
                    "outputDeviceId": null,
                    "talkMode": "voiceDetection"
                },
                "spendingCap": { "dailyUsd": null, "monthlyUsd": null },
                "voiceActivity": { "pauseWhenSilent": true, "autoOffMinutes": 5 },
                "hotkeys": {
                    "bindings": {
                        "toggleIncoming": "Ctrl+Alt+KeyI",
                        "toggleOutgoing": "Ctrl+Alt+KeyO",
                        "toggleBoth": "Ctrl+Alt+KeyB",
                        "pushToTalk": "F8",
                        "toggleOverlay": "Ctrl+Alt+KeyT"
                    },
                    "soundCues": true
                },
                "overlay": {
                    "enabled": false,
                    "directions": "incoming",
                    "fontSize": 28,
                    "backgroundOpacity": 70,
                    "locked": true,
                    "bounds": null
                },
                "closeQuitsApp": false,
                "trayNoticeShown": false,
                "onboardingCompleted": false
            })
        );
    }

    #[test]
    fn process_source_app_serializes_with_name() {
        let source = SourceApp::Process {
            name: "Discord.exe".into(),
        };
        assert_eq!(
            serde_json::to_value(&source).unwrap(),
            json!({ "kind": "process", "name": "Discord.exe" })
        );
    }

    #[test]
    fn save_then_load_round_trips() {
        let dir = tempfile::tempdir().unwrap();
        let path = settings_path(&dir);
        let mut settings = Settings::default();
        settings.incoming.enabled = true;
        settings.incoming.target_language = Language::English;
        settings.incoming.source_app = SourceApp::Process {
            name: "Discord.exe".into(),
        };
        settings.incoming.original_volume = 55;
        settings.outgoing.output_device_id = Some("cable-input".into());

        save(&path, &settings).unwrap();

        assert_eq!(load(&path), settings);
        assert!(!with_suffix(&path, ".tmp").exists());
    }

    #[test]
    fn missing_file_loads_defaults() {
        let dir = tempfile::tempdir().unwrap();

        assert_eq!(load(&settings_path(&dir)), Settings::default());
    }

    #[test]
    fn missing_fields_fall_back_to_defaults() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        fs::write(
            &path,
            r#"{ "version": 2, "incoming": { "enabled": true } }"#,
        )
        .unwrap();

        let settings = load(&path);

        assert!(settings.incoming.enabled);
        assert_eq!(settings.incoming.original_volume, 20);
        assert_eq!(settings.outgoing, OutgoingSettings::default());
    }

    #[test]
    fn ui_language_defaults_to_system_and_serializes_lowercase() {
        assert_eq!(Settings::default().ui_language, UiLanguage::System);
        assert_eq!(
            serde_json::to_value(UiLanguage::Spanish).unwrap(),
            json!("es")
        );
        assert_eq!(
            serde_json::from_value::<UiLanguage>(json!("en")).unwrap(),
            UiLanguage::English
        );
    }

    #[test]
    fn version_1_file_migrates_with_default_ui_language() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        let v1 = json!({
            "version": 1,
            "incoming": {
                "enabled": true,
                "targetLanguage": "en",
                "sourceApp": { "kind": "process", "name": "Discord.exe" },
                "outputDeviceId": "spk",
                "originalVolume": 35
            },
            "outgoing": {
                "enabled": false,
                "targetLanguage": "es",
                "inputDeviceId": null,
                "outputDeviceId": "cable-input"
            }
        });
        fs::write(&path, v1.to_string()).unwrap();

        let settings = load(&path);

        assert_eq!(settings.version, SETTINGS_VERSION);
        assert_eq!(settings.ui_language, UiLanguage::System);
        assert!(settings.incoming.enabled);
        assert_eq!(settings.incoming.target_language, Language::English);
        assert_eq!(
            settings.incoming.source_app,
            SourceApp::Process {
                name: "Discord.exe".into()
            }
        );
        assert_eq!(settings.incoming.original_volume, 35);
        assert_eq!(
            settings.outgoing.output_device_id.as_deref(),
            Some("cable-input")
        );
        // Migrating is not an error: the file stays where it is, no backup.
        assert!(path.exists());
        assert!(!backup_path(&path).exists());
    }

    #[test]
    fn migrate_keeps_a_ui_language_already_present() {
        let mut value = json!({ "version": 1, "uiLanguage": "es" });

        migrate(&mut value).unwrap();

        assert_eq!(
            value,
            json!({
                "version": 8,
                "uiLanguage": "es",
                "spendingCap": { "dailyUsd": null, "monthlyUsd": null },
                "voiceActivity": { "pauseWhenSilent": true, "autoOffMinutes": 5 },
                "closeQuitsApp": false,
                "trayNoticeShown": false,
                "onboardingCompleted": false,
                "hotkeys": {
                    "bindings": {
                        "toggleIncoming": "Ctrl+Alt+KeyI",
                        "toggleOutgoing": "Ctrl+Alt+KeyO",
                        "toggleBoth": "Ctrl+Alt+KeyB",
                        "pushToTalk": "F8",
                        "toggleOverlay": "Ctrl+Alt+KeyT"
                    },
                    "soundCues": true
                },
                "overlay": {
                    "enabled": false,
                    "directions": "incoming",
                    "fontSize": 28,
                    "backgroundOpacity": 70,
                    "locked": true,
                    "bounds": null
                }
            })
        );
    }

    #[test]
    fn migrate_leaves_newer_versions_for_validation() {
        let mut value = json!({ "version": 99 });

        migrate(&mut value).unwrap();

        assert_eq!(value, json!({ "version": 99 }));
    }

    #[test]
    fn current_file_round_trips_ui_language() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        let settings = Settings {
            ui_language: UiLanguage::Spanish,
            ..Settings::default()
        };

        save(&path, &settings).unwrap();

        assert_eq!(load(&path).ui_language, UiLanguage::Spanish);
    }

    #[test]
    fn every_language_round_trips_through_its_code() {
        for language in Language::ALL {
            let value = serde_json::to_value(language).unwrap();
            assert_eq!(value, json!(language.code()));
            assert_eq!(serde_json::from_value::<Language>(value).unwrap(), language);
            assert_eq!(Language::from_code(language.code()), Some(language));
        }
    }

    #[test]
    fn language_codes_match_the_api() {
        let codes: Vec<_> = Language::ALL.iter().map(|l| l.code()).collect();
        assert_eq!(
            codes,
            [
                "es", "en", "pt", "fr", "ja", "ru", "zh", "de", "ko", "hi", "id", "vi", "it"
            ]
        );
        assert_eq!(Language::from_code("xx"), None);
    }

    #[test]
    fn spanish_english_file_still_loads_unchanged() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        let file = json!({
            "version": 2,
            "uiLanguage": "es",
            "incoming": {
                "enabled": true,
                "targetLanguage": "en",
                "sourceApp": { "kind": "allExceptSelf" },
                "outputDeviceId": null,
                "originalVolume": 20
            },
            "outgoing": {
                "enabled": false,
                "targetLanguage": "es",
                "inputDeviceId": null,
                "outputDeviceId": "cable-input"
            }
        });
        fs::write(&path, file.to_string()).unwrap();

        let settings = load(&path);

        assert_eq!(settings.incoming.target_language, Language::English);
        assert_eq!(settings.outgoing.target_language, Language::Spanish);
        // Everything is kept; only the version, the (off) spending cap, the voice and tray
        // settings and the onboarding flag are new.
        let mut expected = file;
        expected["version"] = json!(SETTINGS_VERSION);
        expected["incoming"]["captionsOnly"] = json!(false);
        expected["outgoing"]["captionsOnly"] = json!(false);
        expected["overlay"] = serde_json::to_value(OverlaySettings::default()).unwrap();
        expected["outgoing"]["talkMode"] = json!("voiceDetection");
        expected["hotkeys"] = serde_json::to_value(HotkeySettings::default()).unwrap();
        expected["spendingCap"] = json!({ "dailyUsd": null, "monthlyUsd": null });
        expected["voiceActivity"] = json!({ "pauseWhenSilent": true, "autoOffMinutes": 5 });
        expected["closeQuitsApp"] = json!(false);
        expected["trayNoticeShown"] = json!(false);
        expected["onboardingCompleted"] = json!(false);
        assert_eq!(serde_json::to_value(&settings).unwrap(), expected);
        assert!(!backup_path(&path).exists());
    }

    #[test]
    fn version_2_file_migrates_with_the_spending_cap_off() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        fs::write(
            &path,
            r#"{ "version": 2, "uiLanguage": "es", "incoming": { "originalVolume": 30 } }"#,
        )
        .unwrap();

        let settings = load(&path);

        assert_eq!(settings.version, SETTINGS_VERSION);
        assert_eq!(settings.spending_cap, SpendingCapSettings::default());
        assert_eq!(settings.ui_language, UiLanguage::Spanish);
        assert_eq!(settings.incoming.original_volume, 30);
        assert!(!backup_path(&path).exists());
    }

    #[test]
    fn version_3_file_migrates_with_voice_detection_on_and_close_to_tray() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        fs::write(
            &path,
            r#"{ "version": 3, "uiLanguage": "en", "spendingCap": { "dailyUsd": 2.5, "monthlyUsd": null } }"#,
        )
        .unwrap();

        let settings = load(&path);

        assert_eq!(settings.version, SETTINGS_VERSION);
        assert_eq!(settings.ui_language, UiLanguage::English);
        assert_eq!(settings.spending_cap.daily_usd, Some(2.5));
        assert_eq!(
            settings.voice_activity,
            VoiceActivitySettings {
                pause_when_silent: true,
                auto_off_minutes: Some(5),
            }
        );
        assert!(!settings.close_quits_app);
        assert!(!settings.tray_notice_shown);
        assert!(!backup_path(&path).exists());
    }

    #[test]
    fn migrate_keeps_voice_and_tray_settings_already_present() {
        let mut value = json!({
            "version": 3,
            "voiceActivity": { "pauseWhenSilent": false, "autoOffMinutes": null },
            "closeQuitsApp": true
        });

        migrate(&mut value).unwrap();

        assert_eq!(value["version"], json!(SETTINGS_VERSION));
        assert_eq!(
            value["voiceActivity"],
            json!({ "pauseWhenSilent": false, "autoOffMinutes": null })
        );
        assert_eq!(value["closeQuitsApp"], json!(true));
        assert_eq!(value["trayNoticeShown"], json!(false));
    }

    #[test]
    fn voice_and_tray_settings_round_trip() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        let settings = Settings {
            voice_activity: VoiceActivitySettings {
                pause_when_silent: false,
                auto_off_minutes: None,
            },
            close_quits_app: true,
            tray_notice_shown: true,
            ..Settings::default()
        };

        save(&path, &settings).unwrap();

        assert_eq!(load(&path), settings);
    }

    #[test]
    fn validate_rejects_auto_off_out_of_range() {
        for minutes in [0, MAX_AUTO_OFF_MINUTES + 1] {
            let mut settings = Settings::default();
            settings.voice_activity.auto_off_minutes = Some(minutes);
            assert!(
                matches!(settings.validate(), Err(AppError::InvalidSettings(_))),
                "{minutes} minutes accepted"
            );
        }
        let mut settings = Settings::default();
        settings.voice_activity.auto_off_minutes = Some(MAX_AUTO_OFF_MINUTES);
        assert!(settings.validate().is_ok());
    }

    #[test]
    fn a_panel_save_keeps_the_tray_notice_shown() {
        let dir = tempfile::tempdir().unwrap();
        let store = SettingsStore::load(dir.path().join(SETTINGS_FILE_NAME));
        let panel_copy = store.get().unwrap();
        store
            .update(|settings| settings.tray_notice_shown = true)
            .unwrap();

        let saved = store
            .save_from_panel(Settings {
                close_quits_app: true,
                ..panel_copy
            })
            .unwrap();

        assert!(saved.tray_notice_shown);
        assert!(saved.close_quits_app);
        assert_eq!(load(store.path()), saved);
    }

    #[test]
    fn version_4_file_migrates_with_onboarding_not_completed() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        let file = json!({
            "version": 4,
            "uiLanguage": "es",
            "incoming": {
                "enabled": false,
                "targetLanguage": "en",
                "sourceApp": { "kind": "process", "name": "Discord.exe" },
                "outputDeviceId": null,
                "originalVolume": 35
            },
            "outgoing": {
                "enabled": false,
                "targetLanguage": "ja",
                "inputDeviceId": null,
                "outputDeviceId": "cable-input"
            },
            "spendingCap": { "dailyUsd": 3.0, "monthlyUsd": null },
            "voiceActivity": { "pauseWhenSilent": false, "autoOffMinutes": 10 },
            "closeQuitsApp": true,
            "trayNoticeShown": true
        });
        fs::write(&path, file.to_string()).unwrap();

        let settings = load(&path);

        // Everything is kept; only the version, the (not yet completed) onboarding and the
        // shortcuts (defaults, voice detection) change.
        let mut expected = file;
        expected["version"] = json!(SETTINGS_VERSION);
        expected["incoming"]["captionsOnly"] = json!(false);
        expected["outgoing"]["captionsOnly"] = json!(false);
        expected["overlay"] = serde_json::to_value(OverlaySettings::default()).unwrap();
        expected["onboardingCompleted"] = json!(false);
        expected["outgoing"]["talkMode"] = json!("voiceDetection");
        expected["hotkeys"] = serde_json::to_value(HotkeySettings::default()).unwrap();
        assert_eq!(serde_json::to_value(&settings).unwrap(), expected);
        assert!(!backup_path(&path).exists());
    }

    #[test]
    fn version_1_file_migrates_all_the_way_with_onboarding_not_completed() {
        let mut value = json!({ "version": 1 });

        migrate(&mut value).unwrap();

        assert_eq!(value["version"], json!(SETTINGS_VERSION));
        assert_eq!(value["onboardingCompleted"], json!(false));
    }

    #[test]
    fn migrate_keeps_an_onboarding_flag_already_present() {
        let mut value = json!({ "version": 4, "onboardingCompleted": true });

        migrate(&mut value).unwrap();

        assert_eq!(value["version"], json!(SETTINGS_VERSION));
        assert_eq!(value["onboardingCompleted"], json!(true));
    }

    #[test]
    fn onboarding_flag_round_trips() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        let settings = Settings {
            onboarding_completed: true,
            ..Settings::default()
        };

        save(&path, &settings).unwrap();

        assert_eq!(load(&path), settings);
    }

    #[test]
    fn a_panel_save_keeps_the_onboarding_flag() {
        let dir = tempfile::tempdir().unwrap();
        let store = SettingsStore::load(dir.path().join(SETTINGS_FILE_NAME));
        let panel_copy = store.get().unwrap();
        store
            .update(|settings| settings.onboarding_completed = true)
            .unwrap();

        // An older copy (flag off) does not undo it...
        let saved = store.save_from_panel(panel_copy.clone()).unwrap();
        assert!(saved.onboarding_completed);

        // ...and a copy with it on does not set it.
        let other = tempfile::tempdir().unwrap();
        let fresh = SettingsStore::load(other.path().join(SETTINGS_FILE_NAME));
        let saved = fresh
            .save_from_panel(Settings {
                onboarding_completed: true,
                ..panel_copy
            })
            .unwrap();
        assert!(!saved.onboarding_completed);
    }

    fn version_5_file() -> serde_json::Value {
        json!({
            "version": 5,
            "uiLanguage": "en",
            "outgoing": {
                "enabled": false,
                "targetLanguage": "de",
                "inputDeviceId": "mic",
                "outputDeviceId": "cable-input"
            },
            "voiceActivity": { "pauseWhenSilent": true, "autoOffMinutes": 15 },
            "closeQuitsApp": false,
            "trayNoticeShown": true,
            "onboardingCompleted": true
        })
    }

    #[test]
    fn version_5_file_migrates_with_default_shortcuts_and_voice_detection() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        let file = version_5_file();
        fs::write(&path, file.to_string()).unwrap();

        let settings = load(&path);

        assert_eq!(settings.version, SETTINGS_VERSION);
        assert_eq!(settings.hotkeys, HotkeySettings::default());
        assert_eq!(settings.outgoing.talk_mode, TalkMode::VoiceDetection);
        // The rest is kept.
        assert_eq!(settings.outgoing.target_language, Language::German);
        assert_eq!(settings.voice_activity.auto_off_minutes, Some(15));
        assert!(settings.onboarding_completed);
        assert!(!backup_path(&path).exists());
    }

    #[test]
    fn migrate_keeps_shortcuts_already_present() {
        let mut value = version_5_file();
        value["hotkeys"] = json!({ "bindings": { "toggleBoth": null }, "soundCues": false });
        value["outgoing"]["talkMode"] = json!("pushToTalk");

        migrate(&mut value).unwrap();

        assert_eq!(value["version"], json!(SETTINGS_VERSION));
        assert_eq!(
            value["hotkeys"],
            json!({
                "bindings": { "toggleBoth": null, "toggleOverlay": "Ctrl+Alt+KeyT" },
                "soundCues": false
            })
        );
        assert_eq!(value["outgoing"]["talkMode"], json!("pushToTalk"));
    }

    #[test]
    fn shortcuts_and_talk_mode_round_trip() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        let mut settings = Settings::default();
        settings.outgoing.talk_mode = TalkMode::PushToTalk;
        settings.hotkeys.sound_cues = false;
        settings
            .hotkeys
            .bindings
            .insert(HotkeyAction::PushToTalk, Some("Shift+F13".into()));
        settings
            .hotkeys
            .bindings
            .insert(HotkeyAction::ToggleBoth, None);

        save(&path, &settings).unwrap();

        assert_eq!(load(&path), settings);
    }

    #[test]
    fn unusable_shortcuts_are_cleared_not_the_whole_file() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        let mut file = version_5_file();
        file["version"] = json!(6);
        file["outgoing"]["talkMode"] = json!("pushToTalk");
        file["hotkeys"] = json!({
            "bindings": {
                "toggleIncoming": "Ctrl+Alt+Mouse4",
                "toggleOutgoing": 7,
                "pushToTalk": "KeyT",
                "toggleCaptionsFromTheFuture": "Ctrl+Alt+KeyC"
            },
            "soundCues": true
        });
        fs::write(&path, file.to_string()).unwrap();

        let settings = load(&path);

        assert_eq!(settings.hotkeys.binding(HotkeyAction::ToggleIncoming), None);
        assert_eq!(settings.hotkeys.binding(HotkeyAction::ToggleOutgoing), None);
        assert_eq!(settings.hotkeys.binding(HotkeyAction::PushToTalk), None);
        // Not in the file: its default.
        assert_eq!(
            settings.hotkeys.binding(HotkeyAction::ToggleBoth),
            Some("Ctrl+Alt+KeyB")
        );
        // Push-to-talk lost its key: back to voice detection.
        assert_eq!(settings.outgoing.talk_mode, TalkMode::VoiceDetection);
        assert_eq!(settings.outgoing.target_language, Language::German);
        assert!(!backup_path(&path).exists());
    }

    #[test]
    fn validate_rejects_conflicting_or_invalid_shortcuts() {
        let mut settings = Settings::default();
        settings
            .hotkeys
            .bindings
            .insert(HotkeyAction::ToggleOutgoing, Some("Ctrl+Alt+KeyI".into()));
        let error = settings.validate().unwrap_err();
        assert_eq!(error.code(), "invalid_settings");
        assert!(error.to_string().contains("same shortcut"), "{error}");

        let mut settings = Settings::default();
        settings
            .hotkeys
            .bindings
            .insert(HotkeyAction::ToggleBoth, Some("Shift+KeyB".into()));
        assert!(matches!(
            settings.validate(),
            Err(AppError::InvalidSettings(_))
        ));
    }

    #[test]
    fn validate_requires_a_key_for_push_to_talk() {
        let mut settings = Settings::default();
        settings.outgoing.talk_mode = TalkMode::PushToTalk;
        assert!(settings.validate().is_ok());

        settings
            .hotkeys
            .bindings
            .insert(HotkeyAction::PushToTalk, None);
        let error = settings.validate().unwrap_err();
        assert!(error.to_string().contains("push-to-talk"), "{error}");

        // Without push-to-talk mode, no key is fine.
        settings.outgoing.talk_mode = TalkMode::VoiceDetection;
        assert!(settings.validate().is_ok());
    }

    #[test]
    fn spending_cap_round_trips() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        let settings = Settings {
            spending_cap: SpendingCapSettings {
                daily_usd: Some(0.01),
                monthly_usd: Some(25.5),
            },
            ..Settings::default()
        };

        save(&path, &settings).unwrap();

        assert_eq!(load(&path).spending_cap, settings.spending_cap);
    }

    #[test]
    fn validate_rejects_spending_caps_out_of_range() {
        for bad in [
            0.0,
            -1.0,
            f64::NAN,
            f64::INFINITY,
            MAX_SPENDING_CAP_USD + 1.0,
        ] {
            let mut settings = Settings::default();
            settings.spending_cap.daily_usd = Some(bad);
            assert!(
                matches!(settings.validate(), Err(AppError::InvalidSettings(_))),
                "daily {bad}"
            );
            let mut settings = Settings::default();
            settings.spending_cap.monthly_usd = Some(bad);
            assert!(
                matches!(settings.validate(), Err(AppError::InvalidSettings(_))),
                "monthly {bad}"
            );
        }
        let mut settings = Settings::default();
        settings.spending_cap.daily_usd = Some(0.01);
        settings.spending_cap.monthly_usd = Some(MAX_SPENDING_CAP_USD);
        assert!(settings.validate().is_ok());
    }

    #[test]
    fn new_language_saves_and_loads() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        let mut settings = Settings::default();
        settings.incoming.target_language = Language::Japanese;
        settings.outgoing.target_language = Language::Portuguese;

        save(&path, &settings).unwrap();

        assert_eq!(load(&path), settings);
    }

    #[test]
    fn unknown_language_falls_back_to_the_direction_default() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        fs::write(
            &path,
            r#"{
                "version": 2,
                "incoming": { "enabled": true, "targetLanguage": "xx", "originalVolume": 40 },
                "outgoing": { "targetLanguage": 7, "outputDeviceId": "cable-input" }
            }"#,
        )
        .unwrap();

        let settings = load(&path);

        assert_eq!(
            settings.incoming.target_language,
            IncomingSettings::default().target_language
        );
        assert_eq!(
            settings.outgoing.target_language,
            OutgoingSettings::default().target_language
        );
        // The rest of the file is kept, and it is not treated as corrupt.
        assert!(settings.incoming.enabled);
        assert_eq!(settings.incoming.original_volume, 40);
        assert_eq!(
            settings.outgoing.output_device_id.as_deref(),
            Some("cable-input")
        );
        assert!(!backup_path(&path).exists());
    }

    #[test]
    fn corrupt_file_loads_defaults_and_keeps_backup() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        fs::write(&path, "{ not json").unwrap();

        assert_eq!(load(&path), Settings::default());
        assert!(!path.exists());
        assert_eq!(
            fs::read_to_string(backup_path(&path)).unwrap(),
            "{ not json"
        );
    }

    #[test]
    fn invalid_values_in_file_load_defaults_and_keep_backup() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        fs::write(
            &path,
            r#"{ "version": 2, "incoming": { "originalVolume": 150 } }"#,
        )
        .unwrap();

        assert_eq!(load(&path), Settings::default());
        assert!(backup_path(&path).exists());
    }

    #[test]
    fn validate_accepts_defaults() {
        assert!(Settings::default().validate().is_ok());
    }

    #[test]
    fn validate_rejects_volume_out_of_range() {
        let mut settings = Settings::default();
        settings.incoming.original_volume = 101;

        let error = settings.validate().unwrap_err();

        assert_eq!(error.code(), "invalid_settings");
        assert!(error.to_string().contains("between 0 and 100"));
    }

    #[test]
    fn validate_rejects_empty_process_name() {
        let mut settings = Settings::default();
        settings.incoming.source_app = SourceApp::Process { name: "  ".into() };

        assert!(matches!(
            settings.validate(),
            Err(AppError::InvalidSettings(_))
        ));
    }

    #[test]
    fn validate_rejects_empty_device_id() {
        let mut settings = Settings::default();
        settings.outgoing.input_device_id = Some(String::new());

        assert!(matches!(
            settings.validate(),
            Err(AppError::InvalidSettings(_))
        ));
    }

    #[test]
    fn validate_rejects_unknown_version() {
        let settings = Settings {
            version: 99,
            ..Settings::default()
        };

        assert!(matches!(
            settings.validate(),
            Err(AppError::InvalidSettings(_))
        ));
    }

    #[test]
    fn store_save_validates_and_persists() {
        let dir = tempfile::tempdir().unwrap();
        let path = settings_path(&dir);
        let store = SettingsStore::load(path.clone());

        let mut invalid = Settings::default();
        invalid.incoming.original_volume = 200;
        assert!(store.save(invalid).is_err());
        assert!(!path.exists());

        let mut valid = Settings::default();
        valid.outgoing.enabled = true;
        store.save(valid.clone()).unwrap();

        assert_eq!(store.get().unwrap(), valid);
        assert_eq!(SettingsStore::load(path).get().unwrap(), valid);
    }

    fn version_6_file() -> serde_json::Value {
        let mut file = version_5_file();
        file["version"] = json!(6);
        file["outgoing"]["talkMode"] = json!("voiceDetection");
        file["incoming"] = serde_json::to_value(IncomingSettings::default()).unwrap();
        file["spendingCap"] = json!({ "dailyUsd": null, "monthlyUsd": 4.0 });
        file["hotkeys"] = json!({
            "bindings": {
                "toggleIncoming": "Ctrl+Alt+KeyI",
                "toggleOutgoing": null,
                "toggleBoth": "Ctrl+Alt+KeyB",
                "pushToTalk": "F8"
            },
            "soundCues": false
        });
        file
    }

    #[test]
    fn version_6_file_migrates_with_the_overlay_off_and_its_shortcut() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        let file = version_6_file();
        fs::write(&path, file.to_string()).unwrap();

        let settings = load(&path);

        // Everything is kept; only the version, the (off) overlay and its shortcut are new.
        let mut expected = file;
        expected["version"] = json!(SETTINGS_VERSION);
        expected["incoming"]["captionsOnly"] = json!(false);
        expected["outgoing"]["captionsOnly"] = json!(false);
        expected["overlay"] = json!({
            "enabled": false,
            "directions": "incoming",
            "fontSize": 28,
            "backgroundOpacity": 70,
            "locked": true,
            "bounds": null
        });
        expected["hotkeys"]["bindings"]["toggleOverlay"] = json!("Ctrl+Alt+KeyT");
        assert_eq!(serde_json::to_value(&settings).unwrap(), expected);
        assert!(!backup_path(&path).exists());
    }

    #[test]
    fn migration_leaves_the_overlay_shortcut_unset_when_its_default_is_taken() {
        let mut value = version_6_file();
        // The user had put Ctrl+Alt+T on "both" (written another way: modifiers in any order).
        value["hotkeys"]["bindings"]["toggleBoth"] = json!("Alt+Ctrl+KeyT");

        migrate(&mut value).unwrap();

        assert_eq!(value["hotkeys"]["bindings"]["toggleOverlay"], json!(null));
        let settings: Settings = serde_json::from_value(value).unwrap();
        assert!(settings.validate().is_ok());
        assert_eq!(settings.hotkeys.binding(HotkeyAction::ToggleOverlay), None);
    }

    #[test]
    fn migrate_keeps_an_overlay_already_present() {
        let mut value = version_6_file();
        value["overlay"] = json!({ "enabled": true, "fontSize": 40 });
        value["hotkeys"]["bindings"]["toggleOverlay"] = json!(null);

        migrate(&mut value).unwrap();

        assert_eq!(value["overlay"], json!({ "enabled": true, "fontSize": 40 }));
        assert_eq!(value["hotkeys"]["bindings"]["toggleOverlay"], json!(null));
        let settings: Settings = serde_json::from_value(value).unwrap();
        assert!(settings.overlay.enabled);
        assert_eq!(settings.overlay.font_size, 40);
        assert!(settings.overlay.locked, "missing fields get their defaults");
    }

    #[test]
    fn overlay_settings_round_trip() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(SETTINGS_FILE_NAME);
        let settings = Settings {
            overlay: OverlaySettings {
                enabled: true,
                directions: OverlayDirections::Both,
                font_size: 36,
                background_opacity: 0,
                locked: false,
                bounds: Some(OverlayBounds {
                    x: -1280,
                    y: 900,
                    width: 1100,
                    height: 240,
                    monitor: Some(r"\\.\DISPLAY2".into()),
                }),
            },
            ..Settings::default()
        };

        save(&path, &settings).unwrap();

        assert_eq!(load(&path), settings);
    }

    #[test]
    fn validate_rejects_overlay_values_out_of_range() {
        let mut settings = Settings::default();
        for size in [15, 65] {
            settings.overlay.font_size = size;
            assert!(settings.validate().is_err(), "font size {size}");
        }
        settings.overlay.font_size = 64;
        assert!(settings.validate().is_ok());

        settings.overlay.background_opacity = 101;
        assert!(settings.validate().is_err());
        settings.overlay.background_opacity = 100;
        assert!(settings.validate().is_ok());

        settings.overlay.bounds = Some(OverlayBounds {
            x: 0,
            y: 0,
            width: 0,
            height: 100,
            monitor: None,
        });
        assert!(settings.validate().is_err());
    }

    #[test]
    fn a_panel_save_keeps_the_overlay() {
        let dir = tempfile::tempdir().unwrap();
        let store = SettingsStore::load(dir.path().join(SETTINGS_FILE_NAME));
        let panel_copy = store.get().unwrap();
        store
            .update(|settings| {
                settings.overlay.enabled = true;
                settings.overlay.font_size = 40;
            })
            .unwrap();

        let saved = store
            .save_from_panel(Settings {
                close_quits_app: true,
                ..panel_copy
            })
            .unwrap();

        assert!(saved.overlay.enabled);
        assert_eq!(saved.overlay.font_size, 40);
        assert!(saved.close_quits_app);
    }
}
