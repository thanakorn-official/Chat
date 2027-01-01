/** Where the user writes, and chooses who answers. */
import { Button, IconButton, Logo } from "@noah/ui";
import { ArrowUp, ChevronDown, FolderOpen, Square, X } from "@noah/ui/signs";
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
  const groups = grouped(models, (name) => t("own", { name }));
  const group = groups.find((one) => one.models.some(({ id }) => id === model));
  const provider = group?.name ?? "";
  const shown = group && group.models.length > 1 ? group.models.find(({ id }) => id === model)?.name : provider;
  const note = !chosen ? null : chosen.tools === undefined ? "filesOld" : !chosen.tools ? "filesCli" : filesOpen === false ? "filesShut" : "filesOn";
  const ready = !busy && model !== null && draft.trim() !== "";
  return (
    <form className="composer" onSubmit={(event) => { event.preventDefault(); if (ready) send(); }}>
      {editing && <p className="editing"><span>{t("editing")}</span><IconButton small kind="quiet" icon={X} name={t("cancel")} onClick={cancelEdit} /></p>}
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
      {files && note && <p className="files-note"><span>{t(note, { name: provider })}</span>{note === "filesShut" && <Button small onClick={openNoah}>{t("openNoah")}</Button>}</p>}
      <div className="tools">
        {/* Where the window can draw its own list, the logos are in it too; elsewhere only the chosen one shows. */}
        <div className="model" hidden={models.length === 0}>
          {model && <Logo of={providerOf(model)} name={chosen?.name} size={18} />}
          <span aria-hidden="true">{shown}</span>
          <ChevronDown size={16} aria-hidden="true" />
          <select aria-label={t("model")} title={shown} value={model ?? ""} onChange={(event) => pick(event.target.value)}>
            {groups.map((one) => one.models.length === 1
              ? one.models.map(({ id }) => <option key={id} value={id}><Logo of={one.provider} name={one.name} size={16} />{one.name}</option>)
              : <optgroup key={one.name} label={one.name}>{one.models.map(({ id, name }) => <option key={id} value={id}><Logo of={one.provider} name={one.name} size={16} />{name}</option>)}</optgroup>)}
          </select>
        </div>
        {chosen && <Button kind="quiet" icon={FolderOpen} aria-pressed={files} onClick={() => useFiles(!files)}>{t("files")}</Button>}
        <span />
        {busy
          ? <Button short icon={Square} onClick={stop}>{t("stop")}</Button>
          : <Button short kind="primary" icon={ArrowUp} type="submit" disabled={!ready}>{t("send")}</Button>}
      </div>
    </form>
  );
}
