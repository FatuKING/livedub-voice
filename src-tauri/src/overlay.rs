//! The floating captions overlay: a small window over the user's screen that shows the live
//! translated captions, so the user can read them during a call or a game without switching to
//! the panel.
//!
//! - **Window** (`captions`, `captions.html` in the panel): frameless, transparent, always on
//!   top, not in the taskbar and never activated (`WS_EX_NOACTIVATE`), so it never takes the focus
//!   from the game. It is created when the overlay is turned on and destroyed when it is turned
//!   off (no WebView kept around while it is off).
//! - **Locked** (the default): clicks go through it to the app below
//!   (`set_ignore_cursor_events`). **Unlocked**: it shows a frame, can be dragged and resized, and
//!   has a button to lock it again.
//! - **Bounds:** every move or resize is saved (after [`SAVE_DELAY`] without another one) as
//!   physical pixels plus the monitor's name. When it is shown again, [`place`] puts it back on
//!   that monitor, kept inside it; if that monitor is gone, it goes to the default place (bottom
//!   center of the main monitor) at its saved size. Windows itself moves a window off a monitor
//!   that is unplugged while the app runs.
//! - **What it shows** (directions, text size, plate opacity) is styled by the overlay page from
//!   [`OVERLAY_SETTINGS_EVENT`]; the captions come from the same `*-transcript` events as the
//!   panel. The overlay never touches audio or the API key.
//! - **Fullscreen:** it shows over windowed and borderless-fullscreen games. It cannot show over
//!   exclusive-fullscreen DirectX games: that would need injecting into the game, which is out
//!   of scope (anti-cheat safety).
//!
//! Settings: `overlay` in `settings.json`, owned by the core (a panel save never changes it); it
//! changes through [`set`] (the panel's `set_overlay`, the tray, the shortcut) and window moves.

use std::sync::atomic::{AtomicU64, Ordering};
use std::time::Duration;

use serde::Deserialize;
use tauri::{
    AppHandle, Emitter, Manager, Monitor, PhysicalPosition, PhysicalSize, WebviewUrl,
    WebviewWindow, WebviewWindowBuilder, WindowEvent,
};

use crate::error::{AppError, AppResult};
use crate::settings::{OverlayBounds, OverlayDirections, OverlaySettings, SettingsStore};

/// Label of the overlay window.
pub const CAPTIONS_WINDOW: &str = "captions";

/// Event with the overlay settings (`OverlaySettings`), whenever they change (not on moves).
pub const OVERLAY_SETTINGS_EVENT: &str = "overlay-settings";

/// How long the window must stay put before its bounds are saved.
pub const SAVE_DELAY: Duration = Duration::from_millis(500);

/// Default size, in logical pixels: room for two lines of each direction at the default text
/// size.
const DEFAULT_WIDTH: f64 = 960.0;
const DEFAULT_HEIGHT: f64 = 200.0;
/// Space between the default place and the bottom of the work area (above the taskbar).
const BOTTOM_MARGIN: f64 = 64.0;
/// Smallest size it is put back at, in logical pixels.
const MIN_WIDTH: f64 = 240.0;
const MIN_HEIGHT: f64 = 80.0;

/// A rectangle in physical pixels of the virtual screen.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

impl Rect {
    fn right(self) -> i64 {
        i64::from(self.x) + i64::from(self.width)
    }

    fn bottom(self) -> i64 {
        i64::from(self.y) + i64::from(self.height)
    }

    /// Area shared with `other` (0 when apart).
    fn overlap(self, other: Rect) -> i64 {
        let width = self.right().min(other.right()) - i64::from(self.x.max(other.x));
        let height = self.bottom().min(other.bottom()) - i64::from(self.y.max(other.y));
        width.max(0) * height.max(0)
    }
}

