import { Button, IconButton, Problem } from "@noah/ui";
import { Pencil, RotateCw } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import type { Chat, Model } from "./api";
import { CopyButton } from "./CopyButton";
import type { T } from "./i18n";
import { Markdown } from "./Markdown";

/** This near the end, the view follows an answer as it grows. */
const NEAR = 80;

export function Conversation({ chat, live, problem, models, again, edit, t }: {
  chat: Chat;
  /** The answer so far, while one is on its way. */
  live: string | undefined;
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
  return (
    <div className="conversation" ref={view} onScroll={({ currentTarget: at }) => { follow.current = at.scrollHeight - at.scrollTop - at.clientHeight < NEAR; }}>
      <ol>
        {messages.map((message, at) => message.role === "user"
          ? (
            <li key={at} className="mine">
              <p>{message.content}</p>
              <div className="tools">
                <CopyButton t={t} text={() => message.content} />
                {!busy && <IconButton kind="quiet" icon={Pencil} name={t("edit")} onClick={() => edit(at)} />}
              </div>
            </li>
          ) : (
            <li key={at}>
              <Markdown text={message.content} t={t} />
              <div className="tools">
                <CopyButton t={t} text={() => message.content} />
                {!busy && at === messages.length - 1 && <IconButton kind="quiet" icon={RotateCw} name={t("again")} onClick={again} />}
                <small>{message.model && name(message.model)}{message.cut && <b>{t("cut")}</b>}</small>
              </div>
            </li>
          ))}
        {busy && (
          <li aria-busy="true">
            {live ? <Markdown text={live} t={t} /> : <p className="thinking" role="status"><i /><i /><i /><span>{t("thinking")}</span></p>}
          </li>
        )}
      </ol>
      {problem && <Problem>{problem}</Problem>}
      {!busy && messages.at(-1)?.role === "user" && <Button icon={RotateCw} onClick={again}>{t("again")}</Button>}
    </div>
  );
}
