import { Fragment, type ReactNode } from "react";

// Compact, safe Markdown renderer for the public chat.
// Parse text into React nodes only: never inject HTML from the AI.
const SITE_URL = "https://alloclient.fr";

function safeHref(raw: string): string | null {
  const href = raw.trim();
  // Older Lovable preview links must take visitors to the public domain.
  const preview = /^https:\/\/[a-z0-9-]+\.(?:lovableproject\.com|lovable\.app)(\/blog\/[a-z0-9-]+\/?)(?:[?#][a-z0-9=&_%-]+)?$/i.exec(href);
  if (preview) return SITE_URL + preview[1];
  if (/^\/(?!\/)[a-z0-9/_?&=#.%-]*$/i.test(href)) return SITE_URL + href;
  if (/^#[a-z0-9_-]+$/i.test(href)) return SITE_URL + "/" + href;
  if (/^https:\/\/(?:www\.)?alloclient\.fr(?:[/?#]|$)/i.test(href)) return href;
  return null;
}

function inline(content: string, key: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const re = /(\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|`([^`]+)`|(\d+(?:[.,]\d+)?\s?€(?:\s?\/\s?(?:mois|an))?))/g;
  let cursor = 0;
  let index = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(content))) {
    if (match.index > cursor) nodes.push(content.slice(cursor, match.index));
    const id = key + "-" + index++;
    if (match[2]) {
      nodes.push(<strong key={id} className="font-semibold text-slate-900">{match[2]}</strong>);
    } else if (match[3] && match[4]) {
      const href = safeHref(match[4]);
      nodes.push(href
        ? <a key={id} href={href} className="font-semibold text-emerald-700 underline decoration-emerald-300 underline-offset-2 hover:text-emerald-900">{match[3]} ↗</a>
        : <span key={id}>{match[3]}</span>);
    } else if (match[5]) {
      nodes.push(<code key={id} className="rounded bg-slate-100 px-1 py-0.5 text-[12px]">{match[5]}</code>);
    } else if (match[6]) {
      nodes.push(<span key={id} className="rounded-md bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-900 ring-1 ring-amber-100">{match[6]}</span>);
    }
    cursor = match.index + match[0].length;
  }
  if (cursor < content.length) nodes.push(content.slice(cursor));
  return nodes;
}

function cellsOf(line: string): string[] {
  const clean = line.trim().replace(/\\\|/g, "|").replace(/^\|/, "").replace(/\|$/, "");
  return clean.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string, columns: number): boolean {
  const cells = cellsOf(line);
  return columns >= 2 && cells.length === columns && cells.every((cell) => /^:?-{3,}:?$/.test(cell.replace(/\s+/g, "")));
}

function renderTable(header: string[], rows: string[][], key: string): ReactNode {
  const isComparison = header.length >= 3 && header.length <= 6 &&
    /^(crit[eè]re|caract[eé]ristique|comparaison|criteria|feature)/i.test(header[0]?.replace(/\*\*/g, "") ?? "");
  if (isComparison) {
    // A four-column comparison table is illegible inside a 405px chat bubble.
    // Transform it into readable plan cards with all criteria preserved.
    return (
      <div key={key} className="space-y-2" aria-label="Comparatif des forfaits">
        {header.slice(1).map((plan, col) => (
          <section key={col} className="overflow-hidden rounded-xl border border-emerald-100 bg-white shadow-sm">
            <div className="bg-slate-900 px-3 py-2 text-[12px] font-semibold text-white">
              {plan.replace(/\*\*/g, "")}
            </div>
            <dl className="divide-y divide-slate-100">
              {rows.map((values, index) => (
                <div key={index} className="grid grid-cols-[43%_minmax(0,1fr)] gap-2 px-3 py-2">
                  <dt className="text-[11px] leading-4 text-slate-500">{inline(values[0] ?? "", key + "-label-" + col + "-" + index)}</dt>
                  <dd className="min-w-0 text-[12px] font-medium leading-4 text-slate-800">{inline(values[col + 1] ?? "—", key + "-value-" + col + "-" + index)}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    );
  }

  return (
    <div key={key} className="max-w-full overflow-x-auto rounded-xl border border-slate-200" role="region" aria-label="Tableau comparatif" tabIndex={0}>
      <table className="w-full min-w-[360px] border-collapse text-left text-[11px]">
        <thead className="bg-slate-900 text-white">
          <tr>{header.map((h, index) => <th key={index} scope="col" className="px-2.5 py-2 font-semibold">{inline(h, key + "-th-" + index)}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((values, index) => (
            <tr key={index} className={index % 2 ? "bg-slate-50" : "bg-white"}>
              {header.map((_, column) => <td key={column} className="px-2.5 py-2 align-top">{inline(values[column] ?? "", key + "-td-" + index + "-" + column)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ChatMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; start: number; items: string[] } | null = null;
  function flushList() {
    if (!list) return;
    const group = list;
    const children = group.items.map((value, index) => (
      <li key={index} className="flex items-start gap-2">
        <span aria-hidden="true" className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-[10px] font-bold text-white">
          {group.ordered ? group.start + index : "✓"}
        </span>
        <span className="min-w-0 flex-1">{inline(value, "li-" + blocks.length + "-" + index)}</span>
      </li>
    ));
    const cls = "space-y-2 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3";
    blocks.push(group.ordered
      ? <ol key={"list-" + blocks.length} start={group.start} className={cls}>{children}</ol>
      : <ul key={"list-" + blocks.length} className={cls}>{children}</ul>);
    list = null;
  }

  for (let index = 0; index < lines.length; index++) {
    const raw = lines[index] ?? "";
    const line = raw.trim();

    const bullet = /^[-*•]\s+(.+)$/.exec(line);
    const num = /^(\d+)[.)]\s+(.+)$/.exec(line);
    if (bullet || num) {
      const ordered = Boolean(num);
      if (list && list.ordered !== ordered) flushList();
      if (!list) list = { ordered, start: num ? Number(num[1]) : 1, items: [] };
      list.items.push((bullet?.[1] ?? num?.[2])!);
      continue;
    }
    flushList();

    if (!line) continue;

    // Detect GitHub-style Markdown tables including escaped leading pipes.
    if (line.includes("|") && index + 1 < lines.length) {
      const headings = cellsOf(line);
      if (isTableSeparator(lines[index + 1] ?? "", headings.length)) {
        const rows: string[][] = [];
        let last = index + 2;
        while (last < lines.length && rows.length < 40) {
          const next = (lines[last] ?? "").trim();
          if (!next.includes("|")) break;
          const cells = cellsOf(next);
          if (cells.length !== headings.length) break;
          rows.push(cells);
          last++;
        }
        blocks.push(renderTable(headings, rows, "table-" + index));
        index = last - 1;
        continue;
      }
    }

    const heading = /^#{1,4}\s+(.+)$/.exec(line);
    if (heading?.[1]) {
      blocks.push(<p key={"heading-" + index} className="mt-2 text-[12px] font-bold uppercase tracking-wide text-emerald-700">{inline(heading[1], "h" + index)}</p>);
    } else if (line.startsWith(">")) {
      blocks.push(<p key={"quote-" + index} className="rounded-lg border-l-4 border-sky-400 bg-sky-50 px-3 py-2 text-slate-700">{inline(line.slice(1).trim(), "q" + index)}</p>);
    } else if (/^(-{3,}|\*{3,})$/.test(line)) {
      blocks.push(<hr key={"rule-" + index} className="border-slate-200" />);
    } else {
      blocks.push(<p key={"p-" + index} className="whitespace-pre-wrap leading-relaxed">{inline(line, "p" + index)}</p>);
    }
  }
  flushList();
  return <div className="space-y-2.5">{blocks.map((node, index) => <Fragment key={index}>{node}</Fragment>)}</div>;
}