/// A monitor, as far as placing the overlay goes.
#[derive(Debug, Clone, PartialEq)]
pub struct Screen {
    /// Windows' device name (`\\.\DISPLAY1`), if known.
    pub name: Option<String>,
    /// The whole monitor.
    pub bounds: Rect,
    /// The monitor minus the taskbar.
    pub work_area: Rect,
    /// DPI scale (1.0 = 96 DPI).
    pub scale: f64,
}

/// Where to put the overlay: `saved` bounds kept inside their monitor, or the default place on
/// the main monitor (`screens[0]`) when there are none or their monitor is gone. `None` without
/// any monitor (the window keeps the size it was created with).
pub fn place(saved: Option<&OverlayBounds>, screens: &[Screen]) -> Option<(Rect, Option<String>)> {
    let primary = screens.first()?;
    let Some(saved) = saved else {
        return Some((default_rect(primary), primary.name.clone()));
    };
    let rect = Rect {
        x: saved.x,
        y: saved.y,
        width: saved.width,
        height: saved.height,
    };
    let by_name = saved
        .monitor
        .as_ref()
        .and_then(|name| screens.iter().find(|s| s.name.as_ref() == Some(name)));
    // Without its name (or a renamed monitor), the monitor it overlaps most.
    let by_overlap = || {
        screens
            .iter()
            .map(|screen| (screen, rect.overlap(screen.bounds)))
            .filter(|(_, area)| *area > 0)
            .max_by_key(|(_, area)| *area)
            .map(|(screen, _)| screen)
    };
    match by_name.or_else(by_overlap) {
        Some(screen) => Some((clamp(rect, screen), screen.name.clone())),
        // Its monitor is gone: the default place, at the saved size if it fits.
        None => {
            let default = default_rect(primary);
            let sized = Rect {
                width: rect.width,
                height: rect.height,
                ..default
            };
            let rect = clamp(
                Rect {
                    x: center(primary.work_area, sized.width),
                    ..sized
                },
                primary,
            );
            Some((rect, primary.name.clone()))
        }
    }
}

/// The default place: centered at the bottom of `screen`'s work area, above the taskbar.
pub fn default_rect(screen: &Screen) -> Rect {
    let work = screen.work_area;
    let width = scaled(DEFAULT_WIDTH, screen.scale).min(work.width * 9 / 10);
    let height = scaled(DEFAULT_HEIGHT, screen.scale).min(work.height / 2);
    let margin = i64::from(scaled(BOTTOM_MARGIN, screen.scale));
    let y = (work.bottom() - i64::from(height) - margin).max(i64::from(work.y));
    Rect {
        x: center(work, width),
        y: to_i32(y),
        width,
        height,
    }
}

/// `rect` made to fit `screen` (at least the minimum size, at most the monitor) and moved fully
/// onto it. The whole monitor counts, taskbar included: over a borderless game the captions may
/// sit at the very bottom.
pub fn clamp(rect: Rect, screen: &Screen) -> Rect {
    let area = screen.bounds;
    let min_width = scaled(MIN_WIDTH, screen.scale).min(area.width);
    let min_height = scaled(MIN_HEIGHT, screen.scale).min(area.height);
    let width = rect.width.clamp(min_width, area.width);
    let height = rect.height.clamp(min_height, area.height);
    let x = i64::from(rect.x).clamp(i64::from(area.x), area.right() - i64::from(width));
    let y = i64::from(rect.y).clamp(i64::from(area.y), area.bottom() - i64::from(height));
    Rect {
        x: to_i32(x),
        y: to_i32(y),
        width,
        height,
    }
}

fn center(area: Rect, width: u32) -> i32 {
    to_i32(i64::from(area.x) + (i64::from(area.width) - i64::from(width)) / 2)
}

fn scaled(logical: f64, scale: f64) -> u32 {
    let physical = (logical * scale).round();
    if physical.is_finite() && physical > 0.0 {
        // In range: logical sizes here are small and scales at most a few times 1.0.
        physical.min(f64::from(u32::MAX)) as u32
    } else {
        1
    }
}

