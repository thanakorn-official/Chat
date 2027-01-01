import { Ask, Button } from "@noah/ui";
import { Check, X } from "@noah/ui/signs";
import type { Did, Language } from "./api";
import type { T } from "./i18n";
import { preview, stepText, toolText, type Live } from "./steps";

export function Steps({ steps, language }: { steps: Did[]; language: Language }) {
  return (
    <ul className="steps">
      {steps.map((did, at) => {
        const Icon = did.result === "done" ? Check : X;
        return <li key={at} title={[did.pc, did.path, did.to].filter(Boolean).join(" ")} data-refused={did.result === "done" ? undefined : ""}><Icon size={14} aria-hidden="true" />{stepText(language, did)}</li>;
      })}
    </ul>
  );
}

/** Asks before anything is changed, with all that is going to happen in sight. */
export function Asking({ asks, language, decide, t }: { asks: NonNullable<Live["asks"]>; language: Language; decide: (reply: "once" | "all" | "no") => void; t: T }) {
  const { pc, path, to, old, text } = preview(asks.tool, asks.args);
  return (
    <div className="asking">
      <Ask title={`${toolText(language, asks.tool)} ${path}`} text={[pc && t("onPc", { pc }), to && t("goesTo", { to })].filter(Boolean).join(" ") || t("onThisPc")} close={{ name: t("refuse"), run: () => decide("no") }}>
        {old !== null && <pre data-old="" aria-label={t("oldText")}>{old}</pre>}
        {text !== null && <pre aria-label={asks.tool === "run_command" ? t("command") : t("newText")}>{text || t("nothing")}</pre>}
        {asks.tool === "run_command" && <p className="far">{t("commandHint")}</p>}
        <Button kind="primary" onClick={() => decide("once")}>{t("allow")}</Button>
        {!asks.eachTime && <Button onClick={() => decide("all")}>{t("allowAll")}</Button>}
      </Ask>
    </div>
  );
}
