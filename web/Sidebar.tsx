import { Button, Moai } from "@noah/ui";
import { Plus, Settings as Gear } from "lucide-react";
import type { Summary } from "./api";
import type { T } from "./i18n";

export function Sidebar({ chats, open, busy, search, setSearch, pick, create, settings, inSettings, t }: {
  chats: Summary[]; open: string | null; busy: ReadonlySet<string>; search: string; setSearch: (text: string) => void;
  pick: (id: string) => void; create: () => void; settings: () => void; inSettings: boolean; t: T;
}) {
  return (
    <nav>
      <header><Moai of="chat" size={34} />Chat</header>
      <Button icon={Plus} onClick={create}>{t("new")}</Button>
      <input type="search" value={search} placeholder={t("search")} aria-label={t("search")} onChange={(event) => setSearch(event.target.value)} />
      <ul>
        {chats.map((chat) => (
          <li key={chat.id}>
            <button type="button" aria-current={chat.id === open && !inSettings ? "page" : undefined} title={chat.title} onClick={() => pick(chat.id)}>
              <span>{chat.title}</span>{busy.has(chat.id) && <i role="img" aria-label={t("thinking")} />}
            </button>
          </li>
        ))}
        {chats.length === 0 && <li className="none">{t(search.trim() ? "none" : "empty")}</li>}
      </ul>
      <Button kind="quiet" icon={Gear} aria-pressed={inSettings} onClick={settings}>{t("settings")}</Button>
    </nav>
  );
}
