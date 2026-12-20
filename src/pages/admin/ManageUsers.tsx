import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
    Plus,
    Pencil,
    Trash2,
    Lock,
    Search,
    ShieldCheck,
    ShieldAlert,
    UserCheck,
    UserX,
    History,
    X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
    createAdminUser,
    deleteAdminUser,
    formatIST,
    getAdminUsers,
    MIN_PASSWORD_LENGTH,
    updateAdminUser,
    type AdminRole,
    type AdminUserRecord,
} from "@/lib/auth";
import {
    ROLE_BADGE_STYLES,
    ROLE_DISPLAY_NAMES,
    useAdminUser,
} from "@/components/admin/AdminUserProvider";

const ROLE_OPTIONS: { value: AdminRole; title: string; desc: string }[] = [
    { value: "editor", title: "Editor", desc: "Content, blogs, events, gallery, team, enquiries & registrations." },
    { value: "admin", title: "Admin", desc: "All content plus Settings, Page Copy, Audit Log, and managing Editors." },
    { value: "superadmin", title: "Super Admin", desc: "Full control across all roles, devices, and security." },
];

export default function ManageUsers() {
    const { user: currentUser, isSuperAdmin, isAdminOrHigher } = useAdminUser();
    const [users, setUsers] = useState<AdminUserRecord[]>(() => getAdminUsers());
    const [search, setSearch] = useState("");
    const [roleFilter, setRoleFilter] = useState<"all" | AdminRole>("all");

    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<AdminUserRecord | null>(null);
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [role, setRole] = useState<AdminRole>("editor");
    const [password, setPassword] = useState("");
    const [isActive, setIsActive] = useState(true);

    const refresh = () => setUsers(getAdminUsers());

    if (!isAdminOrHigher) {
        return (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center max-w-xl mx-auto">
                <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto mb-3" />
                <h1 className="text-lg font-bold text-slate-900">Restricted Access</h1>
                <p className="text-xs text-slate-600 mt-1">Only Admins and Super Admins can manage accounts.</p>
            </div>
        );
    }

    const openCreate = () => {
        setEditing(null);
        setName("");
        setEmail("");
        setRole("editor");
        setPassword("");
        setIsActive(true);
        setModalOpen(true);
    };

    const openEdit = (row: AdminUserRecord) => {
        setEditing(row);
        setName(row.name);
        setEmail(row.email);
        setRole(row.role);
        setPassword("");
        setIsActive(row.isActive);
        setModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (editing) {
            const res = await updateAdminUser(editing.id, {
                name,
                role,
                isActive,
                ...(password ? { newPassword: password } : {}),
            });
            if (res.ok) {
                toast.success(res.message);
                setModalOpen(false);
                refresh();
            } else toast.error(res.message);
        } else {
            const res = await createAdminUser({ name, email, role, password });
            if (res.ok) {
                toast.success(res.message);
                setModalOpen(false);
                refresh();
            } else toast.error(res.message);
        }
    };

    const filtered = users.filter((u) => {
        if (roleFilter !== "all" && u.role !== roleFilter) return false;
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    });

    return (
        <div className="space-y-6 pb-16">
            <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 text-white p-6 rounded-2xl shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold tracking-tight">Users &amp; Roles</h1>
                    <p className="text-blue-100/90 text-xs sm:text-sm mt-1">
                        Manage named logins ({isSuperAdmin ? "Super Admin, Admin, Editor" : "Editor"}).
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Link to="/admin/audit">
                        <Button variant="outline" size="sm" className="bg-white/10 text-white border-white/20 text-xs rounded-xl">
                            <History className="w-3.5 h-3.5 mr-1" /> Audit log →
                        </Button>
                    </Link>
                    <Button onClick={openCreate} size="sm" className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded-xl">
                        <Plus className="w-4 h-4 mr-1" /> Add User
                    </Button>
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                    {(["all", "superadmin", "admin", "editor"] as const).map((r) => (
                        <button
                            key={r}
                            type="button"
                            onClick={() => setRoleFilter(r)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                                roleFilter === r ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"
                            }`}>
                            {r === "all" ? "All Roles" : ROLE_DISPLAY_NAMES[r]}
                        </button>
                    ))}
                </div>
                <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" className="pl-8 h-9 text-xs rounded-xl bg-slate-50" />
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                            <tr>
                                <th className="py-3 px-4">User</th>
                                <th className="py-3 px-4">Role</th>
                                <th className="py-3 px-4">Status</th>
                                <th className="py-3 px-4">Last Sign-In (IST)</th>
                                <th className="py-3 px-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filtered.map((row) => {
                                const canManage = isSuperAdmin || row.role === "editor";
                                const isSelf = row.id === currentUser?.id;
                                return (
                                    <tr key={row.id} className="hover:bg-slate-50/70">
                                        <td className="py-3 px-4">
                                            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                                                {row.name}
                                                {isSelf && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200">you</span>}
                                            </div>
                                            <div className="text-[11px] text-slate-500 font-mono">{row.email}</div>
                                        </td>
                                        <td className="py-3 px-4">
                                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${ROLE_BADGE_STYLES[row.role]}`}>
                                                <ShieldCheck className="w-3 h-3" /> {ROLE_DISPLAY_NAMES[row.role]}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4">{row.isActive ? "Active" : "Disabled"}</td>
                                        <td className="py-3 px-4 text-slate-600 tabular-nums">{formatIST(row.lastLoginAt)}</td>
                                        <td className="py-3 px-4 text-right">
                                            {canManage ? (
                                                <div className="inline-flex items-center gap-1">
                                                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(row)}>
                                                        <Pencil className="w-3.5 h-3.5" />
                                                    </Button>
                                                    {!isSelf && (
                                                        <>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="h-8 w-8"
                                                                onClick={async () => {
                                                                    const r = await updateAdminUser(row.id, { isActive: !row.isActive });
                                                                    if (r.ok) { toast.success(r.message); refresh(); }
                                                                    else toast.error(r.message);
                                                                }}>
                                                                {row.isActive ? <UserX className="w-3.5 h-3.5 text-amber-600" /> : <UserCheck className="w-3.5 h-3.5 text-emerald-600" />}
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="h-8 w-8 text-red-600"
                                                                onClick={() => {
                                                                    if (!confirm(`Delete ${row.email}?`)) return;
                                                                    const r = deleteAdminUser(row.id);
                                                                    if (r.ok) { toast.success(r.message); refresh(); }
                                                                    else toast.error(r.message);
                                                                }}>
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </Button>
                                                        </>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                                    <Lock className="w-3.5 h-3.5" /> Locked
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {modalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                            <h2 className="text-base font-bold text-slate-900">
                                {editing ? "Edit Account" : "Create Account"}
                            </h2>
                            <button type="button" onClick={() => setModalOpen(false)}><X className="w-4 h-4" /></button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
                            <div className="space-y-1">
                                <Label className="text-xs font-semibold">Full Name *</Label>
                                <Input value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl text-xs" required />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs font-semibold">Email *</Label>
                                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={Boolean(editing)} className="rounded-xl text-xs font-mono" required />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold">Role *</Label>
                                {ROLE_OPTIONS.filter((o) => isSuperAdmin || o.value === "editor").map((o) => (
                                    <label key={o.value} className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer ${role === o.value ? "border-blue-600 bg-blue-50/70" : "border-slate-200"}`}>
                                        <input type="radio" checked={role === o.value} onChange={() => setRole(o.value)} className="mt-0.5 accent-blue-600" />
                                        <div>
                                            <div className="text-xs font-bold">{o.title}</div>
                                            <div className="text-[11px] text-slate-500">{o.desc}</div>
                                        </div>
                                    </label>
                                ))}
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs font-semibold">
                                    {editing ? "Reset Password (optional)" : `Password * (min ${MIN_PASSWORD_LENGTH} chars)`}
                                </Label>
                                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="rounded-xl text-xs" required={!editing} />
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
                                <Button type="submit" size="sm" className="bg-blue-700 text-white">{editing ? "Save" : "Create"}</Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
