import { useState } from "react";
import {
    Plus,
    Edit,
    Trash2,
    ExternalLink,
    FileText,
    Calendar,
    User,
    Search,
    Globe,
    EyeOff,
    FileEdit,
    Clock,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    useSiteBlogs,
    saveSingleBlog,
    deleteStoredBlog,
    BlogPost,
    BlogStatus,
} from "@/lib/siteData";

type StatusFilter = "all" | BlogStatus | "scheduled";

function isBlogScheduled(blog: Pick<BlogPost, "status" | "publishedAt">): boolean {
    if (blog.status === "draft" || !blog.publishedAt) return false;
    const ts = Date.parse(blog.publishedAt);
    return !Number.isNaN(ts) && ts > Date.now();
}

const BlogList = () => {
    const blogs = useSiteBlogs();
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

    const draftCount = blogs.filter((b) => b.status === "draft").length;
    const scheduledCount = blogs.filter((b) => isBlogScheduled(b)).length;
    const publishedCount = blogs.length - draftCount - scheduledCount;

    const query = searchQuery.toLowerCase();
    const filteredBlogs = blogs.filter((b) => {
        const effectiveStatus: Exclude<StatusFilter, "all"> =
            b.status === "draft"
                ? "draft"
                : isBlogScheduled(b)
                  ? "scheduled"
                  : "published";
        if (statusFilter !== "all" && effectiveStatus !== statusFilter) return false;
        return (
            b.title.toLowerCase().includes(query) ||
            (b.subtitle && b.subtitle.toLowerCase().includes(query)) ||
            (b.author && b.author.toLowerCase().includes(query))
        );
    });

    const handleDelete = async (blog: BlogPost) => {
        if (window.confirm(`Are you sure you want to delete "${blog.title}"?`)) {
            deleteStoredBlog(blog._id);

            try {
                await fetch(`/.netlify/functions/manage-blogs?id=${blog._id}`, {
                    method: "DELETE",
                });
            } catch {
                // Ignore in local dev
            }

            toast.success(`Deleted blog post "${blog.title}"`);
        }
    };

    const handleTogglePublish = async (blog: BlogPost) => {
        const nextStatus: BlogStatus = blog.status === "draft" ? "published" : "draft";
        const updated = { ...blog, status: nextStatus };
        saveSingleBlog(updated);

        try {
            await fetch("/.netlify/functions/manage-blogs", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...updated, id: blog._id }),
            });
        } catch {
            // Ignore in local dev
        }

        toast.success(
            nextStatus === "published"
                ? `Published "${blog.title}" — now live on the website!`
                : `Unpublished "${blog.title}" — moved to Drafts.`,
        );
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-blue-900 tracking-tight flex items-center gap-3">
                        <FileText className="w-8 h-8 text-orange-500" />
                        Manage Blog Articles
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">
                        {publishedCount} published live • {draftCount} draft{draftCount === 1 ? "" : "s"}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <Link to="/blog" target="_blank">
                        <Button
                            variant="outline"
                            className="rounded-xl text-xs flex items-center gap-1.5 border-slate-200 text-slate-700">
                            <ExternalLink className="w-3.5 h-3.5" />
                            View Blog Page
                        </Button>
                    </Link>
                    <Link to="/admin/blogs/new">
                        <Button className="bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white rounded-xl shadow-md text-xs font-semibold flex items-center gap-2">
                            <Plus className="w-4 h-4" />
                            New Blog Post
                        </Button>
                    </Link>
                </div>
            </div>

            {/* Controls Bar */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="relative w-full sm:w-80">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <Input
                            id="search-blog-posts"
                            name="blogSearch"
                            type="search"
                            placeholder="Search posts by title, subtitle, or author..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9 bg-gray-50 border-gray-200 rounded-lg text-sm"
                            autoComplete="off"
                        />
                    </div>

                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                        {(
                            [
                                { id: "all", label: `All (${blogs.length})` },
                                { id: "published", label: `Published (${publishedCount})` },
                                { id: "scheduled", label: `Scheduled (${scheduledCount})` },
                                { id: "draft", label: `Drafts (${draftCount})` },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setStatusFilter(tab.id)}
                                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                                    statusFilter === tab.id
                                        ? "bg-white text-blue-900 shadow-2xs"
                                        : "text-slate-600 hover:text-slate-900"
                                }`}>
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="text-xs text-gray-500 font-medium">
                    Showing <span className="font-semibold text-blue-900">{filteredBlogs.length}</span> of {blogs.length} articles
                </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <Table>
                    <TableHeader className="bg-slate-50/70 border-b border-slate-100">
                        <TableRow>
                            <TableHead className="w-[42%] text-xs font-bold uppercase text-slate-500">
                                Article Details
                            </TableHead>
                            <TableHead className="text-xs font-bold uppercase text-slate-500">
                                Status
                            </TableHead>
                            <TableHead className="text-xs font-bold uppercase text-slate-500">
                                Author
                            </TableHead>
                            <TableHead className="text-xs font-bold uppercase text-slate-500">
                                Date
                            </TableHead>
                            <TableHead className="text-right text-xs font-bold uppercase text-slate-500">
                                Actions
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredBlogs.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={5}
                                    className="text-center py-12 text-slate-400">
                                    <FileText className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                                    No blog articles match your filter.
                                </TableCell>
                            </TableRow>
                        ) : (
                            filteredBlogs.map((blog) => {
                                const isDraft = blog.status === "draft";
                                return (
                                    <TableRow
                                        key={blog._id}
                                        className={`transition-colors ${
                                            isDraft
                                                ? "bg-amber-50/35 hover:bg-amber-50/60"
                                                : isBlogScheduled(blog)
                                                  ? "bg-blue-50/30 hover:bg-blue-50/55"
                                                  : "hover:bg-slate-50/80"
                                        }`}>
                                        <TableCell className="py-4">
                                            <div className="flex items-start gap-3">
                                                {blog.image && (
                                                    <div className="w-14 h-14 rounded-lg overflow-hidden bg-slate-100 shrink-0 border border-slate-200">
                                                        <img
                                                            src={blog.image}
                                                            alt={blog.title}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    </div>
                                                )}
                                                <div>
                                                    {isDraft || isBlogScheduled(blog) ? (
                                                        <Link
                                                            to={`/admin/blogs/edit/${blog._id}`}
                                                            className="font-bold text-slate-800 hover:text-blue-700 transition-colors line-clamp-1 text-sm">
                                                            {blog.title}
                                                        </Link>
                                                    ) : (
                                                        <Link
                                                            to={`/blog/${blog.slug}`}
                                                            target="_blank"
                                                            className="font-bold text-blue-950 hover:text-blue-700 transition-colors line-clamp-1 text-sm flex items-center gap-1 group">
                                                            <span>{blog.title}</span>
                                                            <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 text-blue-500 transition-opacity" />
                                                        </Link>
                                                    )}
                                                    {blog.subtitle && (
                                                        <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                                                            {blog.subtitle}
                                                        </p>
                                                    )}
                                                    <div className="flex flex-wrap gap-1 mt-1.5">
                                                        {blog.tags?.map((t) => (
                                                            <span
                                                                key={t}
                                                                className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium">
                                                                {t}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            {isDraft ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                                    <FileEdit className="w-3 h-3" />
                                                    Draft
                                                </span>
                                            ) : isBlogScheduled(blog) ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                                                    <Clock className="w-3 h-3" />
                                                    Scheduled
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                                    <Globe className="w-3 h-3" />
                                                    Published
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-xs text-slate-600 font-medium">
                                            <div className="flex items-center gap-1.5">
                                                <User className="w-3.5 h-3.5 text-slate-400" />
                                                {blog.author || "Resonance Team"}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-xs text-slate-500">
                                            <div className="flex items-center gap-1.5 tabular-nums">
                                                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                                {new Date(blog.publishedAt || blog.createdAt).toLocaleDateString("en-US", {
                                                    month: "short",
                                                    day: "numeric",
                                                    year: "numeric",
                                                })}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => handleTogglePublish(blog)}
                                                    className={`h-8 px-2.5 text-xs font-semibold flex items-center gap-1 ${
                                                        isDraft
                                                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                                            : "text-amber-700 border-amber-200 hover:bg-amber-50"
                                                    }`}>
                                                    {isDraft ? (
                                                        <>
                                                            <Globe className="w-3.5 h-3.5" />
                                                            Publish
                                                        </>
                                                    ) : (
                                                        <>
                                                            <EyeOff className="w-3.5 h-3.5" />
                                                            Unpublish
                                                        </>
                                                    )}
                                                </Button>
                                                <Link to={`/admin/blogs/edit/${blog._id}`}>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-8 px-2.5 text-xs text-blue-600 hover:bg-blue-50 font-medium flex items-center gap-1">
                                                        <Edit className="w-3.5 h-3.5" />
                                                        Edit
                                                    </Button>
                                                </Link>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => handleDelete(blog)}
                                                    className="h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50"
                                                    title="Delete Article">
                                                    <Trash2 className="w-4 h-4" />
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
};

export default BlogList;
