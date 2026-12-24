import { IconButton } from "@noah/ui";
import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import type { T } from "./i18n";

export function CopyButton({ text, t }: { text: () => string; t: T }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  return <IconButton kind="quiet" icon={copied ? Check : Copy} name={t(copied ? "copied" : "copy")} onClick={() => void navigator.clipboard.writeText(text()).then(() => setCopied(true))} />;
}
