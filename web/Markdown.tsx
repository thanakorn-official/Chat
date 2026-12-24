/** An answer's Markdown. Raw HTML in it stays text, links open in the browser, and pictures are links, as
    loading one would tell its server that the answer was read. */
import { memo, useRef, type ComponentProps, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "./api";
import { CopyButton } from "./CopyButton";
import type { T } from "./i18n";

function Link({ href, children }: { href?: string | undefined; children?: ReactNode }) {
  return <a href={href} title={href} onClick={(event) => { event.preventDefault(); if (href) void api.openLink(href).catch(() => undefined); }}>{children}</a>;
}

function Code({ t, children }: { t: T; children?: ReactNode }) {
  const pre = useRef<HTMLPreElement>(null);
  return <div className="code"><pre ref={pre}>{children}</pre><CopyButton t={t} text={() => pre.current?.textContent ?? ""} /></div>;
}

export const Markdown = memo(function Markdown({ text, t }: { text: string; t: T }) {
  return (
    <div className="prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => <Link href={href}>{children}</Link>,
          img: ({ src, alt }: ComponentProps<"img">) => <Link href={typeof src === "string" ? src : undefined}>{alt || src}</Link>,
          pre: ({ children }) => <Code t={t}>{children}</Code>,
          table: ({ children }) => <div className="wide"><table>{children}</table></div>,
        }}
      >{text}</ReactMarkdown>
    </div>
  );
});
