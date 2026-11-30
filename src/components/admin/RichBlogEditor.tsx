import { useEffect, useRef, useState } from "react";
import { Extension, mergeAttributes, type Editor } from "@tiptap/core";
import { Fragment, type Node as PMNode } from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";
import { canJoin } from "@tiptap/pm/transform";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TableKit } from "@tiptap/extension-table";
import ImageExtension from "@tiptap/extension-image";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import { TextStyle, Color } from "@tiptap/extension-text-style";
import "@/styles/editor.css";
import {
    Bold,
    Italic,
    Underline as UnderlineIcon,
    Strikethrough,
    Code,
    Code2,
    List,
    ListOrdered,
    IndentIncrease,
    IndentDecrease,
    Quote,
    Undo2,
    Redo2,
    Link as LinkIcon,
    Unlink,
    ImagePlus,
    Table as TableIcon,
    AlignLeft,
    AlignCenter,
    AlignRight,
    AlignJustify,
    Minus,
    RemoveFormatting,
    Eye,
    FileCode2,
    FileText,
    Sparkles,
    Upload,
    Trash2,
    Plus,
    Palette,
    Check,
    X,
    ArrowLeft,
    ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
    applyMarkdownHeading,
    applyMarkdownIndent,
    applyMarkdownList,
    buildImageStyle,
    detectAndConvertPlainPaste,
    htmlToMarkdown,
    isCodeOrPlainHtmlWrapper,
    looksLikeHtmlInput,
    looksLikeMarkdownInput,
    markdownToHtml,
    normalizeImageWidth,
    normalizePastedHtml,
    sanitizeBlogHtml,
    transformSourceLines,
    wrapSourceSelection,
    type ImageAlign,
    type TextareaEditResult,
} from "@/lib/blog-content-utils";

type EditorMode = "visual" | "markdown" | "html" | "preview";

interface RichBlogEditorProps {
    value: string;
    onChange: (html: string) => void;
    onUploadImage: (file: File) => Promise<string>;
    placeholder?: string;
    onPopOut?: () => void;
    fullHeight?: boolean;
}

/**
 * Nests leading list item(s) of a top-level/sibling list (e.g. an unnumbered <ul>
 * placed below an <ol>) into the preceding list's last <li>, then merges split
 * adjacent lists so outer numbering (1. -> bullet -> 2.) continues automatically.
 */
function nestCurrentListItemsIntoPreviousList(editor: Editor): boolean {
    const { state, view } = editor;
    const { $from, $to } = state.selection;

    let itemDepth = -1;
    for (let d = $from.depth; d > 0; d--) {
        if ($from.node(d).type.name === "listItem") {
            itemDepth = d;
            break;
        }
    }
    if (itemDepth <= 0) return false;

    const listDepth = itemDepth - 1;
    const currentList = $from.node(listDepth);
    if (currentList.type.name !== "bulletList" && currentList.type.name !== "orderedList") {
        return false;
    }

    const startItemIdx = $from.index(listDepth);
    if (startItemIdx !== 0) return false;

    const parent = $from.node(listDepth - 1);
    const listIndex = $from.index(listDepth - 1);
    if (listIndex === 0) return false;

    const prevSibling = parent.child(listIndex - 1);
    if (
        (prevSibling.type.name !== "orderedList" && prevSibling.type.name !== "bulletList") ||
        prevSibling.childCount === 0
    ) {
        return false;
    }

    const endItemIdx =
        $to.depth >= listDepth && $to.before(listDepth) === $from.before(listDepth)
            ? $to.index(listDepth)
            : 0;

    const posBeforeCurrentList = $from.before(listDepth);
    const posAfterCurrentList = $from.after(listDepth);

    const movedNodes: PMNode[] = [];
    let movedByteSize = 0;
    for (let i = 0; i <= endItemIdx; i++) {
        const child = currentList.child(i);
        movedNodes.push(child);
        movedByteSize += child.nodeSize;
    }

    const itemsFrag = Fragment.from(movedNodes);
    const movingWholeList = endItemIdx === currentList.childCount - 1;
    const lastLi = prevSibling.lastChild;
    const joiningNestedSameType = lastLi?.lastChild?.type === currentList.type;
    const insertPos = joiningNestedSameType
        ? posBeforeCurrentList - 3
        : posBeforeCurrentList - 2;
    const contentToInsert: Fragment | PMNode = joiningNestedSameType
        ? itemsFrag
        : currentList.type.create({ ...currentList.attrs, indent: 0 }, itemsFrag);
    const insertedSize =
        contentToInsert instanceof Fragment ? contentToInsert.size : contentToInsert.nodeSize;

    const tr = state.tr;
    if (movingWholeList) {
        tr.delete(posBeforeCurrentList, posAfterCurrentList);
    } else {
        const listStart = $from.start(listDepth);
        tr.delete(listStart, listStart + movedByteSize);
    }
    tr.insert(insertPos, contentToInsert);

    if (movingWholeList && listIndex + 1 < parent.childCount) {
        const nextSibling = parent.child(listIndex + 1);
        const seamPos = posBeforeCurrentList + insertedSize;
        if (nextSibling.type === prevSibling.type && canJoin(tr.doc, seamPos)) {
            tr.join(seamPos);
        }
    }

    const caretTarget = Math.min(tr.doc.content.size, insertPos + 2);
    tr.setSelection(TextSelection.near(tr.doc.resolve(caretTarget)));
    view.dispatch(tr);
    return true;
}

function findEnclosingRootList(editor: Editor): {
    typeName: "bulletList" | "orderedList";
    depth: number;
    node: PMNode;
} | null {
    const { $from } = editor.state.selection;
    for (let d = $from.depth; d > 0; d--) {
        const n = $from.node(d);
        if (n.type.name === "bulletList" || n.type.name === "orderedList") {
            return {
                typeName: n.type.name as "bulletList" | "orderedList",
                depth: d,
                node: n,
            };
        }
    }
    return null;
}

function hasParentListAncestor(editor: Editor): boolean {
    const { $from } = editor.state.selection;
    let listCount = 0;
    for (let d = $from.depth; d > 0; d--) {
        const name = $from.node(d).type.name;
        if (name === "bulletList" || name === "orderedList") listCount++;
    }
    return listCount > 1;
}

const BlogImage = ImageExtension.extend({
    addAttributes() {
        return {
            ...this.parent?.(),
            width: {
                default: null,
                parseHTML: (element: HTMLElement) =>
                    normalizeImageWidth(
                        element.getAttribute("data-width") ||
                            element.style.width ||
                            element.getAttribute("width"),
                    ),
                renderHTML: () => ({}),
            },
            align: {
                default: null,
                parseHTML: (element: HTMLElement): ImageAlign | null => {
                    const explicit = element.getAttribute("data-align");
                    if (explicit === "left" || explicit === "center" || explicit === "right") {
                        return explicit;
                    }
                    const ml = element.style.marginLeft;
                    const mr = element.style.marginRight;
                    if (ml === "auto" && mr === "auto") return "center";
                    if (ml === "auto" && (mr === "0" || mr === "0px")) return "right";
                    if ((ml === "0" || ml === "0px") && mr === "auto") return "left";
                    return null;
                },
                renderHTML: () => ({}),
            },
        };
    },
    renderHTML({ node, HTMLAttributes }) {
        const width = normalizeImageWidth(node.attrs.width as string | null);
        const align = (node.attrs.align as ImageAlign | null) || null;
        const style = buildImageStyle(width, align);

        return [
            "img",
            mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
                ...(width ? { "data-width": width } : {}),
                ...(align ? { "data-align": align } : {}),
                style,
            }),
        ];
    },
});

