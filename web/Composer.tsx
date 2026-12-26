/** Where the user writes, and chooses who answers. */
import { Button, IconButton, Logo } from "@noah/ui";
import { ArrowUp, FolderOpen, Square, X } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import type { Model } from "./api";
import type { T } from "./i18n";
import { grouped, providerOf } from "./models";

export function Composer({ draft, setDraft, models, model, pick, busy, editing, cancelEdit, files, useFiles, filesOpen, openNoah, send, stop, t }: {
  draft: string; setDraft: (text: string) => void;
  models: Model[]; model: string | null; pick: (id: string) => void;
  files: boolean; useFiles: (on: boolean) => void; filesOpen: boolean | null; openNoah: () => void;
  busy: boolean; editing: boolean; cancelEdit: () => void; send: () => void; stop: () => void; t: T;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  // As tall as its text; the style sheet sets the limit.
  useLayoutEffect(() => {
    if (!field.current) return;
    field.current.style.height = "auto";
    field.current.style.height = `${field.current.scrollHeight}px`;
  }, [draft]);
  useLayoutEffect(() => { if (editing) field.current?.focus(); }, [editing]);
  const chosen = models.find((one) => one.id === model);
  const provider = grouped(models, (name) => name).find((group) => group.models.some((one) => one.id === model))?.name ?? "";
  const note = !chosen ? null : chosen.tools === undefined ? "filesOld" : !chosen.tools ? "filesCli" : filesOpen === false ? "filesShut" : "filesOn";
  const ready = !busy && model !== null && draft.trim() !== "";
  return (
    <form className="composer" onSubmit={(event) => { event.preventDefault(); if (ready) send(); }}>
      {editing && <p className="editing"><span>{t("editing")}</span><IconButton kind="quiet" icon={X} name={t("cancel")} onClick={cancelEdit} /></p>}
      <textarea
        ref={field} autoFocus rows={1} value={draft} placeholder={t("write")} aria-label={t("write")} title={t("writeHint")}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && editing) cancelEdit();
          // While an input method composes a word, Enter belongs to it.
          if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
          event.preventDefault();
          if (ready) send();
        }}
      />
      {files && note && <p className="files-note"><span>{t(note, { name: provider })}</span>{note === "filesShut" && <Button onClick={openNoah}>{t("openNoah")}</Button>}</p>}
      <div className="row">
        {/* Where the window can draw its own list, the logos are in it too; elsewhere only the chosen one shows. */}
        <label className="model" hidden={models.length === 0}>
        {model && <Logo of={providerOf(model)} name={chosen?.name} size={18} />}
        <select aria-label={t("model")} value={model ?? ""} onChange={(event) => pick(event.target.value)}>
          {grouped(models, (name) => t("own", { name })).map((group) => group.models.length === 1
            ? group.models.map((one) => <option key={one.id} value={one.id}><Logo of={group.provider} name={group.name} size={16} />{group.name}</option>)
            : <optgroup key={group.name} label={group.name}>{group.models.map((one) => <option key={one.id} value={one.id}><Logo of={group.provider} name={group.name} size={16} />{one.name}</option>)}</optgroup>)}
        </select>
        </label>
        {chosen && <Button kind="quiet" className="files" icon={FolderOpen} aria-pressed={files} onClick={() => useFiles(!files)}>{t("files")}</Button>}
        {busy
          ? <Button icon={Square} onClick={stop}>{t("stop")}</Button>
          : <Button kind="primary" icon={ArrowUp} type="submit" disabled={!ready}>{t("send")}</Button>}
      </div>
    </form>
  );
}
