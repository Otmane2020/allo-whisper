/** Customer-facing copy only. Never apply this to infrastructure identifiers. */
export function whiteLabelText(text: string): string {
  return text
    .replace(/https?:\/\/(?:[a-z0-9-]+\.)*ovh(?:cloud)?\.[a-z]{2,}[^\s"<>)]*/gi, "https://alloclient.fr/cgv")
    .replace(/\bovh(?:cloud)?\b/gi, "AlloClient");
}

/** Hold incomplete words so provider names split across AI tokens cannot leak. */
export class WhiteLabelStream {
  private pending = "";

  push(text: string): string {
    this.pending += text;
    const boundary = Math.max(this.pending.lastIndexOf(" "), this.pending.lastIndexOf("\n"));
    if (boundary < 0) return "";
    const ready = this.pending.slice(0, boundary + 1);
    this.pending = this.pending.slice(boundary + 1);
    return whiteLabelText(ready);
  }

  flush(): string {
    const ready = whiteLabelText(this.pending);
    this.pending = "";
    return ready;
  }
}