const ZERO_WIDTH = /[\u200B\u200C\u200D\u2060\uFEFF]/g;

const ALLOWED_TAGS = new Set(["p", "br", "a", "strong", "em", "ul", "ol", "li"]);

const VOID_TAGS = new Set(["br"]);

export function unwrapUrlDefense(url: string): string {
  const trimmed = url.trim();

  const v3 = trimmed.match(
    /^https?:\/\/urldefense(?:\.proofpoint)?\.com\/v3\/__(.+?)__;/i,
  );
  if (v3?.[1]) return decodeURIComponentSafe(v3[1]);

  try {
    const parsed = new URL(trimmed);
    if (
      /(^|\.)urldefense(?:\.proofpoint)?\.com$/i.test(parsed.hostname) &&
      parsed.searchParams.has("u")
    ) {
      const encoded = parsed.searchParams.get("u") ?? "";
      const restored = encoded.replace(/-/g, "%").replace(/_/g, "/");
      return decodeURIComponentSafe(restored);
    }
  } catch {
    // Keep the original value if it is not a valid URL.
  }

  return trimmed;
}

function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function normalizeHref(href: string): string {
  let next = unwrapUrlDefense(decodeHtmlEntities(href).replace(ZERO_WIDTH, "").trim());

  if (/^www\.gilbertacf\.org\/?$/i.test(next)) {
    next = "https://www.gilbertacf.org";
  } else if (/^\/\//.test(next)) {
    next = `https:${next}`;
  } else if (/^www\./i.test(next)) {
    next = `https://${next}`;
  }

  return next;
}

function isSafeHref(href: string): boolean {
  if (href.startsWith("/") || href.startsWith("#") || href.startsWith("mailto:")) {
    return true;
  }
  try {
    const url = new URL(href);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCharCode(Number(code)),
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) =>
      String.fromCharCode(parseInt(code, 16)),
    );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/'/g, "&#39;");
}

interface Token {
  type: "text" | "open" | "close" | "self";
  value?: string;
  tag?: string;
  attrs?: Record<string, string>;
}

function tokenize(html: string): Token[] {
  const tokens: Token[] = [];
  const pattern = /<!--[\s\S]*?-->|<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)\/?>|[^<]+|</g;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(html))) {
    const raw = match[0];
    if (raw.startsWith("<!--")) continue;
    if (raw === "<") {
      tokens.push({ type: "text", value: "<" });
      continue;
    }
    if (!raw.startsWith("</") && !raw.startsWith("<")) {
      tokens.push({ type: "text", value: raw });
      continue;
    }

    const tag = (match[1] ?? "").toLowerCase();
    const closing = raw.startsWith("</");
    const selfClosing = raw.endsWith("/>") || VOID_TAGS.has(tag);
    if (closing) {
      tokens.push({ type: "close", tag });
    } else if (selfClosing) {
      tokens.push({ type: "self", tag, attrs: parseAttrs(match[2] ?? "") });
    } else {
      tokens.push({ type: "open", tag, attrs: parseAttrs(match[2] ?? "") });
    }
  }

  return tokens;
}

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const pattern =
    /([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source))) {
    const name = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? "";
    attrs[name] = value;
  }
  return attrs;
}

export function cleanShowNotes(html: string): string {
  const tokens = tokenize(html.replace(ZERO_WIDTH, ""));
  const output: string[] = [];
  const stack: string[] = [];

  for (const token of tokens) {
    if (token.type === "text") {
      output.push(escapeHtml(decodeHtmlEntities(token.value ?? "").replace(ZERO_WIDTH, "")));
      continue;
    }

    const tag = token.tag ?? "";
    if (!ALLOWED_TAGS.has(tag)) {
      continue;
    }

    if (token.type === "self" || (token.type === "open" && VOID_TAGS.has(tag))) {
      output.push("<br>");
      continue;
    }

    if (token.type === "open") {
      if (tag === "a") {
        const href = normalizeHref(token.attrs?.href ?? "");
        if (href && isSafeHref(href)) {
          output.push(
            `<a href="${escapeAttr(href)}" rel="noopener noreferrer" target="_blank">`,
          );
          stack.push("a");
        } else {
          stack.push("span");
        }
      } else {
        output.push(`<${tag}>`);
        stack.push(tag);
      }
      continue;
    }

    if (token.type === "close") {
      const expected = [...stack].reverse().find((item) => item === tag || (tag === "a" && item === "span"));
      if (!expected) continue;
      while (stack.length) {
        const open = stack.pop()!;
        if (open === "span") {
          if (tag === "a") break;
          continue;
        }
        output.push(`</${open}>`);
        if (open === tag) break;
      }
    }
  }

  while (stack.length) {
    const open = stack.pop()!;
    if (open !== "span") output.push(`</${open}>`);
  }

  return collapseShowNoteSpacing(output.join(""));
}

function collapseShowNoteSpacing(html: string): string {
  let next = html.replace(/(?:<br\s*\/?>\s*){2,}/gi, "<br>");

  next = next.replace(/<p>([\s\S]*?)<\/p>/gi, (_, inner: string) => {
    const cleaned = inner
      .replace(/^(?:\s|<br\s*\/?>)+/gi, "")
      .replace(/(?:\s|<br\s*\/?>)+$/gi, "")
      .replace(/&nbsp;/gi, " ")
      .trim();
    return cleaned ? `<p>${cleaned}</p>` : "";
  });

  return next.replace(/(?:<br\s*\/?>\s*){2,}/gi, "<br>").trim();
}

export function htmlToPlainText(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/p>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(ZERO_WIDTH, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}