fn to_i32(value: i64) -> i32 {
    i32::try_from(value).unwrap_or(if value < 0 { i32::MIN } else { i32::MAX })
}

/// A change to the overlay settings (`set_overlay`); missing fields stay as they are.
#[derive(Debug, Clone, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct OverlayPatch {
    pub enabled: Option<bool>,
    pub directions: Option<OverlayDirections>,
    pub font_size: Option<u32>,
    pub background_opacity: Option<u8>,
    pub locked: Option<bool>,
}

impl OverlayPatch {
    /// Applies the patch to `overlay`.
    pub fn apply(&self, overlay: &mut OverlaySettings) {
        if let Some(enabled) = self.enabled {
            overlay.enabled = enabled;
        }
        if let Some(directions) = self.directions {
            overlay.directions = directions;
        }
        if let Some(font_size) = self.font_size {
            overlay.font_size = font_size;
        }
        if let Some(opacity) = self.background_opacity {
            overlay.background_opacity = opacity;
        }
        if let Some(locked) = self.locked {
            overlay.locked = locked;
        }
    }
}

/// The overlay's bookkeeping, in Tauri managed state.
#[derive(Default)]
pub struct Overlay {
    /// Bumped on every move or resize: only the last one of a burst is saved.
    moves: AtomicU64,
}

/// Changes the overlay settings, saves them and applies them (shows, hides or locks the window),
/// then tells the panels and the tray. Must not run on the main thread: creating the window waits
/// for it.
pub fn set(app: &AppHandle, patch: &OverlayPatch) -> AppResult<OverlaySettings> {
    let saved = app
        .state::<SettingsStore>()
        .update(|settings| patch.apply(&mut settings.overlay))?
        .overlay;
    tracing::info!(
        enabled = saved.enabled,
        locked = saved.locked,
        directions = ?saved.directions,
        "overlay settings changed"
    );
    sync(app, &saved)?;
    announce(app, &saved);
    Ok(saved)
}

/// Shows the overlay, or hides it (the tray and the shortcut).
pub fn toggle(app: &AppHandle) {
    let enabled = app
        .state::<SettingsStore>()
        .get()
        .is_ok_and(|settings| settings.overlay.enabled);
    let patch = OverlayPatch {
        enabled: Some(!enabled),
        ..OverlayPatch::default()
    };
    if let Err(error) = set(app, &patch) {
        tracing::warn!(code = error.code(), %error, "could not toggle the captions overlay");
    }
}

/// Forgets the saved bounds and puts the overlay back at its default place.
pub fn reset_position(app: &AppHandle) -> AppResult<OverlaySettings> {
    let saved = app
        .state::<SettingsStore>()
        .update(|settings| settings.overlay.bounds = None)?
        .overlay;
    if let Some(window) = app.get_webview_window(CAPTIONS_WINDOW) {
        // The move this causes saves the new bounds.
        put(&window, None).map_err(window_error)?;
    }
    tracing::info!("overlay position reset");
    Ok(saved)
}

/// Makes the window match `settings`: created and shown when enabled, click-through when locked,
/// destroyed when disabled.
pub fn sync(app: &AppHandle, settings: &OverlaySettings) -> AppResult<()> {
    let existing = app.get_webview_window(CAPTIONS_WINDOW);
    match (settings.enabled, existing) {
        (false, None) => Ok(()),
        (false, Some(window)) => window.destroy().map_err(window_error),
        (true, Some(window)) => window
            .set_ignore_cursor_events(settings.locked)
            .map_err(window_error),
        (true, None) => create(app, settings).map_err(window_error),
    }
}

fn window_error(error: tauri::Error) -> AppError {
    AppError::Internal(format!("captions overlay window: {error}"))
}

