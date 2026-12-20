import React, { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
    FileEdit,
    RotateCcw,
    ShieldAlert,
    ExternalLink,
    Upload,
    Plus,
    Trash2,
    ArrowUp,
    ArrowDown,
    ArrowLeft,
    ArrowRight,
    ChevronDown,
    ChevronRight,
    Eye,
    EyeOff,
    Building2,
    Home,
    Info,
    Image as ImageIcon,
    Loader2,
    Sparkles,
    Link as LinkIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
    DEFAULT_ABOUT_CORE_VALUES,
    DEFAULT_ABOUT_IMPACT_STATS,
    DEFAULT_FOUNDER_TAGS,
    DEFAULT_GOVERNMENT_PARTNERS,
    DEFAULT_HOME_FOCUS_ITEMS,
    DEFAULT_INDUSTRY_PARTNERS,
    DEFAULT_PAGE_COPY,
    PAGE_COPY_FALLBACKS,
    PAGE_COPY_ICONS,
    processImageFile,
    saveStoredPageCopy,
    useSitePageCopy,
    type AboutCoreValueItem,
    type FocusAreaItem,
    type ImpactStatItem,
    type PageCopyContent,
    type PageCopyIconName,
    type PartnerLogoItem,
} from "@/lib/siteData";
import {
    CharCounter,
    StickySaveBar,
    useUnsavedChanges,
} from "@/components/admin/AdminEditorHelpers";
import { useAdminUser } from "@/components/admin/AdminUserProvider";

type PageTab = "home" | "partners" | "about";

function PageCopyImageField({
    label,
    hint,
    value,
    defaultSrc,
    altValue,
    defaultAlt,
    maxWidth = 1400,
    onChangeUrl,
    onChangeAlt,
}: {
    label: string;
    hint: string;
    value?: string;
    defaultSrc: string;
    altValue?: string;
    defaultAlt: string;
    maxWidth?: number;
    onChangeUrl: (url: string) => void;
    onChangeAlt: (alt: string) => void;
}) {
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const isCustom = Boolean(value && value.trim());
    const previewSrc = isCustom ? value!.trim() : defaultSrc;

    const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploading(true);
        try {
            const dataUrl = await processImageFile(file, maxWidth, 0.9, true);
            onChangeUrl(dataUrl);
            toast.success(`${label} uploaded!`);
        } catch (err) {
            toast.error((err as Error).message || "Image processing failed.");
        } finally {
            setUploading(false);
            e.target.value = "";
        }
    };

    return (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
                <div>
                    <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                        <span>{label}</span>
                    </div>
                    <p className="text-[11px] text-slate-500">{hint}</p>
                </div>
                <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                        isCustom
                            ? "bg-blue-50 text-blue-700 border-blue-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                    }`}>
                    {isCustom ? "Custom Image" : "Default Asset"}
                </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-start">
                <div className="w-full sm:w-36 h-28 rounded-xl border border-slate-200 bg-white flex items-center justify-center p-2 overflow-hidden shrink-0">
                    <img
                        src={previewSrc}
                        alt={altValue || defaultAlt}
                        className="max-h-full max-w-full object-contain rounded"
                        onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = "/media/placeholder.png";
                        }}
                    />
                </div>

                <div className="flex-1 w-full space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleFile}
                            className="hidden"
                        />
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={uploading}
                            onClick={() => fileInputRef.current?.click()}
                            className="h-8 rounded-lg text-xs bg-white font-semibold">
                            {uploading ? (
                                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                            ) : (
                                <Upload className="w-3.5 h-3.5 mr-1.5 text-blue-600" />
                            )}
                            {uploading ? "Processing…" : "Upload Image"}
                        </Button>
                        {isCustom && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => onChangeUrl("")}
                                className="h-8 rounded-lg text-xs text-slate-600 hover:text-red-600">
                                <RotateCcw className="w-3 h-3 mr-1" />
                                Use Default
                            </Button>
                        )}
                    </div>

                    <Input
                        value={value || ""}
                        onChange={(e) => onChangeUrl(e.target.value)}
                        placeholder={`Default: ${defaultSrc}`}
                        className="h-8 rounded-lg text-xs bg-white font-mono"
                    />
                    <Input
                        value={altValue || ""}
                        onChange={(e) => onChangeAlt(e.target.value)}
                        placeholder={`Alt text (default: "${defaultAlt}")`}
                        className="h-8 rounded-lg text-xs bg-white"
                    />
                </div>
            </div>
        </div>
    );
}

function LinePointsEditor({
    label,
    value,
    defaultValue,
    onChange,
}: {
    label: string;
    value?: string;
    defaultValue: string;
    onChange: (next: string) => void;
}) {
    const isCustom = Boolean(value && value.trim());
    const items = (isCustom ? value! : defaultValue)
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);

    const commit = (list: string[]) => {
        const joined = list.map((s) => s.trim()).filter(Boolean).join("\n");
        onChange(joined === defaultValue ? "" : joined);
    };

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-semibold text-slate-700">{label}</Label>
                <div className="flex items-center gap-1.5">
                    {isCustom && (
                        <button
                            type="button"
                            onClick={() => onChange("")}
                            className="text-[11px] font-semibold text-slate-500 hover:text-red-600">
                            Reset list
                        </button>
                    )}
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => commit([...items, "New highlight point"])}
                        className="h-7 px-2.5 rounded-lg text-[11px]">
                        <Plus className="w-3 h-3 mr-1" /> Add Point
                    </Button>
                </div>
            </div>
            <div className="space-y-1.5">
                {items.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                        <span className="text-[11px] font-mono text-slate-400 w-5 text-right shrink-0">
                            {idx + 1}.
                        </span>
                        <Input
                            value={item}
                            onChange={(e) => {
                                const copy = [...items];
                                copy[idx] = e.target.value;
                                onChange(copy.join("\n"));
                            }}
                            className="h-8 rounded-lg text-xs"
                        />
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={idx === 0}
                            onClick={() => {
                                const copy = [...items];
                                [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                                commit(copy);
                            }}
                            className="h-7 w-7 shrink-0">
                            <ArrowUp className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={idx === items.length - 1}
                            onClick={() => {
                                const copy = [...items];
                                [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                                commit(copy);
                            }}
                            className="h-7 w-7 shrink-0">
                            <ArrowDown className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={items.length <= 1}
                            onClick={() => commit(items.filter((_, i) => i !== idx))}
                            className="h-7 w-7 text-red-600 hover:bg-red-50 shrink-0">
                            <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                    </div>
                ))}
            </div>
        </div>
    );
}

function SectionCard({
    id,
    step,
    title,
    subtitle,
    isCustom,
    isOpen,
    onToggle,
    onReset,
    extraAction,
    children,
}: {
    id: string;
    step: string;
    title: string;
    subtitle: string;
    isCustom: boolean;
    isOpen: boolean;
    onToggle: () => void;
    onReset: () => void;
    extraAction?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <section
            id={id}
            className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden scroll-mt-20">
            <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <button
                    type="button"
                    onClick={onToggle}
                    className="flex items-center gap-2.5 text-left min-w-0 flex-1">
                    {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span className="w-6 h-6 rounded-lg bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                        {step}
                    </span>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-sm font-bold text-slate-900">{title}</h2>
                            {isCustom && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                    Customized
                                </span>
                            )}
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">{subtitle}</p>
                    </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                    {extraAction}
                    {isCustom && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={onReset}
                            className="h-7 px-2.5 rounded-lg text-[11px] text-slate-600 hover:text-red-600">
                            <RotateCcw className="w-3 h-3 mr-1" />
                            Reset section
                        </Button>
                    )}
                </div>
            </div>

            {isOpen && <div className="p-5 space-y-4">{children}</div>}
        </section>
    );
}

