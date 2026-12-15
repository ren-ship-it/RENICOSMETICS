const SAFE_TAGS = new Set([
  "p", "br", "strong", "b", "em", "i", "u", "s", "del", "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li", "blockquote", "hr", "a", "img", "table", "thead", "tbody", "tr", "th", "td",
]);

const DROP_WITH_CONTENT = /<(script|style|iframe|object|embed|form|input|button|textarea|select|svg|math)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const DROP_SINGLE = /<(script|style|iframe|object|embed|form|input|button|textarea|select|svg|math)\b[^>]*\/?\s*>/gi;

function escapeAttribute(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function decodeAttribute(raw: string, name: string) {
  const match = new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(raw);
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim();
}

function safeHref(value: string) {
  return /^(https:\/\/|\/|#|mailto:|tel:)/i.test(value) ? value : "";
}

function safeImageSource(value: string) {
  return /^\/manus-storage\/(?!private-evidence\/)[a-zA-Z0-9_./-]+$/.test(value) ? value : "";
}

/**
 * Conservatively sanitises rich text on the server before persistence. This is a
 * small allow-list serializer, intentionally not a general HTML parser. It
 * retains only the marks emitted by the editor and public content image URLs.
 */
export function sanitizeContentHtml(input: string) {
  const withoutExecutableContent = input
    .replace(DROP_WITH_CONTENT, "")
    .replace(DROP_SINGLE, "");

  return withoutExecutableContent.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (source, rawName: string, rawAttributes: string) => {
    const name = rawName.toLowerCase();
    if (!SAFE_TAGS.has(name)) return "";
    if (source.startsWith("</")) return `</${name}>`;

    if (name === "br" || name === "hr") return `<${name}>`;

    if (name === "a") {
      const href = safeHref(decodeAttribute(rawAttributes, "href"));
      return href ? `<a href="${escapeAttribute(href)}" rel="noopener noreferrer">` : "<a>";
    }

    if (name === "img") {
      const src = safeImageSource(decodeAttribute(rawAttributes, "src"));
      const alt = decodeAttribute(rawAttributes, "alt").slice(0, 240);
      return src ? `<img src="${escapeAttribute(src)}" alt="${escapeAttribute(alt)}">` : "";
    }

    if (name === "td" || name === "th") {
      const colspan = decodeAttribute(rawAttributes, "colspan");
      const rowspan = decodeAttribute(rawAttributes, "rowspan");
      const attrs = [
        colspan && /^\d{1,2}$/.test(colspan) ? ` colspan="${colspan}"` : "",
        rowspan && /^\d{1,2}$/.test(rowspan) ? ` rowspan="${rowspan}"` : "",
      ].join("");
      return `<${name}${attrs}>`;
    }

    return `<${name}>`;
  });
}

export function plainText(input: string, maximum: number) {
  return input.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, maximum);
}

export function contentContainsUnsafeMarkup(value: string) {
  const sanitised = sanitizeContentHtml(value);
  return sanitised !== value;
}
