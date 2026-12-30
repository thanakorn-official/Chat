#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
//! Chat: one window to ask any AI that NOAH is connected to.

mod chats;
mod noah;
mod tools;

use chats::{Chat, Chats, Summary, Wanted};
use noah::{Model, Noah, Trouble};
use noah_kit::files;
use noah_kit::selfupdate::{self, After, SelfUpdate, State};
use noah_kit::window;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use tauri::{AppHandle, Emitter, Manager, WindowEvent};
use tokio::sync::{Notify, oneshot};
use tools::{Call, Did, Reply};

const EVENT: &str = "chat://answer";
const NOAH_PAGE: &str = "https://github.com/thanakorn-official/NOAH/releases/latest";

/// What went wrong, as the window words it.
#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
enum Problem {
    Disk,
    /// The chat is still being answered.
    Busy,
    Open,
}

type Answer<T = ()> = Result<T, Problem>;

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Language {
    #[default]
    Th,
    En,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct Settings {
    language: Language,
    auto_update: bool,
    /// Sent before every conversation.
    instructions: String,
    /// The model last chosen.
    model: Option<String>,
    /// Whether AIs that can may work with files.
    files: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            language: Language::default(),
            auto_update: true,
            instructions: String::new(),
            model: None,
            files: false,
        }
    }
}

struct Desk {
    file: PathBuf,
    settings: Mutex<Settings>,
    chats: Chats,
    noah: Noah,
    /// The chats being answered, and how to stop each.
    busy: Mutex<HashMap<String, Arc<Notify>>>,
    /// The chats that wait for a yes or no of the user, each with the number of the question.
    asked: Mutex<HashMap<String, (u64, oneshot::Sender<Reply>)>>,
    count: AtomicU64,
}

type Known<'a> = tauri::State<'a, Desk>;

#[derive(Serialize)]
struct Overview {
    settings: Settings,
    version: String,
}

/// How an answer goes on, for the window.
#[derive(Clone, Serialize)]
#[serde(
    tag = "step",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
enum Step<'a> {
    Words {
        text: &'a str,
    },
    Did {
        did: &'a Did,
    },
    /// The user has to say yes or no.
    Asks {
        number: u64,
        tool: &'a str,
        args: &'a serde_json::Value,
        each_time: bool,
    },
    Done,
    Failed {
        trouble: Trouble,
    },
}

#[derive(Clone, Serialize)]
struct Said<'a> {
    chat: &'a str,
    #[serde(flatten)]
    step: Step<'a>,
}

#[tauri::command(async)]
fn overview(app: AppHandle, desk: Known<'_>) -> Overview {
    Overview {
        settings: lock(&desk.settings).clone(),
        version: app.package_info().version.to_string(),
    }
}

#[tauri::command(async)]
fn save_settings(desk: Known<'_>, settings: Settings) -> Answer {
    let mut kept = lock(&desk.settings);
    files::save(&desk.file, &settings).map_err(|_| Problem::Disk)?;
    *kept = settings;
    Ok(())
}

#[tauri::command]
async fn models(desk: Known<'_>) -> Result<Vec<Model>, Trouble> {
    desk.noah.models().await
}

#[tauri::command(async)]
fn list_chats(desk: Known<'_>, search: String) -> Vec<Summary> {
    desk.chats.list(&search)
}

#[tauri::command(async)]
fn read_chat(desk: Known<'_>, id: String) -> Option<Chat> {
    desk.chats.read(&id)
}

/// Adds the user's message, or changes an earlier one, and starts the answer.
#[tauri::command(async)]
fn say(
    app: AppHandle,
    desk: Known<'_>,
    id: Option<String>,
    text: String,
    at: Option<usize>,
    model: String,
    files: bool,
) -> Answer<Chat> {
    let id = id.as_deref();
    start(&app, &desk, id, (model, files), || {
        desk.chats.say(id, &text, at)
    })
}

/// Asks for another answer to the last message.
#[tauri::command(async)]
fn again(app: AppHandle, desk: Known<'_>, id: String, model: String, files: bool) -> Answer<Chat> {
    start(&app, &desk, Some(&id), (model, files), || {
        desk.chats.take_back(&id)
    })
}

fn start(
    app: &AppHandle,
    desk: &Desk,
    id: Option<&str>,
    (model, files): (String, bool),
    change: impl FnOnce() -> std::io::Result<Chat>,
) -> Answer<Chat> {
    let (chat, stop) = {
        let mut busy = lock(&desk.busy);
        if id.is_some_and(|id| busy.contains_key(id)) {
            return Err(Problem::Busy);
        }
        let chat = change().map_err(|_| Problem::Disk)?;
        let stop = Arc::new(Notify::new());
        busy.insert(chat.id.clone(), stop.clone());
        (chat, stop)
    };
    let (app, asked) = (app.clone(), chat.clone());
    tauri::async_runtime::spawn(async move {
        let desk = app.state::<Desk>();
        let chat = asked.id.as_str();
        let tell = |step: Step| {
            let _ = app.emit(EVENT, Said { chat, step });
        };
        let instructions = lock(&desk.settings).instructions.clone();
        let hear = |step: chats::Step| {
            tell(match step {
                chats::Step::Words(text) => Step::Words { text },
                chats::Step::Did(did) => Step::Did { did },
            })
        };
        let user = |call: &Call| {
            let (say, reply) = oneshot::channel();
            let number = desk.count.fetch_add(1, Ordering::Relaxed);
            lock(&desk.asked).insert(chat.into(), (number, say));
            tell(Step::Asks {
                number,
                tool: &call.name,
                args: call.args.as_ref().unwrap_or(&serde_json::Value::Null),
                each_time: tools::each_time(&call.name),
            });
            reply
        };
        let wanted = Wanted {
            chat: &asked,
            model: &model,
            instructions: &instructions,
            files,
            stop: &stop,
        };
        let ended = desk.chats.answer(&desk.noah, wanted, &user, hear).await;
        lock(&desk.asked).remove(chat);
        lock(&desk.busy).remove(chat);
        tell(match ended {
            Ok(()) => Step::Done,
            Err(trouble) => Step::Failed { trouble },
        });
    });
    Ok(chat)
}

