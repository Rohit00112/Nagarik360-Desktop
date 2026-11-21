use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct SystemStatus {
    pub os: String,
    pub hostname: String,
    pub version: String,
    pub desktop_client: String,
}

#[tauri::command]
fn get_system_status() -> SystemStatus {
    SystemStatus {
        os: std::env::consts::OS.to_string(),
        hostname: "Police-Station-Workstation-01".to_string(),
        version: "2.0.0".to_string(),
        desktop_client: "Tauri 2 + Rust Native Shell".to_string(),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![get_system_status])
        .run(tauri::generate_context!())
        .expect("error while running Nagarik360 desktop application");
}
