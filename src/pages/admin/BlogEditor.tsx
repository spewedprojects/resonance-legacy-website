import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
    ArrowLeft,
    Save,
    Loader2,
    Upload,
    Type,
    FileText,
    Tag,
    User,
    Globe,
    EyeOff,
    Eye,
    ExternalLink,
    FileEdit,
    ArrowDownToLine,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import RichBlogEditor from "@/components/admin/RichBlogEditor";
import {
    getStoredBlogs,
    saveSingleBlog,
    BlogPost,
    BlogStatus,
    processImageFile,
} from "@/lib/siteData";
import {
    POPOUT_CHANNEL_NAME,
    readPopoutSnapshot,
    removePopoutSnapshot,
    stripHtmlToText,
    writePopoutSnapshot,
    type PopoutChannelMessage,
} from "@/lib/blog-content-utils";

const BlogEditor = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const isEditing = !!id;

    const [formData, setFormData] = useState<Omit<BlogPost, "createdAt">>({
        _id: "",
        title: "",
        subtitle: "",
        slug: "",
        content: "",
        excerpt: "",
        author: "Resonance Team",
        image: "",
        imageAlt: "",
        tags: ["Skill Development", "Insights"],
        status: "draft",
    });

    const [tagInput, setTagInput] = useState("Skill Development, Insights");
    const [isSaving, setIsSaving] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [isPoppedOut, setIsPoppedOut] = useState(false);

    const [popoutKey] = useState(() =>
        id ? `blog-${id}` : `blog-new-${Date.now().toString(36)}`,
    );
    const popupWindowRef = useRef<Window | null>(null);
    const channelRef = useRef<BroadcastChannel | null>(null);
    const latestFormRef = useRef(formData);
    latestFormRef.current = formData;

    useEffect(() => {
        if (isEditing) {
            const blogs = getStoredBlogs();
            const found = blogs.find((b) => b._id === id);
            if (found) {
                setFormData({
                    _id: found._id,
                    title: found.title || "",
                    subtitle: found.subtitle || "",
                    slug: found.slug || "",
                    content: found.content || "",
                    excerpt: found.excerpt || "",
                    author: found.author || "Resonance Team",
                    image: found.image || "",
                    imageAlt: found.imageAlt || "",
                    tags: found.tags || [],
                    status: found.status === "draft" ? "draft" : "published",
                });
                setTagInput((found.tags || []).join(", "));
            }
        }
    }, [id, isEditing]);

    useEffect(() => {
        const channel =
            typeof BroadcastChannel !== "undefined"
                ? new BroadcastChannel(POPOUT_CHANNEL_NAME)
                : null;
        channelRef.current = channel;

        if (channel) {
            channel.onmessage = (event: MessageEvent<PopoutChannelMessage>) => {
                const msg = event.data;
                if (!msg) return;

                if (msg.type === "POPOUT_READY" && msg.key === popoutKey) {
                    const curr = latestFormRef.current;
                    channel.postMessage({
                        type: "INIT_STATE",
                        state: {
                            key: popoutKey,
                            content: curr.content,
                            title: curr.title || "Untitled Article",
                            status: curr.status === "draft" ? "draft" : "published",
                            updatedAt: Date.now(),
                        },
                    } satisfies PopoutChannelMessage);
                } else if (msg.type === "CONTENT_UPDATE" && msg.key === popoutKey) {
                    setFormData((prev) => ({ ...prev, content: msg.content }));
                } else if (msg.type === "POPOUT_CLOSED" && msg.key === popoutKey) {
                    const finalSnap = readPopoutSnapshot(popoutKey);
                    if (finalSnap && finalSnap.content !== undefined) {
                        setFormData((prev) => ({ ...prev, content: finalSnap.content }));
                    }
                    popupWindowRef.current = null;
                    setIsPoppedOut(false);
                }
            };
        }

        return () => {
            channel?.close();
            channelRef.current = null;
        };
    }, [popoutKey]);

    useEffect(() => {
        if (!isPoppedOut) return;
        const interval = window.setInterval(() => {
            if (!popupWindowRef.current || popupWindowRef.current.closed) {
                const finalSnap = readPopoutSnapshot(popoutKey);
                if (finalSnap && finalSnap.content !== undefined) {
                    setFormData((prev) => ({ ...prev, content: finalSnap.content }));
                }
                popupWindowRef.current = null;
                setIsPoppedOut(false);
            }
        }, 400);
        return () => window.clearInterval(interval);
    }, [isPoppedOut, popoutKey]);

    useEffect(() => {
        return () => {
            if (popupWindowRef.current && !popupWindowRef.current.closed) {
                popupWindowRef.current.close();
            }
            removePopoutSnapshot(popoutKey);
        };
    }, [popoutKey]);

    const handlePopOut = () => {
        writePopoutSnapshot({
            key: popoutKey,
            content: formData.content,
            title: formData.title || "Untitled Article",
            status: formData.status === "draft" ? "draft" : "published",
            updatedAt: Date.now(),
        });
        const win = window.open(
            `/admin/blogs/popout?key=${encodeURIComponent(popoutKey)}`,
            `resonance_blog_editor_${popoutKey}`,
            "popup=yes,width=1240,height=860,menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes",
        );
        if (!win || win.closed) {
            toast.error("Pop-up was blocked. Please allow pop-ups for this site and try again.");
            return;
        }
        popupWindowRef.current = win;
        setIsPoppedOut(true);
        win.focus();
    };

    const handleDockBack = () => {
        channelRef.current?.postMessage({
            type: "REQUEST_CLOSE",
            key: popoutKey,
        } satisfies PopoutChannelMessage);
        if (popupWindowRef.current && !popupWindowRef.current.closed) {
            popupWindowRef.current.close();
        }
        const finalSnap = readPopoutSnapshot(popoutKey);
        if (finalSnap && finalSnap.content !== undefined) {
            setFormData((prev) => ({ ...prev, content: finalSnap.content }));
        }
        popupWindowRef.current = null;
        setIsPoppedOut(false);
    };

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));

        if (name === "title" && !isEditing) {
            const slug = value
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-+|-+$/g, "");
            setFormData((prev) => ({ ...prev, slug }));
        }
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            toast.error("Please upload an image file (PNG, JPG, WEBP)");
            return;
        }

        try {
            setIsUploading(true);
            const base64 = await processImageFile(file, 1600, 0.9, true);
            setFormData((prev) => ({ ...prev, image: base64 }));
            toast.success("Featured image uploaded successfully");
        } catch (err) {
            console.error(err);
            toast.error("Failed to process image");
        } finally {
            setIsUploading(false);
        }
    };

    const plainBodyText = stripHtmlToText(formData.content);

    const saveBlogWithStatus = async (
        targetStatus: BlogStatus,
        { redirectToList }: { redirectToList: boolean },
    ) => {
        if (!formData.title.trim()) {
            toast.error("Please enter a blog post title");
            return;
        }

        const hasStructuredContent =
            plainBodyText.length > 0 ||
            /<(?:img|table|hr)\b/i.test(formData.content);
        if (!hasStructuredContent) {
            toast.error("Please add content to your blog post");
            return;
        }

        setIsSaving(true);

        const parsedTags = tagInput
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean);

        const fallbackExcerpt = plainBodyText
            ? `${plainBodyText.slice(0, 155)}${plainBodyText.length > 155 ? "..." : ""}`
            : "";

        const autoExcerpt =
            formData.excerpt.trim() ||
            formData.subtitle.trim() ||
            fallbackExcerpt;

        const targetId = isEditing ? id : `blog-${Date.now()}`;
        const blogPayload = {
            ...formData,
            _id: targetId,
            subtitle: formData.subtitle.trim(),
            imageAlt: (formData.imageAlt || "").trim(),
            excerpt: autoExcerpt,
            tags: parsedTags,
            status: targetStatus,
        };

        try {
            saveSingleBlog(blogPayload);

            try {
                const method = isEditing ? "PUT" : "POST";
                const body = isEditing ? { ...blogPayload, id } : blogPayload;
                await fetch("/.netlify/functions/manage-blogs", {
                    method,
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(body),
                });
            } catch {
                console.info("Saved locally to browser store (backend sync optional).");
            }

            setFormData((prev) => ({ ...prev, _id: targetId!, status: targetStatus }));

            if (targetStatus === "draft") {
                toast.success(
                    isEditing && formData.status === "published"
                        ? `"${formData.title}" unpublished and moved to Drafts.`
                        : `Draft "${formData.title}" saved!`,
                );
                if (!isEditing && !redirectToList) {
                    navigate(`/admin/blogs/edit/${targetId}`, { replace: true });
                    return;
                }
            } else {
                toast.success(
                    `Blog post "${formData.title}" ${isEditing && formData.status === "published" ? "updated" : "published"} successfully!`,
                );
            }

            if (redirectToList) {
                if (popupWindowRef.current && !popupWindowRef.current.closed) {
                    popupWindowRef.current.close();
                }
                navigate("/admin/blogs");
            }
        } catch (err) {
            console.error(err);
            toast.error("Failed to save blog post");
        } finally {
            setIsSaving(false);
        }
    };

    const handleFormSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const statusToSave =
            formData.status === "draft" && !isEditing
                ? "published"
                : formData.status === "draft"
                  ? "draft"
                  : "published";
        await saveBlogWithStatus(statusToSave, {
            redirectToList: statusToSave === "published",
        });
    };

    const wordCount = plainBodyText
        ? plainBodyText.split(/\s+/).filter(Boolean).length
        : 0;
    const readTimeEstimate = Math.max(1, Math.ceil(wordCount / 200));

    const isDraft = formData.status === "draft";

    return (
        <div className="max-w-5xl mx-auto space-y-6">
            {/* Top Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                <div className="flex items-center gap-3">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => navigate("/admin/blogs")}
                        className="rounded-xl hover:bg-slate-100">
                        <ArrowLeft className="w-5 h-5 text-slate-700" />
                    </Button>
                    <div>
                        <h1 className="text-xl md:text-2xl font-bold text-blue-950 flex flex-wrap items-center gap-2">
                            <FileText className="w-6 h-6 text-orange-500" />
                            <span>{isEditing ? "Edit Blog Article" : "Create New Blog Post"}</span>
                            <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                    isDraft
                                        ? "bg-amber-100 text-amber-800 border border-amber-200"
                                        : "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                }`}>
                                {isDraft ? (
                                    <>
                                        <FileEdit className="w-3 h-3" />
                                        Draft (Hidden from Public)
                                    </>
                                ) : (
                                    <>
                                        <Globe className="w-3 h-3" />
                                        Published Live
                                    </>
                                )}
                            </span>
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Visual, Markdown (with pipe tables), & HTML editor — supports Word/Excel paste, pop-out window, and body image widths.
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-end lg:self-center">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => navigate("/admin/blogs")}
                        className="rounded-xl text-xs">
                        Back to List
                    </Button>

                    {isEditing && !isDraft && (
                        <Link to={`/blog/${formData.slug}`} target="_blank">
                            <Button
                                type="button"
                                variant="outline"
                                className="rounded-xl text-xs font-semibold text-blue-700 border-blue-200 hover:bg-blue-50 flex items-center gap-1.5">
                                <Eye className="w-3.5 h-3.5" />
                                View Live
                                <ExternalLink className="w-3 h-3 text-blue-500" />
                            </Button>
                        </Link>
                    )}

                    {isDraft ? (
                        <>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={isSaving}
                                onClick={() => saveBlogWithStatus("draft", { redirectToList: false })}
                                className="rounded-xl text-xs font-semibold border-amber-300 text-amber-800 hover:bg-amber-50 flex items-center gap-1.5">
                                <Save className="w-3.5 h-3.5" />
                                Save Draft
                            </Button>
                            <Button
                                type="button"
                                disabled={isSaving}
                                onClick={() => saveBlogWithStatus("published", { redirectToList: true })}
                                className="bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white rounded-xl shadow-md text-xs font-semibold flex items-center gap-1.5">
                                {isSaving ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Saving...
                                    </>
                                ) : (
                                    <>
                                        <Globe className="w-4 h-4" />
                                        Publish Article
                                    </>
                                )}
                            </Button>
                        </>
                    ) : (
                        <>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={isSaving}
                                onClick={() => saveBlogWithStatus("draft", { redirectToList: false })}
                                className="rounded-xl text-xs font-semibold border-amber-300 text-amber-800 hover:bg-amber-50 flex items-center gap-1.5">
                                <EyeOff className="w-3.5 h-3.5" />
                                Unpublish to Draft
                            </Button>
                            <Button
                                type="button"
                                disabled={isSaving}
                                onClick={() => saveBlogWithStatus("published", { redirectToList: true })}
                                className="bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white rounded-xl shadow-md text-xs font-semibold flex items-center gap-1.5">
                                {isSaving ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Saving...
                                    </>
                                ) : (
                                    <>
                                        <Save className="w-4 h-4" />
                                        Update Published
                                    </>
                                )}
                            </Button>
                        </>
                    )}
                </div>
            </div>

            {/* Form */}
            <form onSubmit={handleFormSubmit} className="space-y-6">
                <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-100 space-y-5">
                    <div>
                        <Label
                            htmlFor="title"
                            className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                            Article Title *
                        </Label>
                        <Input
                            id="title"
                            name="title"
                            value={formData.title}
                            onChange={handleChange}
                            placeholder="Enter a compelling headline..."
                            required
                            className="text-xl md:text-2xl font-bold py-6 px-4 rounded-xl border-slate-200 focus:border-blue-500"
                        />
                    </div>

                    <div>
                        <Label
                            htmlFor="subtitle"
                            className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-1.5">
                            <Type className="w-3.5 h-3.5 text-blue-600" />
                            Subtitle / Sub-heading
                        </Label>
                        <Input
                            id="subtitle"
                            name="subtitle"
                            value={formData.subtitle}
                            onChange={handleChange}
                            placeholder="Add a secondary summary line that appears right below the main title..."
                            className="text-base text-slate-700 py-3 px-4 rounded-xl border-slate-200"
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                        <div>
                            <Label
                                htmlFor="slug"
                                className="text-xs font-semibold text-slate-600">
                                URL Slug (Permalink) *
                            </Label>
                            <Input
                                id="slug"
                                name="slug"
                                value={formData.slug}
                                onChange={handleChange}
                                placeholder="article-url-slug"
                                required
                                className="mt-1 text-xs font-mono"
                            />
                        </div>

                        <div>
                            <Label
                                htmlFor="author"
                                className="text-xs font-semibold text-slate-600 flex items-center gap-1">
                                <User className="w-3 h-3 text-slate-400" />
                                Author Name
                            </Label>
                            <Input
                                id="author"
                                name="author"
                                value={formData.author}
                                onChange={handleChange}
                                placeholder="Resonance Team"
                                className="mt-1 text-xs"
                            />
                        </div>

                        <div>
                            <Label
                                htmlFor="tags"
                                className="text-xs font-semibold text-slate-600 flex items-center gap-1">
                                <Tag className="w-3 h-3 text-slate-400" />
                                Categories / Tags (comma separated)
                            </Label>
                            <Input
                                id="tags"
                                name="tags"
                                value={tagInput}
                                onChange={(e) => setTagInput(e.target.value)}
                                placeholder="Skills, Innovation, Startups"
                                className="mt-1 text-xs"
                            />
                        </div>
                    </div>
                </div>

                {/* Body Content */}
                <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-100 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div>
                            <h2 className="text-base font-bold text-blue-950">
                                Article Body & Formatting
                            </h2>
                            <p className="text-xs text-slate-500">
                                Write visually, switch to Markdown or HTML anytime, or pop out the editor into its own dedicated window.
                            </p>
                        </div>
                        <div className="text-xs text-slate-400 flex items-center gap-3">
                            <span>
                                <strong>{wordCount}</strong> words
                            </span>
                            <span>•</span>
                            <span>
                                <strong>~{readTimeEstimate}</strong> min read
                            </span>
                        </div>
                    </div>

                    {isPoppedOut ? (
                        <div className="rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/40 p-10 text-center space-y-4">
                            <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center mx-auto">
                                <ExternalLink className="w-6 h-6" />
                            </div>
                            <div className="space-y-1 max-w-md mx-auto">
                                <h3 className="text-sm font-bold text-blue-950">
                                    Editor is open in a standalone window
                                </h3>
                                <p className="text-xs text-slate-600 leading-relaxed">
                                    Changes you make in the popped-out window sync live here automatically ({wordCount} words synced).
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center justify-center gap-2.5">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => popupWindowRef.current?.focus()}
                                    className="rounded-xl text-xs font-semibold border-blue-300 text-blue-700 bg-white hover:bg-blue-50">
                                    <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                                    Focus Pop-Out Window
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={handleDockBack}
                                    className="rounded-xl text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white">
                                    <ArrowDownToLine className="w-3.5 h-3.5 mr-1.5" />
                                    Dock Editor Back Inline
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <RichBlogEditor
                            value={formData.content}
                            onChange={(nextHtml) =>
                                setFormData((prev) => ({
                                    ...prev,
                                    content: nextHtml,
                                }))
                            }
                            onUploadImage={(file) => processImageFile(file, 1600, 0.9, true)}
                            onPopOut={handlePopOut}
                        />
                    )}
                </div>

                {/* Featured Image & Excerpt */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 space-y-4">
                        <div>
                            <h3 className="text-sm font-bold text-blue-950">
                                Featured Title Backdrop Image
                            </h3>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                Shown on blog listing cards and as a dimmed/blurred backdrop behind the article title.
                            </p>
                        </div>

                        <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center relative">
                            {formData.image ? (
                                <img
                                    src={formData.image}
                                    alt="Preview"
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <div className="text-center p-4 text-slate-400 text-xs">
                                    No featured image chosen yet
                                </div>
                            )}
                            {isUploading && (
                                <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-white text-xs font-semibold">
                                    Uploading...
                                </div>
                            )}
                        </div>

                        <div className="space-y-3">
                            <p className="text-[11px] text-slate-500">
                                Recommended: <strong>1200 × 630 px</strong> (min 1000 × 560 px, 16:9 / 1.91:1). JPG, PNG, WebP.
                            </p>
                            <label className="cursor-pointer inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-sm">
                                <Upload className="w-4 h-4" />
                                Upload Image from Computer
                                <input
                                    id="blog-cover-upload"
                                    name="coverImageUpload"
                                    type="file"
                                    accept="image/*"
                                    onChange={handleImageUpload}
                                    className="hidden"
                                />
                            </label>

                            <div className="relative">
                                <span className="text-[11px] font-semibold text-slate-500 block mb-1">
                                    Or paste an online Image URL:
                                </span>
                                <Input
                                    id="image"
                                    name="image"
                                    value={formData.image}
                                    onChange={handleChange}
                                    placeholder="https://images.unsplash.com/..."
                                    className="text-xs"
                                />
                            </div>

                            <div className="relative">
                                <Label
                                    htmlFor="imageAlt"
                                    className="text-[11px] font-semibold text-slate-500 block mb-1">
                                    Cover Image Alt Text (SEO &amp; Accessibility)
                                </Label>
                                <Input
                                    id="imageAlt"
                                    name="imageAlt"
                                    value={formData.imageAlt || ""}
                                    onChange={handleChange}
                                    placeholder="Describe the cover photo (defaults to blog title)"
                                    className="text-xs"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 space-y-3 flex flex-col justify-between">
                        <div>
                            <h3 className="text-sm font-bold text-blue-950 mb-1">
                                Short Excerpt (Preview text)
                            </h3>
                            <p className="text-xs text-slate-500 mb-3">
                                A brief 1-2 sentence teaser shown on blog archive cards.
                            </p>
                            <Textarea
                                id="excerpt"
                                name="excerpt"
                                value={formData.excerpt}
                                onChange={handleChange}
                                placeholder="Leave blank to automatically use subtitle or first paragraph..."
                                rows={5}
                                className="text-xs resize-none"
                            />
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                            <span>
                                Status:{" "}
                                <strong className={isDraft ? "text-amber-700" : "text-emerald-700"}>
                                    {isDraft ? "Draft (Private)" : "Published (Live)"}
                                </strong>
                            </span>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={isSaving}
                                    onClick={() => saveBlogWithStatus("draft", { redirectToList: false })}
                                    className="rounded-xl text-xs font-semibold border-amber-200 text-amber-800 hover:bg-amber-50">
                                    {isDraft ? "Save Draft" : "Unpublish to Draft"}
                                </Button>
                                <Button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => saveBlogWithStatus("published", { redirectToList: true })}
                                    className="bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold">
                                    {isDraft ? "Publish Article" : "Update Published"}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default BlogEditor;
