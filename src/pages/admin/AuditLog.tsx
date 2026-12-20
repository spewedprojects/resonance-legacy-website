import { useState } from "react";
import { Download, Search, ShieldAlert, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatIST, getAuditLogs } from "@/lib/auth";
import { useAdminUser } from "@/components/admin/AdminUserProvider";

const csvCell = (val: unknown) => {
    const raw = val === null || val === undefined ? "" : String(val);
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export default function AuditLog() {
    const { isAdminOrHigher } = useAdminUser();
    const [search, setSearch] = useState("");
    const logs = getAuditLogs();

    if (!isAdminOrHigher) {
        return (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center max-w-xl mx-auto">
                <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto mb-3" />
                <h1 className="text-lg font-bold text-slate-900">Restricted Access</h1>
                <p className="text-xs text-slate-600 mt-1">Only Admins and Super Admins can view the audit log.</p>
            </div>
        );
    }

    const filtered = logs.filter((l) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
            l.actorName.toLowerCase().includes(q) ||
            l.actorEmail.toLowerCase().includes(q) ||
            l.action.toLowerCase().includes(q) ||
            l.summary.toLowerCase().includes(q)
        );
    });

    const handleExport = () => {
        const header = ["Timestamp (IST)", "Actor", "Email", "Action", "Summary", "Device"].map(csvCell).join(",");
        const rows = filtered.map((l) =>
            [formatIST(l.createdAt), l.actorName, l.actorEmail, l.action, l.summary, l.deviceName].map(csvCell).join(","),
        );
        const blob = new Blob([[header, ...rows].join("\r\n")], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `resonance-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="space-y-6 pb-16">
            <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 text-white p-6 rounded-2xl shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
                        <History className="w-6 h-6 text-orange-400" />
                        IST Audit Log
                    </h1>
                    <p className="text-blue-100/90 text-xs mt-1">Sign-ins, failed attempts, and account changes recorded in IST.</p>
                </div>
                <Button onClick={handleExport} size="sm" className="bg-white text-blue-900 hover:bg-blue-50 text-xs font-bold rounded-xl">
                    <Download className="w-3.5 h-3.5 mr-1.5" /> Export CSV
                </Button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="relative max-w-md">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter by actor, action, or summary…" className="pl-8 h-9 text-xs rounded-xl bg-slate-50" />
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                            <tr>
                                <th className="py-3 px-4">When (IST)</th>
                                <th className="py-3 px-4">Actor</th>
                                <th className="py-3 px-4">Action</th>
                                <th className="py-3 px-4">Summary</th>
                                <th className="py-3 px-4">Device</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filtered.length === 0 ? (
                                <tr><td colSpan={5} className="py-10 text-center text-slate-500">No audit entries yet.</td></tr>
                            ) : (
                                filtered.map((l) => (
                                    <tr key={l.id}>
                                        <td className="py-3 px-4 whitespace-nowrap tabular-nums">{formatIST(l.createdAt)}</td>
                                        <td className="py-3 px-4">
                                            <div className="font-semibold">{l.actorName}</div>
                                            <div className="text-[11px] text-slate-500 font-mono">{l.actorEmail}</div>
                                        </td>
                                        <td className="py-3 px-4 capitalize">{l.action.replace(/_/g, " ")}</td>
                                        <td className="py-3 px-4">{l.summary}</td>
                                        <td className="py-3 px-4 text-slate-500">{l.deviceName || "—"}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
