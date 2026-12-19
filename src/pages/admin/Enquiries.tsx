import { useState } from "react";
import { format } from "date-fns";
import {
    Mail,
    Phone,
    Calendar,
    Search,
    Trash2,
    Download,
    MessageSquare,
    Filter,
    StickyNote,
    Save,
    Tag,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
    useSiteEnquiries,
    deleteStoredEnquiry,
    updateEnquiryStatus,
    updateEnquiryNote,
    saveStoredEnquiries,
    type Enquiry,
    type EnquiryStatus,
} from "@/lib/siteData";

type FilterStatus = "all" | "new" | "contacted" | "in_progress" | "closed";

const CRM_STATUSES: { value: "new" | "contacted" | "in_progress" | "closed"; label: string }[] = [
    { value: "new", label: "New" },
    { value: "contacted", label: "Contacted" },
    { value: "in_progress", label: "In Progress" },
    { value: "closed", label: "Closed" },
];

const STATUS_META: Record<
    EnquiryStatus,
    { label: string; badgeClass: string; activeFilterClass: string }
> = {
    new: {
        label: "New",
        badgeClass: "bg-orange-100 text-orange-800 border-orange-200",
        activeFilterClass: "bg-orange-600 text-white shadow-sm",
    },
    contacted: {
        label: "Contacted",
        badgeClass: "bg-blue-100 text-blue-800 border-blue-200",
        activeFilterClass: "bg-blue-600 text-white shadow-sm",
    },
    in_progress: {
        label: "In Progress",
        badgeClass: "bg-indigo-100 text-indigo-800 border-indigo-200",
        activeFilterClass: "bg-indigo-600 text-white shadow-sm",
    },
    closed: {
        label: "Closed",
        badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
        activeFilterClass: "bg-emerald-600 text-white shadow-sm",
    },
    read: {
        label: "Contacted",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
        activeFilterClass: "bg-slate-700 text-white shadow-sm",
    },
    replied: {
        label: "Contacted",
        badgeClass: "bg-teal-100 text-teal-800 border-teal-200",
        activeFilterClass: "bg-teal-600 text-white shadow-sm",
    },
};

const rawStatusOf = (e: Enquiry): EnquiryStatus => e.status ?? "new";

const crmStageOf = (e: Enquiry): Exclude<FilterStatus, "all"> => {
    const status = rawStatusOf(e);
    if (status === "read" || status === "replied") return "contacted";
    return status;
};

// Formula-injection safe CSV cell escaping
const csvCell = (value: string) => {
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
};

