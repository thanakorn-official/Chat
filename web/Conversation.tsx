import { Bubble, Button, CopyButton, IconButton, Latest, Logo, Problem, Thinking, useFollow } from "@noah/ui";
import { Markdown } from "@noah/ui/markdown";
import { ArrowDown, Check, Copy, Pencil, RotateCw } from "@noah/ui/signs";
import { useMemo } from "react";
import { api, type Chat, type Language, type Message, type Model } from "./api";
import type { T } from "./i18n";
import { providerOf } from "./models";
import { Asking, Steps } from "./Doing";
import type { Live } from "./steps";

const openLink = (href: string) => void api.openLink(href).catch(() => undefined);

export function Conversation({ chat, live, language, decide, problem, models, again, edit, t }: {
  chat: Chat;
  /** The answer so far, while one is on its way. */
  live: Live | undefined;
  language: Language; decide: (number: number, reply: "once" | "all" | "no") => void;
  problem: string | null; models: Model[]; again: () => void; edit: (at: number) => void; t: T;
}) {
  const { messages } = chat;
  const asked = messages.findLastIndex((message) => message.role === "user");
  const { talk, far, toEnd } = useFollow<HTMLDivElement>(`${chat.id} ${asked}`, [chat, live, problem]);
  const name = (id: string) => models.find((model) => model.id === id)?.name ?? id;
  const busy = live !== undefined;
  // In one list, so that an answer that is done stays where it grew and is not drawn again.
  const turns: Message[] = busy ? [...messages, { role: "assistant", content: live.text, steps: live.steps }] : messages;
  const code = useMemo(() => ({ name: t("copy"), done: t("copied"), icon: Copy, doneIcon: Check }), [t]);
  const copy = (text: string) => <CopyButton bare small kind="quiet" icon={Copy} doneIcon={Check} text={text} name={t("copy")} done={t("copied")} />;
  return (
    <div className="conversation" ref={talk}>
      <ol>
        {turns.map((message, at) => message.role === "user"
          ? (
            <li key={at} className="mine">
              <Bubble>{message.content}</Bubble>
              <div className="tools">
                {copy(message.content)}
                {!busy && <IconButton small kind="quiet" icon={Pencil} name={t("edit")} onClick={() => edit(at)} />}
              </div>
            </li>
          ) : (
            <li key={at} aria-busy={at === messages.length}>
              {message.steps && message.steps.length > 0 && <Steps steps={message.steps} language={language} />}
              {message.content && <Markdown text={message.content} copy={code} onLink={openLink} />}
              {at === messages.length && live?.asks && <Asking key={live.asks.number} asks={live.asks} language={language} decide={(reply) => decide(live.asks?.number ?? -1, reply)} t={t} />}
              {at === messages.length && live?.waiting && <Thinking role="status">{t("thinking")}</Thinking>}
              {at < messages.length && <div className="tools">
                {copy(message.content)}
                {!busy && at === messages.length - 1 && <IconButton small kind="quiet" icon={RotateCw} name={t("again")} onClick={again} />}
                <small>{message.model && <><Logo of={providerOf(message.model)} name={name(message.model)} size={14} />{name(message.model)}</>}{message.cut && <b>{t("cut")}</b>}</small>
              </div>}
            </li>
          ))}
      </ol>
      {problem && <Problem>{problem}</Problem>}
      {!busy && messages.at(-1)?.role === "user" && <Button icon={RotateCw} onClick={again}>{t("again")}</Button>}
      {far && <Latest icon={ArrowDown} name={t("latest")} run={toEnd} />}
    </div>
  );
}
