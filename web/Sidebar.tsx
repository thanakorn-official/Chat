/** The chats, on the ground beside the open one. */
import { Button, Moai, SearchField, type SelfUpdate } from "@noah/ui";
import { Plus, Settings2 } from "@noah/ui/signs";
import { chat as statue } from "@noah/ui/statues/chat";
import type { RefObject } from "react";
import { api, type Summary } from "./api";
import { byAge } from "./chats";
import type { T } from "./i18n";

export function Sidebar({ chats, open, busy, search, setSearch, field, pick, create, settings, inSettings, self, t }: {
  chats: Summary[]; open: string | null; busy: ReadonlySet<string>; search: string; setSearch: (text: string) => void; field: RefObject<HTMLInputElement | null>;
  pick: (id: string) => void; create: () => void; settings: () => void; inSettings: boolean; self: SelfUpdate; t: T;
}) {
  return (
    <nav aria-label={t("chats")}>
      <header className="ui-brand"><Moai of={statue} size={38} /><span>Chat</span></header>
      <div className="top"><Button icon={Plus} title={t("newKey")} onClick={create}>{t("new")}</Button><SearchField ref={field} label={t("search")} value={search} onChange={setSearch} /></div>
      <div className="chats">
        {byAge(chats, Date.now()).map(({ age, chats }) => (
          <section key={age} aria-label={t(age)}>
            <h2>{t(age)}</h2>
            <ul>
              {chats.map((chat) => (
                <li key={chat.id}>
                  <button type="button" aria-current={chat.id === open && !inSettings ? "page" : undefined} title={chat.title} onClick={() => pick(chat.id)}>
                    <span>{chat.title}</span>{busy.has(chat.id) && <i className="ui-stone" role="img" aria-label={t("thinking")} />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {chats.length === 0 && <p>{t(search.trim() ? "none" : "empty")}</p>}
      </div>
      <footer>
        {(self.step === "available" || self.step === "ready") && <Button kind="soft" onClick={() => void api.installUpdate()}>{t("update", { version: self.version })}</Button>}
        <Button kind="quiet" icon={Settings2} aria-current={inSettings ? "page" : undefined} onClick={settings}>{t("settings")}</Button>
      </footer>
    </nav>
  );
}
