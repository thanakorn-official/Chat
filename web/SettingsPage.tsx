import { Section, Settings, TextArea, type SelfUpdate } from "@noah/ui";
import { chat } from "@noah/ui/statues/chat";
import { useEffect, useRef, useState } from "react";
import { api, type Settings as Set } from "./api";
import type { T } from "./i18n";
import licence from "../LICENSE?raw";

const parts = () => import("../THIRD_PARTY_NOTICES.txt?raw").then((file) => file.default);

/** What the AI is told before every chat. It is kept when the field is left, also by closing the page. */
function Instructions({ kept, keep, t }: { kept: string; keep: (text: string) => void; t: T }) {
  const [text, setText] = useState(kept);
  const last = useRef({ text, kept, keep });
  last.current = { text, kept, keep };
  const done = () => { const { text, kept, keep } = last.current; if (text !== kept) keep(text); };
  useEffect(() => done, []);
  return <TextArea label={t("instructions")} hint={t("instructionsHint")} rows={5} value={text} onChange={(event) => setText(event.target.value)} onBlur={done} />;
}

export function SettingsPage({ settings, version, self, save, close, t }: {
  settings: Set; version: string; self: SelfUpdate; save: (part: Partial<Set>) => void; close: () => void; t: T;
}) {
  return (
    <Settings of={chat} name="Chat" version={version} language={settings.language} onLanguage={(language) => save({ language })}
      update={self} auto={settings.autoUpdate} onAuto={(autoUpdate) => save({ autoUpdate })} onCheck={() => void api.checkUpdate()} onInstall={() => void api.installUpdate()}
      licence={licence} parts={parts} note={t("privacy")} onClose={close}>
      <Section title={t("answers")}><Instructions kept={settings.instructions} keep={(instructions) => save({ instructions })} t={t} /></Section>
    </Settings>
  );
}
