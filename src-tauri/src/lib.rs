#![allow(dead_code)]

use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager,
};

#[cfg(target_os = "windows")]
use std::io::{Read, Write};
#[cfg(target_os = "windows")]
use std::sync::Mutex;

// --- Tray ---

#[tauri::command]
fn set_tray_title(app: tauri::AppHandle, title: String) {
    if let Some(tray) = app.tray_by_id("main-tray") {
        let _ = tray.set_tooltip(Some(&title));
    }
}

// --- Discord Rich Presence (Windows named pipe IPC) ---
// Discord Application ID — replace with your actual app ID from Discord Developer Portal
const DISCORD_APP_ID: &str = "1234567890123456789";

#[cfg(target_os = "windows")]
static DISCORD_PIPE: Mutex<Option<std::fs::File>> = Mutex::new(None);

#[tauri::command]
fn discord_connect() -> bool {
    #[cfg(target_os = "windows")]
    {
        // Try discord-ipc-0 through discord-ipc-9
        for i in 0..10 {
            let pipe_path = format!(r"\\.\pipe\discord-ipc-{}", i);
            if let Ok(file) = std::fs::OpenOptions::new()
                .read(true)
                .write(true)
                .open(&pipe_path)
            {
                // Send handshake (opcode 0)
                let handshake = format!(r#"{{"v":1,"client_id":"{}"}}"#, DISCORD_APP_ID);
                let mut pipe = DISCORD_PIPE.lock().unwrap();

                // Write header: opcode (4 bytes LE) + length (4 bytes LE)
                let mut buf = Vec::new();
                buf.extend_from_slice(&0u32.to_le_bytes()); // opcode 0 = handshake
                buf.extend_from_slice(&(handshake.len() as u32).to_le_bytes());
                buf.extend_from_slice(handshake.as_bytes());

                let mut f = file;
                if f.write_all(&buf).is_ok() {
                    // Read response
                    let mut resp = [0u8; 2048];
                    let _ = f.read(&mut resp);
                    *pipe = Some(f);
                    return true;
                }
            }
        }
        false
    }
    #[cfg(not(target_os = "windows"))]
    {
        // macOS/Linux: try Unix socket /tmp/discord-ipc-0
        false
    }
}

#[tauri::command]
fn discord_disconnect() {
    #[cfg(target_os = "windows")]
    {
        let mut pipe = DISCORD_PIPE.lock().unwrap();
        *pipe = None;
    }
}

#[tauri::command]
fn discord_set_activity(state: String, details: String, end_timestamp: u64) {
    #[cfg(target_os = "windows")]
    {
        let mut pipe_guard = DISCORD_PIPE.lock().unwrap();
        if let Some(ref mut pipe) = *pipe_guard {
            let timestamps = if end_timestamp > 0 {
                format!(r#","timestamps":{{"end":{}}}"#, end_timestamp)
            } else {
                String::new()
            };

            let payload = format!(
                r#"{{"cmd":"SET_ACTIVITY","args":{{"pid":{},"activity":{{"state":"{}","details":"{}","assets":{{"large_image":"zoneflow","large_text":"ZoneFlow"}}{}}}}}"nonce":"{}"}}"#,
                std::process::id(),
                state,
                details,
                timestamps,
                uuid_v4()
            );

            let mut buf = Vec::new();
            buf.extend_from_slice(&1u32.to_le_bytes()); // opcode 1 = frame
            buf.extend_from_slice(&(payload.len() as u32).to_le_bytes());
            buf.extend_from_slice(payload.as_bytes());

            let _ = pipe.write_all(&buf);
            let mut resp = [0u8; 2048];
            let _ = pipe.read(&mut resp);
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (state, details, end_timestamp);
    }
}

fn uuid_v4() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_nanos();
    format!("{:032x}", now)
}

// --- Deep link handler ---
// Handles zoneflow://spotify/callback?code=... for Spotify OAuth

#[tauri::command]
fn handle_deep_link(app: tauri::AppHandle, url: String) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
        // Forward the URL to the frontend
        let _ = window.eval(&format!(
            "window.__handleDeepLink && window.__handleDeepLink('{}')",
            url.replace('\'', "\\'")
        ));
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec![]),
        ))
        .plugin(tauri_plugin_store::Builder::default().build())
        .setup(|app| {
            // Build tray menu
            let show = MenuItem::with_id(app, "show", "Show ZoneFlow", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &quit])?;

            // Create tray icon
            TrayIconBuilder::with_id("main-tray")
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .tooltip("ZoneFlow")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                    "quit" => {
                        app.exit(0);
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
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                })
                .build(app)?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            set_tray_title,
            discord_connect,
            discord_disconnect,
            discord_set_activity,
            handle_deep_link,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