fn create(app: &AppHandle, settings: &OverlaySettings) -> tauri::Result<()> {
    let window = WebviewWindowBuilder::new(
        app,
        CAPTIONS_WINDOW,
        WebviewUrl::App("captions.html".into()),
    )
    .title("LiveDub Voice captions")
    .inner_size(DEFAULT_WIDTH, DEFAULT_HEIGHT)
    .decorations(false)
    .transparent(true)
    .shadow(false)
    .always_on_top(true)
    .skip_taskbar(true)
    .resizable(true)
    .maximizable(false)
    .minimizable(false)
    .focused(false)
    .focusable(false)
    // Shown as it is created: only then does Windows show it without activating it (`show()`
    // later would take the focus from the game). It is transparent until the page draws, so it
    // is never seen at the builder's place before being moved.
    .visible(true)
    .build()?;
    put(&window, settings.bounds.as_ref())?;
    window.set_ignore_cursor_events(settings.locked)?;
    tracing::info!("captions overlay shown");
    Ok(())
}

/// Moves and sizes the window to `bounds` (kept on screen), or to its default place.
fn put(window: &WebviewWindow, bounds: Option<&OverlayBounds>) -> tauri::Result<()> {
    let screens = screens(window)?;
    if let Some((rect, _)) = place(bounds, &screens) {
        window.set_position(PhysicalPosition::new(rect.x, rect.y))?;
        window.set_size(PhysicalSize::new(rect.width, rect.height))?;
    }
    Ok(())
}

/// The connected monitors, the main one first.
fn screens(window: &WebviewWindow) -> tauri::Result<Vec<Screen>> {
    let primary = window.primary_monitor()?.map(|monitor| screen(&monitor));
    let mut screens: Vec<Screen> = window
        .available_monitors()?
        .iter()
        .map(screen)
        .filter(|screen| Some(screen) != primary.as_ref())
        .collect();
    if let Some(primary) = primary {
        screens.insert(0, primary);
    }
    Ok(screens)
}

fn screen(monitor: &Monitor) -> Screen {
    let work = monitor.work_area();
    Screen {
        name: monitor.name().cloned(),
        bounds: Rect {
            x: monitor.position().x,
            y: monitor.position().y,
            width: monitor.size().width,
            height: monitor.size().height,
        },
        work_area: Rect {
            x: work.position.x,
            y: work.position.y,
            width: work.size.width,
            height: work.size.height,
        },
        scale: monitor.scale_factor(),
    }
}

/// The overlay window's events: a move or resize is saved once the window stays put.
pub fn on_window_event(window: &tauri::Window, event: &WindowEvent) {
    if !matches!(event, WindowEvent::Moved(_) | WindowEvent::Resized(_)) {
        return;
    }
    let app = window.app_handle().clone();
    let generation = app.state::<Overlay>().moves.fetch_add(1, Ordering::SeqCst) + 1;
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(SAVE_DELAY).await;
        if app.state::<Overlay>().moves.load(Ordering::SeqCst) == generation {
            save_bounds(&app);
        }
    });
}

fn save_bounds(app: &AppHandle) {
    let Some(window) = app.get_webview_window(CAPTIONS_WINDOW) else {
        return;
    };
    let bounds = window.outer_position().and_then(|position| {
        let size = window.inner_size()?;
        let monitor = window.current_monitor()?.and_then(|m| m.name().cloned());
        Ok(OverlayBounds {
            x: position.x,
            y: position.y,
            width: size.width,
            height: size.height,
            monitor,
        })
    });
    let bounds = match bounds {
        Ok(bounds) if bounds.width > 0 && bounds.height > 0 => bounds,
        Ok(_) => return,
        Err(error) => {
            tracing::warn!(%error, "could not read the overlay's bounds");
            return;
        }
    };
    let store = app.state::<SettingsStore>();
    if store
        .get()
        .is_ok_and(|settings| settings.overlay.bounds.as_ref() == Some(&bounds))
    {
        return;
    }
    match store.update(|settings| settings.overlay.bounds = Some(bounds.clone())) {
        Ok(_) => tracing::debug!(?bounds, "overlay bounds saved"),
        Err(error) => tracing::warn!(%error, "could not save the overlay's bounds"),
    }
}