const BlockIndent = Extension.create({
    name: "blockIndent",
    addGlobalAttributes() {
        return [
            {
                types: ["paragraph", "heading", "blockquote", "bulletList", "orderedList"],
                attributes: {
                    indent: {
                        default: 0,
                        parseHTML: (element: HTMLElement) => {
                            if (element.closest("li") && element.tagName === "P") {
                                return 0;
                            }
                            const attr = Number(element.getAttribute("data-indent"));
                            if (!Number.isNaN(attr) && attr > 0) return Math.min(6, attr);
                            const ml = element.style?.marginLeft || "";
                            const remMatch = ml.match(/^(\d+(?:\.\d+)?)rem$/);
                            if (remMatch) {
                                return Math.min(
                                    6,
                                    Math.max(0, Math.round(parseFloat(remMatch[1]) / 2)),
                                );
                            }
                            return 0;
                        },
                        renderHTML: (attributes: { indent?: number }) => {
                            const level = Number(attributes.indent || 0);
                            if (level <= 0) return {};
                            return {
                                "data-indent": String(level),
                                style: `margin-left: ${level * 2}rem`,
                            };
                        },
                    },
                },
            },
        ];
    },
    addKeyboardShortcuts() {
        return {
            Tab: () => {
                if (this.editor.isActive("table")) return false;
                if (this.editor.isActive("listItem")) {
                    if (this.editor.commands.sinkListItem("listItem")) return true;
                    return nestCurrentListItemsIntoPreviousList(this.editor);
                }
                return false;
            },
            "Mod-]": () => {
                if (this.editor.isActive("listItem")) {
                    if (this.editor.commands.sinkListItem("listItem")) return true;
                    return nestCurrentListItemsIntoPreviousList(this.editor);
                }
                const blockType = this.editor.isActive("heading")
                    ? "heading"
                    : this.editor.isActive("blockquote")
                      ? "blockquote"
                      : "paragraph";
                const current = Number(this.editor.getAttributes(blockType).indent || 0);
                return this.editor.commands.updateAttributes(blockType, {
                    indent: Math.min(6, current + 1),
                });
            },
            "Mod-[": () => {
                if (this.editor.isActive("listItem")) {
                    return this.editor.commands.liftListItem("listItem");
                }
                const blockType = this.editor.isActive("heading")
                    ? "heading"
                    : this.editor.isActive("blockquote")
                      ? "blockquote"
                      : "paragraph";
                const current = Number(this.editor.getAttributes(blockType).indent || 0);
                return this.editor.commands.updateAttributes(blockType, {
                    indent: Math.max(0, current - 1),
                });
            },
        };
    },
});

const COLOR_SWATCHES = [
    { label: "Default", value: "" },
    { label: "Slate", value: "#1e293b" },
    { label: "Navy", value: "#1e3a8a" },
    { label: "Blue", value: "#2563eb" },
    { label: "Orange", value: "#ea580c" },
    { label: "Emerald", value: "#059669" },
    { label: "Crimson", value: "#dc2626" },
    { label: "Purple", value: "#7c3aed" },
];

const WIDTH_PRESETS = ["25%", "50%", "75%", "100%"] as const;

function normalizeLegacyQuillHtml(html: string): string {
    if (!html || typeof window === "undefined") return html;
    if (!html.includes("ql-ui") && !html.includes('data-list="bullet"')) return html;

    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    doc.body.querySelectorAll(".ql-ui").forEach((el) => el.remove());
    doc.body.querySelectorAll("ol").forEach((ol) => {
        const items = Array.from(ol.children);
        if (items.length > 0 && items.every((li) => li.getAttribute("data-list") === "bullet")) {
            const ul = doc.createElement("ul");
            while (ol.firstChild) ul.appendChild(ol.firstChild);
            ol.replaceWith(ul);
        }
    });
    return doc.body.innerHTML;
}

