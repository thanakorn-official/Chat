import { About, Button, Choice, Hint, IconButton, Switch } from "@noah/ui";
import { X } from "lucide-react";
import { useId, useState } from "react";
import { api, type SelfUpdate, type Settings } from "./api";
import type { T } from "./i18n";
import licence from "../LICENSE?raw";

const parts = () => import("../THIRD_PARTY_NOTICES.txt?raw").then((file) => file.default);

function selfText(self: SelfUpdate, t: T): string {
  if (self.step === "failed") return t(`self.${self.reason}`);
  if (self.step === "downloading") return t("self.downloading", { percent: self.percent });
  if (self.step === "available" || self.step === "ready") return "";
  return t(`self.${self.step}`);
}

export function SettingsPage({ settings, version, self, save, close, t }: {
  settings: Settings; version: string; self: SelfUpdate; save: (part: Partial<Settings>) => void; close: () => void; t: T;
}) {
  const id = useId();
  const [instructions, setInstructions] = useState(settings.instructions);
  return (
    <section className="settings">
      <div className="row"><h1>{t("settings")}</h1><IconButton kind="quiet" icon={X} name={t("back")} onClick={close} /></div>
      <div className="ui-field">
        <label htmlFor={id}>{t("instructions")}</label>
        <textarea id={id} rows={5} value={instructions} aria-describedby={`${id}-hint`} onChange={(event) => setInstructions(event.target.value)} onBlur={() => { if (instructions !== settings.instructions) save({ instructions }); }} />
        <Hint id={`${id}-hint`}>{t("instructionsHint")}</Hint>
      </div>
      <Choice label={t("language")} value={settings.language} options={[["th", "ไทย"], ["en", "English"]]} onPick={(language) => save({ language })} />
      <Switch label={t("autoUpdate")} on={settings.autoUpdate} onChange={(autoUpdate) => save({ autoUpdate })} />
      <div className="row">
        <span className="version" role="status">{t("version", { version })} {selfText(self, t)}</span>
        {self.step === "available" || self.step === "ready"
          ? <Button kind="primary" onClick={() => void api.installUpdate()}>{t("update", { version: self.version })}</Button>
          : <Button disabled={self.step === "checking" || self.step === "downloading"} onClick={() => void api.checkUpdate()}>{t("check")}</Button>}
      </div>
      <Hint>{t("privacy")}</Hint>
      <About of="chat" name="Chat" language={settings.language} licence={licence} parts={parts} />
    </section>
  );
}