/// Tells the panels (and the overlay page) the new settings, and updates the tray's check mark.
fn announce(app: &AppHandle, settings: &OverlaySettings) {
    if let Err(error) = app.emit(OVERLAY_SETTINGS_EVENT, settings) {
        tracing::warn!(%error, "could not emit the overlay settings");
    }
    crate::tray::refresh(app);
}

#[cfg(test)]
mod tests {
    use super::*;

    fn screen(name: &str, x: i32, width: u32, height: u32, scale: f64) -> Screen {
        Screen {
            name: Some(name.into()),
            bounds: Rect {
                x,
                y: 0,
                width,
                height,
            },
            // A 48 px taskbar at the bottom.
            work_area: Rect {
                x,
                y: 0,
                width,
                height: height - 48,
            },
            scale,
        }
    }

    fn bounds(x: i32, y: i32, width: u32, height: u32, monitor: Option<&str>) -> OverlayBounds {
        OverlayBounds {
            x,
            y,
            width,
            height,
            monitor: monitor.map(str::to_owned),
        }
    }

    const MAIN: &str = r"\\.\DISPLAY1";
    const SIDE: &str = r"\\.\DISPLAY2";

    /// 1080p main monitor at 100 %, 4K side monitor at 150 % to its right.
    fn two_monitors() -> Vec<Screen> {
        vec![
            screen(MAIN, 0, 1920, 1080, 1.0),
            screen(SIDE, 1920, 3840, 2160, 1.5),
        ]
    }

    #[test]
    fn the_default_place_is_bottom_center_above_the_taskbar() {
        let (rect, monitor) = place(None, &two_monitors()).unwrap();
        assert_eq!(
            rect,
            Rect {
                x: 480,
                y: 1032 - 200 - 64,
                width: 960,
                height: 200
            }
        );
        assert_eq!(monitor.as_deref(), Some(MAIN));
    }

    #[test]
    fn the_default_size_follows_the_dpi_scale_and_fits_small_screens() {
        let hidpi = screen(SIDE, 0, 3840, 2160, 1.5);
        let rect = default_rect(&hidpi);
        assert_eq!((rect.width, rect.height), (1440, 300));
        assert_eq!(rect.x, (3840 - 1440) / 2);

        let tiny = screen(MAIN, 0, 800, 300, 1.0);
        let rect = default_rect(&tiny);
        assert_eq!((rect.width, rect.height), (720, 126));
        assert!(rect.y >= 0);
    }

    #[test]
    fn saved_bounds_come_back_on_their_monitor() {
        let saved = bounds(2500, 1500, 1200, 260, Some(SIDE));
        let (rect, monitor) = place(Some(&saved), &two_monitors()).unwrap();
        assert_eq!(
            rect,
            Rect {
                x: 2500,
                y: 1500,
                width: 1200,
                height: 260
            }
        );
        assert_eq!(monitor.as_deref(), Some(SIDE));
    }

    #[test]
    fn bounds_partly_off_their_monitor_are_moved_back_onto_it() {
        // Hanging off the bottom right corner of the side monitor.
        let saved = bounds(5500, 2100, 800, 200, Some(SIDE));
        let (rect, _) = place(Some(&saved), &two_monitors()).unwrap();
        assert_eq!(
            rect,
            Rect {
                x: 1920 + 3840 - 800,
                y: 2160 - 200,
                width: 800,
                height: 200
            }
        );
    }

