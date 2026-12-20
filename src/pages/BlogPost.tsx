import { useParams, Link } from "react-router-dom";
import { Calendar, User, ArrowLeft, Tag } from "lucide-react";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import Footer from "@/components/Footer";
import { useSiteBlogs, isBlogPublished } from "@/lib/siteData";
import { sanitizeBlogHtml } from "@/lib/blog-content-utils";

const BlogPost = () => {
    const { slug } = useParams();
    const blogs = useSiteBlogs();

    const blog = blogs.find((b) => b.slug === slug && isBlogPublished(b));

    if (!blog) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-gray-50">
                <Navbar />
                <div className="max-w-md mx-auto py-32">
                    <h1 className="text-4xl font-bold text-slate-900 mb-4">
                        Post Not Found
                    </h1>
                    <p className="text-slate-500 mb-8">
                        The blog post you're looking for doesn't exist or has been moved.
                    </p>
                    <Link to="/blog">
                        <Button className="bg-[#2E5C9D] hover:bg-[#1e3d6a] text-white">
                            Back to Blog
                        </Button>
                    </Link>
                </div>
                <Footer />
            </div>
        );
    }

    const hasCoverImage = Boolean(blog.image);

    return (
        <div className="min-h-screen bg-white">
            <Navbar />

            {/* Header / Hero — featured image sits dimmed & blurred behind the title */}
            <header
                className={`relative pt-28 md:pt-32 pb-12 px-6 overflow-hidden border-b ${hasCoverImage
                        ? "bg-slate-950 border-slate-800 text-white"
                        : "bg-slate-50 border-slate-100 text-slate-900"
                    }`}>
                {hasCoverImage && (
                    <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
                        <img
                            src={blog.image}
                            alt=""
                            aria-hidden="true"
                            className="w-full h-full object-cover object-center scale-105 blur-[3px] brightness-[0.8]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/55 to-slate-950/85" />
                    </div>
                )}

                <div className="relative z-10 max-w-4xl mx-auto">
                    <Link
                        to="/blog"
                        className={`inline-flex items-center font-semibold mb-6 hover:underline group ${hasCoverImage ? "text-blue-200 hover:text-white" : "text-blue-700"
                            }`}>
                        <ArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" />
                        Back to Articles
                    </Link>

                    <h1
                        className={`text-3xl md:text-5xl font-extrabold mb-3 leading-tight tracking-tight ${hasCoverImage ? "text-white drop-shadow-sm" : "text-slate-900"
                            }`}>
                        {blog.title}
                    </h1>

                    {blog.subtitle && (
                        <p
                            className={`text-lg md:text-2xl font-medium mb-6 leading-relaxed ${hasCoverImage ? "text-blue-100/90" : "text-blue-900/80"
                                }`}>
                            {blog.subtitle}
                        </p>
                    )}

                    <div
                        className={`flex flex-wrap items-center gap-6 text-sm pt-3 border-t ${hasCoverImage
                                ? "text-slate-200 border-white/15"
                                : "text-slate-500 border-slate-200/60"
                            }`}>
                        <div className="flex items-center gap-2">
                            <User
                                className={`w-4 h-4 ${hasCoverImage ? "text-blue-300" : "text-blue-600"
                                    }`}
                            />
                            <span
                                className={`font-semibold ${hasCoverImage ? "text-white" : "text-slate-700"
                                    }`}>
                                {blog.author}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Calendar
                                className={`w-4 h-4 ${hasCoverImage ? "text-orange-400" : "text-orange-600"
                                    }`}
                            />
                            <span>
                                {new Date(blog.publishedAt || blog.createdAt).toLocaleDateString(
                                    "en-US",
                                    {
                                        month: "long",
                                        day: "numeric",
                                        year: "numeric",
                                    },
                                )}
                            </span>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="py-10 md:py-12 px-6">
                <article className="max-w-4xl mx-auto">
                    <div
                        className="blog-content max-w-none"
                        dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(blog.content) }}
                    />

                    {blog.tags && blog.tags.length > 0 && (
                        <div className="mt-12 pt-8 border-t border-slate-100 flex flex-wrap gap-2.5">
                            {blog.tags.map((tag: string) => (
                                <span
                                    key={tag}
                                    className="inline-flex items-center gap-1.5 bg-blue-50 text-blue-700 px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider">
                                    <Tag className="w-3.5 h-3.5" />
                                    {tag}
                                </span>
                            ))}
                        </div>
                    )}
                </article>
            </main>

            {/* Footer */}
            <Footer />
        </div>
    );
};

export default BlogPost;
