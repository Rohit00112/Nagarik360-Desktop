use serde::{Deserialize, Serialize};
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::{Duration, Instant};

struct SidecarState(Mutex<Option<Child>>);

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RuntimeApiConfig {
    pub api_base_url: String,
    pub ipc_token: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SystemStatus {
    pub os: String,
    pub hostname: String,
    pub version: String,
    pub desktop_client: String,
}

#[tauri::command]
fn get_system_status() -> SystemStatus {
    let hostname = std::env::var("HOSTNAME")
        .or_else(|_| std::env::var("COMPUTERNAME"))
        .unwrap_or_else(|_| "Nagarik360-Workstation".to_string());

    SystemStatus {
        os: std::env::consts::OS.to_string(),
        hostname,
        version: env!("CARGO_PKG_VERSION").to_string(),
        desktop_client: "Tauri 2 + Rust Native Shell".to_string(),
    }
}

#[tauri::command]
fn get_runtime_api_config(state: tauri::State<'_, RuntimeApiConfig>) -> RuntimeApiConfig {
    state.inner().clone()
}

fn generate_csprng_hex_token() -> String {
    let mut buf = [0u8; 32];

    #[cfg(unix)]
    {
        use std::io::Read;
        if let Ok(mut f) = std::fs::File::open("/dev/urandom") {
            let _ = f.read_exact(&mut buf);
        }
    }

    #[cfg(windows)]
    {
        #[link(name = "advapi32")]
        extern "system" {
            fn SystemFunction036(random_buffer: *mut u8, random_buffer_length: u32) -> u8;
        }
        unsafe {
            let _ = SystemFunction036(buf.as_mut_ptr(), buf.len() as u32);
        }
    }

    let mut hex = String::with_capacity(64);
    for b in &buf {
        use std::fmt::Write;
        let _ = write!(&mut hex, "{:02x}", b);
    }
    hex
}

fn allocate_ephemeral_loopback_port() -> Option<u16> {
    let listener = TcpListener::bind(("127.0.0.1", 0)).ok()?;
    let port = listener.local_addr().ok()?.port();
    drop(listener);
    Some(port)
}

fn is_local_api_ready(port: u16) -> bool {
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    TcpStream::connect_timeout(&addr, Duration::from_millis(200)).is_ok()
}

fn resolve_sidecar_path() -> Option<PathBuf> {
    let exe_dir = std::env::current_exe().ok()?.parent()?.to_path_buf();
    let bin_name = if cfg!(target_os = "windows") {
        "nagarik360-api.exe"
    } else {
        "nagarik360-api"
    };
    let bundled = exe_dir.join(bin_name);
    if bundled.is_file() {
        return Some(bundled);
    }
    None
}

fn spawn_authenticated_sidecar() -> Option<(Child, RuntimeApiConfig)> {
    let sidecar_path = resolve_sidecar_path()?;
    let port = allocate_ephemeral_loopback_port().unwrap_or(8000);
    let ipc_token = generate_csprng_hex_token();

    let mut cmd = Command::new(sidecar_path);
    cmd.env("NAGARIK360_API_HOST", "127.0.0.1")
        .env("NAGARIK360_API_PORT", port.to_string())
        .env("NAGARIK360_IPC_TOKEN", &ipc_token)
        .env("ENVIRONMENT", "production")
        .env("SEED_DEMO_DATA", "false")
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let child = cmd.spawn().ok()?;
    let deadline = Instant::now() + Duration::from_secs(20);
    while Instant::now() < deadline {
        if is_local_api_ready(port) {
            break;
        }
        std::thread::sleep(Duration::from_millis(120));
    }

    let cfg = RuntimeApiConfig {
        api_base_url: format!("http://127.0.0.1:{}", port),
        ipc_token,
    };
    Some((child, cfg))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(SidecarState(Mutex::new(None)))
        .setup(|app| {
            use tauri::Manager;
            if let Some((child, runtime_cfg)) = spawn_authenticated_sidecar() {
                let state = app.state::<SidecarState>();
                if let Ok(mut guard) = state.0.lock() {
                    *guard = Some(child);
                };
                app.manage(runtime_cfg);
            } else {
                app.manage(RuntimeApiConfig {
                    api_base_url: "http://127.0.0.1:8000".to_string(),
                    ipc_token: String::new(),
                });
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_system_status,
            get_runtime_api_config
        ])
        .build(tauri::generate_context!())
        .expect("error while building Nagarik360 desktop application");

    app.run(|app_handle, event| {
        if let tauri::RunEvent::Exit = event {
            use tauri::Manager;
            let state = app_handle.state::<SidecarState>();
            if let Ok(mut guard) = state.0.lock() {
                if let Some(mut child) = guard.take() {
                    #[cfg(unix)]
                    {
                        let _ = Command::new("/bin/kill")
                            .args(["-TERM", &child.id().to_string()])
                            .status();
                    }
                    #[cfg(not(unix))]
                    {
                        let _ = child.kill();
                    }
                    let _ = child.wait();
                }
            };
        }
    });
}
