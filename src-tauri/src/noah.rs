//! NOAH's service on this PC, which passes a chat on to the AI the user connected there. NOAH writes
//! where it is and its pass to a file only this user can read, new each time it starts.

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::path::PathBuf;
use std::time::Duration;

/// NOAH itself gives up on a silent program after five minutes, and says so.
const SILENCE: Duration = Duration::from_secs(330);
/// The first time NOAH has to look for the programs it can chat through.
const MODELS_WAIT: Duration = Duration::from_secs(60);

/// Why there is no answer, or no more of it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", content = "text", rename_all = "camelCase")]
pub enum Trouble {
    /// NOAH does not run.
    Away,
    /// The provider was disconnected, or none is connected.
    NoProvider,
    /// The provider's own words.
    Provider(String),
    /// The answer broke off.
    Cut,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Model {
    pub id: String,
    /// NOAH before 0.2.0 sends none.
    #[serde(default)]
    pub name: String,
}

#[derive(Deserialize)]
struct Door {
    url: String,
    token: String,
}

pub struct Noah {
    file: Option<PathBuf>,
    http: reqwest::Client,
}

impl Noah {
    pub fn new(file: Option<PathBuf>) -> Self {
        Self {
            file,
            // The proxy settings are for the internet, not for this PC.
            http: reqwest::Client::builder()
                .no_proxy()
                .connect_timeout(Duration::from_secs(5))
                .read_timeout(SILENCE)
                .build()
                .unwrap_or_default(),
        }
    }

    pub fn here() -> Self {
        let folder = std::env::var_os("LOCALAPPDATA").map(PathBuf::from);
        Self::new(folder.map(|folder| folder.join("app.noah.hub/service.json")))
    }

    fn ask(&self, method: reqwest::Method, path: &str) -> Result<reqwest::RequestBuilder, Trouble> {
        let text = (self.file.as_ref())
            .and_then(|file| std::fs::read(file).ok())
            .ok_or(Trouble::Away)?;
        let door: Door = serde_json::from_slice(&text).map_err(|_| Trouble::Away)?;
        if !door.url.starts_with("http://127.0.0.1:") {
            return Err(Trouble::Away);
        }
        let ask = self.http.request(method, format!("{}{path}", door.url));
        Ok(ask.bearer_auth(door.token))
    }

    /// What can be chatted with, the default first.
    pub async fn models(&self) -> Result<Vec<Model>, Trouble> {
        let ask = self.ask(reqwest::Method::GET, "/models")?;
        let answer = ask.timeout(MODELS_WAIT).send().await;
        let answer = answer.and_then(reqwest::Response::error_for_status);
        let mut answer: Value = match answer {
            Ok(answer) => answer.json().await.map_err(|_| Trouble::Away)?,
            Err(_) => return Err(Trouble::Away),
        };
        let mut models: Vec<Model> =
            serde_json::from_value(answer["data"].take()).map_err(|_| Trouble::Away)?;
        for model in &mut models {
            if model.name.is_empty() {
                model.name.clone_from(&model.id);
            }
        }
        Ok(models)
    }

    /// Starts an answer to `messages`, which are in OpenAI's format.
    pub async fn chat(&self, model: &str, messages: &Value) -> Result<Answer, Trouble> {
        let body = json!({ "model": model, "messages": messages, "stream": true });
        let ask = self.ask(reqwest::Method::POST, "/chat/completions")?;
        let answer = ask.json(&body).send().await.map_err(|_| Trouble::Away)?;
        let status = answer.status().as_u16();
        if !(200..300).contains(&status) {
            let said = answer.bytes().await.unwrap_or_default();
            let said: Value = serde_json::from_slice(&said).unwrap_or_default();
            let noah = said["error"]["type"] == "noah";
            return Err(if status == 404 && noah {
                Trouble::NoProvider
            } else {
                Trouble::Provider(reason(&said).unwrap_or_else(|| format!("HTTP {status}")))
            });
        }
        Ok(Answer {
            answer,
            rest: Vec::new(),
            any: false,
            over: false,
        })
    }
}

/// The words of an error, in one of the shapes providers use.
fn reason(said: &Value) -> Option<String> {
    let error = &said["error"];
    let text = error["message"].as_str().or(error.as_str());
    let text = text.or(said["message"].as_str())?.trim();
    (!text.is_empty()).then(|| text.chars().take(500).collect())
}

/// An answer on its way. NOAH and the provider stop when it is dropped.
pub struct Answer {
    answer: reqwest::Response,
    /// What came after the last whole line.
    rest: Vec<u8>,
    any: bool,
    over: bool,
}

impl Answer {
    /// The next words; none at the end.
    pub async fn next(&mut self) -> Result<Option<String>, Trouble> {
        loop {
            while let Some(end) = self.rest.iter().position(|byte| *byte == b'\n') {
                let line: Vec<u8> = self.rest.drain(..=end).collect();
                if let Some(words) = self.read(&line)? {
                    return Ok(Some(words));
                }
            }
            if self.over {
                return Ok(None);
            }
            match self.answer.chunk().await {
                Ok(Some(bytes)) => self.rest.extend(bytes),
                Ok(None) => {
                    self.over = true;
                    let last = std::mem::take(&mut self.rest);
                    if let Some(words) = self.read(&last)? {
                        return Ok(Some(words));
                    }
                    // Not even an empty answer, so it was no answer.
                    return if self.any {
                        Ok(None)
                    } else {
                        Err(Trouble::Cut)
                    };
                }
                Err(_) => return Err(Trouble::Cut),
            }
        }
    }