    #[test]
    fn a_window_bigger_than_its_monitor_is_shrunk_and_a_tiny_one_grown() {
        let screens = two_monitors();
        let (rect, _) = place(Some(&bounds(0, 0, 5000, 3000, Some(MAIN))), &screens).unwrap();
        assert_eq!(
            rect,
            Rect {
                x: 0,
                y: 0,
                width: 1920,
                height: 1080
            }
        );
        let (rect, _) = place(Some(&bounds(100, 100, 10, 10, Some(SIDE))), &screens).unwrap();
        // Minimum size at 150 %; moved onto the side monitor (x 100 is on the main one, but the
        // name wins).
        assert_eq!((rect.width, rect.height), (360, 120));
        assert_eq!(rect.x, 1920);
    }

    #[test]
    fn a_monitor_that_is_gone_sends_it_to_the_main_monitor_at_its_size() {
        let saved = bounds(2500, 1500, 1200, 260, Some(SIDE));
        let only_main = vec![screen(MAIN, 0, 1920, 1080, 1.0)];
        let (rect, monitor) = place(Some(&saved), &only_main).unwrap();
        assert_eq!(monitor.as_deref(), Some(MAIN));
        assert_eq!((rect.width, rect.height), (1200, 260));
        assert_eq!(rect.x, (1920 - 1200) / 2);
        assert_eq!(rect.y, 1032 - 200 - 64);
        let main = &only_main[0];
        assert_eq!(clamp(rect, main), rect, "fully on screen");
    }

    #[test]
    fn without_a_name_the_monitor_it_overlaps_most_is_used() {
        let saved = bounds(1800, 400, 600, 200, None);
        let (rect, monitor) = place(Some(&saved), &two_monitors()).unwrap();
        // 120 px on the main monitor, 480 px on the side one.
        assert_eq!(monitor.as_deref(), Some(SIDE));
        assert_eq!(rect.x, 1920);

        // A renamed monitor is found the same way.
        let renamed = bounds(300, 300, 600, 200, Some(r"\\.\DISPLAY9"));
        let (rect, monitor) = place(Some(&renamed), &two_monitors()).unwrap();
        assert_eq!(monitor.as_deref(), Some(MAIN));
        assert_eq!((rect.x, rect.y), (300, 300));
    }

    #[test]
    fn monitors_left_of_and_above_the_main_one_work() {
        let screens = vec![
            screen(MAIN, 0, 1920, 1080, 1.0),
            Screen {
                bounds: Rect {
                    x: -1280,
                    y: -200,
                    width: 1280,
                    height: 1024,
                },
                work_area: Rect {
                    x: -1280,
                    y: -200,
                    width: 1280,
                    height: 1024,
                },
                ..screen(SIDE, 0, 100, 100, 1.25)
            },
        ];
        let saved = bounds(-1500, -400, 700, 180, Some(SIDE));
        let (rect, _) = place(Some(&saved), &screens).unwrap();
        assert_eq!((rect.x, rect.y), (-1280, -200));
    }

    #[test]
    fn no_monitor_means_no_placement() {
        assert_eq!(place(None, &[]), None);
    }

    #[test]
    fn a_patch_changes_only_what_it_has() {
        let mut overlay = OverlaySettings::default();
        let patch: OverlayPatch =
            serde_json::from_value(serde_json::json!({ "enabled": true, "fontSize": 40 })).unwrap();
        patch.apply(&mut overlay);
        assert!(overlay.enabled);
        assert_eq!(overlay.font_size, 40);
        assert!(overlay.locked);
        assert_eq!(overlay.directions, OverlayDirections::Incoming);

        let patch: OverlayPatch = serde_json::from_value(serde_json::json!({
            "directions": "both",
            "backgroundOpacity": 0,
            "locked": false
        }))
        .unwrap();
        patch.apply(&mut overlay);
        assert_eq!(overlay.directions, OverlayDirections::Both);
        assert_eq!(overlay.background_opacity, 0);
        assert!(!overlay.locked);
        assert!(overlay.enabled);
    }
}
