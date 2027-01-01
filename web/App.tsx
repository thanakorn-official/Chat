import { Actions, Ask, Button, Field, Form, IconButton, Moai, Problem as Wrong, useEscape, type SelfUpdate } from "@noah/ui";
import { ChevronLeft, Pencil, Trash2 } from "@noah/ui/signs";
import { chat as statue } from "@noah/ui/statues/chat";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, onSaid, onSelfUpdate, type Chat, type Model, type Problem, type Settings, type Summary, type Trouble } from "./api";
import { Composer } from "./Composer";
import { Conversation } from "./Conversation";
import { problems, troubleText, words, type T } from "./i18n";
import { usable } from "./models";
import { SettingsPage } from "./SettingsPage";
import { begun, hear, type Live } from "./steps";
import { Sidebar } from "./Sidebar";

/** How often NOAH is looked for while it is away. */
const LOOK_EVERY = 3000;
const NEW = "";
/** The beginnings of a question, for who does not know what to write. */
const STARTS = ["start.short", "start.mail", "start.plain"] as const;

/** What is open, and what can be done with it. Where the window has no room for the chats beside it, the way to them. */
function Head({ title, list, chat, t }: { title: string | null; list: () => void; chat?: { rename: (title: string) => void; remove: () => void } | undefined; t: T }) {
  const [doing, setDoing] = useState<"rename" | "remove" | null>(null);
  const [name, setName] = useState(title ?? "");
  useEscape(doing ? () => setDoing(null) : undefined);
  return (
    <header className="head">
      <div className="to-chats"><IconButton kind="quiet" icon={ChevronLeft} name={t("chats")} onClick={list} /></div>
      {doing === "rename" && chat ? (
        <Form onSend={() => { setDoing(null); chat.rename(name); }}>
          <Field label={t("title")} autoFocus needed={t("titleNeeded")} maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />
          <Actions><Button kind="primary" type="submit">{t("save")}</Button><Button onClick={() => setDoing(null)}>{t("cancel")}</Button></Actions>
        </Form>
      ) : title !== null && <h1>{title}</h1>}
      {chat && doing !== "rename" && <>
        <IconButton kind="quiet" icon={Pencil} name={t("rename")} onClick={() => { setName(title ?? ""); setDoing("rename"); }} />
        <IconButton kind="quiet" icon={Trash2} name={t("remove")} aria-expanded={doing === "remove"} onClick={() => setDoing(doing === "remove" ? null : "remove")} />
      </>}
      {doing === "remove" && chat && (
        <Ask danger text={t("removeAsk")} close={{ name: t("dismiss"), run: () => setDoing(null) }}>
          <Button kind="danger" onClick={chat.remove}>{t("remove")}</Button>
        </Ask>
      )}
    </header>
  );
}

