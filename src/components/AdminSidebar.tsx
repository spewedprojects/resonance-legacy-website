import { Link, useLocation, useNavigate } from "react-router-dom";
import {
    LayoutDashboard,
    LogOut,
    MessageSquare,
    FileText,
    Users,
    Phone,
    ExternalLink,
    Layers,
    Images,
    Calendar,
    Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth";

interface SidebarProps {
    className?: string;
    onClose?: () => void;
}

const AdminSidebar = ({ className, onClose }: SidebarProps) => {
    const location = useLocation();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate("/login");
    };

    const links = [
        {
            href: "/admin",
            label: "Dashboard",
            icon: LayoutDashboard,
            matchPrefixes: [] as string[],
        },
        {
            href: "/admin/programs",
            label: "Programs & Services",
            icon: Layers,
            matchPrefixes: ["/admin/programs", "/admin/services"],
        },
        {
            href: "/admin/gallery",
            label: "Gallery Albums",
            icon: Images,
            matchPrefixes: ["/admin/gallery"],
        },
        {
            href: "/admin/events",
            label: "Events & Portal",
            icon: Calendar,
            matchPrefixes: ["/admin/events"],
        },
        {
            href: "/admin/team",
            label: "Team & Advisory",
            icon: Users,
            matchPrefixes: ["/admin/team", "/admin/advisory"],
        },
        {
            href: "/admin/contact",
            label: "Contact Details",
            icon: Phone,
            matchPrefixes: ["/admin/contact"],
        },
        {
            href: "/admin/blogs",
            label: "Manage Blogs",
            icon: FileText,
            matchPrefixes: ["/admin/blogs"],
        },
        {
            href: "/admin/enquiries",
            label: "Enquiries",
            icon: MessageSquare,
            matchPrefixes: ["/admin/enquiries"],
        },
        {
            href: "/admin/settings",
            label: "Settings",
            icon: Settings,
            matchPrefixes: ["/admin/settings"],
        },
    ];

    return (
        <div
            className={cn(
                "flex flex-col h-full bg-slate-900 text-white w-56 border-r border-slate-800/90",
                className,
            )}>
            <div className="px-4 py-4 border-b border-slate-800/90 flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-bold text-orange-500 tracking-wide leading-tight">
                        RESONANCE
                    </h2>
                    <p className="text-slate-400 text-[11px] font-medium">
                        Admin Management Suite
                    </p>
                </div>
            </div>

            <nav className="flex-1 px-2.5 py-3 space-y-1 overflow-y-auto">
                <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Content &amp; System
                </div>
                {links.map((link) => {
                    const Icon = link.icon;
                    const isActive =
                        link.href === "/admin"
                            ? location.pathname === "/admin"
                            : link.matchPrefixes.some((prefix) =>
                                  location.pathname.startsWith(prefix),
                              );

                    return (
                        <Link
                            key={link.href}
                            to={link.href}
                            onClick={onClose}
                            className={cn(
                                "flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-all",
                                isActive
                                    ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-sm"
                                    : "text-slate-300 hover:bg-slate-800/70 hover:text-white",
                            )}>
                            <Icon
                                className={cn(
                                    "w-4 h-4 shrink-0",
                                    isActive
                                        ? "text-white"
                                        : link.href === "/admin/settings"
                                          ? "text-orange-400"
                                          : "text-slate-400",
                                )}
                            />
                            <span className="truncate">{link.label}</span>
                        </Link>
                    );
                })}
            </nav>

            <div className="p-2.5 border-t border-slate-800/90 space-y-0.5">
                <Link
                    to="/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:bg-slate-800/60 hover:text-white transition-colors">
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>View Live Website</span>
                </Link>

                {/* Logout Button */}
                <Button
                    variant="ghost"
                    onClick={handleLogout}
                    className="w-full justify-start h-8 text-xs font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300 px-3 rounded-lg">
                    <LogOut className="w-3.5 h-3.5 mr-2.5 shrink-0" />
                    Logout
                </Button>
            </div>
        </div>
    );
};

export default AdminSidebar;
