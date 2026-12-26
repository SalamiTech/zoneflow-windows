use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
    Emitter,
    Manager,
    PhysicalPosition, Position,
};
use serde::Deserialize;
use tauri_plugin_deep_link::DeepLinkExt;

#[cfg(target_os = "windows")]
use std::io::{Read, Write};
#[cfg(target_os = "windows")]
use serde_json::json;
#[cfg(target_os = "windows")]
use std::sync::Mutex;

// --- Tray ---

#[tauri::command]
fn set_tray_title(app: tauri::AppHandle, title: String) {
    if let Some(tray) = app.tray_by_id("main-tray") {
        let _ = tray.set_tooltip(Some(&title));
    }
}

fn position_tray_popover(window: &WebviewWindow) {
    if let Ok(Some(monitor)) = window.primary_monitor() {
        let monitor_size = monitor.size();
        let x = monitor_size.width.saturating_sub(380) as i32;
        let y = 24i32;
        let _ = window.set_position(Position::Physical(PhysicalPosition { x, y }));
    }
}

fn show_tray_popover(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("tray-popover") {
        position_tray_popover(&window);
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn hide_tray_popover(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("tray-popover") {
        let _ = window.hide();
    }
}

fn show_main_window(app: &tauri::AppHandle) {
    hide_tray_popover(app);
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[tauri::command]
fn open_main_window(app: tauri::AppHandle) {
    show_main_window(&app);
}

#[tauri::command]
fn close_tray_popover(app: tauri::AppHandle) {
    hide_tray_popover(&app);
}

#[tauri::command]
fn emit_tray_action(app: tauri::AppHandle, action: String) {
    let _ = app.emit("tray-action", action);
}

#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    app.exit(0);
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct TrayMenuPayload {
    greeting: String,
    date_label: String,
    timer_label: String,
    timer_running: bool,
    task_lines: Vec<String>,
    remaining_task_count: u32,
    sessions: u32,
    focus_minutes: u32,
    tasks_done: u32,
    alert_lines: Vec<String>,
}

#[tauri::command]
fn update_tray_menu(app: tauri::AppHandle, payload: TrayMenuPayload) -> Result<(), String> {
    let Some(tray) = app.tray_by_id("main-tray") else {
        return Err("tray unavailable".to_string());
    };

    let header = MenuItem::with_id(
        &app,
        "header",
        format!("{} • {}", payload.greeting, payload.date_label),
        false,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;
    let timer = MenuItem::with_id(&app, "timer_display", payload.timer_label, false, None::<&str>)
        .map_err(|e| e.to_string())?;
    let start_pause = MenuItem::with_id(
        &app,
        "start_pause",
        if payload.timer_running { "Pause Timer" } else { "Start / Resume Timer" },
        true,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;
    let reset =
        MenuItem::with_id(&app, "reset", "Reset Timer", true, None::<&str>).map_err(|e| e.to_string())?;
    let skip =
        MenuItem::with_id(&app, "skip", "Skip Mode", true, None::<&str>).map_err(|e| e.to_string())?;
    let open_timer =
        MenuItem::with_id(&app, "open_timer", "Open Timer", true, None::<&str>).map_err(|e| e.to_string())?;
    let open_tasks =
        MenuItem::with_id(&app, "open_tasks", "Open Tasks", true, None::<&str>).map_err(|e| e.to_string())?;
    let quick_capture = MenuItem::with_id(
        &app,
        "quick_capture",
        "Quick Add Task",
        true,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;

    let tasks_heading =
        MenuItem::with_id(&app, "tasks_heading", "Today's Tasks", false, None::<&str>).map_err(|e| e.to_string())?;
    let task1 = MenuItem::with_id(
        &app,
        "task_1",
        payload
            .task_lines
            .get(0)
            .cloned()
            .unwrap_or_else(|| "No pending tasks".to_string()),
        false,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;
    let task2 = MenuItem::with_id(
        &app,
        "task_2",
        payload.task_lines.get(1).cloned().unwrap_or_else(|| " ".to_string()),
        false,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;
    let task3 = MenuItem::with_id(
        &app,
        "task_3",
        payload.task_lines.get(2).cloned().unwrap_or_else(|| " ".to_string()),
        false,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;
    let task4 = MenuItem::with_id(
        &app,
        "task_4",
        payload.task_lines.get(3).cloned().unwrap_or_else(|| " ".to_string()),
        false,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;
    let task5 = MenuItem::with_id(
        &app,
        "task_5",
        payload.task_lines.get(4).cloned().unwrap_or_else(|| " ".to_string()),
        false,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;
    let tasks_more = MenuItem::with_id(
        &app,
        "tasks_more",
        if payload.remaining_task_count > 0 {
            format!("+ {} more", payload.remaining_task_count)
        } else {
            " ".to_string()
        },
        false,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;

    let stats = MenuItem::with_id(
        &app,
        "stats_row",
        format!(
            "Sessions {} • Focus {}m • Done {}",
            payload.sessions, payload.focus_minutes, payload.tasks_done
        ),
        false,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;

    let alerts_heading =
        MenuItem::with_id(&app, "alerts_heading", "Alerts", false, None::<&str>).map_err(|e| e.to_string())?;
    let alert1 = MenuItem::with_id(
        &app,
        "alert_1",
        payload
            .alert_lines
            .get(0)
            .cloned()
            .unwrap_or_else(|| "No live alerts".to_string()),
        false,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;
    let alert2 = MenuItem::with_id(
        &app,
        "alert_2",
        payload.alert_lines.get(1).cloned().unwrap_or_else(|| " ".to_string()),
        false,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;
    let alert3 = MenuItem::with_id(
        &app,
        "alert_3",
        payload.alert_lines.get(2).cloned().unwrap_or_else(|| " ".to_string()),
        false,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;
    let alert4 = MenuItem::with_id(
        &app,
        "alert_4",
        payload.alert_lines.get(3).cloned().unwrap_or_else(|| " ".to_string()),
        false,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;

    let show = MenuItem::with_id(&app, "show", "Show ZoneFlow", true, None::<&str>)
        .map_err(|e| e.to_string())?;
    let quit = MenuItem::with_id(&app, "quit", "Quit", true, None::<&str>).map_err(|e| e.to_string())?;

    let menu = Menu::with_items(
        &app,
        &[
            &header,
            &timer,
            &start_pause,
            &reset,
            &skip,
            &open_timer,
            &open_tasks,
            &quick_capture,
            &tasks_heading,
            &task1,
            &task2,
            &task3,
            &task4,
            &task5,
            &tasks_more,
            &stats,
            &alerts_heading,
            &alert1,
            &alert2,
            &alert3,
            &alert4,
            &show,
            &quit,
        ],
    )
    .map_err(|e| e.to_string())?;

    tray.set_menu(Some(menu)).map_err(|e| e.to_string())?;
    Ok(())
}

// --- Secure storage (Windows Credential Manager / macOS Keychain) ---
const KEYRING_SERVICE: &str = "com.salamitech.zoneflow";
// Service name used before the identifier change; read once and migrated.
const LEGACY_KEYRING_SERVICE: &str = "co.zoneflow.app";

fn keyring_entry(key: &str) -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEYRING_SERVICE, key).map_err(|e| e.to_string())
}

fn migrate_legacy_secret(key: &str) -> Option<String> {
    let legacy = keyring::Entry::new(LEGACY_KEYRING_SERVICE, key).ok()?;
    let value = legacy.get_password().ok()?;
    if keyring_entry(key).ok()?.set_password(&value).is_ok() {
        let _ = legacy.delete_credential();
    }
    Some(value)
}

#[tauri::command]
async fn secret_set(key: String, value: String) -> Result<(), String> {
    keyring_entry(&key)?
        .set_password(&value)
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn secret_get(key: String) -> Result<Option<String>, String> {
    match keyring_entry(&key)?.get_password() {
        Ok(value) => Ok(Some(value)),
        Err(keyring::Error::NoEntry) => Ok(migrate_legacy_secret(&key)),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
async fn secret_delete(key: String) -> Result<(), String> {
    if let Ok(legacy) = keyring::Entry::new(LEGACY_KEYRING_SERVICE, &key) {
        let _ = legacy.delete_credential();
    }
    match keyring_entry(&key)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

// --- Discord Rich Presence (Windows named pipe IPC) ---
#[cfg(target_os = "windows")]
const DISCORD_APP_ID: &str = "1504022254055329883";

#[cfg(target_os = "windows")]
static DISCORD_PIPE: Mutex<Option<std::fs::File>> = Mutex::new(None);

/// Discord IPC frame: opcode (u32 LE) + length (u32 LE) + JSON body.
#[cfg(target_os = "windows")]
fn discord_frame(opcode: u32, payload: &serde_json::Value) -> Vec<u8> {
    let body = payload.to_string();
    let mut buf = Vec::with_capacity(8 + body.len());
    buf.extend_from_slice(&opcode.to_le_bytes());
    buf.extend_from_slice(&(body.len() as u32).to_le_bytes());
    buf.extend_from_slice(body.as_bytes());
    buf
}

#[tauri::command]
async fn discord_connect() -> bool {
    #[cfg(target_os = "windows")]
    {
        tauri::async_runtime::spawn_blocking(|| {
            let handshake = discord_frame(0, &json!({ "v": 1, "client_id": DISCORD_APP_ID }));
            for i in 0..10 {
                let pipe_path = format!(r"\\.\pipe\discord-ipc-{}", i);
                let Ok(mut pipe) = std::fs::OpenOptions::new()
                    .read(true)
                    .write(true)
                    .open(&pipe_path)
                else {
                    continue;
                };
                if pipe.write_all(&handshake).is_ok() {
                    let mut resp = [0u8; 2048];
                    let _ = pipe.read(&mut resp);
                    *DISCORD_PIPE.lock().unwrap_or_else(|e| e.into_inner()) = Some(pipe);
                    return true;
                }
            }
            false
        })
        .await
        .unwrap_or(false)
    }
    #[cfg(not(target_os = "windows"))]
    {
        false
    }
}

#[tauri::command]
fn discord_disconnect() {
    #[cfg(target_os = "windows")]
    {
        *DISCORD_PIPE.lock().unwrap_or_else(|e| e.into_inner()) = None;
    }
}

#[tauri::command]
async fn discord_set_activity(state: String, details: String, end_timestamp: u64) {
    #[cfg(target_os = "windows")]
    {
        let _ = tauri::async_runtime::spawn_blocking(move || {
            let mut guard = DISCORD_PIPE.lock().unwrap_or_else(|e| e.into_inner());
            let Some(pipe) = guard.as_mut() else {
                return;
            };

            let mut activity = json!({
                "state": state,
                "details": details,
                "assets": { "large_image": "zoneflow", "large_text": "ZoneFlow" },
            });
            if end_timestamp > 0 {
                activity["timestamps"] = json!({ "end": end_timestamp });
            }
            let frame = discord_frame(
                1,
                &json!({
                    "cmd": "SET_ACTIVITY",
                    "args": { "pid": std::process::id(), "activity": activity },
                    "nonce": uuid::Uuid::new_v4().to_string(),
                }),
            );

            if pipe.write_all(&frame).is_err() {
                *guard = None;
                return;
            }
            let mut resp = [0u8; 2048];
            let _ = pipe.read(&mut resp);
        })
        .await;
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (state, details, end_timestamp);
    }
}

// --- Deep link handler ---
// Handles zoneflow://spotify/callback?code=... for Spotify OAuth

fn forward_deep_link(app: &tauri::AppHandle, url: &str) {
    // Only our own scheme; the webview validates the path further.
    if !url.starts_with("zoneflow://") || url.len() > 2048 {
        return;
    }
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
        let url_json = serde_json::to_string(url).unwrap_or_else(|_| "\"\"".to_string());
        let _ = window.eval(&format!(
            "window.__handleDeepLink && window.__handleDeepLink({})",
            url_json
        ));
    }
}

#[tauri::command]
fn handle_deep_link(app: tauri::AppHandle, url: String) {
    forward_deep_link(&app, &url);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Must be registered first. With the `deep-link` feature, URLs passed to a
        // second instance are forwarded to the running one's on_open_url handler.
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            show_main_window(app);
        }))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            #[cfg(any(windows, target_os = "linux"))]
            {
                let _ = app.deep_link().register_all();
            }

            if let Ok(Some(urls)) = app.deep_link().get_current() {
                let app_handle = app.handle().clone();
                for url in urls {
                    forward_deep_link(&app_handle, url.as_str());
                }
            }

            let app_handle = app.handle().clone();
            app.deep_link().on_open_url(move |event| {
                for url in event.urls() {
                    forward_deep_link(&app_handle, url.as_str());
                }
            });

            // Hidden tray popover window (toggles on tray click)
            let tray_window = WebviewWindowBuilder::new(
                app,
                "tray-popover",
                WebviewUrl::App("index.html?tray=1".into()),
            )
            .title("ZoneFlow Tray")
            .visible(false)
            .decorations(false)
            .always_on_top(true)
            .resizable(false)
            .skip_taskbar(true)
            .inner_size(360.0, 560.0)
            .build()?;

            let tray_window_clone = tray_window.clone();
            tray_window.on_window_event(move |event| {
                if matches!(event, WindowEvent::Focused(false)) {
                    let _ = tray_window_clone.hide();
                }
            });

            // Build tray menu
            let show = MenuItem::with_id(app, "show", "Show ZoneFlow", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &quit])?;

            // Create tray icon
            let mut tray_builder = TrayIconBuilder::with_id("main-tray");
            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            tray_builder
                .menu(&menu)
                .tooltip("ZoneFlow")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        show_main_window(&app);
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    "start_pause" => {
                        let _ = app.emit("tray-action", "start_pause");
                    }
                    "reset" => {
                        let _ = app.emit("tray-action", "reset");
                    }
                    "skip" => {
                        let _ = app.emit("tray-action", "skip");
                    }
                    "open_timer" => {
                        let _ = app.emit("tray-action", "open_timer");
                    }
                    "open_tasks" => {
                        let _ = app.emit("tray-action", "open_tasks");
                    }
                    "quick_capture" => {
                        let _ = app.emit("tray-action", "quick_capture");
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(window) = app.get_webview_window("tray-popover") {
                            let visible = window.is_visible().unwrap_or(false);
                            if visible {
                                let _ = window.hide();
                            } else {
                                show_tray_popover(&app);
                            }
                        }
                    }
                })
                .build(app)?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            set_tray_title,
            update_tray_menu,
            secret_set,
            secret_get,
            secret_delete,
            open_main_window,
            close_tray_popover,
            emit_tray_action,
            quit_app,
            discord_connect,
            discord_disconnect,
            discord_set_activity,
            handle_deep_link,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