function PartnerGroupEditor({
    title,
    subtitle,
    prefixValue,
    defaultPrefix,
    highlightValue,
    defaultHighlight,
    partners,
    defaultPartners,
    isCustomList,
    onChangePrefix,
    onChangeHighlight,
    onChangePartners,
    onResetGroup,
}: {
    title: string;
    subtitle: string;
    prefixValue?: string;
    defaultPrefix: string;
    highlightValue?: string;
    defaultHighlight: string;
    partners: PartnerLogoItem[];
    defaultPartners: PartnerLogoItem[];
    isCustomList: boolean;
    onChangePrefix: (v: string) => void;
    onChangeHighlight: (v: string) => void;
    onChangePartners: (next: PartnerLogoItem[] | undefined) => void;
    onResetGroup: () => void;
}) {
    const [uploadingBulk, setUploadingBulk] = useState(false);
    const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
    const bulkInputRef = useRef<HTMLInputElement>(null);

    const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;
        setUploadingBulk(true);
        const added: PartnerLogoItem[] = [];
        try {
            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                if (!file.type.startsWith("image/")) continue;
                const url = await processImageFile(file, 800, 0.9, true);
                const cleanBase = file.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ");
                added.push({
                    id: `partner_${Date.now()}_${i}`,
                    name: cleanBase || `Partner ${partners.length + i + 1}`,
                    logo: url,
                    url: "",
                });
            }
            if (added.length > 0) {
                onChangePartners([...partners, ...added]);
                toast.success(`Added ${added.length} partner logo(s)!`);
            }
        } catch (err) {
            toast.error((err as Error).message || "Could not process partner logo.");
        } finally {
            setUploadingBulk(false);
            e.target.value = "";
        }
    };

    const handleReplaceSingle = async (
        idx: number,
        e: React.ChangeEvent<HTMLInputElement>,
    ) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadingIdx(idx);
        try {
            const url = await processImageFile(file, 800, 0.9, true);
            const next = partners.map((p, i) => (i === idx ? { ...p, logo: url } : p));
            onChangePartners(next);
            toast.success("Partner logo updated!");
        } catch (err) {
            toast.error((err as Error).message || "Logo processing failed.");
        } finally {
            setUploadingIdx(null);
            e.target.value = "";
        }
    };

    const updateItem = (idx: number, patch: Partial<PartnerLogoItem>) => {
        onChangePartners(partners.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
    };

    const moveItem = (idx: number, dir: -1 | 1) => {
        const target = idx + dir;
        if (target < 0 || target >= partners.length) return;
        const copy = [...partners];
        [copy[idx], copy[target]] = [copy[target], copy[idx]];
        onChangePartners(copy);
    };

    const removeItem = (idx: number) => {
        onChangePartners(partners.filter((_, i) => i !== idx));
    };

    const addBlankUrlCard = () => {
        onChangePartners([
            ...partners,
            {
                id: `partner_${Date.now()}`,
                name: `Partner ${partners.length + 1}`,
                logo: defaultPartners[0]?.logo || "/media/placeholder.png",
                url: "",
            },
        ]);
    };

    const hasCustomHeading = Boolean(prefixValue?.trim() || highlightValue?.trim());
    const visibleCount = partners.filter((p) => !p.hidden).length;

    return (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 bg-slate-50/70 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-base font-bold text-slate-900">{title}</h2>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 tabular-nums">
                            {visibleCount} active / {partners.length} total
                        </span>
                        {(isCustomList || hasCustomHeading) && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                Customized
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <input
                        ref={bulkInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleBulkUpload}
                        className="hidden"
                    />
                    <Button
                        type="button"
                        size="sm"
                        disabled={uploadingBulk}
                        onClick={() => bulkInputRef.current?.click()}
                        className="h-8 rounded-xl text-xs bg-blue-700 hover:bg-blue-800 text-white font-semibold">
                        {uploadingBulk ? (
                            <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                        ) : (
                            <Upload className="w-3.5 h-3.5 mr-1.5" />
                        )}
                        {uploadingBulk ? "Uploading…" : "Upload Logo(s)"}
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={addBlankUrlCard}
                        className="h-8 rounded-xl text-xs">
                        <Plus className="w-3.5 h-3.5 mr-1" />
                        Add by URL
                    </Button>
                    {(isCustomList || hasCustomHeading) && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={onResetGroup}
                            className="h-8 rounded-xl text-xs text-slate-600 hover:text-red-600">
                            <RotateCcw className="w-3.5 h-3.5 mr-1" />
                            Reset to Default ({defaultPartners.length})
                        </Button>
                    )}
                </div>
            </div>

            <div className="p-5 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="space-y-1">
                        <Label className="text-xs font-semibold">Heading First Part</Label>
                        <Input
                            value={prefixValue || ""}
                            onChange={(e) => onChangePrefix(e.target.value)}
                            placeholder={defaultPrefix}
                            className="h-8 rounded-lg text-xs bg-white"
                        />
                    </div>
                    <div className="space-y-1">
                        <Label className="text-xs font-semibold">
                            Heading Highlight Word (Blue)
                        </Label>
                        <Input
                            value={highlightValue || ""}
                            onChange={(e) => onChangeHighlight(e.target.value)}
                            placeholder={defaultHighlight}
                            className="h-8 rounded-lg text-xs bg-white"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {partners.map((partner, idx) => (
                        <div
                            key={partner.id || idx}
                            className={`rounded-xl border p-3 space-y-2.5 transition-all ${
                                partner.hidden
                                    ? "bg-slate-100/80 border-slate-200 opacity-65"
                                    : "bg-white border-slate-200 hover:border-blue-300 shadow-2xs"
                            }`}>
                            <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-mono font-bold text-slate-500">
                                    #{idx + 1}
                                    {partner.hidden ? " · Hidden" : ""}
                                </span>
                                <div className="flex items-center gap-0.5">
                                    <button
                                        type="button"
                                        disabled={idx === 0}
                                        onClick={() => moveItem(idx, -1)}
                                        title="Move earlier"
                                        className="p-1 rounded hover:bg-slate-100 text-slate-500 disabled:opacity-30">
                                        <ArrowLeft className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        disabled={idx === partners.length - 1}
                                        onClick={() => moveItem(idx, 1)}
                                        title="Move later"
                                        className="p-1 rounded hover:bg-slate-100 text-slate-500 disabled:opacity-30">
                                        <ArrowRight className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            updateItem(idx, { hidden: !partner.hidden })
                                        }
                                        title={partner.hidden ? "Show on homepage" : "Hide from homepage"}
                                        className="p-1 rounded hover:bg-slate-100 text-slate-600">
                                        {partner.hidden ? (
                                            <EyeOff className="w-3.5 h-3.5 text-amber-600" />
                                        ) : (
                                            <Eye className="w-3.5 h-3.5" />
                                        )}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => removeItem(idx)}
                                        title="Remove partner"
                                        className="p-1 rounded hover:bg-red-50 text-red-600">
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>

                            <div className="relative group rounded-lg border border-slate-200/80 bg-slate-50/50 h-20 flex items-center justify-center p-2.5">
                                <img
                                    src={partner.logo}
                                    alt={partner.name}
                                    className="max-h-12 max-w-full object-contain"
                                    onError={(e) => {
                                        (e.currentTarget as HTMLImageElement).src =
                                            "/media/placeholder.png";
                                    }}
                                />
                                <label className="absolute inset-0 bg-slate-900/55 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center cursor-pointer text-white text-xs font-semibold gap-1.5">
                                    {uploadingIdx === idx ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <>
                                            <Upload className="w-3.5 h-3.5" />
                                            <span>Replace Logo</span>
                                        </>
                                    )}
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={(e) => handleReplaceSingle(idx, e)}
                                        className="hidden"
                                    />
                                </label>
                            </div>

                            <div className="space-y-1.5">
                                <Input
                                    value={partner.name}
                                    onChange={(e) =>
                                        updateItem(idx, { name: e.target.value })
                                    }
                                    placeholder="Partner name / alt text"
                                    className="h-7 rounded-lg text-xs"
                                />
                                <Input
                                    value={partner.logo}
                                    onChange={(e) =>
                                        updateItem(idx, { logo: e.target.value })
                                    }
                                    placeholder="Logo path or https://..."
                                    className="h-7 rounded-lg text-[11px] font-mono text-slate-600"
                                />
                                <div className="relative">
                                    <LinkIcon className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                    <Input
                                        value={partner.url || ""}
                                        onChange={(e) =>
                                            updateItem(idx, { url: e.target.value })
                                        }
                                        placeholder="Optional website link (https://...)"
                                        className="h-7 pl-7 rounded-lg text-[11px]"
                                    />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

export default function ManagePageCopy() {
    const { isAdminOrHigher } = useAdminUser();
    const storedCopy = useSitePageCopy();

    const [activeTab, setActiveTab] = useState<PageTab>("home");
    const [draft, setDraft] = useState<PageCopyContent>(() => ({
        ...DEFAULT_PAGE_COPY,
        ...storedCopy,
    }));

    const [openSections, setOpenSections] = useState<Record<string, boolean>>({
        "home-hero": true,
        "home-welcome": true,
        "home-vision": true,
        "home-focus": true,
        "home-why": true,
        "home-founder": true,
        "about-hero": true,
        "about-mission": true,
        "about-values": true,
        "about-impact": true,
        "about-cta": true,
    });

    const toggleSection = (id: string) =>
        setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));

    const setAllSections = (ids: string[], open: boolean) => {
        setOpenSections((prev) => {
            const next = { ...prev };
            ids.forEach((id) => {
                next[id] = open;
            });
            return next;
        });
    };

    const isDirty = useMemo(
        () =>
            JSON.stringify({ ...DEFAULT_PAGE_COPY, ...storedCopy }) !==
            JSON.stringify({ ...DEFAULT_PAGE_COPY, ...draft }),
        [storedCopy, draft],
    );

    useUnsavedChanges(isDirty);

    if (!isAdminOrHigher) {
        return (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center max-w-xl mx-auto">
                <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto mb-3" />
                <h1 className="text-lg font-bold text-slate-900">Restricted Access</h1>
                <p className="text-xs text-slate-600 mt-1">
                    Only Admins and Super Admins can edit website page copy, images, and partner grids.
                </p>
            </div>
        );
    }

    const updateStr = <K extends keyof PageCopyContent>(key: K, val: string) => {
        setDraft((prev) => ({ ...prev, [key]: val }));
    };

    const resetKeys = (keys: (keyof PageCopyContent)[]) => {
        setDraft((prev) => {
            const next = { ...prev };
            for (const k of keys) {
                if (k in DEFAULT_PAGE_COPY) {
                    (next as Record<string, unknown>)[k] = "";
                } else {
                    delete next[k];
                }
            }
            return next;
        });
        toast.info("Section reset to built-in defaults (save to publish).");
    };

    const hasAnyValue = (keys: (keyof PageCopyContent)[]) =>
        keys.some((k) => {
            const v = draft[k];
            if (Array.isArray(v)) return true;
            return typeof v === "string" && v.trim().length > 0;
        });

    const handleSave = () => {
        saveStoredPageCopy(draft);
        toast.success("Page copy, images & partner logos saved!");
    };

    const handleResetEntireAll = () => {
        if (
            confirm(
                "Revert ALL Home, Partner Grids, and About Us overrides back to built-in defaults?",
            )
        ) {
            setDraft({ ...DEFAULT_PAGE_COPY });
            toast.info("All overrides cleared — click Save Changes to publish.");
        }
    };

    const focusItems: FocusAreaItem[] = Array.isArray(draft.homeFocusItems)
        ? draft.homeFocusItems
        : DEFAULT_HOME_FOCUS_ITEMS;
    const founderTags: string[] = Array.isArray(draft.homeFounderTags)
        ? draft.homeFounderTags
        : DEFAULT_FOUNDER_TAGS;
    const industryPartners: PartnerLogoItem[] = Array.isArray(draft.industryPartners)
        ? draft.industryPartners
        : DEFAULT_INDUSTRY_PARTNERS;
    const governmentPartners: PartnerLogoItem[] = Array.isArray(draft.governmentPartners)
        ? draft.governmentPartners
        : DEFAULT_GOVERNMENT_PARTNERS;
    const aboutValues: AboutCoreValueItem[] = Array.isArray(draft.aboutValues)
        ? draft.aboutValues
        : DEFAULT_ABOUT_CORE_VALUES;
    const aboutImpactStats: ImpactStatItem[] = Array.isArray(draft.aboutImpactStats)
        ? draft.aboutImpactStats
        : DEFAULT_ABOUT_IMPACT_STATS;

    const homeNav = [
        {
            id: "home-hero",
            step: "1",
            label: "Hero & Empowerment",
            keys: [
                "homeHeroLogo",
                "homeHeroLogoAlt",
                "homeHeroTagline",
                "homeEmpowerTitle",
                "homeEmpowerImage",
                "homeEmpowerImageAlt",
                "homeEmpowerSubtitle",
            ] as (keyof PageCopyContent)[],
        },
        {
            id: "home-welcome",
            step: "2",
            label: "Welcome & Our Edge",
            keys: [
                "homeWelcomeHeadingTop",
                "homeWelcomeHeadingBottom",
                "homeWelcomeText",
                "homeWelcomeImage",
                "homeWelcomeImageAlt",
                "homeEdgeHeading",
                "homeEdgePoints",
            ] as (keyof PageCopyContent)[],
        },
        {
            id: "home-vision",
            step: "3",
            label: "Vision & Mission",
            keys: [
                "homeVisionHeading",
                "homeVision",
                "homeVisionImage",
                "homeVisionImageAlt",
                "homeMissionHeading",
                "homeMission1",
                "homeMission2",
                "homeMission3",
                "homeMissionImage",
                "homeMissionImageAlt",
            ] as (keyof PageCopyContent)[],
        },
        {
            id: "home-focus",
            step: "4",
            label: "Our Focus Areas",
            keys: [
                "homeFocusHeadingBold",
                "homeFocusHeadingLight",
                "homeFocusItems",
                "homeFocusImage",
                "homeFocusImageAlt",
            ] as (keyof PageCopyContent)[],
        },
        {
            id: "home-why",
            step: "5",
            label: "Why Choose Resonance",
            keys: [
                "homeWhyTitlePrefix",
                "homeWhyTitleHighlight",
                "homeWhyChooseBody",
                "homeWhyChooseHeading",
                "homeWhyChoosePoints",
                "homeWhyChooseImage",
                "homeWhyChooseImageAlt",
            ] as (keyof PageCopyContent)[],
        },
        {
            id: "home-founder",
            step: "6",
            label: "Founder & Advisory Title",
            keys: [
                "homeFounderHeadingPrefix",
                "homeFounderHeadingHighlight",
                "homeFounderName",
                "homeFounderBio",
                "homeFounderImage",
                "homeFounderImageAlt",
                "homeFounderTags",
                "homeAdvisoryHeadingPrefix",
                "homeAdvisoryHeadingHighlight",
            ] as (keyof PageCopyContent)[],
        },
    ];

    const aboutNav = [
        {
            id: "about-hero",
            step: "1",
            label: "Page Header",
            keys: ["aboutHeroTitle", "aboutHeroSubtitle"] as (keyof PageCopyContent)[],
        },
        {
            id: "about-mission",
            step: "2",
            label: "Mission, Vision & Image",
            keys: [
                "aboutMissionHeading",
                "aboutMission",
                "aboutVisionHeading",
                "aboutVision",
                "aboutVisionImage",
                "aboutVisionImageAlt",
            ] as (keyof PageCopyContent)[],
        },
        {
            id: "about-values",
            step: "3",
            label: "Core Values Cards",
            keys: [
                "aboutValuesHeading",
                "aboutValuesSubtitle",
                "aboutValues",
                "aboutValuesJson",
            ] as (keyof PageCopyContent)[],
        },
        {
            id: "about-impact",
            step: "4",
            label: "Our Impact Numbers",
            keys: [
                "aboutImpactHeading",
                "aboutImpactSubtitle",
                "aboutImpactStats",
            ] as (keyof PageCopyContent)[],
        },
        {
            id: "about-cta",
            step: "5",
            label: "Team Heading & Bottom CTA",
            keys: [
                "aboutTeamTitle",
                "aboutTeamHighlight",
                "aboutTeamSubtitle",
                "aboutCtaHeading",
                "aboutCtaText",
                "aboutCtaButtonLabel",
                "aboutCtaButtonUrl",
            ] as (keyof PageCopyContent)[],
        },
    ];

    return (
        <div className="space-y-6 pb-24">
            <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 text-white p-6 rounded-2xl shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 mb-1.5">
                        <span className="px-2.5 py-0.5 bg-white/10 text-blue-100 text-[11px] font-semibold rounded-full uppercase tracking-wider">
                            Pages, Media &amp; Partner Logos
                        </span>
                    </div>
                    <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
                        <FileEdit className="w-6 h-6 text-orange-400" />
                        Page Copy &amp; Visual Assets
                    </h1>
                    <p className="text-blue-100/90 text-xs sm:text-sm max-w-2xl mt-1">
                        Edit every section heading, text block, illustration/photo, Industry &amp; Government Partner logo grid, Core Values, and Impact statistics. Blank fields automatically fall back to built-in defaults.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link to={activeTab === "about" ? "/about" : "/"} target="_blank">
                        <Button
                            variant="outline"
                            size="sm"
                            className="bg-white/10 hover:bg-white/20 text-white border-white/20 text-xs rounded-xl">
                            Preview {activeTab === "about" ? "About" : "Home"}
                            <ExternalLink className="w-3 h-3 ml-1.5" />
                        </Button>
                    </Link>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={handleResetEntireAll}
                        className="bg-white/10 hover:bg-white/20 text-white border-white/20 text-xs rounded-xl">
                        <RotateCcw className="w-3 h-3 mr-1.5" />
                        Reset All Defaults
                    </Button>
                </div>
            </div>

            <div className="bg-white p-1.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap gap-1.5">
                {(
                    [
                        {
                            id: "home" as const,
                            label: "Homepage Sections",
                            icon: Home,
                            badge: `${homeNav.length} sections`,
                        },
                        {
                            id: "partners" as const,
                            label: "Industry & Govt Partners",
                            icon: Building2,
                            badge: `${industryPartners.filter((p) => !p.hidden).length + governmentPartners.filter((p) => !p.hidden).length} logos`,
                        },
                        {
                            id: "about" as const,
                            label: "About Us Page",
                            icon: Info,
                            badge: `${aboutNav.length} sections`,
                        },
                    ]
                ).map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex-1 min-w-[180px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                                active
                                    ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-sm"
                                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                            }`}>
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{tab.label}</span>
                            <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                    active
                                        ? "bg-white/20 text-white"
                                        : "bg-slate-100 text-slate-600"
                                }`}>
                                {tab.badge}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* TAB 1: HOMEPAGE */}
            {activeTab === "home" && (
                <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6 items-start">
                    <aside className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2 lg:sticky lg:top-20">
                        <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-100">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Page Outline
                            </span>
                            <div className="flex items-center gap-1 text-[11px]">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setAllSections(
                                            homeNav.map((n) => n.id),
                                            true,
                                        )
                                    }
                                    className="text-blue-600 hover:underline font-medium">
                                    Open all
                                </button>
                                <span className="text-slate-300">·</span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setAllSections(
                                            homeNav.map((n) => n.id),
                                            false,
                                        )
                                    }
                                    className="text-slate-500 hover:underline font-medium">
                                    Fold
                                </button>
                            </div>
                        </div>

                        <div className="space-y-1">
                            {homeNav.map((item) => {
                                const customized = hasAnyValue(item.keys);
                                return (
                                    <a
                                        key={item.id}
                                        href={`#${item.id}`}
                                        onClick={() =>
                                            setOpenSections((prev) => ({
                                                ...prev,
                                                [item.id]: true,
                                            }))
                                        }
                                        className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors">
                                        <span className="truncate">
                                            {item.step}. {item.label}
                                        </span>
                                        {customized && (
                                            <span
                                                className="w-2 h-2 rounded-full bg-amber-500 shrink-0"
                                                title="Has custom edits"
                                            />
                                        )}
                                    </a>
                                );
                            })}
                        </div>

                        <div className="pt-2 border-t border-slate-100 px-1 space-y-1.5 text-[11px] text-slate-500">
                            <div className="font-semibold text-slate-700">Related Screens</div>
                            <Link
                                to="/admin/programs"
                                className="block text-blue-600 hover:underline">
                                → Core Programs &amp; Services
                            </Link>
                            <button
                                type="button"
                                onClick={() => setActiveTab("partners")}
                                className="block text-blue-600 hover:underline text-left">
                                → Industry &amp; Govt Partners
                            </button>
                            <Link
                                to="/admin/team"
                                className="block text-blue-600 hover:underline">
                                → Team &amp; Advisory Cards
                            </Link>
                        </div>
                    </aside>

                    <div className="space-y-5">
                        <SectionCard
                            id="home-hero"
                            step="1"
                            title="Hero & Empowerment Banner"
                            subtitle="Full-screen top emblem logo, company tagline, and workforce empowerment fold"
                            isCustom={hasAnyValue(homeNav[0].keys)}
                            isOpen={Boolean(openSections["home-hero"])}
                            onToggle={() => toggleSection("home-hero")}
                            onReset={() => resetKeys(homeNav[0].keys)}>
                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                                <PageCopyImageField
                                    label="Hero Emblem Logo"
                                    hint="SVG or transparent PNG recommended (500–900px wide)"
                                    value={draft.homeHeroLogo}
                                    defaultSrc={PAGE_COPY_FALLBACKS.homeHeroLogo}
                                    altValue={draft.homeHeroLogoAlt}
                                    defaultAlt={PAGE_COPY_FALLBACKS.homeHeroLogoAlt}
                                    onChangeUrl={(v) => updateStr("homeHeroLogo", v)}
                                    onChangeAlt={(v) => updateStr("homeHeroLogoAlt", v)}
                                />
                                <PageCopyImageField
                                    label="Empowerment Workforce Illustration"
                                    hint="PNG/SVG illustration below Empowerment heading (800×600px)"
                                    value={draft.homeEmpowerImage}
                                    defaultSrc={PAGE_COPY_FALLBACKS.homeEmpowerImage}
                                    altValue={draft.homeEmpowerImageAlt}
                                    defaultAlt={PAGE_COPY_FALLBACKS.homeEmpowerImageAlt}
                                    onChangeUrl={(v) => updateStr("homeEmpowerImage", v)}
                                    onChangeAlt={(v) => updateStr("homeEmpowerImageAlt", v)}
                                />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <Label className="text-xs font-semibold">
                                            Hero Company Tagline (H1)
                                        </Label>
                                        <CharCounter value={draft.homeHeroTagline || ""} max={120} />
                                    </div>
                                    <Input
                                        value={draft.homeHeroTagline || ""}
                                        onChange={(e) => updateStr("homeHeroTagline", e.target.value)}
                                        placeholder={PAGE_COPY_FALLBACKS.homeHeroTagline}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <Label className="text-xs font-semibold">
                                            Empowerment Heading
                                        </Label>
                                        <CharCounter value={draft.homeEmpowerTitle || ""} max={120} />
                                    </div>
                                    <Input
                                        value={draft.homeEmpowerTitle || ""}
                                        onChange={(e) => updateStr("homeEmpowerTitle", e.target.value)}
                                        placeholder={PAGE_COPY_FALLBACKS.homeEmpowerTitle}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1.5 md:col-span-2">
                                    <Label className="text-xs font-semibold">
                                        Empowerment Subtitle
                                    </Label>
                                    <Input
                                        value={draft.homeEmpowerSubtitle || ""}
                                        onChange={(e) =>
                                            updateStr("homeEmpowerSubtitle", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.homeEmpowerSubtitle}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                            </div>
                        </SectionCard>

                        <SectionCard
                            id="home-welcome"
                            step="2"
                            title="Welcome to Our Company & Our Edge"
                            subtitle="Two-column company introduction, audience photo, and key edge highlights"
                            isCustom={hasAnyValue(homeNav[1].keys)}
                            isOpen={Boolean(openSections["home-welcome"])}
                            onToggle={() => toggleSection("home-welcome")}
                            onReset={() => resetKeys(homeNav[1].keys)}>
                            <PageCopyImageField
                                label="Welcome Section Side Image"
                                hint="Landscape or square photo/illustration (1000×800px)"
                                value={draft.homeWelcomeImage}
                                defaultSrc={PAGE_COPY_FALLBACKS.homeWelcomeImage}
                                altValue={draft.homeWelcomeImageAlt}
                                defaultAlt={PAGE_COPY_FALLBACKS.homeWelcomeImageAlt}
                                onChangeUrl={(v) => updateStr("homeWelcomeImage", v)}
                                onChangeAlt={(v) => updateStr("homeWelcomeImageAlt", v)}
                            />

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Heading Line 1 (Blue)</Label>
                                    <Input
                                        value={draft.homeWelcomeHeadingTop || ""}
                                        onChange={(e) =>
                                            updateStr("homeWelcomeHeadingTop", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.homeWelcomeHeadingTop}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Heading Line 2 (Black)</Label>
                                    <Input
                                        value={draft.homeWelcomeHeadingBottom || ""}
                                        onChange={(e) =>
                                            updateStr("homeWelcomeHeadingBottom", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.homeWelcomeHeadingBottom}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1 sm:col-span-2">
                                    <Label className="text-xs font-semibold">Company Intro Paragraph</Label>
                                    <Textarea
                                        rows={2}
                                        value={draft.homeWelcomeText || ""}
                                        onChange={(e) => updateStr("homeWelcomeText", e.target.value)}
                                        placeholder={PAGE_COPY_FALLBACKS.homeWelcomeText}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1 sm:col-span-2">
                                    <Label className="text-xs font-semibold">Our Edge Subheading</Label>
                                    <Input
                                        value={draft.homeEdgeHeading || ""}
                                        onChange={(e) => updateStr("homeEdgeHeading", e.target.value)}
                                        placeholder={PAGE_COPY_FALLBACKS.homeEdgeHeading}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                            </div>

                            <LinePointsEditor
                                label="Our Edge Highlight Lines"
                                value={draft.homeEdgePoints}
                                defaultValue={PAGE_COPY_FALLBACKS.homeEdgePoints}
                                onChange={(v) => updateStr("homeEdgePoints", v)}
                            />
                        </SectionCard>

                        <SectionCard
                            id="home-vision"
                            step="3"
                            title="Vision & Mission"
                            subtitle="Alternating two-column Vision and Mission statements with illustrations"
                            isCustom={hasAnyValue(homeNav[2].keys)}
                            isOpen={Boolean(openSections["home-vision"])}
                            onToggle={() => toggleSection("home-vision")}
                            onReset={() => resetKeys(homeNav[2].keys)}>
                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                                <PageCopyImageField
                                    label="Vision Illustration"
                                    hint="Shown beside Vision statement (900×700px)"
                                    value={draft.homeVisionImage}
                                    defaultSrc={PAGE_COPY_FALLBACKS.homeVisionImage}
                                    altValue={draft.homeVisionImageAlt}
                                    defaultAlt={PAGE_COPY_FALLBACKS.homeVisionImageAlt}
                                    onChangeUrl={(v) => updateStr("homeVisionImage", v)}
                                    onChangeAlt={(v) => updateStr("homeVisionImageAlt", v)}
                                />
                                <PageCopyImageField
                                    label="Mission Illustration"
                                    hint="Shown beside Mission points (900×700px)"
                                    value={draft.homeMissionImage}
                                    defaultSrc={PAGE_COPY_FALLBACKS.homeMissionImage}
                                    altValue={draft.homeMissionImageAlt}
                                    defaultAlt={PAGE_COPY_FALLBACKS.homeMissionImageAlt}
                                    onChangeUrl={(v) => updateStr("homeMissionImage", v)}
                                    onChangeAlt={(v) => updateStr("homeMissionImageAlt", v)}
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Vision Heading</Label>
                                    <Input
                                        value={draft.homeVisionHeading || ""}
                                        onChange={(e) =>
                                            updateStr("homeVisionHeading", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.homeVisionHeading}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Mission Heading</Label>
                                    <Input
                                        value={draft.homeMissionHeading || ""}
                                        onChange={(e) =>
                                            updateStr("homeMissionHeading", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.homeMissionHeading}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <Label className="text-xs font-semibold">Vision Statement</Label>
                                <Textarea
                                    rows={2}
                                    value={draft.homeVision || ""}
                                    onChange={(e) => updateStr("homeVision", e.target.value)}
                                    placeholder={PAGE_COPY_FALLBACKS.homeVision}
                                    className="rounded-xl text-xs"
                                />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Mission Point 1</Label>
                                    <Textarea
                                        rows={3}
                                        value={draft.homeMission1 || ""}
                                        onChange={(e) => updateStr("homeMission1", e.target.value)}
                                        placeholder={PAGE_COPY_FALLBACKS.homeMission1}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Mission Point 2</Label>
                                    <Textarea
                                        rows={3}
                                        value={draft.homeMission2 || ""}
                                        onChange={(e) => updateStr("homeMission2", e.target.value)}
                                        placeholder={PAGE_COPY_FALLBACKS.homeMission2}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Mission Point 3</Label>
                                    <Textarea
                                        rows={3}
                                        value={draft.homeMission3 || ""}
                                        onChange={(e) => updateStr("homeMission3", e.target.value)}
                                        placeholder={PAGE_COPY_FALLBACKS.homeMission3}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                            </div>
                        </SectionCard>

                        <SectionCard
                            id="home-focus"
                            step="4"
                            title="Our Focus Areas"
                            subtitle="Icon list of core focus domains and right-hand illustration"
                            isCustom={hasAnyValue(homeNav[3].keys)}
                            isOpen={Boolean(openSections["home-focus"])}
                            onToggle={() => toggleSection("home-focus")}
                            onReset={() => resetKeys(homeNav[3].keys)}>
                            <PageCopyImageField
                                label="Focus Areas Illustration"
                                hint="Right-side graphic for Our Focus Areas (900×700px)"
                                value={draft.homeFocusImage}
                                defaultSrc={PAGE_COPY_FALLBACKS.homeFocusImage}
                                altValue={draft.homeFocusImageAlt}
                                defaultAlt={PAGE_COPY_FALLBACKS.homeFocusImageAlt}
                                onChangeUrl={(v) => updateStr("homeFocusImage", v)}
                                onChangeAlt={(v) => updateStr("homeFocusImageAlt", v)}
                            />

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Heading Bold Part</Label>
                                    <Input
                                        value={draft.homeFocusHeadingBold || ""}
                                        onChange={(e) =>
                                            updateStr("homeFocusHeadingBold", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.homeFocusHeadingBold}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Heading Light Part</Label>
                                    <Input
                                        value={draft.homeFocusHeadingLight || ""}
                                        onChange={(e) =>
                                            updateStr("homeFocusHeadingLight", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.homeFocusHeadingLight}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs font-semibold">
                                        Focus Area Items ({focusItems.length})
                                    </Label>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            setDraft((prev) => ({
                                                ...prev,
                                                homeFocusItems: [
                                                    ...focusItems,
                                                    {
                                                        id: `focus-${Date.now()}`,
                                                        icon: "Lightbulb",
                                                        text: "New Focus Area",
                                                    },
                                                ],
                                            }))
                                        }
                                        className="h-7 px-2.5 rounded-lg text-[11px]">
                                        <Plus className="w-3 h-3 mr-1" /> Add Focus Item
                                    </Button>
                                </div>
                                <div className="space-y-2">
                                    {focusItems.map((item, idx) => (
                                        <div key={item.id || idx} className="flex items-center gap-2">
                                            <select
                                                value={item.icon}
                                                onChange={(e) => {
                                                    const next = [...focusItems];
                                                    next[idx] = {
                                                        ...item,
                                                        icon: e.target.value as PageCopyIconName,
                                                    };
                                                    setDraft((prev) => ({
                                                        ...prev,
                                                        homeFocusItems: next,
                                                    }));
                                                }}
                                                className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-medium">
                                                {PAGE_COPY_ICONS.map((ic) => (
                                                    <option key={ic} value={ic}>
                                                        {ic}
                                                    </option>
                                                ))}
                                            </select>
                                            <Input
                                                value={item.text}
                                                onChange={(e) => {
                                                    const next = [...focusItems];
                                                    next[idx] = { ...item, text: e.target.value };
                                                    setDraft((prev) => ({
                                                        ...prev,
                                                        homeFocusItems: next,
                                                    }));
                                                }}
                                                className="h-8 rounded-lg text-xs flex-1"
                                            />
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                disabled={idx === 0}
                                                onClick={() => {
                                                    const next = [...focusItems];
                                                    [next[idx - 1], next[idx]] = [
                                                        next[idx],
                                                        next[idx - 1],
                                                    ];
                                                    setDraft((prev) => ({
                                                        ...prev,
                                                        homeFocusItems: next,
                                                    }));
                                                }}
                                                className="h-7 w-7">
                                                <ArrowUp className="w-3.5 h-3.5" />
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                disabled={idx === focusItems.length - 1}
                                                onClick={() => {
                                                    const next = [...focusItems];
                                                    [next[idx + 1], next[idx]] = [
                                                        next[idx],
                                                        next[idx + 1],
                                                    ];
                                                    setDraft((prev) => ({
                                                        ...prev,
                                                        homeFocusItems: next,
                                                    }));
                                                }}
                                                className="h-7 w-7">
                                                <ArrowDown className="w-3.5 h-3.5" />
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                disabled={focusItems.length <= 1}
                                                onClick={() =>
                                                    setDraft((prev) => ({
                                                        ...prev,
                                                        homeFocusItems: focusItems.filter(
                                                            (_, i) => i !== idx,
                                                        ),
                                                    }))
                                                }
                                                className="h-7 w-7 text-red-600 hover:bg-red-50">
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </SectionCard>

                        <SectionCard
                            id="home-why"
                            step="5"
                            title="Why Choose Resonance"
                            subtitle="Value proposition summary, trainer certifications list, and collaboration photo"
                            isCustom={hasAnyValue(homeNav[4].keys)}
                            isOpen={Boolean(openSections["home-why"])}
                            onToggle={() => toggleSection("home-why")}
                            onReset={() => resetKeys(homeNav[4].keys)}>
                            <PageCopyImageField
                                label="Why Choose Resonance Photo"
                                hint="Landscape photo shown in decorative frame (1200×800px)"
                                value={draft.homeWhyChooseImage}
                                defaultSrc={PAGE_COPY_FALLBACKS.homeWhyChooseImage}
                                altValue={draft.homeWhyChooseImageAlt}
                                defaultAlt={PAGE_COPY_FALLBACKS.homeWhyChooseImageAlt}
                                onChangeUrl={(v) => updateStr("homeWhyChooseImage", v)}
                                onChangeAlt={(v) => updateStr("homeWhyChooseImageAlt", v)}
                            />

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Heading Prefix</Label>
                                    <Input
                                        value={draft.homeWhyTitlePrefix || ""}
                                        onChange={(e) =>
                                            updateStr("homeWhyTitlePrefix", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.homeWhyTitlePrefix}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Heading Highlight Word</Label>
                                    <Input
                                        value={draft.homeWhyTitleHighlight || ""}
                                        onChange={(e) =>
                                            updateStr("homeWhyTitleHighlight", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.homeWhyTitleHighlight}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <Label className="text-xs font-semibold">Summary Paragraph</Label>
                                <Textarea
                                    rows={3}
                                    value={draft.homeWhyChooseBody || ""}
                                    onChange={(e) => updateStr("homeWhyChooseBody", e.target.value)}
                                    placeholder={PAGE_COPY_FALLBACKS.homeWhyChooseBody}
                                    className="rounded-xl text-xs"
                                />
                            </div>

                            <div className="space-y-1">
                                <Label className="text-xs font-semibold">Certifications List Heading</Label>
                                <Input
                                    value={draft.homeWhyChooseHeading || ""}
                                    onChange={(e) =>
                                        updateStr("homeWhyChooseHeading", e.target.value)
                                    }
                                    placeholder={PAGE_COPY_FALLBACKS.homeWhyChooseHeading}
                                    className="rounded-xl text-xs"
                                />
                            </div>

                            <LinePointsEditor
                                label="Certification / Institution Bullet Points"
                                value={draft.homeWhyChoosePoints}
                                defaultValue={PAGE_COPY_FALLBACKS.homeWhyChoosePoints}
                                onChange={(v) => updateStr("homeWhyChoosePoints", v)}
                            />
                        </SectionCard>

                        <SectionCard
                            id="home-founder"
                            step="6"
                            title="Founder & MD + Advisory Heading"
                            subtitle="Founder portrait, role heading, biography, attribute badges, and Advisory title"
                            isCustom={hasAnyValue(homeNav[5].keys)}
                            isOpen={Boolean(openSections["home-founder"])}
                            onToggle={() => toggleSection("home-founder")}
                            onReset={() => resetKeys(homeNav[5].keys)}
                            extraAction={
                                <Link
                                    to="/admin/team"
                                    className="text-[11px] font-semibold text-blue-600 hover:underline">
                                    Manage Advisors →
                                </Link>
                            }>
                            <PageCopyImageField
                                label="Founder & MD Portrait"
                                hint="Portrait photo (800×900px or 4:5 aspect ratio)"
                                value={draft.homeFounderImage}
                                defaultSrc={PAGE_COPY_FALLBACKS.homeFounderImage}
                                altValue={draft.homeFounderImageAlt}
                                defaultAlt={PAGE_COPY_FALLBACKS.homeFounderImageAlt}
                                onChangeUrl={(v) => updateStr("homeFounderImage", v)}
                                onChangeAlt={(v) => updateStr("homeFounderImageAlt", v)}
                            />

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Role Prefix</Label>
                                    <Input
                                        value={draft.homeFounderHeadingPrefix || ""}
                                        onChange={(e) =>
                                            updateStr("homeFounderHeadingPrefix", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.homeFounderHeadingPrefix}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Role Highlight (Orange)</Label>
                                    <Input
                                        value={draft.homeFounderHeadingHighlight || ""}
                                        onChange={(e) =>
                                            updateStr(
                                                "homeFounderHeadingHighlight",
                                                e.target.value,
                                            )
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.homeFounderHeadingHighlight}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Founder Full Name</Label>
                                    <Input
                                        value={draft.homeFounderName || ""}
                                        onChange={(e) =>
                                            updateStr("homeFounderName", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.homeFounderName}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <Label className="text-xs font-semibold">Founder Biography</Label>
                                <Textarea
                                    rows={4}
                                    value={draft.homeFounderBio || ""}
                                    onChange={(e) => updateStr("homeFounderBio", e.target.value)}
                                    placeholder={PAGE_COPY_FALLBACKS.homeFounderBio}
                                    className="rounded-xl text-xs"
                                />
                            </div>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs font-semibold">
                                        Founder Pill Badges ({founderTags.length})
                                    </Label>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={founderTags.length >= 8}
                                        onClick={() =>
                                            setDraft((prev) => ({
                                                ...prev,
                                                homeFounderTags: [...founderTags, "Leader"],
                                            }))
                                        }
                                        className="h-7 px-2.5 rounded-lg text-[11px]">
                                        <Plus className="w-3 h-3 mr-1" /> Add Badge
                                    </Button>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    {founderTags.map((tag, idx) => (
                                        <div key={idx} className="flex items-center gap-1">
                                            <Input
                                                value={tag}
                                                onChange={(e) => {
                                                    const next = [...founderTags];
                                                    next[idx] = e.target.value;
                                                    setDraft((prev) => ({
                                                        ...prev,
                                                        homeFounderTags: next,
                                                    }));
                                                }}
                                                className="h-8 rounded-lg text-xs"
                                            />
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                disabled={founderTags.length <= 1}
                                                onClick={() =>
                                                    setDraft((prev) => ({
                                                        ...prev,
                                                        homeFounderTags: founderTags.filter(
                                                            (_, i) => i !== idx,
                                                        ),
                                                    }))
                                                }
                                                className="h-7 w-7 text-red-600 shrink-0">
                                                <Trash2 className="w-3 h-3" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">
                                        Advisory Section Heading Prefix
                                    </Label>
                                    <Input
                                        value={draft.homeAdvisoryHeadingPrefix || ""}
                                        onChange={(e) =>
                                            updateStr("homeAdvisoryHeadingPrefix", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.homeAdvisoryHeadingPrefix}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">
                                        Advisory Heading Highlight Word
                                    </Label>
                                    <Input
                                        value={draft.homeAdvisoryHeadingHighlight || ""}
                                        onChange={(e) =>
                                            updateStr(
                                                "homeAdvisoryHeadingHighlight",
                                                e.target.value,
                                            )
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.homeAdvisoryHeadingHighlight}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                            </div>
                        </SectionCard>
                    </div>
                </div>
            )}

            {/* TAB 2: PARTNERS */}
            {activeTab === "partners" && (
                <div className="space-y-6">
                    <div className="p-4 rounded-2xl bg-blue-50/80 border border-blue-200/70 flex items-start gap-3 text-xs text-blue-900">
                        <Sparkles className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                        <div>
                            <span className="font-bold">Partner Logo Grids on Homepage: </span>
                            Hover any logo card to replace its image (SVG, transparent PNG, WebP, or JPG), reorder with arrows, hide temporarily without deleting, or add an optional click-through website URL.
                        </div>
                    </div>

                    <PartnerGroupEditor
                        title="Industry Partners"
                        subtitle="Corporate & industry partner logos displayed in a 7-column desktop grid on the Homepage"
                        prefixValue={draft.industryPartnersHeadingPrefix}
                        defaultPrefix={PAGE_COPY_FALLBACKS.industryPartnersHeadingPrefix}
                        highlightValue={draft.industryPartnersHeadingHighlight}
                        defaultHighlight={PAGE_COPY_FALLBACKS.industryPartnersHeadingHighlight}
                        partners={industryPartners}
                        defaultPartners={DEFAULT_INDUSTRY_PARTNERS}
                        isCustomList={Array.isArray(draft.industryPartners)}
                        onChangePrefix={(v) => updateStr("industryPartnersHeadingPrefix", v)}
                        onChangeHighlight={(v) => updateStr("industryPartnersHeadingHighlight", v)}
                        onChangePartners={(next) =>
                            setDraft((prev) => ({ ...prev, industryPartners: next }))
                        }
                        onResetGroup={() =>
                            resetKeys([
                                "industryPartnersHeadingPrefix",
                                "industryPartnersHeadingHighlight",
                                "industryPartners",
                            ])
                        }
                    />

                    <PartnerGroupEditor
                        title="Government Partners"
                        subtitle="Ministry, government, and institutional partner logos displayed in a 4-column desktop grid on the Homepage"
                        prefixValue={draft.govPartnersHeadingPrefix}
                        defaultPrefix={PAGE_COPY_FALLBACKS.govPartnersHeadingPrefix}
                        highlightValue={draft.govPartnersHeadingHighlight}
                        defaultHighlight={PAGE_COPY_FALLBACKS.govPartnersHeadingHighlight}
                        partners={governmentPartners}
                        defaultPartners={DEFAULT_GOVERNMENT_PARTNERS}
                        isCustomList={Array.isArray(draft.governmentPartners)}
                        onChangePrefix={(v) => updateStr("govPartnersHeadingPrefix", v)}
                        onChangeHighlight={(v) => updateStr("govPartnersHeadingHighlight", v)}
                        onChangePartners={(next) =>
                            setDraft((prev) => ({ ...prev, governmentPartners: next }))
                        }
                        onResetGroup={() =>
                            resetKeys([
                                "govPartnersHeadingPrefix",
                                "govPartnersHeadingHighlight",
                                "governmentPartners",
                            ])
                        }
                    />
                </div>
            )}

            {/* TAB 3: ABOUT US */}
            {activeTab === "about" && (
                <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6 items-start">
                    <aside className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2 lg:sticky lg:top-20">
                        <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-100">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                About Outline
                            </span>
                            <div className="flex items-center gap-1 text-[11px]">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setAllSections(
                                            aboutNav.map((n) => n.id),
                                            true,
                                        )
                                    }
                                    className="text-blue-600 hover:underline font-medium">
                                    Open all
                                </button>
                                <span className="text-slate-300">·</span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setAllSections(
                                            aboutNav.map((n) => n.id),
                                            false,
                                        )
                                    }
                                    className="text-slate-500 hover:underline font-medium">
                                    Fold
                                </button>
                            </div>
                        </div>

                        <div className="space-y-1">
                            {aboutNav.map((item) => {
                                const customized = hasAnyValue(item.keys);
                                return (
                                    <a
                                        key={item.id}
                                        href={`#${item.id}`}
                                        onClick={() =>
                                            setOpenSections((prev) => ({
                                                ...prev,
                                                [item.id]: true,
                                            }))
                                        }
                                        className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors">
                                        <span className="truncate">
                                            {item.step}. {item.label}
                                        </span>
                                        {customized && (
                                            <span
                                                className="w-2 h-2 rounded-full bg-amber-500 shrink-0"
                                                title="Has custom edits"
                                            />
                                        )}
                                    </a>
                                );
                            })}
                        </div>
                    </aside>

                    <div className="space-y-5">
                        <SectionCard
                            id="about-hero"
                            step="1"
                            title="About Page Hero Header"
                            subtitle="Top title and introductory lead paragraph on /about"
                            isCustom={hasAnyValue(aboutNav[0].keys)}
                            isOpen={Boolean(openSections["about-hero"])}
                            onToggle={() => toggleSection("about-hero")}
                            onReset={() => resetKeys(aboutNav[0].keys)}>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Page Title (H1)</Label>
                                    <Input
                                        value={draft.aboutHeroTitle || ""}
                                        onChange={(e) => updateStr("aboutHeroTitle", e.target.value)}
                                        placeholder={PAGE_COPY_FALLBACKS.aboutHeroTitle}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1 md:col-span-2">
                                    <Label className="text-xs font-semibold">Lead Subtitle</Label>
                                    <Textarea
                                        rows={2}
                                        value={draft.aboutHeroSubtitle || ""}
                                        onChange={(e) =>
                                            updateStr("aboutHeroSubtitle", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.aboutHeroSubtitle}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                            </div>
                        </SectionCard>

                        <SectionCard
                            id="about-mission"
                            step="2"
                            title="Our Mission, Vision & Illustration"
                            subtitle="Mission & Vision paragraphs and right-hand feature image"
                            isCustom={hasAnyValue(aboutNav[1].keys)}
                            isOpen={Boolean(openSections["about-mission"])}
                            onToggle={() => toggleSection("about-mission")}
                            onReset={() => resetKeys(aboutNav[1].keys)}>
                            <PageCopyImageField
                                label="About Mission / Vision Feature Image"
                                hint="Displayed beside Our Mission & Our Vision on /about (900×700px)"
                                value={draft.aboutVisionImage}
                                defaultSrc={PAGE_COPY_FALLBACKS.aboutVisionImage}
                                altValue={draft.aboutVisionImageAlt}
                                defaultAlt={PAGE_COPY_FALLBACKS.aboutVisionImageAlt}
                                onChangeUrl={(v) => updateStr("aboutVisionImage", v)}
                                onChangeAlt={(v) => updateStr("aboutVisionImageAlt", v)}
                            />

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label className="text-xs font-semibold">Mission Heading</Label>
                                    <Input
                                        value={draft.aboutMissionHeading || ""}
                                        onChange={(e) =>
                                            updateStr("aboutMissionHeading", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.aboutMissionHeading}
                                        className="rounded-xl text-xs"
                                    />
                                    <Label className="text-xs font-semibold block pt-1">
                                        Mission Statement
                                    </Label>
                                    <Textarea
                                        rows={3}
                                        value={draft.aboutMission || ""}
                                        onChange={(e) => updateStr("aboutMission", e.target.value)}
                                        placeholder={PAGE_COPY_FALLBACKS.aboutMission}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-xs font-semibold">Vision Heading</Label>
                                    <Input
                                        value={draft.aboutVisionHeading || ""}
                                        onChange={(e) =>
                                            updateStr("aboutVisionHeading", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.aboutVisionHeading}
                                        className="rounded-xl text-xs"
                                    />
                                    <Label className="text-xs font-semibold block pt-1">
                                        Vision Statement
                                    </Label>
                                    <Textarea
                                        rows={3}
                                        value={draft.aboutVision || ""}
                                        onChange={(e) => updateStr("aboutVision", e.target.value)}
                                        placeholder={PAGE_COPY_FALLBACKS.aboutVision}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                            </div>
                        </SectionCard>

                        <SectionCard
                            id="about-values"
                            step="3"
                            title="Core Values Cards"
                            subtitle="Guiding principles grid (3 columns on desktop)"
                            isCustom={hasAnyValue(aboutNav[2].keys)}
                            isOpen={Boolean(openSections["about-values"])}
                            onToggle={() => toggleSection("about-values")}
                            onReset={() => resetKeys(aboutNav[2].keys)}>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Section Heading</Label>
                                    <Input
                                        value={draft.aboutValuesHeading || ""}
                                        onChange={(e) =>
                                            updateStr("aboutValuesHeading", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.aboutValuesHeading}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Section Subtitle</Label>
                                    <Input
                                        value={draft.aboutValuesSubtitle || ""}
                                        onChange={(e) =>
                                            updateStr("aboutValuesSubtitle", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.aboutValuesSubtitle}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-between pt-1">
                                <Label className="text-xs font-semibold">
                                    Value Cards ({aboutValues.length})
                                </Label>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                        setDraft((prev) => ({
                                            ...prev,
                                            aboutValues: [
                                                ...aboutValues,
                                                {
                                                    id: `val-${Date.now()}`,
                                                    icon: "Award",
                                                    title: "New Core Value",
                                                    desc: "Describe how this principle guides our work.",
                                                },
                                            ],
                                        }))
                                    }
                                    className="h-7 px-2.5 rounded-lg text-[11px]">
                                    <Plus className="w-3 h-3 mr-1" /> Add Value Card
                                </Button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {aboutValues.map((val, idx) => (
                                    <div
                                        key={val.id || idx}
                                        className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <select
                                                value={val.icon}
                                                onChange={(e) => {
                                                    const next = [...aboutValues];
                                                    next[idx] = {
                                                        ...val,
                                                        icon: e.target.value as PageCopyIconName,
                                                    };
                                                    setDraft((prev) => ({
                                                        ...prev,
                                                        aboutValues: next,
                                                    }));
                                                }}
                                                className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium">
                                                {PAGE_COPY_ICONS.map((ic) => (
                                                    <option key={ic} value={ic}>
                                                        {ic}
                                                    </option>
                                                ))}
                                            </select>
                                            <div className="flex items-center gap-0.5">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    disabled={idx === 0}
                                                    onClick={() => {
                                                        const next = [...aboutValues];
                                                        [next[idx - 1], next[idx]] = [
                                                            next[idx],
                                                            next[idx - 1],
                                                        ];
                                                        setDraft((prev) => ({
                                                            ...prev,
                                                            aboutValues: next,
                                                        }));
                                                    }}
                                                    className="h-7 w-7">
                                                    <ArrowUp className="w-3.5 h-3.5" />
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    disabled={idx === aboutValues.length - 1}
                                                    onClick={() => {
                                                        const next = [...aboutValues];
                                                        [next[idx + 1], next[idx]] = [
                                                            next[idx],
                                                            next[idx + 1],
                                                        ];
                                                        setDraft((prev) => ({
                                                            ...prev,
                                                            aboutValues: next,
                                                        }));
                                                    }}
                                                    className="h-7 w-7">
                                                    <ArrowDown className="w-3.5 h-3.5" />
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    disabled={aboutValues.length <= 1}
                                                    onClick={() =>
                                                        setDraft((prev) => ({
                                                            ...prev,
                                                            aboutValues: aboutValues.filter(
                                                                (_, i) => i !== idx,
                                                            ),
                                                        }))
                                                    }
                                                    className="h-7 w-7 text-red-600">
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </Button>
                                            </div>
                                        </div>
                                        <Input
                                            value={val.title}
                                            onChange={(e) => {
                                                const next = [...aboutValues];
                                                next[idx] = { ...val, title: e.target.value };
                                                setDraft((prev) => ({
                                                    ...prev,
                                                    aboutValues: next,
                                                }));
                                            }}
                                            placeholder="Value title"
                                            className="h-8 rounded-lg text-xs font-semibold bg-white"
                                        />
                                        <Textarea
                                            rows={2}
                                            value={val.desc}
                                            onChange={(e) => {
                                                const next = [...aboutValues];
                                                next[idx] = { ...val, desc: e.target.value };
                                                setDraft((prev) => ({
                                                    ...prev,
                                                    aboutValues: next,
                                                }));
                                            }}
                                            placeholder="Short description"
                                            className="rounded-lg text-xs bg-white"
                                        />
                                    </div>
                                ))}
                            </div>
                        </SectionCard>

                        <SectionCard
                            id="about-impact"
                            step="4"
                            title="Our Impact Statistics"
                            subtitle="Key milestone figures displayed in a 4-card row on /about"
                            isCustom={hasAnyValue(aboutNav[3].keys)}
                            isOpen={Boolean(openSections["about-impact"])}
                            onToggle={() => toggleSection("about-impact")}
                            onReset={() => resetKeys(aboutNav[3].keys)}>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Section Heading</Label>
                                    <Input
                                        value={draft.aboutImpactHeading || ""}
                                        onChange={(e) =>
                                            updateStr("aboutImpactHeading", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.aboutImpactHeading}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Section Subtitle</Label>
                                    <Input
                                        value={draft.aboutImpactSubtitle || ""}
                                        onChange={(e) =>
                                            updateStr("aboutImpactSubtitle", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.aboutImpactSubtitle}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-between pt-1">
                                <Label className="text-xs font-semibold">
                                    Stat Cards ({aboutImpactStats.length})
                                </Label>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={aboutImpactStats.length >= 8}
                                    onClick={() =>
                                        setDraft((prev) => ({
                                            ...prev,
                                            aboutImpactStats: [
                                                ...aboutImpactStats,
                                                {
                                                    id: `stat-${Date.now()}`,
                                                    value: "10+",
                                                    label: "States Reached",
                                                },
                                            ],
                                        }))
                                    }
                                    className="h-7 px-2.5 rounded-lg text-[11px]">
                                    <Plus className="w-3 h-3 mr-1" /> Add Stat
                                </Button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                {aboutImpactStats.map((stat, idx) => (
                                    <div
                                        key={stat.id || idx}
                                        className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10px] font-mono font-bold text-slate-400">
                                                Stat #{idx + 1}
                                            </span>
                                            <button
                                                type="button"
                                                disabled={aboutImpactStats.length <= 1}
                                                onClick={() =>
                                                    setDraft((prev) => ({
                                                        ...prev,
                                                        aboutImpactStats: aboutImpactStats.filter(
                                                            (_, i) => i !== idx,
                                                        ),
                                                    }))
                                                }
                                                className="text-red-600 hover:bg-red-50 p-1 rounded disabled:opacity-30">
                                                <Trash2 className="w-3 h-3" />
                                            </button>
                                        </div>
                                        <Input
                                            value={stat.value}
                                            onChange={(e) => {
                                                const next = [...aboutImpactStats];
                                                next[idx] = { ...stat, value: e.target.value };
                                                setDraft((prev) => ({
                                                    ...prev,
                                                    aboutImpactStats: next,
                                                }));
                                            }}
                                            placeholder="e.g. 25,000+"
                                            className="h-8 rounded-lg text-sm font-extrabold text-blue-900 bg-white"
                                        />
                                        <Input
                                            value={stat.label}
                                            onChange={(e) => {
                                                const next = [...aboutImpactStats];
                                                next[idx] = { ...stat, label: e.target.value };
                                                setDraft((prev) => ({
                                                    ...prev,
                                                    aboutImpactStats: next,
                                                }));
                                            }}
                                            placeholder="Label"
                                            className="h-8 rounded-lg text-xs bg-white"
                                        />
                                    </div>
                                ))}
                            </div>
                        </SectionCard>

                        <SectionCard
                            id="about-cta"
                            step="5"
                            title="Team Section Heading & Bottom Call-to-Action"
                            subtitle="Team header wording and Partner With Us CTA banner on /about"
                            isCustom={hasAnyValue(aboutNav[4].keys)}
                            isOpen={Boolean(openSections["about-cta"])}
                            onToggle={() => toggleSection("about-cta")}
                            onReset={() => resetKeys(aboutNav[4].keys)}
                            extraAction={
                                <Link
                                    to="/admin/team"
                                    className="text-[11px] font-semibold text-blue-600 hover:underline">
                                    Manage Team →
                                </Link>
                            }>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Team Heading Prefix</Label>
                                    <Input
                                        value={draft.aboutTeamTitle || ""}
                                        onChange={(e) => updateStr("aboutTeamTitle", e.target.value)}
                                        placeholder={PAGE_COPY_FALLBACKS.aboutTeamTitle}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Team Highlight Word</Label>
                                    <Input
                                        value={draft.aboutTeamHighlight || ""}
                                        onChange={(e) =>
                                            updateStr("aboutTeamHighlight", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.aboutTeamHighlight}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1 sm:col-span-2">
                                    <Label className="text-xs font-semibold">Team Subtitle</Label>
                                    <Input
                                        value={draft.aboutTeamSubtitle || ""}
                                        onChange={(e) =>
                                            updateStr("aboutTeamSubtitle", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.aboutTeamSubtitle}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                                <div className="space-y-1 sm:col-span-2">
                                    <Label className="text-xs font-semibold">CTA Heading</Label>
                                    <Input
                                        value={draft.aboutCtaHeading || ""}
                                        onChange={(e) =>
                                            updateStr("aboutCtaHeading", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.aboutCtaHeading}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1 sm:col-span-2">
                                    <Label className="text-xs font-semibold">CTA Subtext</Label>
                                    <Textarea
                                        rows={2}
                                        value={draft.aboutCtaText || ""}
                                        onChange={(e) => updateStr("aboutCtaText", e.target.value)}
                                        placeholder={PAGE_COPY_FALLBACKS.aboutCtaText}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">CTA Button Label</Label>
                                    <Input
                                        value={draft.aboutCtaButtonLabel || ""}
                                        onChange={(e) =>
                                            updateStr("aboutCtaButtonLabel", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.aboutCtaButtonLabel}
                                        className="rounded-xl text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">
                                        CTA Button Link (/path or https://)
                                    </Label>
                                    <Input
                                        value={draft.aboutCtaButtonUrl || ""}
                                        onChange={(e) =>
                                            updateStr("aboutCtaButtonUrl", e.target.value)
                                        }
                                        placeholder={PAGE_COPY_FALLBACKS.aboutCtaButtonUrl}
                                        className="rounded-xl text-xs font-mono"
                                    />
                                </div>
                            </div>
                        </SectionCard>
                    </div>
                </div>
            )}

            <StickySaveBar
                isDirty={isDirty}
                dirtyLabel="Unsaved Page Copy, Image, or Partner changes"
                savedLabel="All Page Copy & Partner changes saved">
                {isDirty && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDraft({ ...DEFAULT_PAGE_COPY, ...storedCopy })}
                        className="rounded-xl text-xs">
                        Discard
                    </Button>
                )}
                <Button
                    type="button"
                    size="sm"
                    disabled={!isDirty}
                    onClick={handleSave}
                    className="rounded-xl text-xs bg-blue-700 hover:bg-blue-800 text-white font-semibold">
                    Save Changes
                </Button>
            </StickySaveBar>
        </div>
    );
}