    /// One line of the stream. A provider that does not stream sends its whole answer as one.
    fn read(&mut self, line: &[u8]) -> Result<Option<String>, Trouble> {
        let line = String::from_utf8_lossy(line);
        let line = line.trim();
        let data = line.strip_prefix("data:").unwrap_or(line).trim();
        if data == "[DONE]" {
            self.any = true;
            self.over = true;
            return Ok(None);
        }
        let Ok(said) = serde_json::from_str::<Value>(data) else {
            return Ok(None);
        };
        if !said["error"].is_null() {
            return Err(reason(&said).map_or(Trouble::Cut, Trouble::Provider));
        }
        let choice = &said["choices"][0];
        self.any |= choice.is_object();
        let words = choice["delta"]["content"].as_str();
        let words = words.or(choice["message"]["content"].as_str());
        Ok(words.filter(|words| !words.is_empty()).map(Into::into))
    }
}

#[cfg(test)]
pub mod tests {
    use super::*;
    use axum::http::StatusCode;
    use axum::response::IntoResponse;
    use axum::routing::{get, post};
    use axum::{Json, Router};

    /// A NOAH that answers with what the model is named after.
    pub async fn stand_in(folder: &std::path::Path) -> Noah {
        let router = Router::new()
            .route(
                "/v1/models",
                get(|| async {
                    Json(json!({ "data": [{ "id": "a/b", "name": "A b" }, { "id": "old" }] }))
                }),
            )
            .route(
                "/v1/chat/completions",
                post(|Json(body): Json<Value>| async move {
                    let piece = |text: &str| {
                        format!(
                            "data: {}\n\n",
                            json!({ "choices": [{ "delta": { "content": text } }] })
                        )
                    };
                    let refuse = |status: StatusCode, kind: &str| {
                        let error = json!({ "message": "no good", "type": kind });
                        (status, Json(json!({ "error": error }))).into_response()
                    };
                    match body["model"].as_str().unwrap() {
                        "echo" => (piece("ได้")
                            + ": keep-alive\n\n"
                            + &piece(&body["messages"].to_string())
                            + "data: [DONE]\n\n")
                            .into_response(),
                        "whole" => {
                            Json(json!({ "choices": [{ "message": { "content": "All" } }] }))
                                .into_response()
                        }
                        "breaks" => (piece("Half")
                            + "data: {\"error\":{\"message\":\"limit\"}}\n\n")
                            .into_response(),
                        "page" => "<html>".into_response(),
                        "gone" => refuse(StatusCode::NOT_FOUND, "noah"),
                        "slow" => {
                            tokio::time::sleep(Duration::from_secs(60)).await;
                            "".into_response()
                        }
                        _ => refuse(StatusCode::NOT_FOUND, "theirs"),
                    }
                }),
            );
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        tokio::spawn(async move { axum::serve(listener, router).await });
        let file = folder.join("service.json");
        let door = json!({ "url": format!("http://{address}/v1"), "token": "x" });
        std::fs::write(&file, door.to_string()).unwrap();
        Noah::new(Some(file))
    }

    async fn all(noah: &Noah, model: &str) -> (String, Option<Trouble>) {
        let mut text = String::new();
        let mut answer = match noah.chat(model, &json!([])).await {
            Ok(answer) => answer,
            Err(trouble) => return (text, Some(trouble)),
        };
        loop {
            match answer.next().await {
                Ok(Some(words)) => text.push_str(&words),
                Ok(None) => return (text, None),
                Err(trouble) => return (text, Some(trouble)),
            }
        }
    }

    #[tokio::test]
    async fn answers_and_their_troubles_are_told_apart() {
        let dir = tempfile::tempdir().unwrap();
        let noah = stand_in(dir.path()).await;
        let provider = |text: &str| Some(Trouble::Provider(text.into()));
        for (model, text, trouble) in [
            ("echo", "ได้[]", None),
            ("whole", "All", None),
            ("breaks", "Half", provider("limit")),
            ("page", "", Some(Trouble::Cut)),
            ("gone", "", Some(Trouble::NoProvider)),
            ("other", "", provider("no good")),
        ] {
            assert_eq!(all(&noah, model).await, (text.into(), trouble), "{model}");
        }
        let models = noah.models().await.unwrap();
        assert_eq!((&*models[0].name, &*models[1].name), ("A b", "old"));
    }

    #[tokio::test]
    async fn noah_can_be_away() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("service.json");
        let noah = Noah::new(Some(file.clone()));
        assert_eq!(noah.models().await, Err(Trouble::Away));
        for url in ["http://127.0.0.1:9/v1", "http://192.0.2.1/v1"] {
            std::fs::write(&file, json!({ "url": url, "token": "x" }).to_string()).unwrap();
            assert_eq!(all(&noah, "echo").await.1, Some(Trouble::Away), "{url}");
        }
    }
}