export function App() {
  const [about, setAbout] = useState<{ settings: Settings; version: string } | null>(null);
  const [self, setSelf] = useState<SelfUpdate>({ step: "idle" });
  /** Null until NOAH answered, "away" when it did not. */
  const [models, setModels] = useState<Model[] | "away" | null>(null);
  const [chats, setChats] = useState<Summary[]>([]);
  const [search, setSearch] = useState("");
  const [chat, setChat] = useState<Chat | null>(null);
  const [inSettings, setInSettings] = useState(false);
  /** Whether a window that has room for one of them shows the chats, not the open one. */
  const [listing, setListing] = useState(false);
  const searchField = useRef<HTMLInputElement>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<number | null>(null);
  /** The answers on their way, by chat. */
  const [live, setLive] = useState<Record<string, Live>>({});
  /** Whether NOAH lets AIs at any files; null while that is not known. */
  const [filesOpen, setFilesOpen] = useState<boolean | null>(null);
  const [troubles, setTroubles] = useState<Record<string, Trouble>>({});
  const [problem, setProblem] = useState<Problem | null>(null);
  const open = useRef<string | null>(null);
  open.current = chat?.id ?? null;
  const find = useRef(search);
  find.current = search;

  const list = useCallback(() => api.list(find.current).then(setChats), []);
  const look = useCallback(() => api.models().then(setModels, () => setModels("away")), []);
  const without = <V,>(all: Record<string, V>, id: string) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== id));

  useEffect(() => {
    void api.overview().then(setAbout);
    void api.selfUpdate().then(setSelf);
    const stops = [onSelfUpdate(setSelf)];
    // Many words may come between two pictures of the window; they are shown together.
    const waiting = new Map<string, string>();
    let frame = 0;
    const show = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      const come = [...waiting];
      waiting.clear();
      setLive((live) => come.reduce((all, [id, text]) => ({ ...all, [id]: hear(all[id] ?? begun, { step: "words", text }) }), live));
    };
    stops.push(onSaid((said) => {
      if (said.step === "words") {
        waiting.set(said.chat, (waiting.get(said.chat) ?? "") + said.text);
        frame ||= requestAnimationFrame(show);
        return;
      }
      if (said.step === "did" || said.step === "asks") {
        // The words before it come first.
        show();
        setLive((all) => ({ ...all, [said.chat]: hear(all[said.chat] ?? begun, said) }));
        return;
      }
      waiting.delete(said.chat);
      const { chat: id } = said;
      void api.read(id).then((read) => {
        if (read && open.current === id) setChat(read);
        setLive((live) => without(live, id));
        if (said.step === "failed") setTroubles((all) => ({ ...all, [id]: said.trouble }));
        return list();
      });
    }));
    return () => { cancelAnimationFrame(frame); for (const stop of stops) void stop.then((off) => off()); };
  }, [list]);

  const usingFiles = about?.settings.files ?? false;
  useEffect(() => {
    if (!usingFiles) return;
    const ask = () => void api.filesOpen().then(setFilesOpen, () => setFilesOpen(null));
    ask();
    window.addEventListener("focus", ask);
    return () => window.removeEventListener("focus", ask);
  }, [usingFiles]);

  const ready = Array.isArray(models) && models.length > 0;
  useEffect(() => {
    void look();
    // The user may have connected something in NOAH meanwhile.
    window.addEventListener("focus", look);
    const timer = ready ? undefined : setInterval(look, LOOK_EVERY);
    return () => { window.removeEventListener("focus", look); clearInterval(timer); };
  }, [look, ready]);
  useEffect(() => { const timer = setTimeout(list, search ? 150 : 0); return () => clearTimeout(timer); }, [list, search]);

  const create = useCallback(() => { setChat(null); setEditing(null); setInSettings(false); setListing(false); setProblem(null); }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.altKey || event.shiftKey) return;
      const key = event.key.toLowerCase();
      if (key === "n") { event.preventDefault(); create(); }
      if (key === "k") { event.preventDefault(); setListing(true); requestAnimationFrame(() => searchField.current?.select()); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [create]);
  const language = about?.settings.language;
  useEffect(() => { if (language) document.documentElement.lang = language; }, [language]);

  // The same function until the language changes: what is drawn already is then left alone.
  const t = useMemo(() => words(language ?? "th"), [language]);

  if (!about) return null;
  const { settings, version } = about;
  const known = Array.isArray(models) ? models : [];
  const model = usable(known, settings.model);
  const files = settings.files && known.find((one) => one.id === model)?.tools === true;
  const fail = (error: Problem) => setProblem(error);
  const save = (part: Partial<Settings>) => {
    const next = { ...settings, ...part };
    void api.saveSettings(next).then(() => { setAbout({ settings: next, version }); setProblem(null); }, fail);
  };
  const pick = (id: string) => void api.read(id).then((read) => { create(); if (read) setChat(read); else void list(); });
  const key = chat?.id ?? NEW;
  const draft = drafts[key] ?? "";
  const setDraft = (text: string) => setDrafts((all) => ({ ...all, [key]: text }));
  /** A question half written, for the user to finish. */
  const begin = (text: string) => { setDraft(text); document.querySelector<HTMLTextAreaElement>(".composer textarea")?.focus(); };
  const started = (next: Chat) => {
    setProblem(null);
    setEditing(null);
    setTroubles((all) => without(all, next.id));
    setLive((all) => ({ ...all, [next.id]: all[next.id] ?? begun }));
    setChat(next);
    void list();
  };
  const send = () => {
    if (!model) return;
    void api.say(chat?.id ?? null, draft.trim(), editing, model, files).then((next) => { setDraft(""); started(next); }, fail);
  };
  const again = () => { if (chat && model) void api.again(chat.id, model, files).then(started, fail); };
  const remove = () => { if (chat) void api.remove(chat.id).then(() => { create(); return list(); }, fail); };
  const trouble = chat && troubles[chat.id];

  const wrong = problem && <Wrong close={{ name: t("dismiss"), run: () => setProblem(null) }}>{problems[settings.language][problem]}</Wrong>;
  const waits = models === null || ready;

  return (
    <div className="app" data-listing={listing ? "" : undefined}>
      <Sidebar
        chats={chats} open={chat?.id ?? null} busy={new Set(Object.keys(live))} search={search} setSearch={setSearch} field={searchField}
        pick={pick} create={create} settings={() => { setInSettings(true); setListing(false); }} inSettings={inSettings} self={self} t={t}
      />
      <main className="ui-main">
        {inSettings ? <>{wrong}<SettingsPage settings={settings} version={version} self={self} save={save} close={() => setInSettings(false)} t={t} /></> : (
          <div className="room" data-new={chat ? undefined : ""}>
            <Head key={`head ${key}`} title={chat?.title ?? null} list={() => setListing(true)} t={t}
              chat={chat ? { remove, rename: (title) => void api.rename(chat.id, title).then((next) => { setChat(next); return list(); }, fail) } : undefined} />
            {chat
              ? <Conversation chat={chat} language={settings.language} decide={(number, reply) => void api.decide(chat.id, number, reply)} live={live[chat.id]} problem={trouble ? troubleText(trouble, settings.language) : null} models={known} again={again} edit={(at) => { setEditing(at); setDraft(chat.messages[at]?.content ?? ""); }} t={t} />
              : (
                <div className="start">
                  <div>
                    <h1>{t(waits ? "ask" : models === "away" ? "away" : "noModel")}</h1>
                    <p>{t(waits ? "askHint" : models === "away" ? "awayHint" : "noModelHint")}</p>
                    {!waits && <Button kind="primary" onClick={() => void api.openNoah().catch(fail)}>{t("openNoah")}</Button>}
                  </div>
                  <Moai of={statue} unit="clamp(40px, 11vw, 62px)" state={waits ? "whole" : "ghost"} />
                </div>
              )}
            <div className="write">
              {wrong}
              <Composer
                key={`write ${key}`} draft={draft} setDraft={setDraft} models={known} model={model} pick={(id) => save({ model: id })}
                files={settings.files} useFiles={(files) => save({ files })} filesOpen={filesOpen} openNoah={() => void api.openNoah().catch(fail)}
                busy={chat !== null && live[chat.id] !== undefined} editing={editing !== null} cancelEdit={() => { setEditing(null); setDraft(""); }}
                send={send} stop={() => { if (chat) void api.stop(chat.id); }} t={t}
              />
            </div>
            {!chat && ready && <ul className="starts" data-over={draft === "" ? undefined : ""}>{STARTS.map((key) => <li key={key}><Button onClick={() => begin(`${t(key)} `)}>{t(key)}</Button></li>)}</ul>}
          </div>
        )}
      </main>
    </div>
  );
}
