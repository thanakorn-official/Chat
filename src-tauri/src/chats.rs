//! The conversations, one JSON file each, and how an answer gets into one.

use crate::lock;
use crate::noah::{Noah, Trouble};
use crate::tools::{self, Call, Did, Reply, Tools};
use noah_kit::files;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::io;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use tokio::sync::{Notify, oneshot};

const TITLE_LENGTH: usize = 60;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Role {
    User,
    Assistant,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Message {
    pub role: Role,
    pub content: String,
    /// Which model answered.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub model: Option<String>,
    /// It was stopped or broke off.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub cut: bool,
    /// What the AI did with files on the way to its answer.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub steps: Vec<Did>,
}

/// An answer to get.
pub struct Wanted<'a> {
    pub chat: &'a Chat,
    pub model: &'a str,
    pub instructions: &'a str,
    /// Whether the AI may ask for NOAH's tools.
    pub files: bool,
    pub stop: &'a Notify,
}

/// How an answer goes on.
pub enum Step<'a> {
    Words(&'a str),
    Did(&'a Did),
}

/// The user, who is asked before anything is changed. Whoever cannot be asked says no.
type User<'a> = &'a (dyn Fn(&Call) -> oneshot::Receiver<Reply> + Sync);

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Chat {
    pub id: String,
    pub title: String,
    /// Milliseconds since 1970.
    pub changed: u64,
    pub messages: Vec<Message>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Summary {
    pub id: String,
    pub title: String,
    pub changed: u64,
}

pub struct Chats {
    folder: PathBuf,
    /// Held from reading a file to writing it back.
    writing: Mutex<()>,
}

fn now() -> u64 {
    let since = SystemTime::now().duration_since(UNIX_EPOCH);
    since.map_or(0, |time| time.as_millis() as u64)
}

/// The beginning of the first line that says something.
fn title(text: &str) -> String {
    let line = text.lines().map(str::trim).find(|line| !line.is_empty());
    let line = line.unwrap_or_default();
    match line.char_indices().nth(TITLE_LENGTH) {
        Some((end, _)) => format!("{}…", line[..end].trim_end()),
        None => line.into(),
    }
}

impl Chats {
    pub fn new(folder: PathBuf) -> Self {
        Self {
            folder,
            writing: Mutex::default(),
        }
    }

    /// None for an id that is not ours: it becomes a file name.
    fn file(&self, id: &str) -> Option<PathBuf> {
        let ours = !id.is_empty() && id.chars().all(|c| c.is_ascii_hexdigit() || c == '-');
        ours.then(|| self.folder.join(format!("{id}.json")))
    }

    pub fn read(&self, id: &str) -> Option<Chat> {
        files::load(&self.file(id)?)
    }

    /// The chats that have `search` in them, the last changed first.
    pub fn list(&self, search: &str) -> Vec<Summary> {
        let search = search.trim().to_lowercase();
        let has = |text: &str| text.to_lowercase().contains(&search);
        let entries = std::fs::read_dir(&self.folder).into_iter().flatten();
        let mut chats: Vec<Summary> = entries
            .filter_map(|entry| {
                let path = entry.ok()?.path();
                (path.extension()? == "json").then_some(())?;
                files::load::<Option<Chat>>(&path)
            })
            .filter(|chat| {
                has(&chat.title) || chat.messages.iter().any(|message| has(&message.content))
            })
            .map(|chat| Summary {
                id: chat.id,
                title: chat.title,
                changed: chat.changed,
            })
            .collect();
        chats.sort_by_key(|chat| std::cmp::Reverse(chat.changed));
        chats
    }

    fn change(&self, id: &str, change: impl FnOnce(&mut Chat)) -> io::Result<Chat> {
        let _writing = lock(&self.writing);
        let missing = || io::Error::from(io::ErrorKind::NotFound);
        let mut chat = self.read(id).ok_or_else(missing)?;
        change(&mut chat);
        files::save(&self.file(id).ok_or_else(missing)?, &chat)?;
        Ok(chat)
    }

    /// Adds what the user says; `at` takes the place of an earlier message and all that followed it.
    pub fn say(&self, id: Option<&str>, text: &str, at: Option<usize>) -> io::Result<Chat> {
        let message = Message {
            role: Role::User,
            content: text.into(),
            model: None,
            cut: false,
            steps: Vec::new(),
        };
        if let Some(id) = id {
            return self.change(id, |chat| {
                chat.messages.truncate(at.unwrap_or(usize::MAX));
                if chat.messages.is_empty() {
                    chat.title = title(text);
                }
                chat.messages.push(message);
                chat.changed = now();
            });
        }
        let chat = Chat {
            id: uuid::Uuid::new_v4().to_string(),
            title: title(text),
            changed: now(),
            messages: vec![message],
        };
        let file = self.file(&chat.id).ok_or(io::ErrorKind::InvalidInput)?;
        files::save(&file, &chat)?;
        Ok(chat)
    }

    /// Takes the last answer away, to ask for another.
    pub fn take_back(&self, id: &str) -> io::Result<Chat> {
        self.change(id, |chat| {
            let asked = chat.messages.iter().rposition(|m| m.role == Role::User);
            chat.messages.truncate(asked.map_or(0, |at| at + 1));
        })
    }

    pub fn rename(&self, id: &str, name: &str) -> io::Result<Chat> {
        self.change(id, |chat| {
            let name = title(name);
            if !name.is_empty() {
                chat.title = name;
            }
        })
    }

    pub fn remove(&self, id: &str) -> io::Result<()> {
        let _writing = lock(&self.writing);
        let file = self.file(id).ok_or(io::ErrorKind::NotFound)?;
        match std::fs::remove_file(file) {
            Err(error) if error.kind() != io::ErrorKind::NotFound => Err(error),
            _ => Ok(()),
        }
    }

    /// Gets the next message of a chat from its AI, and saves what came, also when it was stopped or
    /// broke off.
    pub async fn answer(
        &self,
        noah: &Noah,
        wanted: Wanted<'_>,
        user: User<'_>,
        hear: impl Fn(Step),
    ) -> Result<(), Trouble> {
        let Wanted { chat, model, .. } = wanted;
        let (mut text, mut steps) = (String::new(), Vec::new());
        let work = work(noah, &wanted, user, &hear, &mut text, &mut steps);
        let (ended, cut) = tokio::select! {
            ended = work => { let cut = ended.is_err(); (ended, cut) }
            () = wanted.stop.notified() => (Ok(()), true),
        };
        if !text.trim().is_empty() || !steps.is_empty() {
            // A chat that was removed meanwhile stays removed.
            let _ = self.change(&chat.id, |chat| {
                chat.messages.push(Message {
                    role: Role::Assistant,
                    content: text,
                    model: Some(model.into()),
                    cut,
                    steps,
                });
                chat.changed = now();
            });
        }
        ended
    }
}

/// Lets the AI speak, does what it asks for, and lets it go on, until it asks for nothing more.
async fn work(
    noah: &Noah,
    wanted: &Wanted<'_>,
    user: User<'_>,
    hear: &impl Fn(Step),
    text: &mut String,
    steps: &mut Vec<Did>,
) -> Result<(), Trouble> {
    let tools = match wanted.files {
        true => Some(noah.tools().await?),
        false => None,
    };
    let mut messages = as_openai(wanted.chat, wanted.instructions, tools.is_some());
    let mut all = false;
    for _ in 0..tools::ROUNDS {
        let mut answer = noah.chat(wanted.model, &messages, tools.as_ref()).await?;
        let before = text.len();
        while let Some(words) = answer.next().await? {
            if text.len() == before && !text.trim().is_empty() {
                text.push_str("\n\n");
                hear(Step::Words("\n\n"));
            }
            text.push_str(&words);
            hear(Step::Words(&words));
        }
        let Some(tools) = &tools else { return Ok(()) };
        let Some((turn, calls)) = answer.calls.end(text[before..].trim()) else {
            return Ok(());
        };
        messages.push(turn);
        for call in calls {
            let (told, result) = use_tool(noah, tools, &call, user, &mut all).await?;
            let did = Did::new(&call, &result);
            hear(Step::Did(&did));
            steps.push(did);
            messages.push(
                json!({ "role": "tool", "tool_call_id": call.id, "content": told.to_string() }),
            );
        }
    }
    Err(Trouble::Rounds)
}

/// What came of it for the AI, and for the user.
async fn use_tool(
    noah: &Noah,
    tools: &Tools,
    call: &Call,
    user: User<'_>,
    all: &mut bool,
) -> Result<(Value, String), Trouble> {
    let no = |code: &str, why: &str| {
        let error = json!({ "code": code, "message": why });
        Ok((json!({ "error": error }), code.to_string()))
    };
    let Some(looks) = tools.looks(&call.name) else {
        return no("unknownTool", "There is no such tool.");
    };
    let Some(args) = &call.args else {
        return no("arguments", "The arguments are not a JSON object.");
    };
    if !looks && !(*all && !tools::each_time(&call.name)) {
        match user(call).await.unwrap_or(Reply::No) {
            Reply::Once => {}
            Reply::All => *all = true,
            Reply::No => return no("refused", "The user said no. Do not try another way."),
        }
    }
    noah.use_tool(&call.name, args).await
}

fn as_openai(chat: &Chat, instructions: &str, files: bool) -> Vec<Value> {
    let about = if files { tools::ABOUT } else { "" };
    let system: Vec<_> = [instructions.trim(), about]
        .into_iter()
        .filter(|text| !text.is_empty())
        .collect();
    let system =
        (!system.is_empty()).then(|| json!({ "role": "system", "content": system.join("\n\n") }));
    let said = (chat.messages.iter())
        // An answer may have been stopped after its first step and before its first word.
        .filter(|message| !message.content.trim().is_empty())
        .map(|message| json!({ "role": message.role, "content": message.content }));
    system.into_iter().chain(said).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::noah::tests::stand_in;

    #[test]
    fn chats_are_kept_found_and_removed() {
        let dir = tempfile::tempdir().unwrap();
        let chats = Chats::new(dir.path().join("chats"));
        assert_eq!(chats.list(""), []);
        let one = chats.say(None, "\n  สวัสดี NOAH \nmore", None).unwrap();
        assert_eq!(one.title, "สวัสดี NOAH");
        std::thread::sleep(std::time::Duration::from_millis(3));
        let two = chats.say(None, &"ก".repeat(99), None).unwrap();
        assert_eq!(two.title.chars().count(), TITLE_LENGTH + 1);
        std::fs::write(dir.path().join("chats/broken.json"), "{half").unwrap();
        let ids = |search: &str| -> Vec<String> {
            chats.list(search).into_iter().map(|chat| chat.id).collect()
        };
        assert_eq!(ids(""), [two.id.clone(), one.id.clone()]);
        assert_eq!(ids(" MORE "), std::slice::from_ref(&one.id));
        assert_eq!(chats.rename(&one.id, " New ").unwrap().title, "New");
        assert_eq!(chats.rename(&one.id, " ").unwrap().title, "New");
        chats.remove(&two.id).unwrap();
        chats.remove(&two.id).unwrap();
        assert_eq!(ids(""), [one.id]);
        for id in ["", "../settings", "a\\b", "broken"] {
            assert_eq!(chats.read(id), None, "{id}");
            assert!(chats.say(Some(id), "x", None).is_err(), "{id}");
        }
    }

    #[tokio::test]
    async fn an_answer_is_saved_as_far_as_it_came() {
        let dir = tempfile::tempdir().unwrap();
        let noah = stand_in(dir.path()).await;
        let chats = Chats::new(dir.path().join("chats"));
        let stop = Notify::new();
        let heard = Mutex::new(String::new());
        let hear = |step: Step| {
            if let Step::Words(words) = step {
                lock(&heard).push_str(words);
            }
        };
        let nobody = |_: &Call| oneshot::channel().1;
        let chat = chats.say(None, "Hi", None).unwrap();
        let id = chat.id.as_str();
        let wanted = |chat, model, instructions| Wanted {
            chat,
            model,
            instructions,
            files: false,
            stop: &stop,
        };
        let echo = wanted(&chat, "echo", " Be brief ");
        chats.answer(&noah, echo, &nobody, hear).await.unwrap();
        let last = |at: usize| chats.read(id).unwrap().messages[at].clone();
        assert_eq!(last(1).content, *lock(&heard));
        assert!(
            last(1)
                .content
                .contains(r#"{"content":"Be brief","role":"system"}"#)
        );
        assert_eq!(
            (last(1).model.as_deref(), last(1).cut),
            (Some("echo"), false)
        );

        // Another answer, which breaks off.
        let chat = chats.take_back(id).unwrap();
        assert_eq!(chat.messages.len(), 1);
        let ended = chats
            .answer(&noah, wanted(&chat, "breaks", ""), &nobody, hear)
            .await;
        assert_eq!(ended, Err(Trouble::Provider("limit".into())));
        assert_eq!((last(1).content.as_str(), last(1).cut), ("Half", true));

        // Stopped before the first word: only the question stays.
        let chat = chats.say(Some(id), "Again", Some(0)).unwrap();
        assert_eq!((chat.title.as_str(), chat.messages.len()), ("Again", 1));
        stop.notify_one();
        let ended = chats
            .answer(&noah, wanted(&chat, "slow", ""), &nobody, hear)
            .await;
        assert_eq!((ended, chats.read(id).unwrap()), (Ok(()), chat.clone()));

        chats.remove(id).unwrap();
        let _ = chats
            .answer(&noah, wanted(&chat, "whole", ""), &nobody, hear)
            .await;
        assert_eq!(chats.read(id), None);
    }

    /// One answer to calls such as `["read_file", {…}]`: how it ended, what was saved, and how often the
    /// user was asked.
    async fn worked(
        model: &str,
        calls: Value,
        replies: &[Reply],
    ) -> (Result<(), Trouble>, Message, Vec<String>) {
        let dir = tempfile::tempdir().unwrap();
        let noah = stand_in(dir.path()).await;
        let chats = Chats::new(dir.path().join("chats"));
        let chat = chats.say(None, &calls.to_string(), None).unwrap();
        let (asked, told) = (Mutex::new(Vec::new()), Mutex::new((String::new(), 0)));
        let user = |call: &Call| {
            let mut asked = lock(&asked);
            let (say, hear) = oneshot::channel();
            if let Some(reply) = replies.get(asked.len()) {
                let _ = say.send(*reply);
            }
            asked.push(call.name.clone());
            hear
        };
        let hear = |step: Step| match step {
            Step::Words(words) => lock(&told).0.push_str(words),
            Step::Did(_) => lock(&told).1 += 1,
        };
        let wanted = Wanted {
            chat: &chat,
            model,
            instructions: "",
            files: true,
            stop: &Notify::new(),
        };
        let ended = chats.answer(&noah, wanted, &user, hear).await;
        let saved = chats.read(&chat.id).unwrap().messages.pop().unwrap();
        assert_eq!(*lock(&told), (saved.content.clone(), saved.steps.len()));
        (ended, saved, lock(&asked).clone())
    }

    fn results(message: &Message) -> Vec<&str> {
        message.steps.iter().map(|did| &*did.result).collect()
    }

    #[tokio::test]
    async fn looking_needs_no_yes_but_a_change_does() {
        let calls = json!([
            ["read_file", { "path": "a" }],
            ["edit_file", { "path": "b" }],
            ["edit_file", { "path": "c" }],
            ["read_file", { "path": "secret" }],
            ["format_disk", {}],
        ]);
        let (ended, saved, asked) = worked("works", calls, &[Reply::No, Reply::Once]).await;
        assert_eq!((ended, saved.cut), (Ok(()), false));
        assert_eq!(asked, ["edit_file", "edit_file"]);
        let expected = ["done", "refused", "done", "protected", "unknownTool"];
        assert_eq!(results(&saved), expected);
        assert_eq!(saved.steps[0].path, "a");
        assert!(saved.content.starts_with("Looking\n\n{"));
        assert!(saved.content.contains("The user said no"));
        assert!(!saved.content.contains(r#"{"args":{"path":"b"}"#));
    }

    #[tokio::test]
    async fn a_yes_to_all_leaves_out_what_goes_further() {
        let calls = json!([["edit_file", {}], ["edit_file", {}], ["run_command", {}],]);
        let (_, saved, asked) = worked("works", calls, &[Reply::All]).await;
        assert_eq!(asked, ["edit_file", "run_command"]);
        assert_eq!(
            results(&saved),
            ["done", "done", "refused"],
            "nobody said yes"
        );
    }

    #[tokio::test]
    async fn an_ai_that_never_ends_is_ended() {
        let calls = json!([["read_file", { "path": "a" }]]);
        let (ended, saved, _) = worked("loops", calls, &[]).await;
        assert_eq!(ended, Err(Trouble::Rounds));
        assert_eq!((saved.steps.len(), saved.cut), (tools::ROUNDS, true));
    }
}
