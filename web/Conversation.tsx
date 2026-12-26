import { Button, IconButton, Logo, Problem } from "@noah/ui";
import { Pencil, RotateCw } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import type { Chat, Language, Message, Model } from "./api";
import { CopyButton } from "./CopyButton";
import type { T } from "./i18n";
import { Markdown } from "./Markdown";
import { providerOf } from "./models";
import { Asking, Steps } from "./Doing";
import type { Live } from "./steps";

/** This near the end, the view follows an answer as it grows. */
const NEAR = 80;

export function Conversation({ chat, live, language, decide, problem, models, again, edit, t }: {
  chat: Chat;
  /** The answer so far, while one is on its way. */
  live: Live | undefined;
  language: Language; decide: (number: number, reply: "once" | "all" | "no") => void;
  problem: string | null; models: Model[]; again: () => void; edit: (at: number) => void; t: T;
}) {
  const view = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const { messages } = chat;
  const asked = messages.findLastIndex((message) => message.role === "user");
  useLayoutEffect(() => { follow.current = true; }, [chat.id, asked]);
  useLayoutEffect(() => { if (follow.current && view.current) view.current.scrollTop = view.current.scrollHeight; }, [chat, live, problem]);
  const name = (id: string) => models.find((model) => model.id === id)?.name ?? id;
  const busy = live !== undefined;
  // In one list, so that an answer that is done stays where it grew and is not drawn again.
  const turns: Message[] = busy ? [...messages, { role: "assistant", content: live.text, steps: live.steps }] : messages;
  return (
    <div className="conversation" ref={view} onScroll={({ currentTarget: at }) => { follow.current = at.scrollHeight - at.scrollTop - at.clientHeight < NEAR; }}>
      <ol>
        {turns.map((message, at) => message.role === "user"
          ? (
            <li key={at} className="mine">
              <p>{message.content}</p>
              <div className="tools">
                <CopyButton t={t} text={() => message.content} />
                {!busy && <IconButton kind="quiet" icon={Pencil} name={t("edit")} onClick={() => edit(at)} />}
              </div>
            </li>
          ) : (
            <li key={at} aria-busy={at === messages.length}>
              {message.steps && message.steps.length > 0 && <Steps steps={message.steps} language={language} />}
              {message.content && <Markdown text={message.content} t={t} />}
              {at === messages.length && live?.asks && <Asking key={live.asks.number} asks={live.asks} language={language} decide={(reply) => decide(live.asks?.number ?? -1, reply)} t={t} />}
              {at === messages.length && live?.waiting && <p className="thinking" role="status"><i /><i /><i /><span>{t("thinking")}</span></p>}
              {at < messages.length && <div className="tools">
                <CopyButton t={t} text={() => message.content} />
                {!busy && at === messages.length - 1 && <IconButton kind="quiet" icon={RotateCw} name={t("again")} onClick={again} />}
                <small>{message.model && <><Logo of={providerOf(message.model)} name={name(message.model)} size={14} />{name(message.model)}</>}{message.cut && <b>{t("cut")}</b>}</small>
              </div>}
            </li>
          ))}
      </ol>
      {problem && <Problem>{problem}</Problem>}
      {!busy && messages.at(-1)?.role === "user" && <Button icon={RotateCw} onClick={again}>{t("again")}</Button>}
    </div>
  );
}
