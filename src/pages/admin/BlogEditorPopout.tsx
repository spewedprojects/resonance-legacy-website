import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Check, ExternalLink, FileText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import RichBlogEditor from "@/components/admin/RichBlogEditor";
import { checkAuth } from "@/lib/auth";
import { processImageFile } from "@/lib/siteData";
import {
    POPOUT_CHANNEL_NAME,
    readPopoutSnapshot,
    stripHtmlToText,
    writePopoutSnapshot,
    type PopoutChannelMessage,
} from "@/lib/blog-content-utils";

const BlogEditorPopout = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const editorKey = searchParams.get("key") || "default";

    const [content, setContent] = useState("");
    const [title, setTitle] = useState("Article Editor");
    const [status, setStatus] = useState<"draft" | "published">("draft");
    const [isLiveSynced, setIsLiveSynced] = useState(false);

    const contentRef = useRef(content);
    contentRef.current = content;
    const titleRef = useRef(title);
    titleRef.current = title;
    const statusRef = useRef(status);
    statusRef.current = status;
    const hasEditedLocallyRef = useRef(false);
    const channelRef = useRef<BroadcastChannel | null>(null);

    useEffect(() => {
        if (!checkAuth()) {
            navigate("/login");
            return;
        }

        const snapshot = readPopoutSnapshot(editorKey);
        if (snapshot) {
            setContent(snapshot.content || "");
            setTitle(snapshot.title || "Untitled Article");
            setStatus(snapshot.status || "draft");
        }

        const channel =
            typeof BroadcastChannel !== "undefined"
                ? new BroadcastChannel(POPOUT_CHANNEL_NAME)
                : null;
        channelRef.current = channel;

        if (channel) {
            channel.onmessage = (event: MessageEvent<PopoutChannelMessage>) => {
                const msg = event.data;
                if (!msg) return;

                if (msg.type === "INIT_STATE" && msg.state.key === editorKey) {
                    setIsLiveSynced(true);
                    setTitle(msg.state.title || "Untitled Article");
                    setStatus(msg.state.status || "draft");
                    if (!hasEditedLocallyRef.current) {
                        setContent(msg.state.content || "");
                    }
                } else if (msg.type === "REQUEST_CLOSE" && msg.key === editorKey) {
                    channel.postMessage({
                        type: "CONTENT_UPDATE",
                        key: editorKey,
                        content: contentRef.current,
                    } satisfies PopoutChannelMessage);
                    channel.postMessage({
                        type: "POPOUT_CLOSED",
                        key: editorKey,
                    } satisfies PopoutChannelMessage);
                    window.close();
                }
            };

            channel.postMessage({
                type: "POPOUT_READY",
                key: editorKey,
            } satisfies PopoutChannelMessage);
        }

        const handleUnload = () => {
            channel?.postMessage({
                type: "POPOUT_CLOSED",
                key: editorKey,
            } satisfies PopoutChannelMessage);
        };
        window.addEventListener("beforeunload", handleUnload);

        return () => {
            window.removeEventListener("beforeunload", handleUnload);
            channel?.close();
            channelRef.current = null;
        };
    }, [editorKey, navigate]);

    const handleContentChange = (nextHtml: string) => {
        hasEditedLocallyRef.current = true;
        setContent(nextHtml);
        writePopoutSnapshot({
            key: editorKey,
            content: nextHtml,
            title: titleRef.current,
            status: statusRef.current,
            updatedAt: Date.now(),
        });
        channelRef.current?.postMessage({
            type: "CONTENT_UPDATE",
            key: editorKey,
            content: nextHtml,
        } satisfies PopoutChannelMessage);
    };

    const handleDoneAndClose = () => {
        channelRef.current?.postMessage({
            type: "CONTENT_UPDATE",
            key: editorKey,
            content: contentRef.current,
        } satisfies PopoutChannelMessage);
        channelRef.current?.postMessage({
            type: "POPOUT_CLOSED",
            key: editorKey,
        } satisfies PopoutChannelMessage);
        window.close();
        toast.success("Synced changes with main article form");
    };

    const plainText = stripHtmlToText(content);
    const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
    const readTime = Math.max(1, Math.ceil(wordCount / 200));

    return (
        <div className="min-h-screen flex flex-col bg-slate-100 p-3 md:p-4 gap-3">
            {/* Compact Pop-Out Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-2.5 rounded-xl border border-slate-200 shadow-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="p-1.5 rounded-lg bg-orange-50 text-orange-600 shrink-0">
                        <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-sm font-bold text-blue-950 truncate max-w-[360px]">
                                {title || "Untitled Article"}
                            </h1>
                            <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                                    status === "draft"
                                        ? "bg-amber-100 text-amber-800 border border-amber-200"
                                        : "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                }`}>
                                {status === "draft" ? "Draft" : "Published"}
                            </span>
                            <span
                                className={`text-[11px] font-medium inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${
                                    isLiveSynced
                                        ? "bg-blue-50 text-blue-700"
                                        : "bg-slate-100 text-slate-600"
                                }`}>
                                <Sparkles className="w-3 h-3" />
                                {isLiveSynced ? "Live synced with form" : "Synced via browser storage"}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <div className="text-xs text-slate-500 hidden sm:flex items-center gap-2">
                        <span>
                            <strong className="text-slate-700">{wordCount}</strong> words
                        </span>
                        <span>•</span>
                        <span>
                            <strong className="text-slate-700">~{readTime}</strong> min read
                        </span>
                    </div>
                    <Button
                        type="button"
                        size="sm"
                        onClick={handleDoneAndClose}
                        className="h-8 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold flex items-center gap-1.5 px-3">
                        <Check className="w-3.5 h-3.5" />
                        <span>Done &amp; Return to Form</span>
                        <ExternalLink className="w-3 h-3 opacity-75" />
                    </Button>
                </div>
            </div>

            {/* Full-Viewport Distraction-Free Editor Canvas */}
            <div className="flex-1 flex flex-col">
                <RichBlogEditor
                    value={content}
                    onChange={handleContentChange}
                    onUploadImage={(file) => processImageFile(file, 1600, 0.9, true)}
                    fullHeight
                />
            </div>
        </div>
    );
};

export default BlogEditorPopout;
