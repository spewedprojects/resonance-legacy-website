import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Menu, ExternalLink, ChevronRight } from "lucide-react";
import AdminSidebar from "@/components/AdminSidebar";
import { AdminUserProvider } from "@/components/admin/AdminUserProvider";
import { Button } from "@/components/ui/button";
import { checkAuth } from "@/lib/auth";

interface BreadcrumbItem {
    label: string;
    href?: string;
}

function buildAdminBreadcrumbs(pathname: string): BreadcrumbItem[] {
    if (!pathname || pathname === "/admin") {
        return [{ label: "Admin" }, { label: "Dashboard" }];
    }

    const parts = pathname.replace(/^\/admin\/?/, "").split("/").filter(Boolean);
    const items: BreadcrumbItem[] = [{ label: "Admin", href: "/admin" }];

    const sectionLabels: Record<string, string> = {
        programs: "Programs & Services",
        services: "Programs & Services",
        gallery: "Gallery Albums",
        events: "Events & Portal",
        registrations: "Registrations",
        team: "Team & Advisory",
        advisory: "Team & Advisory",
        contact: "Contact Details",
        blogs: "Manage Blogs",
        enquiries: "Enquiries",
        "page-copy": "Page Copy",
        users: "Users & Roles",
        audit: "Audit Log",
        settings: "Settings",
        account: "My Account",
        new: "New",
        edit: "Edit",
        popout: "Pop-Out Editor",
    };

    if (parts.length > 0) {
        const first = parts[0];
        items.push({
            label: sectionLabels[first] || first,
            href: parts.length > 1 ? `/admin/${first}` : undefined,
        });
    }

    if (parts.length > 1) {
        const second = parts[1];
        if (second === "edit") {
            items.push({ label: "Edit" });
        } else if (second === "new") {
            items.push({ label: "Create New" });
        } else {
            items.push({ label: sectionLabels[second] || second });
        }
    }

    return items;
}

const AdminLayout = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [isSidebarOpen, setSidebarOpen] = useState(false);

    useEffect(() => {
        if (!checkAuth()) {
            navigate("/login");
        }
    }, [navigate]);

    // Ensure admin pages send same-origin referrer and aren't indexed
    useEffect(() => {
        const added: HTMLMetaElement[] = [];
        const ensureMeta = (name: string, content: string) => {
            const existing = document.querySelector(`meta[name="${name}"]`);
            if (existing) return;
            const meta = document.createElement("meta");
            meta.name = name;
            meta.content = content;
            document.head.appendChild(meta);
            added.push(meta);
        };
        ensureMeta("referrer", "same-origin");
        ensureMeta("robots", "noindex, nofollow");
        return () => {
            added.forEach((m) => m.remove());
        };
    }, []);

    const breadcrumbs = buildAdminBreadcrumbs(location.pathname);

    return (
        <AdminUserProvider>
        <div className="admin-shell flex h-screen bg-[#f3f6fb] overflow-hidden text-slate-900">
            {/* Mobile Sidebar Overlay */}
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px] z-40 md:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Sidebar - Desktop & Mobile */}
            <div
                className={`
        fixed md:static inset-y-0 left-0 z-50 transform transition-transform duration-200 ease-in-out
        ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"}
        md:translate-x-0
      `}>
                <AdminSidebar onClose={() => setSidebarOpen(false)} />
            </div>

            {/* Main Content */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                {/* Unified Desktop & Mobile Topbar */}
                <header className="h-14 shrink-0 bg-white/95 backdrop-blur-sm border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
                    <div className="flex items-center gap-3 min-w-0">
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Open navigation menu"
                            onClick={() => setSidebarOpen(true)}
                            className="md:hidden h-8 w-8 text-slate-600 shrink-0">
                            <Menu className="w-5 h-5" />
                        </Button>

                        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs sm:text-[13px] min-w-0">
                            {breadcrumbs.map((crumb, idx) => {
                                const isLast = idx === breadcrumbs.length - 1;
                                return (
                                    <span key={`${crumb.label}-${idx}`} className="flex items-center gap-1.5 min-w-0">
                                        {idx > 0 && (
                                            <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                                        )}
                                        {crumb.href && !isLast ? (
                                            <Link
                                                to={crumb.href}
                                                className="text-slate-500 hover:text-blue-700 font-medium transition-colors truncate">
                                                {crumb.label}
                                            </Link>
                                        ) : (
                                            <span
                                                className={
                                                    isLast
                                                        ? "font-semibold text-slate-900 truncate"
                                                        : "text-slate-500 font-medium truncate"
                                                }>
                                                {crumb.label}
                                            </span>
                                        )}
                                    </span>
                                );
                            })}
                        </nav>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <Link
                            to="/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-blue-700 hover:bg-blue-50 border border-slate-200/80 transition-colors">
                            <span>View site</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                    </div>
                </header>

                {/* Content Area */}
                <main className="flex-1 overflow-auto p-4 sm:p-6">
                    <div className="max-w-7xl mx-auto">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
        </AdminUserProvider>
    );
};

export default AdminLayout;
