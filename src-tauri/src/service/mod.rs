//! Tauri adapter for the background service.

pub use crate::core::service::{ensure_service_running, get_service_state, send_command};

use crate::core::{
    protocol::Event,
    service::{
        ForagerService,
        client::ServiceClient,
        notify,
        socket::{self, AlreadyRunning},
    },
};
use anyhow::Result;
use tracing::{info, warn};

/// Pass the running service's state to the window as it changes, as the
/// `forager://state` event and on the status surfaces (see `tray`).
/// Reconnects when the service restarts.
pub async fn watch_state(app_handle: tauri::AppHandle) {
    use tauri::Emitter;

    loop {
        match ServiceClient::connect(&socket::default_dir()).await {
            Ok(mut client) => {
                let _ = app_handle.emit("forager://state", client.state());
                crate::tray::show(&app_handle, client.state());
                loop {
                    match client.next_event().await {
                        Ok(Some(Event::State(state))) => {
                            let _ = app_handle.emit("forager://state", &state);
                            crate::tray::show(&app_handle, &state);
                        }
                        Ok(Some(_)) => {}
                        Ok(None) => break,
                        Err(e) => {
                            warn!("Lost the service connection: {}", e);
                            break;
                        }
                    }
                }
                // The connection is lost: without this, the tray would
                // keep the last state's icon while no state arrives, and the
                // window its last state, the running time still counting.
                let _ = app_handle.emit("forager://disconnected", ());
                crate::tray::show_disconnected(&app_handle);
            }
            Err(e) => {
                warn!("Cannot connect to the service: {}", e);
                let _ = app_handle.emit("forager://disconnected", ());
                crate::tray::show_disconnected(&app_handle);
            }
        }
        tokio::time::sleep(tokio::time::Duration::from_secs(1)).await;
    }
}

/// Run the service in --service mode (background process).
pub fn run_service(app_handle: tauri::AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    use tracing_subscriber::{EnvFilter, fmt};

    // The window process spawns the service with null stdio (nothing would
    // read the pipes), so stderr here is /dev/null and every line written
    // to it is lost. The service instead writes to a rotating file it owns
    // under the XDG state dir — one file per day, the last week kept — so
    // a contributor reporting trouble has a local trail to read. The guard
    // flushes the non-blocking writer; it must outlive every log line, so
    // it is held for the whole run.
    let log_dir = service_log_dir();
    let (writer, _log_guard) = match tracing_appender::rolling::Builder::new()
        .rotation(tracing_appender::rolling::Rotation::DAILY)
        .filename_prefix("service.log")
        .max_log_files(7)
        .build(&log_dir)
    {
        Ok(appender) => tracing_appender::non_blocking(appender),
        Err(e) => {
            // Logging must never keep the service from starting. stderr is
            // still a null sink in service mode, but the fallback keeps the
            // subscriber installed for runs where it is not (a service
            // started by hand while debugging).
            eprintln!(
                "forager: cannot open the service log in {}: {e}; logging to stderr",
                log_dir.display()
            );
            tracing_appender::non_blocking(std::io::stderr())
        }
    };
    fmt()
        .with_env_filter(EnvFilter::new("forager=info,tauri=warn"))
        .with_writer(writer)
        .init();

    info!("Starting Forager background service");

    let rt = tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .build()?;

    rt.block_on(async {
        let service = match ForagerService::new().await {
            Ok(service) => service,
            Err(e) if e.is::<AlreadyRunning>() => {
                info!("A Forager service is already running; leaving it be");
                std::process::exit(0);
            }
            Err(e) => return Err(e),
        };

        let mut events = service.subscribe();
        tokio::spawn(async move {
            use tauri_plugin_notification::NotificationExt;
            while let Ok(event) = events.recv().await {
                if let Event::Notice { reason } = event {
                    let title = if notify::is_login_notice(&reason) {
                        "Forager needs you to sign in"
                    } else if notify::is_hand_back_notice(&reason) {
                        "Forager handed your paused task back"
                    } else {
                        continue;
                    };
                    let shown = app_handle
                        .notification()
                        .builder()
                        .title(title)
                        .body(notify::notification_body(&reason))
                        .show();
                    if let Err(e) = shown {
                        warn!("Cannot show the notification: {}", e);
                    }
                }
            }
        });

        tokio::signal::ctrl_c().await?;
        info!("Shutdown signal received");

        service.shutdown().await?;
        Ok::<(), anyhow::Error>(())
    })?;

    Ok(())
}

/// Where the service's rotating log lives: the XDG state dir, which holds
/// state that survives a reboot like the service's own logs should,
/// falling back to the data dir on desktops that report no state dir.
fn service_log_dir() -> std::path::PathBuf {
    dirs::state_dir()
        .or_else(dirs::data_dir)
        .unwrap_or_else(std::env::temp_dir)
        .join("forager")
        .join("logs")
}

#[cfg(test)]
mod tests {
    use super::service_log_dir;

    #[test]
    fn log_dir_is_scoped_to_forager_logs() {
        let dir = service_log_dir();
        assert!(
            dir.ends_with(std::path::Path::new("forager/logs")),
            "unexpected log dir: {}",
            dir.display()
        );
    }
}
