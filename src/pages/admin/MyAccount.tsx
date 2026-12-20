import React, { useState } from "react";
import { UserCircle, ShieldCheck, KeyRound, Laptop, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
    changePassword,
    formatIST,
    MIN_PASSWORD_LENGTH,
    updateOwnProfileName,
} from "@/lib/auth";
import { revokeSession, useSiteSessions } from "@/lib/siteData";
import {
    ROLE_BADGE_STYLES,
    ROLE_DISPLAY_NAMES,
    useAdminUser,
} from "@/components/admin/AdminUserProvider";

export default function MyAccount() {
    const { user, refreshUser } = useAdminUser();
    const sessions = useSiteSessions();
    const [displayName, setDisplayName] = useState(user?.name || "");
    const [currentPwd, setCurrentPwd] = useState("");
    const [newPwd, setNewPwd] = useState("");
    const [confirmPwd, setConfirmPwd] = useState("");

    const myDevices = sessions.filter((s) => !s.userId || s.userId === user?.id);

    const handleSaveProfile = (e: React.FormEvent) => {
        e.preventDefault();
        const res = updateOwnProfileName(displayName);
        if (res.ok) {
            toast.success(res.message);
            refreshUser();
        } else toast.error(res.message);
    };

    const handleChangePwd = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newPwd !== confirmPwd) {
            toast.error("Passwords do not match.");
            return;
        }
        const res = await changePassword(currentPwd, newPwd);
        if (res.success) {
            toast.success(res.message);
            setCurrentPwd("");
            setNewPwd("");
            setConfirmPwd("");
        } else toast.error(res.message);
    };

    return (
        <div className="space-y-6 pb-16">
            <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 text-white p-6 rounded-2xl shadow-md flex items-center gap-4">
                <UserCircle className="w-10 h-10 text-orange-400 shrink-0" />
                <div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <h1 className="text-2xl font-extrabold">{user?.name || "My Account"}</h1>
                        {user?.role && (
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${ROLE_BADGE_STYLES[user.role]}`}>
                                <ShieldCheck className="w-3 h-3" /> {ROLE_DISPLAY_NAMES[user.role]}
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-blue-200 font-mono">{user?.email}</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                    <h2 className="text-sm font-bold text-slate-900">Profile Details</h2>
                    <div className="space-y-1">
                        <Label className="text-xs font-semibold">Display Name</Label>
                        <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="rounded-xl text-xs" required />
                    </div>
                    <Button type="submit" size="sm" className="bg-blue-700 text-white rounded-xl text-xs">Save Profile</Button>
                </form>

                <form onSubmit={handleChangePwd} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <KeyRound className="w-4 h-4 text-orange-500" /> Change Password (min {MIN_PASSWORD_LENGTH} chars)
                    </h2>
                    <Input type="password" placeholder="Current password" value={currentPwd} onChange={(e) => setCurrentPwd(e.target.value)} className="rounded-xl text-xs" required />
                    <Input type="password" placeholder="New password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} className="rounded-xl text-xs" required />
                    <Input type="password" placeholder="Confirm new password" value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} className="rounded-xl text-xs" required />
                    <Button type="submit" size="sm" className="bg-orange-600 text-white rounded-xl text-xs">Update Password</Button>
                </form>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h2 className="text-sm font-bold text-slate-900">My Signed-In Systems ({myDevices.length})</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {myDevices.map((d) => (
                        <div key={d.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <Laptop className="w-4 h-4 text-blue-600 shrink-0" />
                                <div className="min-w-0">
                                    <div className="text-xs font-bold text-slate-900">{d.deviceName} {d.isCurrent ? "(This system)" : ""}</div>
                                    <div className="text-[11px] text-slate-500">{d.browser} · {d.os} · {formatIST(d.lastActive)}</div>
                                    {d.deviceId && <div className="text-[10px] text-slate-400 font-mono truncate">ID: {d.deviceId}</div>}
                                </div>
                            </div>
                            {!d.isCurrent && (
                                <Button variant="ghost" size="sm" onClick={() => revokeSession(d.id)} className="text-xs text-red-600">
                                    <LogOut className="w-3 h-3 mr-1" /> Sign out
                                </Button>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
