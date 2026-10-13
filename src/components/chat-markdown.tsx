import { Fragment, type ReactNode } from "react";

// Minimal, safe markdown renderer for the visitor chat (no HTML injection).
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|(\d+(?:[.,]\d+)?\s?€(?:\s?\/\s?(?:mois|an))?))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${i++}`;
    if (m[2]) out.push(<strong key={k} className="font-semibold text-slate-950">{m[2]}</strong>);
    else if (m[3] && m[4]) {
      const href = m[4];
      const safe = (/^\/(?!\/)[a-zA-Z0-9/_?&=#.%-]*$/.test(href) || /^#[a-zA-Z0-9_-]+$/.test(href) || /^https:\/\/(?:www\.)?alloclient\.fr(?:[\/?#]|$)/i.test(href)) ? href : "#";
      out.push(
        <a key={k} href={safe} className="mx-0.5 inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[12px] font-semibold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100">
          {m[3]} →
        </a>,
      );
    } else if (m[5]) out.push(<span key={k} className="rounded-md bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-800 ring-1 ring-amber-200">{m[5]}</span>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function ChatMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const l = list;
    blocks.push(
      <ul key={`l${blocks.length}`} className="my-1 space-y-1.5 rounded-xl border border-emerald-100 bg-emerald-50/50 p-2.5">
        {l.items.map((item, idx) => (
          <li key={idx} className="flex gap-2">
            <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-emerald-600 text-[9px] font-bold text-white">
              {l.ordered ? idx + 1 : "✓"}
            </span>
            <span>{inline(item, `li${blocks.length}-${idx}`)}</span>
          </li>
        ))}
      </ul>,
    );
    list = null;
  };
  lines.forEach((raw, idx) => {
    const line = raw.trim();
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    const num = /^\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || num) {
      const ordered = Boolean(num);
      if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] }; }
      list.items.push((bullet?.[1] ?? num?.[1])!);
      return;
    }
    flush();
    if (!line) return;
    const heading = /^#{1,4}\s+(.*)$/.exec(line);
    if (heading) {
      blocks.push(<p key={idx} className="mt-1 text-[12px] font-bold uppercase tracking-wide text-emerald-700">{inline(heading[1]!, `h${idx}`)}</p>);
      return;
    }
    if (line.startsWith(">")) {
      blocks.push(<p key={idx} className="rounded-lg border-l-4 border-sky-400 bg-sky-50 px-3 py-2 text-slate-700">{inline(line.slice(1).trim(), `q${idx}`)}</p>);
      return;
    }
    blocks.push(<p key={idx}>{inline(line, `p${idx}`)}</p>);
  });
  flush();
  return <div className="space-y-2">{blocks.map((b, i) => <Fragment key={i}>{b}</Fragment>)}</div>;
}