const Enquiries = () => {
    const enquiries = useSiteEnquiries();
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<FilterStatus>("all");
    const [openNoteIds, setOpenNoteIds] = useState<Record<string, boolean>>({});
    const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

    const q = searchQuery.toLowerCase();
    const filtered = enquiries.filter((e) => {
        const matchesSearch =
            !q ||
            e.name.toLowerCase().includes(q) ||
            e.email.toLowerCase().includes(q) ||
            (e.phone && e.phone.includes(searchQuery)) ||
            (e.topic && e.topic.toLowerCase().includes(q)) ||
            (e.internalNote && e.internalNote.toLowerCase().includes(q)) ||
            e.message.toLowerCase().includes(q);

        const matchesStatus =
            statusFilter === "all" ? true : crmStageOf(e) === statusFilter;

        return matchesSearch && matchesStatus;
    });

    const stageCounts = enquiries.reduce(
        (acc, e) => {
            acc[crmStageOf(e)]++;
            return acc;
        },
        { new: 0, contacted: 0, in_progress: 0, closed: 0 },
    );

    const handleDelete = (enquiry: Enquiry) => {
        if (
            window.confirm(
                `Are you sure you want to delete enquiry from "${enquiry.name}"?`,
            )
        ) {
            deleteStoredEnquiry(enquiry._id);
            toast.success("Enquiry deleted");
        }
    };

    const handleChangeStatus = (
        enquiry: Enquiry,
        nextStatus: "new" | "contacted" | "in_progress" | "closed",
    ) => {
        updateEnquiryStatus(enquiry._id, nextStatus);
        toast.success(`Status updated to ${STATUS_META[nextStatus].label}`);
    };

    const toggleNoteEditor = (enquiry: Enquiry) => {
        setOpenNoteIds((prev) => {
            const nextOpen = !prev[enquiry._id];
            if (nextOpen && noteDrafts[enquiry._id] === undefined) {
                setNoteDrafts((d) => ({
                    ...d,
                    [enquiry._id]: enquiry.internalNote || "",
                }));
            }
            return { ...prev, [enquiry._id]: nextOpen };
        });
    };

    const handleSaveNote = (enquiry: Enquiry) => {
        const draft = noteDrafts[enquiry._id] ?? enquiry.internalNote ?? "";
        updateEnquiryNote(enquiry._id, draft);
        setOpenNoteIds((prev) => ({ ...prev, [enquiry._id]: false }));
        toast.success("Internal note saved");
    };

    const handleClearAll = () => {
        if (
            window.confirm(
                "Are you sure you want to clear all enquiries? This cannot be undone.",
            )
        ) {
            saveStoredEnquiries([]);
            toast.success("All enquiries cleared");
        }
    };

    const handleExportCSV = () => {
        if (enquiries.length === 0) {
            toast.info("No enquiries to export");
            return;
        }

        const headers = [
            "ID",
            "Name",
            "Email",
            "Phone",
            "Topic",
            "Message",
            "Status",
            "Internal Note",
            "Date",
        ];
        const rows = enquiries.map((e) =>
            [
                e._id,
                e.name,
                e.email,
                e.phone || "",
                e.topic || "",
                e.message,
                STATUS_META[rawStatusOf(e)].label,
                e.internalNote || "",
                e.createdAt,
            ].map(csvCell),
        );

        const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `resonance-enquiries-${new Date().toISOString().split("T")[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast.success("Enquiries exported to CSV file");
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-blue-900 tracking-tight flex items-center gap-3">
                        <MessageSquare className="w-8 h-8 text-blue-600" />
                        Visitor Enquiries
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Track enquiries from first contact through resolution with internal team notes.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        onClick={handleExportCSV}
                        className="rounded-xl text-xs flex items-center gap-1.5 border-slate-200 text-slate-700">
                        <Download className="w-3.5 h-3.5" />
                        Export CSV
                    </Button>
                    {enquiries.length > 0 && (
                        <Button
                            variant="ghost"
                            onClick={handleClearAll}
                            className="rounded-xl text-xs text-red-600 hover:bg-red-50 hover:text-red-700">
                            Clear All
                        </Button>
                    )}
                </div>
            </div>

            {/* Controls Bar: Search & CRM Stage Filters */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                <div className="relative w-full lg:w-80">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input
                        id="search-enquiries-input"
                        name="enquirySearch"
                        type="search"
                        placeholder="Search name, email, topic, notes, message..."
                        autoComplete="off"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9 bg-gray-50 border-gray-200 rounded-lg text-sm"
                    />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-gray-400 font-semibold uppercase tracking-wider mr-1 flex items-center gap-1">
                        <Filter className="w-3 h-3" /> Stage:
                    </span>
                    <button
                        type="button"
                        onClick={() => setStatusFilter("all")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                            statusFilter === "all"
                                ? "bg-slate-800 text-white shadow-sm"
                                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}>
                        All ({enquiries.length})
                    </button>
                    {CRM_STATUSES.map((st) => {
                        const count = stageCounts[st.value];
                        const isActive = statusFilter === st.value;
                        return (
                            <button
                                key={st.value}
                                type="button"
                                onClick={() => setStatusFilter(st.value)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                                    isActive
                                        ? STATUS_META[st.value].activeFilterClass
                                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                }`}>
                                <span>{st.label}</span>
                                <span
                                    className={`text-[10px] px-1.5 rounded-full font-bold tabular-nums ${
                                        isActive ? "bg-white/25 text-white" : "bg-white text-slate-500"
                                    }`}>
                                    {count}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Enquiries List */}
            {filtered.length === 0 ? (
                <Card className="bg-white rounded-2xl border-dashed border-2 p-12 text-center">
                    <MessageSquare className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-700 font-bold text-base">
                        No enquiries matching your filter
                    </p>
                    <p className="text-gray-400 text-xs mt-1">
                        New submissions from the Contact Us page will be automatically listed here.
                    </p>
                </Card>
            ) : (
                <div className="grid gap-4">
                    {filtered.map((enquiry) => {
                        const stage = crmStageOf(enquiry);
                        const isNew = stage === "new";
                        const meta = STATUS_META[rawStatusOf(enquiry)];
                        const noteOpen = Boolean(openNoteIds[enquiry._id]);
                        const noteVal = noteDrafts[enquiry._id] ?? enquiry.internalNote ?? "";

                        return (
                            <Card
                                key={enquiry._id}
                                className={`bg-white rounded-2xl overflow-hidden hover:shadow-md transition-all border ${
                                    isNew
                                        ? "border-orange-300 bg-gradient-to-r from-orange-50/20 via-white to-white"
                                        : "border-slate-100"
                                }`}>
                                <CardHeader className="bg-slate-50/60 border-b border-slate-100 p-4 sm:p-5">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div className="flex items-center gap-3.5">
                                            <div
                                                className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0 shadow-sm ${
                                                    isNew
                                                        ? "bg-orange-600 text-white"
                                                        : "bg-slate-200 text-slate-700"
                                                }`}>
                                                {enquiry.name.charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <CardTitle className="text-base font-bold text-blue-950">
                                                        {enquiry.name}
                                                    </CardTitle>
                                                    <span
                                                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider border ${meta.badgeClass}`}>
                                                        {meta.label}
                                                    </span>
                                                    {enquiry.topic && (
                                                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                                                            <Tag className="w-2.5 h-2.5 text-slate-400" />
                                                            {enquiry.topic}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex flex-wrap items-center text-xs text-gray-500 gap-3 mt-1">
                                                    <span className="flex items-center gap-1 font-medium text-slate-700">
                                                        <Mail className="w-3.5 h-3.5 text-blue-500" />
                                                        {enquiry.email}
                                                    </span>
                                                    {enquiry.phone && (
                                                        <span className="flex items-center gap-1">
                                                            <Phone className="w-3.5 h-3.5 text-green-500" />
                                                            {enquiry.phone}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 text-xs text-gray-400 font-medium tabular-nums">
                                            <Calendar className="w-3.5 h-3.5" />
                                            {format(
                                                new Date(enquiry.createdAt),
                                                "MMM d, yyyy • h:mm a",
                                            )}
                                        </div>
                                    </div>
                                </CardHeader>

                                <CardContent className="p-5 flex flex-col justify-between space-y-4">
                                    <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                                        {enquiry.message}
                                    </p>

                                    {!noteOpen && enquiry.internalNote && (
                                        <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3 text-xs text-amber-950 flex items-start justify-between gap-3">
                                            <div className="flex items-start gap-2 min-w-0">
                                                <StickyNote className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                                                <div className="min-w-0">
                                                    <span className="font-bold text-amber-900 block mb-0.5">
                                                        Internal Staff Note
                                                    </span>
                                                    <p className="whitespace-pre-wrap break-words text-amber-900/90">
                                                        {enquiry.internalNote}
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => toggleNoteEditor(enquiry)}
                                                className="text-[11px] font-semibold text-amber-800 hover:underline shrink-0">
                                                Edit
                                            </button>
                                        </div>
                                    )}

                                    {noteOpen && (
                                        <div className="bg-amber-50/50 border border-amber-200 rounded-xl p-3.5 space-y-2.5">
                                            <div className="flex items-center justify-between">
                                                <label
                                                    htmlFor={`note-${enquiry._id}`}
                                                    className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                                                    <StickyNote className="w-3.5 h-3.5 text-amber-600" />
                                                    Internal Staff Note (admin only)
                                                </label>
                                                <span className="text-[10px] text-amber-700 tabular-nums">
                                                    {noteVal.length}/2000
                                                </span>
                                            </div>
                                            <Textarea
                                                id={`note-${enquiry._id}`}
                                                rows={3}
                                                maxLength={2000}
                                                value={noteVal}
                                                onChange={(e) =>
                                                    setNoteDrafts((d) => ({
                                                        ...d,
                                                        [enquiry._id]: e.target.value,
                                                    }))
                                                }
                                                placeholder="Add follow-up context, call summary, owner, or next step..."
                                                className="bg-white text-xs resize-none"
                                            />
                                            <div className="flex items-center justify-end gap-2">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => toggleNoteEditor(enquiry)}
                                                    className="h-7 text-xs">
                                                    Cancel
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    onClick={() => handleSaveNote(enquiry)}
                                                    className="h-7 text-xs bg-amber-600 hover:bg-amber-700 text-white">
                                                    <Save className="w-3 h-3 mr-1" />
                                                    Save Note
                                                </Button>
                                            </div>
                                        </div>
                                    )}

                                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <label className="sr-only" htmlFor={`status-${enquiry._id}`}>
                                                Enquiry status
                                            </label>
                                            <select
                                                id={`status-${enquiry._id}`}
                                                value={stage}
                                                onChange={(e) =>
                                                    handleChangeStatus(
                                                        enquiry,
                                                        e.target.value as "new" | "contacted" | "in_progress" | "closed",
                                                    )
                                                }
                                                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500">
                                                {CRM_STATUSES.map((st) => (
                                                    <option key={st.value} value={st.value}>
                                                        Status: {st.label}
                                                    </option>
                                                ))}
                                            </select>

                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => toggleNoteEditor(enquiry)}
                                                className="h-8 text-xs text-amber-700 hover:text-amber-800 hover:bg-amber-50 flex items-center gap-1.5 font-medium">
                                                <StickyNote className="w-3.5 h-3.5" />
                                                {enquiry.internalNote ? "Edit Note" : "Add Note"}
                                            </Button>

                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => handleDelete(enquiry)}
                                                className="h-8 text-xs text-red-500 hover:text-red-700 hover:bg-red-50 flex items-center gap-1.5 font-medium">
                                                <Trash2 className="w-3.5 h-3.5" />
                                                Delete
                                            </Button>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            {enquiry.phone && (
                                                <a href={`tel:${enquiry.phone.replace(/[^0-9+]/g, "")}`}>
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="h-8 text-xs border-green-200 text-green-700 hover:bg-green-50 flex items-center gap-1.5 font-medium">
                                                        <Phone className="w-3.5 h-3.5" />
                                                        Call
                                                    </Button>
                                                </a>
                                            )}
                                            <a
                                                href={`mailto:${enquiry.email}?subject=RE: Your Enquiry with Resonance Solutions&body=Dear ${encodeURIComponent(
                                                    enquiry.name,
                                                )},\n\nThank you for reaching out to Resonance Solutions.\n\nRegarding your message:\n"${encodeURIComponent(
                                                    enquiry.message,
                                                )}"\n\n`}
                                                target="_blank"
                                                rel="noopener noreferrer">
                                                <Button
                                                    size="sm"
                                                    className="h-8 text-xs bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 font-medium">
                                                    <Mail className="w-3.5 h-3.5" />
                                                    Reply via Email
                                                </Button>
                                            </a>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default Enquiries;
