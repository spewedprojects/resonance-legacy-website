import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ClipboardList, Download, Search, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { formatIST } from "@/lib/auth";
import {
    deleteEventRegistration,
    getStoredEventRegistrations,
    useSiteEvents,
} from "@/lib/siteData";

const csvCell = (val: unknown) => {
    const raw = val === null || val === undefined ? "" : String(val);
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export default function ManageRegistrations() {
    const [searchParams] = useSearchParams();
    const events = useSiteEvents();
    const [selectedEventId, setSelectedEventId] = useState(
        () => searchParams.get("event") || "all",
    );
    const [search, setSearch] = useState("");
    const [allRows, setAllRows] = useState(() => getStoredEventRegistrations());

    const rows = allRows.filter((r) => {
        if (selectedEventId !== "all" && r.eventId !== selectedEventId) return false;
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
            r.name.toLowerCase().includes(q) ||
            r.email.toLowerCase().includes(q) ||
            (r.organization || "").toLowerCase().includes(q)
        );
    });

    const handleExport = () => {
        const header = ["Registered (IST)", "Event", "Name", "Email", "Phone", "Organization", "Designation"].map(csvCell).join(",");
        const body = rows.map((r) =>
            [formatIST(r.createdAt), r.eventTitle, r.name, r.email, r.phone || "", r.organization || "", r.designation || ""].map(csvCell).join(","),
        );
        const blob = new Blob([[header, ...body].join("\r\n")], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `event-registrations-${selectedEventId}-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="space-y-6 pb-16">
            <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 text-white p-6 rounded-2xl shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold flex items-center gap-2">
                        <ClipboardList className="w-6 h-6 text-orange-400" />
                        Event Registrations
                    </h1>
                    <p className="text-blue-100/90 text-xs mt-1">
                        Native RSVP attendee records with delete-lock protection on events.
                    </p>
                </div>
                <Button onClick={handleExport} size="sm" className="bg-white text-blue-900 text-xs font-bold rounded-xl">
                    <Download className="w-3.5 h-3.5 mr-1.5" /> Export CSV
                </Button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <select
                    value={selectedEventId}
                    onChange={(e) => setSelectedEventId(e.target.value)}
                    className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs">
                    <option value="all">All Events</option>
                    {events.map((ev) => (
                        <option key={ev.id} value={ev.id}>{ev.title}</option>
                    ))}
                </select>
                <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search attendee…" className="pl-8 h-9 text-xs rounded-xl bg-slate-50" />
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                            <tr>
                                <th className="py-3 px-4">Attendee</th>
                                <th className="py-3 px-4">Event</th>
                                <th className="py-3 px-4">Organization</th>
                                <th className="py-3 px-4">Registered (IST)</th>
                                <th className="py-3 px-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {rows.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="py-10 text-center text-slate-500">
                                        <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                                        <div>
                                            No registrations found yet. Enable &ldquo;Built-in Form Only&rdquo; or &ldquo;Both Options&rdquo; inside an event&apos;s Registration tab.
                                        </div>
                                        <Link
                                            to="/admin/events"
                                            className="inline-block mt-2 text-xs font-semibold text-blue-700 hover:underline">
                                            Open Events Manager →
                                        </Link>
                                    </td>
                                </tr>
                            ) : (
                                rows.map((r) => (
                                    <tr key={r.id}>
                                        <td className="py-3 px-4">
                                            <div className="font-semibold">{r.name}</div>
                                            <a href={`mailto:${r.email}`} className="text-[11px] text-blue-600 font-mono">{r.email}</a>
                                        </td>
                                        <td className="py-3 px-4">{r.eventTitle}</td>
                                        <td className="py-3 px-4">{r.organization || "—"}</td>
                                        <td className="py-3 px-4 whitespace-nowrap tabular-nums">{formatIST(r.createdAt)}</td>
                                        <td className="py-3 px-4 text-right">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-red-600"
                                                onClick={() => {
                                                    if (!confirm(`Delete ${r.name}?`)) return;
                                                    deleteEventRegistration(r.id);
                                                    setAllRows(getStoredEventRegistrations());
                                                    toast.success("Registration deleted.");
                                                }}>
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </Button>
                                        </td>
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
