import DOMPurify from "dompurify";
import { marked } from "marked";
import TurndownService from "turndown";
import { gfm } from "@joplin/turndown-plugin-gfm";

const ALLOWED_BLOG_TAGS = [
    "p", "br", "h1", "h2", "h3", "h4", "h5", "h6",
    "strong", "b", "em", "i", "u", "s", "del", "ins", "sub", "sup", "mark", "small",
    "a", "ul", "ol", "li", "blockquote", "pre", "code",
    "span", "div", "hr", "figure", "figcaption", "details", "summary",
    "img",
    "table", "thead", "tbody", "tfoot", "tr", "th", "td", "colgroup", "col", "caption",
];

const ALLOWED_BLOG_ATTRS = [
    "href", "target", "rel", "title",
    "src", "alt", "width", "height", "data-width", "data-align", "data-indent", "loading",
    "colspan", "rowspan", "align", "valign", "scope", "colwidth", "span",
    "border", "cellpadding", "cellspacing",
    "data-list", "data-type", "data-checked", "open",
    "class", "style",
];

const SAFE_URI_REGEX =
    /^(?:(?:https?|mailto|tel):|\/(?!\/)|#|data:image\/(?:png|jpe?g|webp|gif|svg\+xml);base64,)/i;

const UNSAFE_STYLE_REGEX = /(?:expression\s*\(|javascript:|vbscript:|url\s*\()/i;

let hooksConfigured = false;
function ensurePurifyHooks() {
    if (hooksConfigured || typeof window === "undefined") return;
    hooksConfigured = true;
    DOMPurify.addHook("uponSanitizeAttribute", (_node, data) => {
        if (data.attrName === "style" && UNSAFE_STYLE_REGEX.test(data.attrValue)) {
            data.attrValue = "";
        }
    });
}

/**
 * Sanitizes HTML safely in the browser for blog editing, paste normalization, and preview.
 */
export function sanitizeBlogHtml(html: string): string {
    if (!html) return "";
    if (typeof window === "undefined") return html;
    ensurePurifyHooks();
    const cleaned = DOMPurify.sanitize(html, {
        ALLOWED_TAGS: ALLOWED_BLOG_TAGS,
        ALLOWED_ATTR: ALLOWED_BLOG_ATTRS,
        ALLOWED_URI_REGEXP: SAFE_URI_REGEX,
        ADD_DATA_URI_TAGS: ["img"],
    });
    return String(cleaned);
}

/**
 * Validates and normalizes an image width CSS string (`50%`, `420px`, `400` -> `400px`).
 */
export function normalizeImageWidth(raw?: string | number | null): string | null {
    if (raw === undefined || raw === null) return null;
    const str = String(raw).trim();
    if (!str || str.toLowerCase() === "auto") return null;
    if (/^\d+(?:\.\d+)?$/.test(str)) return `${str}px`;
    if (/^\d+(?:\.\d+)?(?:px|%|rem|em|vw)$/i.test(str)) return str;
    return null;
}

export type ImageAlign = "left" | "center" | "right";

/**
 * Builds consistent inline CSS styles for a body image with optional width & alignment.
 */
export function buildImageStyle(
    width?: string | number | null,
    align?: ImageAlign | string | null,
): string {
    const parts: string[] = [];
    const w = normalizeImageWidth(width);
    if (w) parts.push(`width: ${w}`);
    parts.push("max-width: 100%", "height: auto");
    if (align === "center") {
        parts.push("display: block", "margin-left: auto", "margin-right: auto");
    } else if (align === "left") {
        parts.push("display: block", "margin-left: 0", "margin-right: auto");
    } else if (align === "right") {
        parts.push("display: block", "margin-left: auto", "margin-right: 0");
    }
    return parts.join("; ");
}

/**
 * Compiles GitHub Flavored Markdown (with pipe tables and inline HTML) into sanitized HTML.
 */
export function markdownToHtml(markdown: string): string {
    if (!markdown.trim()) return "";
    const compiled = marked.parse(markdown, {
        gfm: true,
        breaks: true,
        async: false,
    }) as string;
    return sanitizeBlogHtml(compiled);
}

function createTurndownService(): TurndownService {
    const td = new TurndownService({
        headingStyle: "atx",
        codeBlockStyle: "fenced",
        bulletListMarker: "-",
        emDelimiter: "*",
    });
    td.use(gfm);

    td.addRule("styledImage", {
        filter: (node) =>
            node.nodeName === "IMG" &&
            Boolean(
                node.getAttribute("width") ||
                    node.getAttribute("data-width") ||
                    node.getAttribute("data-align") ||
                    node.getAttribute("style"),
            ),
        replacement: (_content, node) => {
            const el = node as HTMLImageElement;
            const attrs = ["src", "alt", "title", "width", "data-width", "data-align", "style"]
                .map((attr) => {
                    const val = el.getAttribute(attr);
                    return val ? `${attr}="${val.replace(/"/g, "&quot;")}"` : "";
                })
                .filter(Boolean)
                .join(" ");
            return `<img ${attrs} />`;
        },
    });

    td.addRule("complexTable", {
        filter: (node) => {
            if (node.nodeName !== "TABLE") return false;
            const el = node as HTMLTableElement;
            return Boolean(
                el.querySelector(
                    "th[colspan]:not([colspan='1']), td[colspan]:not([colspan='1']), th[rowspan]:not([rowspan='1']), td[rowspan]:not([rowspan='1']), table table",
                ),
            );
        },
        replacement: (_content, node) => {
            const el = node as HTMLElement;
            return `\n\n${el.outerHTML}\n\n`;
        },
    });

    return td;
}

/**
 * Converts rich HTML back into readable GitHub Flavored Markdown (preserving styled images & complex tables).
 */
export function htmlToMarkdown(html: string): string {
    if (!html.trim()) return "";
    const td = createTurndownService();
    return td
        .turndown(html)
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function isEmptyBlockElement(el: Element): boolean {
    if (el.querySelector("img, table, hr, br:not(:only-child)")) return false;
    const text = (el.textContent || "").replace(/[\u00A0\u200B\s]/g, "");
    if (text.length > 0) return false;
    return !el.querySelector("img, table, hr");
}

function cleanColorValue(val: string, kind: "color" | "bg"): string | null {
    const trimmed = val.trim().toLowerCase();
    if (!trimmed || trimmed === "inherit" || trimmed === "initial" || trimmed === "transparent" || trimmed === "windowtext" || trimmed === "window" || trimmed === "auto") {
        return null;
    }
    if (kind === "color" && (trimmed === "#000" || trimmed === "#000000" || trimmed === "rgb(0, 0, 0)")) {
        return null;
    }
    if (kind === "bg" && (trimmed === "#fff" || trimmed === "#ffffff" || trimmed === "rgb(255, 255, 255)")) {
        return null;
    }
    return val.trim();
}

function wrapElementContents(doc: Document, el: Element, tagName: "strong" | "em" | "u" | "s") {
    const wrapper = doc.createElement(tagName);
    while (el.firstChild) {
        wrapper.appendChild(el.firstChild);
    }
    el.appendChild(wrapper);
}

function replaceElementTag(doc: Document, el: Element, newTag: string): Element {
    const next = doc.createElement(newTag);
    for (const attr of Array.from(el.attributes)) {
        next.setAttribute(attr.name, attr.value);
    }
    while (el.firstChild) {
        next.appendChild(el.firstChild);
    }
    el.replaceWith(next);
    return next;
}

/**
 * Cleans clipboard HTML copied from Microsoft Word, Excel, Google Docs, or web pages.
 */
export function normalizePastedHtml(rawHtml: string): string {
    if (!rawHtml || typeof window === "undefined") return rawHtml;

    let fragment = rawHtml;
    const startIdx = fragment.indexOf("<!--StartFragment-->");
    const endIdx = fragment.lastIndexOf("<!--EndFragment-->");
    if (startIdx !== -1 && endIdx > startIdx) {
        fragment = fragment.slice(startIdx + "<!--StartFragment-->".length, endIdx);
    }

    fragment = fragment
        .replace(/<!--\[if[\s\S]*?<!\[endif\]-->/gi, "")
        .replace(/<!--[\s\S]*?-->/g, "");

    const parser = new DOMParser();
    const doc = parser.parseFromString(fragment, "text/html");
    const body = doc.body;

    body.querySelectorAll("style, script, meta, link, title, xml, colgroup").forEach((n) => n.remove());
    body.querySelectorAll("o\\:p").forEach((op) => {
        const text = (op.textContent || "").replace(/[\u00A0\s]/g, "");
        if (!text) op.remove();
        else op.replaceWith(...Array.from(op.childNodes));
    });

    body.querySelectorAll("b[id^='docs-internal-guid']").forEach((el) => {
        const fw = (el as HTMLElement).style?.fontWeight?.toLowerCase();
        if (!fw || fw === "normal" || fw === "400") {
            el.replaceWith(...Array.from(el.childNodes));
        }
    });

    body.querySelectorAll("[style]").forEach((el) => {
        const styleAttr = el.getAttribute("style") || "";
        const levelMatch = /\blevel(\d+)/i.exec(styleAttr);
        if (levelMatch) {
            el.setAttribute("data-word-level", levelMatch[1]);
        }
        if (/mso-list\s*:\s*ignore/i.test(styleAttr)) {
            const parent = el.parentElement;
            if (parent && !parent.getAttribute("data-word-glyph")) {
                parent.setAttribute("data-word-glyph", (el.textContent || "").trim());
                const parentStyle = parent.getAttribute("style") || "";
                const parentLevelMatch = /\blevel(\d+)/i.exec(parentStyle);
                if (parentLevelMatch) {
                    parent.setAttribute("data-word-level", parentLevelMatch[1]);
                } else {
                    const ptMatch = /margin-left\s*:\s*([\d.]+)\s*(pt|in|px)/i.exec(parentStyle);
                    if (ptMatch) {
                        const num = parseFloat(ptMatch[1]);
                        const pts = ptMatch[2].toLowerCase() === "in" ? num * 72 : ptMatch[2].toLowerCase() === "px" ? num * 0.75 : num;
                        const inferred = Math.max(1, Math.min(6, Math.round(pts / 36)));
                        parent.setAttribute("data-word-level", String(inferred));
                    }
                }
            }
            el.remove();
        }
    });

    body.querySelectorAll("span, font, p, td, th").forEach((el) => {
        const styleAttr = el.getAttribute("style") || "";
        if (!styleAttr && el.tagName !== "FONT") return;

        const htmlEl = el as HTMLElement;
        const tag = el.tagName;

        if (tag === "SPAN" || tag === "FONT") {
            const fw = (htmlEl.style?.fontWeight || "").toLowerCase();
            const isBold = fw === "bold" || fw === "bolder" || (parseInt(fw, 10) >= 600);
            const isItalic = (htmlEl.style?.fontStyle || "").toLowerCase() === "italic";
            const td = (htmlEl.style?.textDecoration || htmlEl.style?.textDecorationLine || "").toLowerCase();
            if (td.includes("line-through")) wrapElementContents(doc, el, "s");
            if (td.includes("underline")) wrapElementContents(doc, el, "u");
            if (isItalic) wrapElementContents(doc, el, "em");
            if (isBold) wrapElementContents(doc, el, "strong");
        }

        const keptStyles: string[] = [];
        const color = cleanColorValue(htmlEl.style?.color || "", "color");
        if (color) keptStyles.push(`color: ${color}`);
        const bg = cleanColorValue(htmlEl.style?.backgroundColor || "", "bg");
        if (bg) keptStyles.push(`background-color: ${bg}`);
        const textAlign = (htmlEl.style?.textAlign || "").toLowerCase();
        if (["left", "center", "right", "justify"].includes(textAlign) && tag !== "SPAN") {
            keptStyles.push(`text-align: ${textAlign}`);
        }

        if (keptStyles.length > 0) {
            el.setAttribute("style", keptStyles.join("; "));
        } else {
            el.removeAttribute("style");
        }
    });

    body.querySelectorAll("p").forEach((p) => {
        const cls = p.getAttribute("class") || "";
        if (/MsoTitle/i.test(cls)) replaceElementTag(doc, p, "h1");
        else if (/MsoSubtitle/i.test(cls)) replaceElementTag(doc, p, "h2");
        else if (/MsoHeading1/i.test(cls)) replaceElementTag(doc, p, "h1");
        else if (/MsoHeading2/i.test(cls)) replaceElementTag(doc, p, "h2");
        else if (/MsoHeading3/i.test(cls)) replaceElementTag(doc, p, "h3");
        else if (/MsoHeading4/i.test(cls)) replaceElementTag(doc, p, "h4");
    });

    const paragraphs = Array.from(body.children);
    let idx = 0;
    while (idx < paragraphs.length) {
        const current = paragraphs[idx];
        const cls = current.getAttribute("class") || "";
        const glyph = current.getAttribute("data-word-glyph") || "";
        const isWordList = /MsoListParagraph/i.test(cls) || Boolean(glyph);

        if (!isWordList) {
            idx++;
            continue;
        }

        const isOrderedRoot = /^(?:\d+|[a-zA-Z]|[ivxlcdmIVXLCDM]+)[.)]/.test(glyph);
        const rootLevel = Math.max(1, parseInt(current.getAttribute("data-word-level") || "1", 10));
        const rootList = doc.createElement(isOrderedRoot ? "ol" : "ul");
        current.before(rootList);

        const stack: Array<{
            level: number;
            tag: "ol" | "ul";
            listEl: HTMLElement;
            lastLi: HTMLElement | null;
        }> = [{ level: rootLevel, tag: isOrderedRoot ? "ol" : "ul", listEl: rootList, lastLi: null }];

        while (idx < paragraphs.length) {
            const item = paragraphs[idx];
            const itemCls = item.getAttribute("class") || "";
            const itemGlyph = item.getAttribute("data-word-glyph") || "";
            if (!/MsoListParagraph/i.test(itemCls) && !itemGlyph) break;

            const itemTag: "ol" | "ul" = /^(?:\d+|[a-zA-Z]|[ivxlcdmIVXLCDM]+)[.)]/.test(itemGlyph)
                ? "ol"
                : "ul";
            const itemLevel = Math.max(1, parseInt(item.getAttribute("data-word-level") || "1", 10));

            while (stack.length > 1 && itemLevel < stack[stack.length - 1].level) {
                stack.pop();
            }

            let top = stack[stack.length - 1];
            if (itemLevel > top.level && top.lastLi) {
                const nestedList = doc.createElement(itemTag);
                top.lastLi.appendChild(nestedList);
                top = { level: itemLevel, tag: itemTag, listEl: nestedList, lastLi: null };
                stack.push(top);
            } else if (itemTag !== top.tag) {
                if (stack.length > 1 && stack[stack.length - 2].lastLi) {
                    const siblingNested = doc.createElement(itemTag);
                    stack[stack.length - 2].lastLi!.appendChild(siblingNested);
                    stack.pop();
                    top = { level: itemLevel, tag: itemTag, listEl: siblingNested, lastLi: null };
                    stack.push(top);
                } else {
                    const nextRoot = doc.createElement(itemTag);
                    top.listEl.after(nextRoot);
                    top = { level: itemLevel, tag: itemTag, listEl: nextRoot, lastLi: null };
                    stack[0] = top;
                }
            }

            const li = doc.createElement("li");
            while (item.firstChild) li.appendChild(item.firstChild);
            top.listEl.appendChild(li);
            top.lastLi = li;
            item.remove();
            idx++;
        }
    }

    body.querySelectorAll("*").forEach((el) => {
        const cls = el.getAttribute("class") || "";
        if (/^(?:Mso|xl)/i.test(cls) || /\b(?:Mso|xl)/i.test(cls)) {
            el.removeAttribute("class");
        }
        for (const attr of Array.from(el.attributes)) {
            if (/^(?:x:|xmlns|lang|border|cellpadding|cellspacing)$/i.test(attr.name)) {
                el.removeAttribute(attr.name);
            }
            if ((attr.name === "width" || attr.name === "height") && el.tagName !== "IMG") {
                el.removeAttribute(attr.name);
            }
        }
    });

    body.querySelectorAll("table").forEach((table) => {
        const rows = Array.from(table.querySelectorAll(":scope > tr, :scope > tbody > tr"));
        const hasThead = Boolean(table.querySelector(":scope > thead"));
        const hasAnyTh = Boolean(table.querySelector("th"));

        if (!hasThead && !hasAnyTh && rows.length > 1) {
            const firstRow = rows[0];
            const cells = Array.from(firstRow.children).filter((c) => c.tagName === "TD");
            const looksHeaderLike =
                cells.length > 0 &&
                cells.some((td) => {
                    const s = (td.getAttribute("style") || "").toLowerCase();
                    return (
                        s.includes("background-color") ||
                        Boolean(td.querySelector("strong, b"))
                    );
                });

            if (looksHeaderLike) {
                const thead = doc.createElement("thead");
                const tr = doc.createElement("tr");
                for (const td of cells) {
                    const th = doc.createElement("th");
                    for (const attr of Array.from(td.attributes)) {
                        th.setAttribute(attr.name, attr.value);
                    }
                    while (td.firstChild) th.appendChild(td.firstChild);
                    tr.appendChild(th);
                }
                thead.appendChild(tr);
                firstRow.remove();
                table.prepend(thead);
            }
        }
    });

    body.querySelectorAll("span, font").forEach((el) => {
        if (!el.getAttribute("style") && !el.getAttribute("class")) {
            el.replaceWith(...Array.from(el.childNodes));
        }
    });

    Array.from(body.querySelectorAll("p, div")).forEach((el) => {
        if (!el.closest("td, th, li") && isEmptyBlockElement(el)) {
            el.remove();
        }
    });

    return sanitizeBlogHtml(body.innerHTML);
}

/**
 * Checks whether pasted HTML came purely from a plain/code-editor wrapper without semantic formatting.
 */
export function isCodeOrPlainHtmlWrapper(rawHtml: string): boolean {
    if (!rawHtml) return true;
    const lowered = rawHtml.toLowerCase();
    if (
        /<(table|thead|tbody|tr|th|td|ul|ol|li|h[1-6]|img|blockquote)\b/i.test(rawHtml) ||
        /class=["']?(?:mso|xl|ql-)/i.test(lowered) ||
        /docs-internal-guid/i.test(lowered)
    ) {
        return false;
    }
    return true;
}

export function looksLikeHtmlInput(text: string): boolean {
    const trimmed = text.trim();
    if (!trimmed) return false;
    return /<(?:p|div|h[1-6]|table|thead|tbody|tr|th|td|ul|ol|li|blockquote|img|figure|details|hr|pre|strong|em)\b[^>]*>/i.test(
        trimmed,
    );
}

export function looksLikeMarkdownInput(text: string): boolean {
    const trimmed = text.trim();
    if (!trimmed) return false;
    if (/\|[^\n]+\|\s*\r?\n\s*\|?\s*:?-{3,}:?/.test(trimmed)) return true;
    if (/^```[\s\S]*```/m.test(trimmed)) return true;
    if (/^#{1,6}\s+\S/m.test(trimmed)) return true;
    if (/^(?:>\s+\S|[-*+]\s+\S|\d+\.\s+\S)/m.test(trimmed)) return true;
    if (/!?\[[^\]]+\]\([^)]+\)/.test(trimmed)) return true;
    if (/\*\*[^*\n]+\*\*/.test(trimmed)) return true;
    if (/^(?:---|\*\*\*|___)\s*$/m.test(trimmed)) return true;
    return false;
}

/**
 * Converts pasted plain text intelligently: detects raw HTML or Markdown (including GFM tables),
 * otherwise creates clean paragraphs without double-spacing artifacts.
 */
export function detectAndConvertPlainPaste(text: string): {
    html: string;
    mode: "html" | "markdown" | "text";
} {
    if (looksLikeHtmlInput(text)) {
        return { html: sanitizeBlogHtml(text), mode: "html" };
    }
    if (looksLikeMarkdownInput(text)) {
        return { html: markdownToHtml(text), mode: "markdown" };
    }

    const normalized = text.replace(/\r\n?/g, "\n").trim();
    if (!normalized) return { html: "", mode: "text" };
    const paragraphs = normalized.split(/\n{2,}/).map((block) => {
        const inner = escapeHtml(block).replace(/\n/g, "<br>");
        return `<p>${inner}</p>`;
    });
    return { html: paragraphs.join(""), mode: "text" };
}

/**
 * Extracts readable plain text with clean spaces between blocks and table cells
 * for accurate word counts and excerpts.
 */
export function stripHtmlToText(html: string): string {
    if (!html) return "";
    return html
        .replace(/<\/(?:p|div|li|td|th|tr|h[1-6]|blockquote|pre)>/gi, " ")
        .replace(/<br\s*\/?>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/\s+/g, " ")
        .trim();
}

export interface TextareaEditResult {
    text: string;
    selectionStart: number;
    selectionEnd: number;
}

/**
 * Wraps the selected range inside Markdown/HTML source text (or toggles wrapper off if already wrapped).
 */
export function wrapSourceSelection(
    source: string,
    selStart: number,
    selEnd: number,
    prefix: string,
    suffix: string,
    placeholder: string,
): TextareaEditResult {
    const selected = source.slice(selStart, selEnd);
    const hasExactWrap =
        selStart >= prefix.length &&
        source.slice(selStart - prefix.length, selStart) === prefix &&
        source.slice(selEnd, selEnd + suffix.length) === suffix;

    if (hasExactWrap) {
        const next =
            source.slice(0, selStart - prefix.length) +
            selected +
            source.slice(selEnd + suffix.length);
        return {
            text: next,
            selectionStart: selStart - prefix.length,
            selectionEnd: selEnd - prefix.length,
        };
    }

    if (
        selected.startsWith(prefix) &&
        selected.endsWith(suffix) &&
        selected.length >= prefix.length + suffix.length
    ) {
        const unwrapped = selected.slice(prefix.length, selected.length - suffix.length);
        const next = source.slice(0, selStart) + unwrapped + source.slice(selEnd);
        return {
            text: next,
            selectionStart: selStart,
            selectionEnd: selStart + unwrapped.length,
        };
    }

    const inner = selected || placeholder;
    const next = source.slice(0, selStart) + prefix + inner + suffix + source.slice(selEnd);
    return {
        text: next,
        selectionStart: selStart + prefix.length,
        selectionEnd: selStart + prefix.length + inner.length,
    };
}

/**
 * Applies a line-by-line transform across every line touched by `[selStart, selEnd]`.
 */
export function transformSourceLines(
    source: string,
    selStart: number,
    selEnd: number,
    transform: (lines: string[]) => string[],
): TextareaEditResult {
    const lineStart = source.lastIndexOf("\n", Math.max(0, selStart - 1)) + 1;
    const afterEnd = source.indexOf("\n", selEnd);
    const lineEnd = afterEnd === -1 ? source.length : afterEnd;

    const block = source.slice(lineStart, lineEnd);
    const lines = block.split("\n");
    const updated = transform(lines).join("\n");

    const next = source.slice(0, lineStart) + updated + source.slice(lineEnd);
    return {
        text: next,
        selectionStart: lineStart,
        selectionEnd: lineStart + updated.length,
    };
}

export function applyMarkdownHeading(
    source: string,
    selStart: number,
    selEnd: number,
    level: 0 | 1 | 2 | 3 | 4,
): TextareaEditResult {
    return transformSourceLines(source, selStart, selEnd, (lines) =>
        lines.map((line) => {
            const stripped = line.replace(/^#{1,6}\s+/, "");
            if (level === 0) return stripped;
            return `${"#".repeat(level)} ${stripped || "Heading"}`;
        }),
    );
}

export function applyMarkdownIndent(
    source: string,
    selStart: number,
    selEnd: number,
    delta: 1 | -1,
): TextareaEditResult {
    return transformSourceLines(source, selStart, selEnd, (lines) =>
        lines.map((line) => {
            if (delta > 0) {
                return line.length === 0 && lines.length > 1 ? line : `   ${line}`;
            }
            if (line.startsWith("\t")) return line.slice(1);
            return line.replace(/^ {1,3}/, "");
        }),
    );
}

export function applyMarkdownList(
    source: string,
    selStart: number,
    selEnd: number,
    kind: "bullet" | "ordered" | "quote",
): TextareaEditResult {
    return transformSourceLines(source, selStart, selEnd, (lines) => {
        if (kind === "bullet") {
            const allBullets = lines.every((l) => !l.trim() || /^\s*[-*+]\s+/.test(l));
            return lines.map((line) => {
                if (!line.trim() && lines.length > 1) return line;
                const indent = (line.match(/^(\s*)/) || [""])[0];
                const body = line.slice(indent.length);
                if (allBullets) return `${indent}${body.replace(/^[-*+]\s+/, "")}`;
                const clean = body.replace(/^(?:\d+[.)]\s+|[-*+]\s+|>\s+)/, "");
                return `${indent}- ${clean || "List item"}`;
            });
        }
        if (kind === "ordered") {
            const allOrdered = lines.every((l) => !l.trim() || /^\s*\d+[.)]\s+/.test(l));
            let counter = 1;
            return lines.map((line) => {
                if (!line.trim() && lines.length > 1) return line;
                const indent = (line.match(/^(\s*)/) || [""])[0];
                const body = line.slice(indent.length);
                if (allOrdered) return `${indent}${body.replace(/^\d+[.)]\s+/, "")}`;
                const clean = body.replace(/^(?:\d+[.)]\s+|[-*+]\s+|>\s+)/, "");
                return `${indent}${counter++}. ${clean || "List item"}`;
            });
        }
        const allQuotes = lines.every((l) => !l.trim() || /^\s*>\s+/.test(l));
        return lines.map((line) => {
            if (!line.trim() && lines.length > 1) return line;
            if (allQuotes) return line.replace(/^(\s*)>\s+/, "$1");
            return `> ${line.replace(/^\s*>\s+/, "") || "Quote"}`;
        });
    });
}

export const POPOUT_CHANNEL_NAME = "resonance_blog_editor_sync";

export interface PopoutEditorState {
    key: string;
    content: string;
    title: string;
    status: "draft" | "published";
    updatedAt: number;
}

export type PopoutChannelMessage =
    | { type: "INIT_STATE"; state: PopoutEditorState }
    | { type: "CONTENT_UPDATE"; key: string; content: string }
    | { type: "POPOUT_READY"; key: string }
    | { type: "POPOUT_CLOSED"; key: string }
    | { type: "REQUEST_CLOSE"; key: string };

export const popoutStorageKey = (key: string) => `resonance_blog_popout_${key}`;

export function readPopoutSnapshot(key: string): PopoutEditorState | null {
    if (typeof window === "undefined") return null;
    try {
        const raw = localStorage.getItem(popoutStorageKey(key));
        if (!raw) return null;
        return JSON.parse(raw) as PopoutEditorState;
    } catch {
        return null;
    }
}

export function writePopoutSnapshot(state: PopoutEditorState): void {
    if (typeof window === "undefined") return;
    try {
        localStorage.setItem(popoutStorageKey(state.key), JSON.stringify(state));
    } catch {
        // Ignore storage quota errors; BroadcastChannel still syncs in-memory.
    }
}

export function removePopoutSnapshot(key: string): void {
    if (typeof window === "undefined") return;
    try {
        localStorage.removeItem(popoutStorageKey(key));
    } catch {
        // ignore
    }
}