function formatHtmlForTextarea(html: string): string {
    if (!html) return "";
    return html
        .replace(/></g, ">\n<")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function ToolbarIconBtn({
    active,
    disabled,
    onClick,
    title,
    children,
}: {
    active?: boolean;
    disabled?: boolean;
    onClick: () => void;
    title: string;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            disabled={disabled}
            onClick={onClick}
            title={title}
            aria-label={title}
            className={`p-1.5 rounded-md text-xs transition-colors flex items-center justify-center ${
                active
                    ? "bg-blue-100 text-blue-800 shadow-inner"
                    : "text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
            } ${disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}>
            {children}
        </button>
    );
}

const RichBlogEditor = ({
    value,
    onChange,
    onUploadImage,
    placeholder,
    onPopOut,
    fullHeight = false,
}: RichBlogEditorProps) => {
    const [mode, setMode] = useState<EditorMode>("visual");
    const [markdownText, setMarkdownText] = useState("");
    const [htmlText, setHtmlText] = useState("");
    const [, setTick] = useState(0);

    const [mdHistory, setMdHistory] = useState<{ past: string[]; future: string[] }>({
        past: [],
        future: [],
    });
    const [htmlHistory, setHtmlHistory] = useState<{ past: string[]; future: string[] }>({
        past: [],
        future: [],
    });

    const [showColorPicker, setShowColorPicker] = useState(false);
    const [showLinkPanel, setShowLinkPanel] = useState(false);
    const [linkUrlInput, setLinkUrlInput] = useState("");
    const [showImagePanel, setShowImagePanel] = useState(false);
    const [imgUrlInput, setImgUrlInput] = useState("");
    const [imgAltInput, setImgAltInput] = useState("");
    const [imgWidthInput, setImgWidthInput] = useState("100%");
    const [imgAlignInput, setImgAlignInput] = useState<ImageAlign>("center");
    const [isUploadingBodyImage, setIsUploadingBodyImage] = useState(false);
    const [showTablePanel, setShowTablePanel] = useState(false);
    const [tableRows, setTableRows] = useState("3");
    const [tableCols, setTableCols] = useState("3");

    const [selectedWidthDraft, setSelectedWidthDraft] = useState("");
    const [selectedAltDraft, setSelectedAltDraft] = useState("");

    const modeRef = useRef<EditorMode>(mode);
    modeRef.current = mode;

    const valueRef = useRef(value);
    valueRef.current = value;

    const uploadRef = useRef(onUploadImage);
    uploadRef.current = onUploadImage;

    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;

    const visualContainerRef = useRef<HTMLDivElement | null>(null);
    const previewContainerRef = useRef<HTMLDivElement | null>(null);
    const markdownTextareaRef = useRef<HTMLTextAreaElement | null>(null);
    const htmlTextareaRef = useRef<HTMLTextAreaElement | null>(null);
    const lastEditorModeRef = useRef<Exclude<EditorMode, "preview">>("visual");
    const pendingScrollRestoreRef = useRef<{
        ratio: number;
        windowY: number;
    } | null>(null);

    const editor = useEditor({
        immediatelyRender: false,
        extensions: [
            StarterKit.configure({
                heading: { levels: [1, 2, 3, 4] },
                link: {
                    openOnClick: false,
                    autolink: true,
                    HTMLAttributes: {
                        rel: "noopener noreferrer",
                    },
                },
            }),
            TableKit.configure({
                table: {
                    resizable: true,
                },
            }),
            BlogImage.configure({
                allowBase64: true,
            }),
            BlockIndent,
            TextAlign.configure({
                types: ["heading", "paragraph"],
            }),
            TextStyle,
            Color,
            Placeholder.configure({
                placeholder:
                    placeholder ||
                    "Write your article here... Type # for headings, paste formatted Word/Excel tables cleanly, or switch to Markdown / HTML.",
            }),
        ],
        content: normalizeLegacyQuillHtml(value || ""),
        onUpdate: ({ editor: ed }) => {
            if (modeRef.current === "visual") {
                const html = ed.getHTML();
                onChangeRef.current(html);
            }
        },
        onTransaction: () => {
            setTick((t) => t + 1);
        },
        onSelectionUpdate: ({ editor: ed }) => {
            if (ed.isActive("image")) {
                const attrs = ed.getAttributes("image");
                setSelectedWidthDraft((attrs.width as string) || "100%");
                setSelectedAltDraft((attrs.alt as string) || "");
            }
            setTick((t) => t + 1);
        },
        editorProps: {
            handlePaste: (_view, event) => {
                const clipboard = event.clipboardData;
                if (!clipboard) return false;

                const imageFile = Array.from(clipboard.files || []).find((f) =>
                    f.type.startsWith("image/"),
                );
                if (imageFile) {
                    event.preventDefault();
                    const toastId = toast.loading("Processing pasted image...");
                    uploadRef
                        .current(imageFile)
                        .then((url) => {
                            editor
                                ?.chain()
                                .focus()
                                .insertContent({
                                    type: "image",
                                    attrs: { src: url, width: "100%", align: "center" },
                                })
                                .run();
                            toast.success("Image pasted into article body", { id: toastId });
                        })
                        .catch((err) => {
                            toast.error(
                                (err as Error)?.message || "Failed to process pasted image",
                                { id: toastId },
                            );
                        });
                    return true;
                }

                const rawHtml = clipboard.getData("text/html");
                const plainText = clipboard.getData("text/plain");

                if (
                    plainText &&
                    (!rawHtml || isCodeOrPlainHtmlWrapper(rawHtml)) &&
                    (looksLikeHtmlInput(plainText) || looksLikeMarkdownInput(plainText))
                ) {
                    event.preventDefault();
                    const { html, mode: detected } = detectAndConvertPlainPaste(plainText);
                    if (html) {
                        editor?.chain().focus().insertContent(html).run();
                        if (detected === "markdown") {
                            toast.success("Converted pasted Markdown into rich content");
                        } else if (detected === "html") {
                            toast.success("Inserted pasted HTML into editor");
                        }
                    }
                    return true;
                }

                if (rawHtml) {
                    event.preventDefault();
                    const cleaned = normalizePastedHtml(rawHtml);
                    if (cleaned.trim()) {
                        editor?.chain().focus().insertContent(cleaned).run();
                    } else if (plainText) {
                        const { html } = detectAndConvertPlainPaste(plainText);
                        if (html) editor?.chain().focus().insertContent(html).run();
                    }
                    return true;
                }

                if (plainText && plainText.includes("\n")) {
                    event.preventDefault();
                    const { html } = detectAndConvertPlainPaste(plainText);
                    if (html) editor?.chain().focus().insertContent(html).run();
                    return true;
                }

                return false;
            },
        },
    });

    useEffect(() => {
        if (!editor || mode !== "visual") return;
        const normalizedIncoming = normalizeLegacyQuillHtml(value || "");
        const currentEditorHtml = editor.getHTML();
        if (
            normalizedIncoming !== currentEditorHtml &&
            (normalizedIncoming || currentEditorHtml !== "<p></p>")
        ) {
            editor.commands.setContent(normalizedIncoming, { emitUpdate: false });
        }
    }, [editor, value, mode]);

    const getScrollElement = (targetMode: EditorMode): HTMLElement | null => {
        if (targetMode === "visual") return visualContainerRef.current;
        if (targetMode === "preview") return previewContainerRef.current;
        if (targetMode === "markdown") return markdownTextareaRef.current;
        return htmlTextareaRef.current;
    };

    useEffect(() => {
        const pending = pendingScrollRestoreRef.current;
        if (!pending) return;

        const applyScroll = () => {
            const target = getScrollElement(mode);
            if (target) {
                const maxScroll = Math.max(0, target.scrollHeight - target.clientHeight);
                target.scrollTop = Math.round(pending.ratio * maxScroll);
            }
            if (typeof window !== "undefined" && Math.abs(window.scrollY - pending.windowY) > 1) {
                window.scrollTo({ top: pending.windowY, behavior: "auto" });
            }
        };

        applyScroll();
        let raf2 = 0;
        const raf1 = requestAnimationFrame(() => {
            applyScroll();
            raf2 = requestAnimationFrame(() => {
                applyScroll();
                pendingScrollRestoreRef.current = null;
            });
        });

        return () => {
            cancelAnimationFrame(raf1);
            if (raf2) cancelAnimationFrame(raf2);
        };
    }, [mode]);

    const switchMode = (nextMode: EditorMode) => {
        if (nextMode === mode) return;

        const prevEl = getScrollElement(mode);
        const maxPrev = prevEl ? Math.max(0, prevEl.scrollHeight - prevEl.clientHeight) : 0;
        const scrollRatio = prevEl && maxPrev > 0 ? prevEl.scrollTop / maxPrev : 0;
        pendingScrollRestoreRef.current = {
            ratio: scrollRatio,
            windowY: typeof window !== "undefined" ? window.scrollY : 0,
        };

        if (mode !== "preview") {
            lastEditorModeRef.current = mode;
        }

        let latestHtml = valueRef.current || "";
        if (mode === "visual" && editor) {
            latestHtml = editor.getHTML();
            onChange(latestHtml);
        } else if (mode === "markdown") {
            latestHtml = markdownToHtml(markdownText);
            onChange(latestHtml);
        } else if (mode === "html") {
            latestHtml = sanitizeBlogHtml(htmlText);
            onChange(latestHtml);
        }

        if (nextMode === "markdown") {
            setMarkdownText(htmlToMarkdown(latestHtml));
            setMdHistory({ past: [], future: [] });
        } else if (nextMode === "html") {
            setHtmlText(formatHtmlForTextarea(latestHtml));
            setHtmlHistory({ past: [], future: [] });
        } else if (nextMode === "visual" && editor && (mode === "markdown" || mode === "html")) {
            const cleaned = normalizeLegacyQuillHtml(sanitizeBlogHtml(latestHtml));
            editor.commands.setContent(cleaned, { emitUpdate: false });
        }

        setShowImagePanel(false);
        setShowLinkPanel(false);
        setShowTablePanel(false);
        setShowColorPicker(false);
        setMode(nextMode);
    };

    const commitSourceText = (
        targetMode: "markdown" | "html",
        nextText: string,
        selStart?: number,
        selEnd?: number,
        recordHistory = true,
    ) => {
        const ref = targetMode === "markdown" ? markdownTextareaRef : htmlTextareaRef;
        const el = ref.current;
        const prevScroll = el ? el.scrollTop : 0;

        if (targetMode === "markdown") {
            if (recordHistory && nextText !== markdownText) {
                setMdHistory((h) => ({
                    past: [...h.past.slice(-49), markdownText],
                    future: [],
                }));
            }
            setMarkdownText(nextText);
            onChange(markdownToHtml(nextText));
        } else {
            if (recordHistory && nextText !== htmlText) {
                setHtmlHistory((h) => ({
                    past: [...h.past.slice(-49), htmlText],
                    future: [],
                }));
            }
            setHtmlText(nextText);
            onChange(sanitizeBlogHtml(nextText));
        }

        if (el && selStart !== undefined && selEnd !== undefined) {
            requestAnimationFrame(() => {
                el.focus({ preventScroll: true });
                el.setSelectionRange(selStart, selEnd);
                el.scrollTop = prevScroll;
            });
        }
    };

    const applySourceTransform = (
        fn: (src: string, start: number, end: number) => TextareaEditResult,
    ) => {
        if (mode !== "markdown" && mode !== "html") return;
        const ref = mode === "markdown" ? markdownTextareaRef : htmlTextareaRef;
        const current = mode === "markdown" ? markdownText : htmlText;
        const el = ref.current;
        const start = el ? el.selectionStart : current.length;
        const end = el ? el.selectionEnd : current.length;
        const res = fn(current, start, end);
        commitSourceText(mode, res.text, res.selectionStart, res.selectionEnd);
    };

    const handleSourceUndoRedo = (dir: "undo" | "redo") => {
        if (mode === "markdown") {
            if (dir === "undo" && mdHistory.past.length > 0) {
                const prev = mdHistory.past[mdHistory.past.length - 1];
                setMdHistory((h) => ({
                    past: h.past.slice(0, -1),
                    future: [markdownText, ...h.future],
                }));
                setMarkdownText(prev);
                onChange(markdownToHtml(prev));
            } else if (dir === "redo" && mdHistory.future.length > 0) {
                const next = mdHistory.future[0];
                setMdHistory((h) => ({
                    past: [...h.past, markdownText],
                    future: h.future.slice(1),
                }));
                setMarkdownText(next);
                onChange(markdownToHtml(next));
            }
        } else if (mode === "html") {
            if (dir === "undo" && htmlHistory.past.length > 0) {
                const prev = htmlHistory.past[htmlHistory.past.length - 1];
                setHtmlHistory((h) => ({
                    past: h.past.slice(0, -1),
                    future: [htmlText, ...h.future],
                }));
                setHtmlText(prev);
                onChange(sanitizeBlogHtml(prev));
            } else if (dir === "redo" && htmlHistory.future.length > 0) {
                const next = htmlHistory.future[0];
                setHtmlHistory((h) => ({
                    past: [...h.past, htmlText],
                    future: h.future.slice(1),
                }));
                setHtmlText(next);
                onChange(sanitizeBlogHtml(next));
            }
        }
    };

    const toggleVisualList = (kind: "bulletList" | "orderedList") => {
        if (!editor) return;
        const toggleFn = () =>
            kind === "bulletList"
                ? editor.chain().focus().toggleBulletList().run()
                : editor.chain().focus().toggleOrderedList().run();

        if (editor.isActive("listItem")) {
            toggleFn();
            return;
        }

        const { from, to } = editor.state.selection;
        let maxIndent = 0;
        editor.state.doc.nodesBetween(from, to, (node) => {
            if (
                (node.type.name === "paragraph" ||
                    node.type.name === "heading" ||
                    node.type.name === "blockquote") &&
                Number(node.attrs.indent || 0) > maxIndent
            ) {
                maxIndent = Number(node.attrs.indent || 0);
            }
        });

        if (maxIndent > 0) {
            editor
                .chain()
                .focus()
                .updateAttributes("paragraph", { indent: 0 })
                .updateAttributes("heading", { indent: 0 })
                .updateAttributes("blockquote", { indent: 0 })
                .run();
        }

        toggleFn();

        if (maxIndent > 0) {
            const nestedUnderPrev = nestCurrentListItemsIntoPreviousList(editor);
            if (!nestedUnderPrev) {
                editor.chain().focus().updateAttributes(kind, { indent: maxIndent }).run();
            }
        }
    };

    const adjustVisualIndent = (delta: 1 | -1) => {
        if (!editor) return;
        if (editor.isActive("listItem")) {
            if (delta > 0) {
                if (editor.chain().focus().sinkListItem("listItem").run()) return;
                if (nestCurrentListItemsIntoPreviousList(editor)) return;
                const enclosing = findEnclosingRootList(editor);
                if (enclosing) {
                    const curr = Number(enclosing.node.attrs.indent || 0);
                    editor
                        .chain()
                        .focus()
                        .updateAttributes(enclosing.typeName, { indent: Math.min(6, curr + 1) })
                        .run();
                }
                return;
            }
            const enclosing = findEnclosingRootList(editor);
            if (enclosing && !hasParentListAncestor(editor)) {
                const curr = Number(enclosing.node.attrs.indent || 0);
                if (curr > 0) {
                    editor
                        .chain()
                        .focus()
                        .updateAttributes(enclosing.typeName, { indent: Math.max(0, curr - 1) })
                        .run();
                    return;
                }
            }
            editor.chain().focus().liftListItem("listItem").run();
            return;
        }

        const blockType = editor.isActive("heading")
            ? "heading"
            : editor.isActive("blockquote")
              ? "blockquote"
              : "paragraph";
        const current = Number(editor.getAttributes(blockType).indent || 0);
        const next = Math.min(6, Math.max(0, current + delta));
        editor.chain().focus().updateAttributes(blockType, { indent: next }).run();
    };

    const insertAtTextarea = (snippet: string, isMarkdownMode: boolean) => {
        const ref = isMarkdownMode ? markdownTextareaRef : htmlTextareaRef;
        const current = isMarkdownMode ? markdownText : htmlText;
        const el = ref.current;
        const start = el ? el.selectionStart : current.length;
        const end = el ? el.selectionEnd : current.length;
        const next = current.slice(0, start) + snippet + current.slice(end);
        commitSourceText(
            isMarkdownMode ? "markdown" : "html",
            next,
            start + snippet.length,
            start + snippet.length,
        );
    };

    const insertImageIntoActiveMode = (
        src: string,
        alt: string,
        width: string,
        align: ImageAlign,
    ) => {
        const normalizedWidth = normalizeImageWidth(width);
        if (mode === "visual" && editor) {
            editor
                .chain()
                .focus()
                .insertContent({
                    type: "image",
                    attrs: {
                        src,
                        alt: alt || "",
                        width: normalizedWidth,
                        align,
                    },
                })
                .run();
        } else if (mode === "markdown") {
            const safeAlt = alt.replace(/"/g, "&quot;");
            const snippet =
                normalizedWidth || align !== "left"
                    ? `\n<img src="${src}" alt="${safeAlt}"${normalizedWidth ? ` data-width="${normalizedWidth}"` : ""} data-align="${align}" style="${buildImageStyle(normalizedWidth, align)}" />\n`
                    : `\n![${alt}](${src})\n`;
            insertAtTextarea(snippet, true);
        } else if (mode === "html") {
            const safeAlt = alt.replace(/"/g, "&quot;");
            const snippet = `\n<img src="${src}" alt="${safeAlt}"${normalizedWidth ? ` data-width="${normalizedWidth}"` : ""} data-align="${align}" style="${buildImageStyle(normalizedWidth, align)}" />\n`;
            insertAtTextarea(snippet, false);
        }
    };

    const handleBodyImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            toast.error("Please select an image file (PNG, JPG, WEBP, GIF, SVG)");
            return;
        }
        try {
            setIsUploadingBodyImage(true);
            const url = await onUploadImage(file);
            insertImageIntoActiveMode(url, imgAltInput, imgWidthInput, imgAlignInput);
            setShowImagePanel(false);
            setImgUrlInput("");
            setImgAltInput("");
            toast.success("Image inserted into article body");
        } catch (err) {
            toast.error((err as Error)?.message || "Failed to upload image");
        } finally {
            setIsUploadingBodyImage(false);
        }
    };

    const handleInsertImageByUrl = () => {
        const trimmed = imgUrlInput.trim();
        if (!trimmed) {
            toast.error("Enter an image URL or upload an image file");
            return;
        }
        insertImageIntoActiveMode(trimmed, imgAltInput, imgWidthInput, imgAlignInput);
        setShowImagePanel(false);
        setImgUrlInput("");
        setImgAltInput("");
    };

    const handleInsertTable = () => {
        const r = Math.min(20, Math.max(1, parseInt(tableRows, 10) || 3));
        const c = Math.min(10, Math.max(1, parseInt(tableCols, 10) || 3));
        if (mode === "visual" && editor) {
            editor.chain().focus().insertTable({ rows: r, cols: c, withHeaderRow: true }).run();
        } else if (mode === "markdown") {
            const headers = `| ${Array.from({ length: c }, (_, i) => `Column ${i + 1}`).join(" | ")} |`;
            const divider = `| ${Array.from({ length: c }, () => ":---").join(" | ")} |`;
            const bodyRows = Array.from(
                { length: Math.max(1, r - 1) },
                () => `| ${Array.from({ length: c }, () => "Cell").join(" | ")} |`,
            ).join("\n");
            insertAtTextarea(`\n${headers}\n${divider}\n${bodyRows}\n`, true);
        } else if (mode === "html") {
            const ths = Array.from({ length: c }, (_, i) => `      <th>Header ${i + 1}</th>`).join("\n");
            const tds = Array.from({ length: c }, () => `      <td>Value</td>`).join("\n");
            const trs = Array.from(
                { length: Math.max(1, r - 1) },
                () => `    <tr>\n${tds}\n    </tr>`,
            ).join("\n");
            const snippet = `\n<table>\n  <thead>\n    <tr>\n${ths}\n    </tr>\n  </thead>\n  <tbody>\n${trs}\n  </tbody>\n</table>\n`;
            insertAtTextarea(snippet, false);
        }
        setShowTablePanel(false);
    };

    const applySelectedImageAttrs = (
        next: Partial<{ width: string | null; align: ImageAlign | null; alt: string }>,
    ) => {
        if (!editor) return;
        editor.chain().focus().updateAttributes("image", next).run();
    };

    const openLinkPopover = () => {
        if (mode === "visual" && editor) {
            setLinkUrlInput((editor.getAttributes("link").href as string) || "");
        } else {
            setLinkUrlInput("");
        }
        setShowLinkPanel((v) => !v);
        setShowImagePanel(false);
        setShowTablePanel(false);
        setShowColorPicker(false);
    };

    const applyLink = () => {
        const url = linkUrlInput.trim();
        if (mode === "visual" && editor) {
            if (!url) {
                editor.chain().focus().extendMarkRange("link").unsetLink().run();
            } else {
                const normalized = /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(url)
                    ? url
                    : `https://${url}`;
                editor
                    .chain()
                    .focus()
                    .extendMarkRange("link")
                    .setLink({ href: normalized, target: "_blank" })
                    .run();
            }
        } else if (mode === "markdown" && url) {
            const normalized = /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(url)
                ? url
                : `https://${url}`;
            applySourceTransform((src, s, e) =>
                wrapSourceSelection(src, s, e, "[", `](${normalized})`, "Link Text"),
            );
        } else if (mode === "html" && url) {
            const normalized = /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(url)
                ? url
                : `https://${url}`;
            applySourceTransform((src, s, e) =>
                wrapSourceSelection(
                    src,
                    s,
                    e,
                    `<a href="${normalized}" target="_blank" rel="noopener noreferrer">`,
                    "</a>",
                    "Link Text",
                ),
            );
        }
        setShowLinkPanel(false);
    };

    const handleToolbarHeading = (level: 0 | 1 | 2 | 3 | 4) => {
        if (mode === "visual" && editor) {
            if (level === 0) editor.chain().focus().setParagraph().run();
            else editor.chain().focus().toggleHeading({ level }).run();
        } else if (mode === "markdown") {
            applySourceTransform((src, s, e) => applyMarkdownHeading(src, s, e, level));
        } else if (mode === "html") {
            const tag = level === 0 ? "p" : `h${level}`;
            applySourceTransform((src, s, e) =>
                wrapSourceSelection(src, s, e, `<${tag}>`, `</${tag}>`, level === 0 ? "Paragraph" : "Heading"),
            );
        }
    };

    const handleToolbarInline = (
        kind: "bold" | "italic" | "underline" | "strike" | "code",
    ) => {
        if (mode === "visual" && editor) {
            const chain = editor.chain().focus();
            if (kind === "bold") chain.toggleBold().run();
            else if (kind === "italic") chain.toggleItalic().run();
            else if (kind === "underline") chain.toggleUnderline().run();
            else if (kind === "strike") chain.toggleStrike().run();
            else chain.toggleCode().run();
        } else if (mode === "markdown") {
            const map = {
                bold: ["**", "**", "bold text"],
                italic: ["*", "*", "italic text"],
                underline: ["<u>", "</u>", "underlined text"],
                strike: ["~~", "~~", "strikethrough"],
                code: ["`", "`", "code"],
            } as const;
            const [pre, suf, ph] = map[kind];
            applySourceTransform((src, s, e) => wrapSourceSelection(src, s, e, pre, suf, ph));
        } else if (mode === "html") {
            const map = {
                bold: ["<strong>", "</strong>", "bold text"],
                italic: ["<em>", "</em>", "italic text"],
                underline: ["<u>", "</u>", "underlined text"],
                strike: ["<s>", "</s>", "strikethrough"],
                code: ["<code>", "</code>", "code"],
            } as const;
            const [pre, suf, ph] = map[kind];
            applySourceTransform((src, s, e) => wrapSourceSelection(src, s, e, pre, suf, ph));
        }
    };

    const handleToolbarList = (kind: "bullet" | "ordered" | "quote") => {
        if (mode === "visual" && editor) {
            if (kind === "bullet") toggleVisualList("bulletList");
            else if (kind === "ordered") toggleVisualList("orderedList");
            else editor.chain().focus().toggleBlockquote().run();
        } else if (mode === "markdown") {
            applySourceTransform((src, s, e) => applyMarkdownList(src, s, e, kind));
        } else if (mode === "html") {
            if (kind === "quote") {
                applySourceTransform((src, s, e) =>
                    wrapSourceSelection(src, s, e, "<blockquote>\n  <p>", "</p>\n</blockquote>", "Quote"),
                );
            } else {
                const tag = kind === "bullet" ? "ul" : "ol";
                applySourceTransform((src, s, e) =>
                    transformSourceLines(src, s, e, (lines) => {
                        const items = lines.map((l) => `  <li>${l.trim() || "List item"}</li>`);
                        return [`<${tag}>`, ...items, `</${tag}>`];
                    }),
                );
            }
        }
    };

    const handleToolbarIndent = (delta: 1 | -1) => {
        if (mode === "visual") {
            adjustVisualIndent(delta);
        } else if (mode === "markdown") {
            applySourceTransform((src, s, e) => applyMarkdownIndent(src, s, e, delta));
        } else if (mode === "html") {
            applySourceTransform((src, s, e) =>
                delta > 0
                    ? wrapSourceSelection(src, s, e, '<div style="margin-left: 2rem">\n  ', "\n</div>", "Indented content")
                    : applyMarkdownIndent(src, s, e, -1),
            );
        }
    };

    const handleToolbarAlign = (align: "left" | "center" | "right" | "justify") => {
        if (mode === "visual" && editor) {
            editor.chain().focus().setTextAlign(align).run();
        } else {
            applySourceTransform((src, s, e) =>
                wrapSourceSelection(
                    src,
                    s,
                    e,
                    `<p style="text-align: ${align}">`,
                    "</p>",
                    "Aligned text",
                ),
            );
        }
    };

    const handleToolbarColor = (hex: string) => {
        if (mode === "visual" && editor) {
            if (!hex) editor.chain().focus().unsetColor().run();
            else editor.chain().focus().setColor(hex).run();
        } else if (hex) {
            applySourceTransform((src, s, e) =>
                wrapSourceSelection(src, s, e, `<span style="color: ${hex}">`, "</span>", "Colored text"),
            );
        }
        setShowColorPicker(false);
    };

    const isImageSelected = Boolean(editor && mode === "visual" && editor.isActive("image"));
    const isTableActive = Boolean(editor && mode === "visual" && editor.isActive("table"));
    const selectedImageAttrs = isImageSelected && editor ? editor.getAttributes("image") : {};

    const currentBlockType = editor?.isActive("heading")
        ? "heading"
        : editor?.isActive("blockquote")
          ? "blockquote"
          : "paragraph";
    const currentBlockIndent = editor ? Number(editor.getAttributes(currentBlockType).indent || 0) : 0;

    const canUndo =
        mode === "visual"
            ? Boolean(editor?.can().undo())
            : mode === "markdown"
              ? mdHistory.past.length > 0
              : htmlHistory.past.length > 0;
    const canRedo =
        mode === "visual"
            ? Boolean(editor?.can().redo())
            : mode === "markdown"
              ? mdHistory.future.length > 0
              : htmlHistory.future.length > 0;

    const canIndent =
        mode === "visual"
            ? Boolean(editor && (editor.isActive("listItem") || currentBlockIndent < 6))
            : true;
    const canOutdent =
        mode === "visual"
            ? Boolean(editor && (editor.isActive("listItem") || currentBlockIndent > 0))
            : true;

    const currentHeadingValue =
        mode !== "visual"
            ? "0"
            : editor?.isActive("heading", { level: 1 })
              ? "1"
              : editor?.isActive("heading", { level: 2 })
                ? "2"
                : editor?.isActive("heading", { level: 3 })
                  ? "3"
                  : editor?.isActive("heading", { level: 4 })
                    ? "4"
                    : "0";

    return (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            {/* Mode Switcher Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-100/90 border-b border-slate-200">
                <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 shadow-2xs">
                    {(
                        [
                            { id: "visual", label: "Visual", icon: Sparkles },
                            { id: "markdown", label: "Markdown", icon: FileText },
                            { id: "html", label: "HTML", icon: FileCode2 },
                            { id: "preview", label: "Preview", icon: Eye },
                        ] as const
                    ).map((tab) => {
                        const Icon = tab.icon;
                        const active = mode === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => switchMode(tab.id)}
                                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all ${
                                    active
                                        ? "bg-blue-700 text-white shadow-xs"
                                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                }`}>
                                <Icon className="w-3.5 h-3.5" />
                                <span>{tab.label}</span>
                            </button>
                        );
                    })}
                </div>

                <div className="flex items-center gap-2 ml-auto">
                    <div className="text-[11px] text-slate-500 hidden xl:flex items-center gap-2">
                        {mode === "visual" && (
                            <span>
                                Tab / Indent: nest bullets inside numbered lists • Shift+Enter: soft break • Paste Word/Excel directly
                            </span>
                        )}
                        {mode === "markdown" && (
                            <span>
                                Full GFM Markdown: Tab indents 3 spaces • Tables (| A | B |) • Inline HTML &lt;img&gt;
                            </span>
                        )}
                        {mode === "html" && (
                            <span>
                                Direct sanitized HTML: tables, custom divs, images with width &amp; styles
                            </span>
                        )}
                        {mode === "preview" && <span>Exact published article formatting preview</span>}
                    </div>
                    {onPopOut && (
                        <button
                            type="button"
                            onClick={onPopOut}
                            title="Pop out editor into a standalone window"
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 flex items-center gap-1.5 transition-colors shadow-2xs shrink-0">
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Pop Out</span>
                        </button>
                    )}
                </div>
            </div>

            {mode === "preview" ? (
                <div className="bg-slate-50 border-b border-slate-200 px-3 py-2 flex items-center justify-between min-h-[45px]">
                    <span className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-blue-600" />
                        Showing live article formatting &amp; spacing (scroll position synced)
                    </span>
                    <button
                        type="button"
                        onClick={() => switchMode(lastEditorModeRef.current)}
                        className="px-2.5 py-1 rounded-md text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 flex items-center gap-1">
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>
                            Back to{" "}
                            {lastEditorModeRef.current === "html"
                                ? "HTML"
                                : lastEditorModeRef.current === "markdown"
                                  ? "Markdown"
                                  : "Visual"}
                        </span>
                    </button>
                </div>
            ) : (
                <div className="bg-slate-50 border-b border-slate-200 px-3 py-2 flex flex-wrap items-center gap-1 min-h-[45px]">
                    <ToolbarIconBtn
                        onClick={() =>
                            mode === "visual"
                                ? editor?.chain().focus().undo().run()
                                : handleSourceUndoRedo("undo")
                        }
                        disabled={!canUndo}
                        title="Undo (Ctrl+Z)">
                        <Undo2 className="w-4 h-4" />
                    </ToolbarIconBtn>
                    <ToolbarIconBtn
                        onClick={() =>
                            mode === "visual"
                                ? editor?.chain().focus().redo().run()
                                : handleSourceUndoRedo("redo")
                        }
                        disabled={!canRedo}
                        title="Redo (Ctrl+Y)">
                        <Redo2 className="w-4 h-4" />
                    </ToolbarIconBtn>

                    <span className="w-[1px] h-5 bg-slate-300 mx-1" />

                    <select
                        aria-label="Heading level"
                        value={currentHeadingValue}
                        onChange={(e) =>
                            handleToolbarHeading(Number(e.target.value) as 0 | 1 | 2 | 3 | 4)
                        }
                        className="h-7 px-2 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:border-blue-500">
                        <option value="0">Normal Text</option>
                        <option value="1">Heading 1</option>
                        <option value="2">Heading 2</option>
                        <option value="3">Heading 3</option>
                        <option value="4">Heading 4</option>
                    </select>

                    <span className="w-[1px] h-5 bg-slate-300 mx-1" />

                    <ToolbarIconBtn
                        active={mode === "visual" && Boolean(editor?.isActive("bold"))}
                        onClick={() => handleToolbarInline("bold")}
                        title="Bold (Ctrl+B)">
                        <Bold className="w-4 h-4" />
                    </ToolbarIconBtn>
                    <ToolbarIconBtn
                        active={mode === "visual" && Boolean(editor?.isActive("italic"))}
                        onClick={() => handleToolbarInline("italic")}
                        title="Italic (Ctrl+I)">
                        <Italic className="w-4 h-4" />
                    </ToolbarIconBtn>
                    <ToolbarIconBtn
                        active={mode === "visual" && Boolean(editor?.isActive("underline"))}
                        onClick={() => handleToolbarInline("underline")}
                        title="Underline (Ctrl+U)">
                        <UnderlineIcon className="w-4 h-4" />
                    </ToolbarIconBtn>
                    <ToolbarIconBtn
                        active={mode === "visual" && Boolean(editor?.isActive("strike"))}
                        onClick={() => handleToolbarInline("strike")}
                        title="Strikethrough">
                        <Strikethrough className="w-4 h-4" />
                    </ToolbarIconBtn>
                    <ToolbarIconBtn
                        active={mode === "visual" && Boolean(editor?.isActive("code"))}
                        onClick={() => handleToolbarInline("code")}
                        title="Inline Code">
                        <Code className="w-4 h-4" />
                    </ToolbarIconBtn>

                    <div className="relative">
                        <ToolbarIconBtn
                            active={showColorPicker}
                            onClick={() => {
                                setShowColorPicker((v) => !v);
                                setShowLinkPanel(false);
                                setShowImagePanel(false);
                                setShowTablePanel(false);
                            }}
                            title="Text Color">
                            <Palette className="w-4 h-4" />
                        </ToolbarIconBtn>
                        {showColorPicker && (
                            <div className="absolute left-0 top-9 z-30 bg-white border border-slate-200 rounded-xl shadow-lg p-2 flex items-center gap-1.5">
                                {COLOR_SWATCHES.map((swatch) => (
                                    <button
                                        key={swatch.label}
                                        type="button"
                                        title={swatch.label}
                                        onClick={() => handleToolbarColor(swatch.value)}
                                        className="w-5 h-5 rounded-full border border-slate-300 flex items-center justify-center hover:scale-110 transition-transform"
                                        style={{
                                            backgroundColor: swatch.value || "#ffffff",
                                        }}>
                                        {!swatch.value && (
                                            <span className="text-[9px] text-slate-600 font-bold">
                                                ×
                                            </span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <span className="w-[1px] h-5 bg-slate-300 mx-1" />

                    <ToolbarIconBtn
                        active={mode === "visual" && Boolean(editor?.isActive("bulletList"))}
                        onClick={() => handleToolbarList("bullet")}
                        title="Bulleted List (click inside indented numbered item for nested bullets)">
                        <List className="w-4 h-4" />
                    </ToolbarIconBtn>
                    <ToolbarIconBtn
                        active={mode === "visual" && Boolean(editor?.isActive("orderedList"))}
                        onClick={() => handleToolbarList("ordered")}
                        title="Numbered List">
                        <ListOrdered className="w-4 h-4" />
                    </ToolbarIconBtn>
                    <ToolbarIconBtn
                        disabled={!canIndent}
                        onClick={() => handleToolbarIndent(1)}
                        title="Increase Indent / Nest Sub-list (Tab)">
                        <IndentIncrease className="w-4 h-4" />
                    </ToolbarIconBtn>
                    <ToolbarIconBtn
                        disabled={!canOutdent}
                        onClick={() => handleToolbarIndent(-1)}
                        title="Decrease Indent / Continue Outer Numbering (Shift+Tab)">
                        <IndentDecrease className="w-4 h-4" />
                    </ToolbarIconBtn>

                    <ToolbarIconBtn
                        active={mode === "visual" && Boolean(editor?.isActive("blockquote"))}
                        onClick={() => handleToolbarList("quote")}
                        title="Blockquote">
                        <Quote className="w-4 h-4" />
                    </ToolbarIconBtn>
                    <ToolbarIconBtn
                        active={mode === "visual" && Boolean(editor?.isActive("codeBlock"))}
                        onClick={() => {
                            if (mode === "visual" && editor) {
                                editor.chain().focus().toggleCodeBlock().run();
                            } else if (mode === "markdown") {
                                applySourceTransform((src, s, e) =>
                                    wrapSourceSelection(src, s, e, "\n```ts\n", "\n```\n", "// code here"),
                                );
                            } else {
                                applySourceTransform((src, s, e) =>
                                    wrapSourceSelection(src, s, e, "\n<pre><code>", "</code></pre>\n", "// code here"),
                                );
                            }
                        }}
                        title="Code Block">
                        <Code2 className="w-4 h-4" />
                    </ToolbarIconBtn>
                    <ToolbarIconBtn
                        onClick={() => {
                            if (mode === "visual" && editor) {
                                editor.chain().focus().setHorizontalRule().run();
                            } else if (mode === "markdown") {
                                insertAtTextarea("\n---\n", true);
                            } else {
                                insertAtTextarea("\n<hr />\n", false);
                            }
                        }}
                        title="Insert Horizontal Divider">
                        <Minus className="w-4 h-4" />
                    </ToolbarIconBtn>

                    <span className="w-[1px] h-5 bg-slate-300 mx-1" />

                    <ToolbarIconBtn
                        active={mode === "visual" && Boolean(editor?.isActive({ textAlign: "left" }))}
                        onClick={() => handleToolbarAlign("left")}
                        title="Align Left">
                        <AlignLeft className="w-4 h-4" />
                    </ToolbarIconBtn>
                    <ToolbarIconBtn
                        active={mode === "visual" && Boolean(editor?.isActive({ textAlign: "center" }))}
                        onClick={() => handleToolbarAlign("center")}
                        title="Align Center">
                        <AlignCenter className="w-4 h-4" />
                    </ToolbarIconBtn>
                    <ToolbarIconBtn
                        active={mode === "visual" && Boolean(editor?.isActive({ textAlign: "right" }))}
                        onClick={() => handleToolbarAlign("right")}
                        title="Align Right">
                        <AlignRight className="w-4 h-4" />
                    </ToolbarIconBtn>
                    <ToolbarIconBtn
                        active={mode === "visual" && Boolean(editor?.isActive({ textAlign: "justify" }))}
                        onClick={() => handleToolbarAlign("justify")}
                        title="Justify">
                        <AlignJustify className="w-4 h-4" />
                    </ToolbarIconBtn>

                    <span className="w-[1px] h-5 bg-slate-300 mx-1" />

                    <ToolbarIconBtn
                        active={(mode === "visual" && Boolean(editor?.isActive("link"))) || showLinkPanel}
                        onClick={openLinkPopover}
                        title="Insert / Edit Link">
                        <LinkIcon className="w-4 h-4" />
                    </ToolbarIconBtn>
                    {mode === "visual" && editor?.isActive("link") && (
                        <ToolbarIconBtn
                            onClick={() => editor.chain().focus().unsetLink().run()}
                            title="Remove Link">
                            <Unlink className="w-4 h-4 text-red-600" />
                        </ToolbarIconBtn>
                    )}

                    {mode === "markdown" && (
                        <>
                            <span className="w-[1px] h-5 bg-slate-300 mx-1" />
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                    insertAtTextarea(
                                        "\n1. First item\n   - Nested bullet\n   - Another bullet\n2. Second item\n",
                                        true,
                                    )
                                }
                                className="h-7 px-2 text-xs">
                                + Mixed List
                            </Button>
                        </>
                    )}

                    {mode === "html" && (
                        <>
                            <span className="w-[1px] h-5 bg-slate-300 mx-1" />
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                    insertAtTextarea(
                                        '\n<div class="bg-blue-50 border-l-4 border-blue-600 p-4 rounded-r-xl my-4">\n  <p><strong>Key Takeaway:</strong> Write highlighted notes here.</p>\n</div>\n',
                                        false,
                                    )
                                }
                                className="h-7 px-2 text-xs">
                                + Callout Box
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                    insertAtTextarea(
                                        '\n<figure>\n  <img src="https://..." alt="Caption" data-width="75%" data-align="center" style="width: 75%; max-width: 100%; height: auto; display: block; margin-left: auto; margin-right: auto;" />\n  <figcaption class="text-center text-xs text-slate-500 mt-1">Figure caption</figcaption>\n</figure>\n',
                                        false,
                                    )
                                }
                                className="h-7 px-2 text-xs">
                                + Figure
                            </Button>
                        </>
                    )}

                    <span className="w-[1px] h-5 bg-slate-300 mx-1" />

                    <button
                        type="button"
                        onClick={() => {
                            setShowImagePanel((v) => !v);
                            setShowTablePanel(false);
                            setShowLinkPanel(false);
                            setShowColorPicker(false);
                        }}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                            showImagePanel
                                ? "bg-blue-600 text-white"
                                : "text-slate-700 hover:bg-slate-200/80"
                        }`}>
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>Insert Image</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setShowTablePanel((v) => !v);
                            setShowImagePanel(false);
                            setShowLinkPanel(false);
                            setShowColorPicker(false);
                        }}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                            showTablePanel
                                ? "bg-blue-600 text-white"
                                : "text-slate-700 hover:bg-slate-200/80"
                        }`}>
                        <TableIcon className="w-3.5 h-3.5" />
                        <span>Insert Table</span>
                    </button>

                    {mode === "visual" && editor && (
                        <>
                            <span className="w-[1px] h-5 bg-slate-300 mx-1" />
                            <ToolbarIconBtn
                                onClick={() =>
                                    editor.chain().focus().clearNodes().unsetAllMarks().run()
                                }
                                title="Clear Formatting">
                                <RemoveFormatting className="w-4 h-4" />
                            </ToolbarIconBtn>
                        </>
                    )}
                </div>
            )}

            {showLinkPanel && mode !== "preview" && (
                <div className="bg-blue-50/70 border-b border-blue-200 px-3 py-2 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-blue-900">Link URL:</span>
                    <Input
                        value={linkUrlInput}
                        onChange={(e) => setLinkUrlInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.preventDefault();
                                applyLink();
                            }
                        }}
                        placeholder="https://example.com"
                        className="h-7 w-64 text-xs bg-white"
                    />
                    <Button type="button" size="sm" onClick={applyLink} className="h-7 text-xs px-3">
                        <Check className="w-3.5 h-3.5 mr-1" />
                        Apply
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setShowLinkPanel(false)}
                        className="h-7 text-xs px-2">
                        <X className="w-3.5 h-3.5" />
                    </Button>
                </div>
            )}

            {showImagePanel && mode !== "preview" && (
                <div className="bg-blue-50/70 border-b border-blue-200 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-blue-950 flex items-center gap-1.5">
                            <ImagePlus className="w-4 h-4 text-blue-600" />
                            Insert Image into Article Body
                        </span>
                        <button
                            type="button"
                            onClick={() => setShowImagePanel(false)}
                            className="text-slate-500 hover:text-slate-800 p-0.5">
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
                        <div className="md:col-span-5">
                            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                                Image URL
                            </label>
                            <Input
                                value={imgUrlInput}
                                onChange={(e) => setImgUrlInput(e.target.value)}
                                placeholder="https://... or upload on the right"
                                className="h-8 text-xs bg-white"
                            />
                        </div>
                        <div className="md:col-span-3">
                            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                                Alt Text (Optional)
                            </label>
                            <Input
                                value={imgAltInput}
                                onChange={(e) => setImgAltInput(e.target.value)}
                                placeholder="Describe image..."
                                className="h-8 text-xs bg-white"
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                                Width (%, px, auto)
                            </label>
                            <Input
                                value={imgWidthInput}
                                onChange={(e) => setImgWidthInput(e.target.value)}
                                placeholder="e.g. 60% or 450px"
                                className="h-8 text-xs bg-white font-mono"
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                                Align
                            </label>
                            <div className="flex rounded-md border border-slate-200 bg-white overflow-hidden h-8">
                                {(["left", "center", "right"] as const).map((al) => (
                                    <button
                                        key={al}
                                        type="button"
                                        onClick={() => setImgAlignInput(al)}
                                        className={`flex-1 text-[11px] font-semibold capitalize ${
                                            imgAlignInput === al
                                                ? "bg-blue-600 text-white"
                                                : "text-slate-600 hover:bg-slate-50"
                                        }`}>
                                        {al}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[11px] text-slate-500 font-medium">Width presets:</span>
                            {WIDTH_PRESETS.map((preset) => (
                                <button
                                    key={preset}
                                    type="button"
                                    onClick={() => setImgWidthInput(preset)}
                                    className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                                        imgWidthInput === preset
                                            ? "bg-blue-600 text-white border-blue-600"
                                            : "bg-white text-slate-600 border-slate-200 hover:border-blue-400"
                                    }`}>
                                    {preset}
                                </button>
                            ))}
                        </div>

                        <div className="flex items-center gap-2">
                            <label
                                className={`cursor-pointer inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold bg-white border border-blue-300 text-blue-700 hover:bg-blue-50 ${
                                    isUploadingBodyImage ? "opacity-60 pointer-events-none" : ""
                                }`}>
                                <Upload className="w-3.5 h-3.5" />
                                <span>{isUploadingBodyImage ? "Uploading..." : "Upload File"}</span>
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleBodyImageFileUpload}
                                    className="hidden"
                                />
                            </label>
                            <Button
                                type="button"
                                size="sm"
                                onClick={handleInsertImageByUrl}
                                className="h-8 text-xs px-3 bg-blue-600 hover:bg-blue-700 text-white">
                                <Plus className="w-3.5 h-3.5 mr-1" />
                                Insert URL
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {showTablePanel && mode !== "preview" && (
                <div className="bg-blue-50/70 border-b border-blue-200 px-3 py-2 flex flex-wrap items-center gap-3">
                    <span className="text-xs font-bold text-blue-950 flex items-center gap-1.5">
                        <TableIcon className="w-4 h-4 text-blue-600" />
                        Insert Table:
                    </span>
                    <div className="flex items-center gap-1.5 text-xs">
                        <label className="text-slate-600 font-medium">Rows</label>
                        <Input
                            type="number"
                            min={1}
                            max={20}
                            value={tableRows}
                            onChange={(e) => setTableRows(e.target.value)}
                            className="h-7 w-16 text-xs bg-white"
                        />
                    </div>
                    <div className="flex items-center gap-1.5 text-xs">
                        <label className="text-slate-600 font-medium">Columns</label>
                        <Input
                            type="number"
                            min={1}
                            max={10}
                            value={tableCols}
                            onChange={(e) => setTableCols(e.target.value)}
                            className="h-7 w-16 text-xs bg-white"
                        />
                    </div>
                    <Button
                        type="button"
                        size="sm"
                        onClick={handleInsertTable}
                        className="h-7 text-xs px-3 bg-blue-600 hover:bg-blue-700 text-white">
                        Create Table
                    </Button>
                    <button
                        type="button"
                        onClick={() => setShowTablePanel(false)}
                        className="ml-auto text-slate-500 hover:text-slate-800 p-0.5">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {isImageSelected && (
                <div className="bg-indigo-50/90 border-b border-indigo-200 px-3 py-2 flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="font-bold text-indigo-950">Selected Image Size:</span>
                    <div className="flex items-center gap-1">
                        {WIDTH_PRESETS.map((preset) => (
                            <button
                                key={preset}
                                type="button"
                                onClick={() => {
                                    setSelectedWidthDraft(preset);
                                    applySelectedImageAttrs({ width: preset });
                                }}
                                className={`px-2 py-0.5 rounded font-semibold border ${
                                    selectedImageAttrs.width === preset
                                        ? "bg-indigo-600 text-white border-indigo-600"
                                        : "bg-white text-indigo-800 border-indigo-200 hover:border-indigo-400"
                                }`}>
                                {preset}
                            </button>
                        ))}
                        <button
                            type="button"
                            onClick={() => {
                                setSelectedWidthDraft("auto");
                                applySelectedImageAttrs({ width: null });
                            }}
                            className={`px-2 py-0.5 rounded font-semibold border ${
                                !selectedImageAttrs.width
                                    ? "bg-indigo-600 text-white border-indigo-600"
                                    : "bg-white text-indigo-800 border-indigo-200 hover:border-indigo-400"
                            }`}>
                            Auto
                        </button>
                    </div>

                    <div className="flex items-center gap-1">
                        <Input
                            value={selectedWidthDraft}
                            onChange={(e) => setSelectedWidthDraft(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                    e.preventDefault();
                                    applySelectedImageAttrs({
                                        width: normalizeImageWidth(selectedWidthDraft),
                                    });
                                }
                            }}
                            placeholder="450px or 65%"
                            className="h-7 w-24 text-xs bg-white font-mono"
                        />
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                                applySelectedImageAttrs({
                                    width: normalizeImageWidth(selectedWidthDraft),
                                })
                            }
                            className="h-7 px-2 text-xs bg-white">
                            Set
                        </Button>
                    </div>

                    <div className="flex items-center gap-1 border-l border-indigo-200 pl-2">
                        {(["left", "center", "right"] as const).map((al) => (
                            <button
                                key={al}
                                type="button"
                                onClick={() => applySelectedImageAttrs({ align: al })}
                                className={`px-2 py-0.5 rounded font-semibold capitalize border ${
                                    selectedImageAttrs.align === al
                                        ? "bg-indigo-600 text-white border-indigo-600"
                                        : "bg-white text-indigo-800 border-indigo-200 hover:border-indigo-400"
                                }`}>
                                {al}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-1 border-l border-indigo-200 pl-2">
                        <Input
                            value={selectedAltDraft}
                            onChange={(e) => {
                                setSelectedAltDraft(e.target.value);
                                applySelectedImageAttrs({ alt: e.target.value });
                            }}
                            placeholder="Alt text..."
                            className="h-7 w-32 text-xs bg-white"
                        />
                    </div>

                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => editor?.chain().focus().deleteSelection().run()}
                        className="h-7 px-2 text-xs text-red-600 hover:bg-red-50 ml-auto"
                        title="Remove Selected Image">
                        <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                </div>
            )}

            {isTableActive && editor && (
                <div className="bg-amber-50/90 border-b border-amber-200 px-3 py-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-bold text-amber-950 mr-1">Table:</span>
                    <button
                        type="button"
                        onClick={() => editor.chain().focus().addColumnBefore().run()}
                        className="px-2 py-0.5 rounded bg-white border border-amber-200 hover:bg-amber-100 font-semibold text-slate-700">
                        + Col Left
                    </button>
                    <button
                        type="button"
                        onClick={() => editor.chain().focus().addColumnAfter().run()}
                        className="px-2 py-0.5 rounded bg-white border border-amber-200 hover:bg-amber-100 font-semibold text-slate-700">
                        + Col Right
                    </button>
                    <button
                        type="button"
                        onClick={() => editor.chain().focus().deleteColumn().run()}
                        className="px-2 py-0.5 rounded bg-white border border-amber-200 hover:bg-red-50 font-semibold text-red-700">
                        - Col
                    </button>
                    <span className="text-amber-300">|</span>
                    <button
                        type="button"
                        onClick={() => editor.chain().focus().addRowBefore().run()}
                        className="px-2 py-0.5 rounded bg-white border border-amber-200 hover:bg-amber-100 font-semibold text-slate-700">
                        + Row Above
                    </button>
                    <button
                        type="button"
                        onClick={() => editor.chain().focus().addRowAfter().run()}
                        className="px-2 py-0.5 rounded bg-white border border-amber-200 hover:bg-amber-100 font-semibold text-slate-700">
                        + Row Below
                    </button>
                    <button
                        type="button"
                        onClick={() => editor.chain().focus().deleteRow().run()}
                        className="px-2 py-0.5 rounded bg-white border border-amber-200 hover:bg-red-50 font-semibold text-red-700">
                        - Row
                    </button>
                    <span className="text-amber-300">|</span>
                    <button
                        type="button"
                        onClick={() => editor.chain().focus().toggleHeaderRow().run()}
                        className="px-2 py-0.5 rounded bg-white border border-amber-200 hover:bg-amber-100 font-semibold text-slate-700">
                        Header Row
                    </button>
                    {editor.can().mergeCells() && (
                        <button
                            type="button"
                            onClick={() => editor.chain().focus().mergeCells().run()}
                            className="px-2 py-0.5 rounded bg-white border border-amber-200 hover:bg-amber-100 font-semibold text-slate-700">
                            Merge Cells
                        </button>
                    )}
                    {editor.can().splitCell() && (
                        <button
                            type="button"
                            onClick={() => editor.chain().focus().splitCell().run()}
                            className="px-2 py-0.5 rounded bg-white border border-amber-200 hover:bg-amber-100 font-semibold text-slate-700">
                            Split Cell
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => editor.chain().focus().deleteTable().run()}
                        className="ml-auto px-2 py-0.5 rounded bg-white border border-red-200 hover:bg-red-50 font-semibold text-red-700">
                        Delete Table
                    </button>
                </div>
            )}

            {mode === "visual" && (
                <div
                    ref={visualContainerRef}
                    className={`blog-tiptap-editor bg-white overflow-y-auto ${
                        fullHeight ? "h-[calc(100vh-195px)] min-h-[420px]" : "h-[540px]"
                    }`}>
                    <EditorContent editor={editor} />
                </div>
            )}

            {mode === "markdown" && (
                <textarea
                    ref={markdownTextareaRef}
                    value={markdownText}
                    onKeyDown={(e) => {
                        if (e.key === "Tab") {
                            e.preventDefault();
                            applySourceTransform((src, s, end) =>
                                applyMarkdownIndent(src, s, end, e.shiftKey ? -1 : 1),
                            );
                        }
                    }}
                    onChange={(e) => commitSourceText("markdown", e.target.value)}
                    placeholder={"# Article Heading\n\n1. Main item\n   - Sub-bullet\n2. Continuing numbered item\n\n| Column 1 | Column 2 |\n| :--- | :--- |\n| Value 1 | Value 2 |\n\n<img src=\"...\" style=\"width: 60%;\" />"}
                    className={`w-full overflow-y-auto p-5 font-mono text-sm text-slate-800 bg-slate-50/40 focus:bg-white focus:outline-none leading-relaxed block ${
                        fullHeight ? "h-[calc(100vh-195px)] min-h-[420px]" : "h-[540px]"
                    }`}
                />
            )}

            {mode === "html" && (
                <textarea
                    ref={htmlTextareaRef}
                    value={htmlText}
                    onChange={(e) => commitSourceText("html", e.target.value)}
                    placeholder={"<h2>Article Section</h2>\n<p>Write or paste custom HTML here...</p>\n<img src=\"...\" style=\"width: 60%; display: block; margin: 0 auto;\" data-align=\"center\" />"}
                    className={`w-full overflow-y-auto p-5 font-mono text-xs text-slate-800 bg-slate-900/5 focus:bg-white focus:outline-none leading-relaxed block ${
                        fullHeight ? "h-[calc(100vh-195px)] min-h-[420px]" : "h-[540px]"
                    }`}
                />
            )}

            {mode === "preview" && (
                <div
                    ref={previewContainerRef}
                    className={`p-6 md:p-8 bg-white overflow-y-auto ${
                        fullHeight ? "h-[calc(100vh-195px)] min-h-[420px]" : "h-[540px]"
                    }`}>
                    {value.trim() ? (
                        <div
                            className="blog-content"
                            dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(value) }}
                        />
                    ) : (
                        <p className="text-sm text-slate-400 italic">
                            Nothing written yet. Switch back to Visual, Markdown, or HTML to add content.
                        </p>
                    )}
                </div>
            )}
        </div>
    );
};

export default RichBlogEditor;