/// The user's yes or no to the question with this number. An older question gets nothing from it.
#[tauri::command]
fn decide(desk: Known<'_>, id: String, number: u64, reply: Reply) {
    let mut asked = lock(&desk.asked);
    if asked
        .get(&id)
        .is_some_and(|(current, _)| *current == number)
        && let Some((_, say)) = asked.remove(&id)
    {
        let _ = say.send(reply);
    }
}

/// Whether NOAH lets AIs at any files.
#[tauri::command]
async fn files_open(desk: Known<'_>) -> Result<bool, Trouble> {
    desk.noah.files_open().await
}

#[tauri::command]
fn stop(desk: Known<'_>, id: String) {
    if let Some(stop) = lock(&desk.busy).get(&id) {
        stop.notify_one();
    }
}

#[tauri::command(async)]
fn rename_chat(desk: Known<'_>, id: String, title: String) -> Answer<Chat> {
    (desk.chats.rename(&id, &title)).map_err(|_| Problem::Disk)
}

#[tauri::command(async)]
fn remove_chat(desk: Known<'_>, id: String) -> Answer {
    if let Some(stop) = lock(&desk.busy).get(&id) {
        stop.notify_one();
    }
    desk.chats.remove(&id).map_err(|_| Problem::Disk)
}

/// Opens NOAH, or the page to get it from.
#[tauri::command(async)]
fn open_noah() -> Answer {
    let folder = std::env::var_os("LOCALAPPDATA").map(PathBuf::from);
    let exe = folder.map(|folder| folder.join("NOAH/noah-hub.exe"));
    match exe.filter(|exe| exe.is_file()) {
        Some(exe) => (std::process::Command::new(exe).spawn())
            .map(drop)
            .map_err(|_| Problem::Open),
        None => open_link(NOAH_PAGE.into()),
    }
}

/// Opens a link from an answer in the browser. Other schemes would start programs.
#[tauri::command(async)]
fn open_link(url: String) -> Answer {
    if !is_page(&url) {
        return Err(Problem::Open);
    }
    tauri_plugin_opener::open_url(url, None::<&str>).map_err(|_| Problem::Open)
}

fn is_page(url: &str) -> bool {
    tauri::Url::parse(url).is_ok_and(|url| matches!(url.scheme(), "http" | "https"))
}

#[tauri::command]
fn self_update_state(updater: tauri::State<'_, SelfUpdate>) -> State {
    updater.state()
}

#[tauri::command]
async fn self_update_check(app: AppHandle, updater: tauri::State<'_, SelfUpdate>) -> Answer {
    updater.check(&app, auto_update(&app)).await;
    Ok(())
}

#[tauri::command]
async fn self_update_install(app: AppHandle, updater: tauri::State<'_, SelfUpdate>) -> Answer {
    updater.check(&app, true).await;
    updater.install(&app, After::Show);
    Ok(())
}

fn auto_update(app: &AppHandle) -> bool {
    lock(&app.state::<Desk>().settings).auto_update
}

fn show_window(app: &AppHandle) {
    window::show(app, None, |window| {
        (window.title("Chat"))
            .inner_size(1040.0, 740.0)
            .min_inner_size(380.0, 480.0)
            .disable_drag_drop_handler()
    });
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            show_window(app);
        }))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(SelfUpdate::default())
        .invoke_handler(tauri::generate_handler![
            overview,
            save_settings,
            models,
            list_chats,
            read_chat,
            say,
            again,
            stop,
            decide,
            files_open,
            rename_chat,
            remove_chat,
            open_noah,
            open_link,
            self_update_state,
            self_update_check,
            self_update_install
        ])
        .setup(|app| {
            let app = app.handle();
            let data = app.path().app_local_data_dir()?;
            let file = data.join("settings.json");
            app.manage(Desk {
                settings: Mutex::new(files::load(&file)),
                file,
                chats: Chats::new(data.join("chats")),
                noah: Noah::here(),
                busy: Mutex::default(),
                asked: Mutex::default(),
                count: AtomicU64::default(),
            });
            show_window(app);
            selfupdate::watch(app, auto_update);
            Ok(())
        })
        .on_window_event(|window, event| {
            window::on_window_event(window, event, || None);
            let app = window.app_handle();
            if matches!(event, WindowEvent::Destroyed) && auto_update(app) {
                (app.state::<SelfUpdate>()).install_quietly(app, After::Quit);
            }
        })
        .run(tauri::generate_context!())
        .expect("Chat could not start");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_web_pages_are_opened() {
        assert!(is_page("https://a.b/c") && is_page("HTTP://a.b"));
        for wrong in ["", "#note", "calc", "file:///c:/x.exe", "ms-settings:"] {
            assert!(!is_page(wrong), "{wrong}");
        }
    }

    #[test]
    fn steps_are_told_as_the_window_reads_them() {
        let said = |step| serde_json::to_value(Said { chat: "a", step }).unwrap();
        let trouble = Trouble::Provider("no".into());
        assert_eq!(
            said(Step::Failed { trouble }),
            serde_json::json!({ "chat": "a", "step": "failed", "trouble": { "kind": "provider", "text": "no" } })
        );
        assert_eq!(
            said(Step::Words { text: "x" })["step"],
            serde_json::json!("words")
        );
    }
}
