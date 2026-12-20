import React, { useState, useEffect, useMemo, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import {
    Settings,
    KeyRound,
    Lock,
    ShieldCheck,
    Eye,
    EyeOff,
    AlertCircle,
    CheckCircle2,
    Loader2,
    Database,
    HardDriveDownload,
    Upload,
    Download,
    Search,
    ExternalLink,
    Copy,
    Check,
    Image as ImageIcon,
    Link2,
    Code2,
    FileJson,
    Sparkles,
    Laptop,
    Smartphone,
    LogOut,
    Archive,
    RefreshCw,
    FolderOpen,
    Layers,
    LayoutGrid,
    List,
    RotateCcw,
    Info,
    ChevronDown,
    ChevronRight,
    ChevronsDownUp,
    ChevronsUpDown,
    Megaphone,
    FileText,
    Scale,
    Save,
} from "lucide-react";
import { toast } from "sonner";
import RichBlogEditor from "@/components/admin/RichBlogEditor";
import {
    changePassword,
    resetPasswordWithMasterKey,
    getPasswordLastChanged,
    isPasswordInitialized,
} from "@/lib/auth";
import {
    useSiteAdvisors,
    useSiteAlbums,
    useSiteBlogs,
    useSiteContact,
    useSiteEnquiries,
    useSiteEvents,
    useSiteEventsConfig,
    useSitePrograms,
    useSiteServices,
    useSiteSettings,
    useSiteLegal,
    useSitePageCopy,
    useSiteTeam,
    useSiteVisitorStats,
    useSiteSessions,
    revokeSession,
    revokeAllOtherSessions,
    saveStoredAdvisors,
    saveStoredAlbums,
    saveStoredBlogs,
    saveStoredContact,
    saveStoredEnquiries,
    saveStoredEvents,
    saveStoredEventsConfig,
    saveStoredPrograms,
    saveStoredServices,
    saveStoredSettings,
    saveStoredLegal,
    saveStoredPageCopy,
    saveStoredTeam,
    saveStoredVisitorStats,
    getStoredAdvisors,
    getStoredAlbums,
    getStoredBlogs,
    getStoredContact,
    getStoredEnquiries,
    getStoredEvents,
    getStoredEventsConfig,
    getStoredPrograms,
    getStoredServices,
    getStoredSettings,
    getStoredLegal,
    getStoredPageCopy,
    getStoredTeam,
    getVisitorStats,
    normalizeErpUrl,
    normalizeSafeUrl,
    processImageFile,
    buildDefaultPrivacyPolicyHtml,
    buildDefaultTermsHtml,
    type BlogPost,
    type Enquiry,
} from "@/lib/siteData";
import {
    analyzeWebsiteResources,
    formatByteSize,
    groupResourcesByWebsitePlace,
    type DataCollectionSummary,
    type ResourceKind,
    type TrackedResource,
} from "@/lib/site-resources";
import {
    buildBackupZipBlob,
    bytesToDataUrl,
    inspectBackupZip,
    rewriteMediaUrlsInPayload,
    type BackupInspectionResult,
    type BackupProgressUpdate,
} from "@/lib/site-backup";

type SettingsTab = "security" | "resources" | "backup";
type PasswordMode = "standard" | "master";
type ResourceFilter =
    | "all"
    | "uploaded-image"
    | "inline-image"
    | "static-image"
    | "external-image"
    | "links-widgets";

const LAST_BACKUP_STORAGE_KEY = "resonance_last_backup_at";
const RESOURCE_GROUPS_STATE_KEY = "resonance_resource_browser_collapsed_groups";

const KIND_BADGE_MAP: Record<
    ResourceKind,
    { label: string; className: string }
> = {
    "uploaded-image": {
        label: "Uploaded Media",
        className: "bg-indigo-100 text-indigo-800 border-indigo-200",
    },
    "inline-image": {
        label: "Embedded Base64",
        className: "bg-purple-100 text-purple-800 border-purple-200",
    },
    "static-image": {
        label: "Static Public File",
        className: "bg-blue-100 text-blue-800 border-blue-200",
    },
    "external-image": {
        label: "External Image",
        className: "bg-sky-100 text-sky-800 border-sky-200",
    },
    "external-link": {
        label: "External Link",
        className: "bg-emerald-100 text-emerald-800 border-emerald-200",
    },
    "widget-script": {
        label: "Embedded Widget",
        className: "bg-amber-100 text-amber-800 border-amber-200",
    },
};

const AdminSettings: React.FC = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const rawTab = searchParams.get("tab");
    const activeTab: SettingsTab =
        rawTab === "resources" || rawTab === "backup" || rawTab === "security"
            ? rawTab
            : "security";

    const switchTab = (tab: SettingsTab) => {
        const next = new URLSearchParams(searchParams);
        next.set("tab", tab);
        setSearchParams(next, { replace: true });
    };

    // Live site hooks
    const advisors = useSiteAdvisors();
    const team = useSiteTeam();
    const contact = useSiteContact();
    const programs = useSitePrograms();
    const services = useSiteServices();
    const albums = useSiteAlbums();
    const settings = useSiteSettings();
    const legal = useSiteLegal();
    const pageCopy = useSitePageCopy();
    const eventsConfig = useSiteEventsConfig();
    const events = useSiteEvents();
    const blogs = useSiteBlogs();
    const enquiries = useSiteEnquiries();
    const visitorStats = useSiteVisitorStats();
    const sessions = useSiteSessions();

    const [erpUrlInput, setErpUrlInput] = useState(settings.erpUrl || "");
    const [isSavingErp, setIsSavingErp] = useState(false);

    useEffect(() => {
        setErpUrlInput(settings.erpUrl || "");
    }, [settings.erpUrl]);

    const activeErpUrl = normalizeErpUrl(settings.erpUrl).url;

    const handleSaveErpUrl = (e: React.FormEvent) => {
        e.preventDefault();
        const result = normalizeErpUrl(erpUrlInput);
        if (result.error) {
            toast.error(result.error);
            return;
        }
        setIsSavingErp(true);
        try {
            saveStoredSettings({
                ...settings,
                erpUrl: result.url,
            });
            setErpUrlInput(result.url);
            toast.success(
                result.url
                    ? "ERP Portal link saved! Clicking ERP in the navbar now opens it in a new tab."
                    : "ERP Portal link cleared. Navbar button reverted to the default notice.",
            );
        } finally {
            setIsSavingErp(false);
        }
    };

    const handleClearErpUrl = () => {
        saveStoredSettings({
            ...settings,
            erpUrl: "",
        });
        setErpUrlInput("");
        toast.info("ERP Portal link cleared. Default integration notice restored.");
    };

    // Announcement Strip & Default Social Share (OG) Image state
    const [announcementTextInput, setAnnouncementTextInput] = useState(
        settings.announcementText || "",
    );
    const [announcementUrlInput, setAnnouncementUrlInput] = useState(
        settings.announcementUrl || "",
    );
    const [ogImageInput, setOgImageInput] = useState(settings.defaultOgImage || "");

    useEffect(() => {
        setAnnouncementTextInput(settings.announcementText || "");
        setAnnouncementUrlInput(settings.announcementUrl || "");
        setOgImageInput(settings.defaultOgImage || "");
    }, [settings.announcementText, settings.announcementUrl, settings.defaultOgImage]);

    const handleSaveAnnouncement = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedText = announcementTextInput.trim();
        if (trimmedText.length > 220) {
            toast.error("Announcement text must be 220 characters or fewer.");
            return;
        }
        const resolvedUrl = normalizeSafeUrl(announcementUrlInput, {
            label: "Announcement link",
            allowHash: true,
        });
        if (resolvedUrl.error) {
            toast.error(resolvedUrl.error);
            return;
        }
        saveStoredSettings({
            ...settings,
            announcementText: trimmedText,
            announcementUrl: resolvedUrl.url,
        });
        setAnnouncementTextInput(trimmedText);
        setAnnouncementUrlInput(resolvedUrl.url);
        toast.success(
            trimmedText
                ? "Announcement strip saved and live across public pages!"
                : "Announcement strip hidden.",
        );
    };

    const handleClearAnnouncement = () => {
        saveStoredSettings({
            ...settings,
            announcementText: "",
            announcementUrl: "",
        });
        setAnnouncementTextInput("");
        setAnnouncementUrlInput("");
        toast.info("Announcement strip cleared.");
    };

    const handleSaveOgImage = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = ogImageInput.trim();
        if (trimmed.startsWith("data:")) {
            toast.error("Social share image must be a hosted path (/media/...) or http(s) URL.");
            return;
        }
        const resolved = normalizeSafeUrl(trimmed, {
            label: "Default share image",
        });
        if (resolved.error) {
            toast.error(resolved.error);
            return;
        }
        saveStoredSettings({
            ...settings,
            defaultOgImage: resolved.url,
        });
        setOgImageInput(resolved.url);
        toast.success(
            resolved.url
                ? "Default social share (OG) image updated!"
                : "Default share image cleared (falls back to site logo).",
        );
    };

    // Legal Pages (Privacy Policy & Terms of Use) editor modal state
    const [editingLegalDoc, setEditingLegalDoc] = useState<"privacy" | "terms" | null>(null);
    const [legalDraftTitle, setLegalDraftTitle] = useState("");
    const [legalDraftUpdated, setLegalDraftUpdated] = useState("");
    const [legalDraftHtml, setLegalDraftHtml] = useState("");

    const openLegalEditor = (doc: "privacy" | "terms") => {
        if (doc === "privacy") {
            setLegalDraftTitle(legal.privacyPolicyTitle?.trim() || "Privacy Policy");
            setLegalDraftUpdated(legal.privacyPolicyUpdated?.trim() || "December 2026");
            setLegalDraftHtml(
                legal.privacyPolicyContent?.trim() || buildDefaultPrivacyPolicyHtml(contact),
            );
        } else {
            setLegalDraftTitle(legal.termsTitle?.trim() || "Terms of Use");
            setLegalDraftUpdated(legal.termsUpdated?.trim() || "December 2026");
            setLegalDraftHtml(
                legal.termsContent?.trim() || buildDefaultTermsHtml(contact),
            );
        }
        setEditingLegalDoc(doc);
    };

    const handleLoadDefaultLegalTemplate = () => {
        if (!editingLegalDoc) return;
        setLegalDraftHtml(
            editingLegalDoc === "privacy"
                ? buildDefaultPrivacyPolicyHtml(contact)
                : buildDefaultTermsHtml(contact),
        );
        toast.info("Loaded default template into editor (click Save to publish).");
    };

    const handleRevertLegalToDefault = () => {
        if (!editingLegalDoc) return;
        const label = editingLegalDoc === "privacy" ? "Privacy Policy" : "Terms of Use";
        if (
            !window.confirm(
                `Revert ${label} to the built-in dynamic template? Custom edits will be cleared.`,
            )
        ) {
            return;
        }
        const updated =
            editingLegalDoc === "privacy"
                ? {
                      ...legal,
                      privacyPolicyTitle: "Privacy Policy",
                      privacyPolicyUpdated: "December 2026",
                      privacyPolicyContent: "",
                  }
                : {
                      ...legal,
                      termsTitle: "Terms of Use",
                      termsUpdated: "December 2026",
                      termsContent: "",
                  };
        saveStoredLegal(updated);
        toast.success(`${label} reverted to built-in default template.`);
        setEditingLegalDoc(null);
    };

    const handleSaveLegal = () => {
        if (!editingLegalDoc) return;
        const label = editingLegalDoc === "privacy" ? "Privacy Policy" : "Terms of Use";
        const updated =
            editingLegalDoc === "privacy"
                ? {
                      ...legal,
                      privacyPolicyTitle: legalDraftTitle.trim() || "Privacy Policy",
                      privacyPolicyUpdated: legalDraftUpdated.trim() || "December 2026",
                      privacyPolicyContent: legalDraftHtml.trim(),
                  }
                : {
                      ...legal,
                      termsTitle: legalDraftTitle.trim() || "Terms of Use",
                      termsUpdated: legalDraftUpdated.trim() || "December 2026",
                      termsContent: legalDraftHtml.trim(),
                  };
        saveStoredLegal(updated);
        toast.success(`${label} saved and published live!`);
        setEditingLegalDoc(null);
    };

    // ================= 1. PASSWORD & SECURITY STATE (Copied from Login Framework) =================
    const [pwdMode, setPwdMode] = useState<PasswordMode>("standard");
    const [isPwdInitialized, setIsPwdInitialized] = useState<boolean>(() =>
        isPasswordInitialized(),
    );
    const [lastChangedTime, setLastChangedTime] = useState<string | null>(() =>
        getPasswordLastChanged(),
    );
    const [isSavingPwd, setIsSavingPwd] = useState(false);
    const [pwdLoadingMsg, setPwdLoadingMsg] = useState("Updating credentials...");

    const [currentPassword, setCurrentPassword] = useState("");
    const [masterKey, setMasterKey] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [showCurrentPwd, setShowCurrentPwd] = useState(false);
    const [showMasterKey, setShowMasterKey] = useState(false);
    const [showNewPwd, setShowNewPwd] = useState(false);

    const formattedLastChanged = lastChangedTime
        ? new Date(lastChangedTime).toLocaleDateString("en-IN", {
              month: "short",
              day: "numeric",
              year: "numeric",
          })
        : null;

    const handleStandardPasswordChange = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!currentPassword.trim()) {
            toast.error("Please enter your current administrator password");
            return;
        }
        if (!newPassword) {
            toast.error("Please enter a new administrator password");
            return;
        }
        if (newPassword.length < 6) {
            toast.error("New password must be at least 6 characters long");
            return;
        }
        if (newPassword !== confirmPassword) {
            toast.error("New password and confirmation do not match");
            return;
        }

        setIsSavingPwd(true);
        setPwdLoadingMsg("Verifying current password & updating...");
        try {
            const res = await changePassword(currentPassword, newPassword);
            if (res.success) {
                toast.success(res.message);
                setIsPwdInitialized(true);
                setLastChangedTime(new Date().toISOString());
                setCurrentPassword("");
                setNewPassword("");
                setConfirmPassword("");
            } else {
                toast.error(res.message);
            }
        } catch {
            toast.error("Password update failed. Please try again.");
        } finally {
            setIsSavingPwd(false);
        }
    };

    const handleMasterKeyReset = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!masterKey.trim()) {
            toast.error("Please enter your Master Verification Key");
            return;
        }
        if (!newPassword) {
            toast.error("Please enter your new administrator password");
            return;
        }
        if (newPassword.length < 6) {
            toast.error("New password must be at least 6 characters long");
            return;
        }
        if (newPassword !== confirmPassword) {
            toast.error("New password and confirmation do not match");
            return;
        }

        setIsSavingPwd(true);
        setPwdLoadingMsg("Validating Master Key & updating password...");
        try {
            const res = await resetPasswordWithMasterKey(masterKey.trim(), newPassword);
            if (res.success) {
                toast.success(res.message);
                setIsPwdInitialized(true);
                setLastChangedTime(new Date().toISOString());
                setMasterKey("");
                setNewPassword("");
                setConfirmPassword("");
                setPwdMode("standard");
            } else {
                toast.error(res.message);
            }
        } catch {
            toast.error("Master Key verification failed.");
        } finally {
            setIsSavingPwd(false);
        }
    };

    const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;

    // ================= 2. WEBSITE DATA BROWSER STATE =================
    const report = useMemo(
        () =>
            analyzeWebsiteResources({
                advisors,
                team,
                contact,
                programs,
                services,
                albums,
                settings,
                legal,
                pageCopy,
                eventsConfig,
                events,
                blogs,
                enquiries,
                analytics: visitorStats,
            }),
        [
            advisors,
            team,
            contact,
            programs,
            services,
            albums,
            settings,
            legal,
            pageCopy,
            eventsConfig,
            events,
            blogs,
            enquiries,
            visitorStats,
        ],
    );

    const [browserSubView, setBrowserSubView] = useState<"media" | "collections">("media");
    const [resourceSearch, setResourceSearch] = useState("");
    const [resourceFilter, setResourceFilter] = useState<ResourceFilter>("all");
    const [usageFilter, setUsageFilter] = useState<"all" | "in-use" | "unused">("all");
    const [layoutMode, setLayoutMode] = useState<"grid" | "list">("grid");
    const [previewResource, setPreviewResource] = useState<TrackedResource | null>(null);
    const [inspectCollection, setInspectCollection] = useState<DataCollectionSummary | null>(
        null,
    );
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(() => {
        if (typeof window === "undefined") return {};
        try {
            const raw = localStorage.getItem(RESOURCE_GROUPS_STATE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                    return parsed as Record<string, boolean>;
                }
            }
        } catch {
            // Ignore malformed storage
        }
        return {};
    });

    const updateCollapsedGroups = (
        updater: (prev: Record<string, boolean>) => Record<string, boolean>,
    ) => {
        setCollapsedGroups((prev) => {
            const next = updater(prev);
            try {
                localStorage.setItem(RESOURCE_GROUPS_STATE_KEY, JSON.stringify(next));
            } catch {
                // Ignore storage quota restrictions
            }
            return next;
        });
    };

    const toggleResourceGroup = (groupId: string) => {
        updateCollapsedGroups((prev) => ({
            ...prev,
            [groupId]: !prev[groupId],
        }));
    };

    const filteredResources = useMemo(() => {
        const q = resourceSearch.trim().toLowerCase();
        return report.resources.filter((res) => {
            if (resourceFilter === "links-widgets") {
                if (res.kind !== "external-link" && res.kind !== "widget-script") {
                    return false;
                }
            } else if (resourceFilter !== "all" && res.kind !== resourceFilter) {
                return false;
            }

            if (usageFilter === "in-use" && !res.isInUse) return false;
            if (usageFilter === "unused" && res.isInUse) return false;

            if (!q) return true;
            const haystacks = [
                res.label,
                res.displayUrl,
                res.category,
                ...res.usages.flatMap((u) => [
                    u.section,
                    u.itemTitle,
                    u.fieldLabel,
                    u.publicLabel,
                ]),
            ];
            return haystacks.some((h) => h.toLowerCase().includes(q));
        });
    }, [report.resources, resourceSearch, resourceFilter, usageFilter]);

    const groupedResources = useMemo(
        () => groupResourcesByWebsitePlace(filteredResources),
        [filteredResources],
    );

    const isSearchingResources = resourceSearch.trim().length > 0;
    const isGroupCollapsed = (groupId: string) =>
        isSearchingResources ? false : Boolean(collapsedGroups[groupId]);

    const expandAllGroups = () => {
        updateCollapsedGroups((prev) => {
            const next = { ...prev };
            for (const g of groupedResources) next[g.id] = false;
            return next;
        });
    };

    const collapseAllGroups = () => {
        updateCollapsedGroups((prev) => {
            const next = { ...prev };
            for (const g of groupedResources) next[g.id] = true;
            return next;
        });
    };

    const copyText = async (text: string, id: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedId(id);
            toast.success("Copied to clipboard");
            setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
        } catch {
            toast.error("Could not copy to clipboard");
        }
    };

    // ================= 3. BACKUP & RESTORE STATE =================
    const [includeStaticInBackup, setIncludeStaticInBackup] = useState(true);
    const [isBackingUp, setIsBackingUp] = useState(false);
    const [backupProgress, setBackupProgress] = useState<BackupProgressUpdate | null>(null);
    const [lastBackupAt, setLastBackupAt] = useState<string | null>(() =>
        typeof window !== "undefined" ? localStorage.getItem(LAST_BACKUP_STORAGE_KEY) : null,
    );

    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [isInspectingZip, setIsInspectingZip] = useState(false);
    const [inspectedBackup, setInspectedBackup] = useState<BackupInspectionResult | null>(
        null,
    );
    const [isRestoring, setIsRestoring] = useState(false);
    const [restoreProgress, setRestoreProgress] = useState<string>("");

    const [restoreContentOpt, setRestoreContentOpt] = useState(true);
    const [restoreSettingsOpt, setRestoreSettingsOpt] = useState(true);
    const [restoreBlogsOpt, setRestoreBlogsOpt] = useState(true);
    const [restoreEnquiriesOpt, setRestoreEnquiriesOpt] = useState(true);
    const [restoreMediaOpt, setRestoreMediaOpt] = useState(true);

    const handleDownloadBackup = async () => {
        setIsBackingUp(true);
        setBackupProgress({ stage: "Gathering website data...", current: 0, total: 10 });
        try {
            const { blob, fileName } = await buildBackupZipBlob(
                {
                    advisors: getStoredAdvisors(),
                    team: getStoredTeam(),
                    contact: getStoredContact(),
                    programs: getStoredPrograms(),
                    services: getStoredServices(),
                    albums: getStoredAlbums(),
                    settings: getStoredSettings(),
                    legal: getStoredLegal(),
                    pageCopy: getStoredPageCopy(),
                    eventsConfig: getStoredEventsConfig(),
                    events: getStoredEvents(),
                    blogs: getStoredBlogs(),
                    enquiries: getStoredEnquiries(),
                    analytics: getVisitorStats(),
                },
                {
                    sourceEnvironment: "vite",
                    includeStaticAssets: includeStaticInBackup,
                    onProgress: (p) => setBackupProgress(p),
                },
            );

            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 5000);

            const nowIso = new Date().toISOString();
            localStorage.setItem(LAST_BACKUP_STORAGE_KEY, nowIso);
            setLastBackupAt(nowIso);
            toast.success(`Downloaded backup archive "${fileName}" (${formatByteSize(blob.size)})`);
        } catch (err) {
            console.error(err);
            toast.error((err as Error).message || "Failed to generate backup archive");
        } finally {
            setIsBackingUp(false);
            setBackupProgress(null);
        }
    };

    const handleSelectRestoreFile = async (file: File | undefined) => {
        if (!file) return;
        if (!file.name.toLowerCase().endsWith(".zip")) {
            toast.error("Please select a valid .zip backup archive");
            return;
        }
        setIsInspectingZip(true);
        try {
            const inspected = await inspectBackupZip(file);
            setInspectedBackup(inspected);
            toast.success(`Verified backup archive "${file.name}"`);
        } catch (err) {
            console.error(err);
            setInspectedBackup(null);
            toast.error((err as Error).message || "Could not read ZIP backup file");
        } finally {
            setIsInspectingZip(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const handleConfirmRestore = async () => {
        if (!inspectedBackup) return;
        if (
            !window.confirm(
                `Restore website data from "${inspectedBackup.fileName}"? Current sections selected below will be replaced with the backup contents.`,
            )
        ) {
            return;
        }

        setIsRestoring(true);
        setRestoreProgress("Preparing media & content mapping...");
        try {
            const urlMap = new Map<string, string>();

            // Convert packaged /api/media/* binaries into portable data URLs for local/Vite storage
            if (restoreMediaOpt) {
                const uploadedItems = inspectedBackup.mediaIndex.filter(
                    (m) => m.kind === "uploaded",
                );
                uploadedItems.forEach((item, idx) => {
                    setRestoreProgress(
                        `Restoring packaged images (${idx + 1}/${uploadedItems.length})...`,
                    );
                    const bytes = inspectedBackup.archive.getBytes(item.zipPath);
                    if (bytes && item.originalUrl) {
                        const dataUrl = bytesToDataUrl(
                            bytes,
                            item.contentType || "image/jpeg",
                        );
                        urlMap.set(item.originalUrl, dataUrl);
                    }
                });
            }

            const sc = rewriteMediaUrlsInPayload(inspectedBackup.siteContent, urlMap);
            const restoredBlogs = rewriteMediaUrlsInPayload(
                inspectedBackup.blogs,
                urlMap,
            );

            if (restoreContentOpt) {
                setRestoreProgress("Restoring Core Programs, Services, Team, Gallery & Events...");
                if (Array.isArray(sc.programs)) saveStoredPrograms(sc.programs);
                if (Array.isArray(sc.services)) saveStoredServices(sc.services);
                if (Array.isArray(sc.team)) saveStoredTeam(sc.team);
                if (Array.isArray(sc.advisors)) saveStoredAdvisors(sc.advisors);
                if (Array.isArray(sc.albums)) saveStoredAlbums(sc.albums);
                if (Array.isArray(sc.events)) saveStoredEvents(sc.events);
                if (sc.contact && typeof sc.contact === "object") {
                    saveStoredContact(sc.contact);
                }
                if (sc.pageCopy && typeof sc.pageCopy === "object") {
                    saveStoredPageCopy(sc.pageCopy);
                }
            }

            if (restoreSettingsOpt) {
                setRestoreProgress("Restoring site display & portal settings...");
                if (sc.settings && typeof sc.settings === "object") {
                    saveStoredSettings(sc.settings);
                }
                if (sc.legal && typeof sc.legal === "object") {
                    saveStoredLegal(sc.legal);
                }
                if (sc.eventsConfig && typeof sc.eventsConfig === "object") {
                    saveStoredEventsConfig(sc.eventsConfig);
                }
            }

            if (restoreBlogsOpt && Array.isArray(restoredBlogs)) {
                setRestoreProgress("Restoring blog articles...");
                const normalizedBlogs: BlogPost[] = restoredBlogs.map((b, i) => ({
                    _id: b._id || `blog-restored-${Date.now()}-${i}`,
                    title: b.title || "Untitled Post",
                    subtitle: b.subtitle || "",
                    slug: b.slug || `post-${i + 1}`,
                    content: b.content || "",
                    excerpt: b.excerpt || "",
                    author: b.author || "Resonance Team",
                    image: b.image || "",
                    tags: Array.isArray(b.tags) ? b.tags : [],
                    status: b.status === "draft" ? "draft" : "published",
                    createdAt: b.createdAt || new Date().toISOString(),
                }));
                saveStoredBlogs(normalizedBlogs);
            }

            if (restoreEnquiriesOpt) {
                setRestoreProgress("Restoring enquiries & analytics...");
                if (Array.isArray(inspectedBackup.enquiries)) {
                    const normalizedEnq: Enquiry[] = inspectedBackup.enquiries.map(
                        (e, i) => ({
                            _id: e._id || `enq-restored-${Date.now()}-${i}`,
                            name: e.name || "Visitor",
                            email: e.email || "",
                            phone: e.phone || "",
                            message: e.message || "",
                            status:
                                e.status === "read" || e.status === "replied"
                                    ? e.status
                                    : "new",
                            createdAt: e.createdAt || new Date().toISOString(),
                        }),
                    );
                    saveStoredEnquiries(normalizedEnq);
                }
                if (
                    inspectedBackup.analytics &&
                    typeof inspectedBackup.analytics.uniqueVisitors === "number"
                ) {
                    saveStoredVisitorStats(inspectedBackup.analytics);
                }
            }

            toast.success("Site data restored successfully from ZIP backup!");
            setInspectedBackup(null);
        } catch (err) {
            console.error(err);
            toast.error((err as Error).message || "Restore failed");
        } finally {
            setIsRestoring(false);
            setRestoreProgress("");
        }
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Page Header Banner */}
            <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 text-white p-6 md:p-8 rounded-2xl shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 mb-2">
                        <span className="px-3 py-1 bg-blue-700/60 text-blue-200 text-xs font-semibold rounded-full uppercase tracking-wider flex items-center gap-1.5">
                            <Settings className="w-3.5 h-3.5 text-orange-400" />
                            System Administration
                        </span>
                    </div>
                    <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
                        Settings & Site Data Center
                    </h1>
                    <p className="text-blue-200 text-sm mt-1 max-w-2xl">
                        Manage administrator credentials, inspect every image & website resource across pages, and export or restore full ZIP backups.
                    </p>
                </div>

                {formattedLastChanged && (
                    <div className="inline-flex items-center gap-2 px-3.5 py-2 bg-white/10 text-blue-100 text-xs font-medium rounded-xl border border-white/15 shrink-0 self-start md:self-auto">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Password updated: {formattedLastChanged}</span>
                    </div>
                )}
            </div>

            {/* Top Tab Bar */}
            <div className="bg-white p-2 rounded-2xl shadow-sm border border-slate-200/80">
                <div
                    role="tablist"
                    aria-label="Settings sections"
                    className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 bg-slate-100/90 p-1 rounded-xl">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "security"}
                        onClick={() => switchTab("security")}
                        className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                            activeTab === "security"
                                ? "bg-white text-blue-950 shadow-sm ring-1 ring-slate-200/80"
                                : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                        }`}>
                        <KeyRound
                            className={`w-4 h-4 ${
                                activeTab === "security" ? "text-orange-500" : "text-slate-400"
                            }`}
                        />
                        <span>General & Security</span>
                    </button>

                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "resources"}
                        onClick={() => switchTab("resources")}
                        className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                            activeTab === "resources"
                                ? "bg-white text-blue-950 shadow-sm ring-1 ring-slate-200/80"
                                : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                        }`}>
                        <Database
                            className={`w-4 h-4 ${
                                activeTab === "resources" ? "text-blue-600" : "text-slate-400"
                            }`}
                        />
                        <span>Website Data Browser</span>
                        <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                activeTab === "resources"
                                    ? "bg-blue-100 text-blue-800"
                                    : "bg-slate-200/80 text-slate-600"
                            }`}>
                            {report.totals.totalResources}
                        </span>
                    </button>

                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "backup"}
                        onClick={() => switchTab("backup")}
                        className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                            activeTab === "backup"
                                ? "bg-white text-blue-950 shadow-sm ring-1 ring-slate-200/80"
                                : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                        }`}>
                        <HardDriveDownload
                            className={`w-4 h-4 ${
                                activeTab === "backup" ? "text-emerald-600" : "text-slate-400"
                            }`}
                        />
                        <span>Backup & Restore</span>
                    </button>
                </div>
            </div>

            {/* ================= TAB 1: GENERAL & SECURITY (2-Column Brick Layout) ================= */}
            {activeTab === "security" && (
                <div className="columns-1 lg:columns-2 gap-6">
                    {/* Brick 1: Login-Framework Password Card */}
                    <div className="break-inside-avoid mb-6">
                        <Card className="border-slate-200 bg-white rounded-2xl shadow-sm overflow-hidden relative">
                            {isSavingPwd && (
                                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-orange-500 via-blue-600 to-indigo-600 animate-pulse z-20" />
                            )}

                            <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 text-white p-6">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex items-center gap-3.5">
                                        <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20 flex items-center justify-center shrink-0 shadow-inner">
                                            {pwdMode === "master" ? (
                                                <KeyRound className="w-6 h-6 text-orange-400" />
                                            ) : (
                                                <Lock className="w-6 h-6 text-orange-400" />
                                            )}
                                        </div>
                                        <div>
                                            <h2 className="text-lg font-bold tracking-tight">
                                                {pwdMode === "master"
                                                    ? "Master Key Password Reset"
                                                    : "Change Admin Password"}
                                            </h2>
                                            <p className="text-blue-200 text-xs mt-0.5 leading-relaxed">
                                                {pwdMode === "master"
                                                    ? "Reset your administrator password using the Master Key without needing your previous password."
                                                    : "Update your administrator password using your current sign-in credentials."}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Mode Switch Pills */}
                                <div className="mt-4 grid grid-cols-2 gap-1.5 bg-white/10 p-1 rounded-xl border border-white/15">
                                    <button
                                        type="button"
                                        onClick={() => setPwdMode("standard")}
                                        disabled={isSavingPwd}
                                        className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                            pwdMode === "standard"
                                                ? "bg-white text-blue-950 shadow-sm"
                                                : "text-blue-100 hover:bg-white/10"
                                        }`}>
                                        Current Password
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPwdMode("master")}
                                        disabled={isSavingPwd}
                                        className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                            pwdMode === "master"
                                                ? "bg-white text-blue-950 shadow-sm"
                                                : "text-blue-100 hover:bg-white/10"
                                        }`}>
                                        Use Master Key
                                    </button>
                                </div>
                            </div>

                            <CardContent className="p-6">
                                {pwdMode === "standard" ? (
                                    <form onSubmit={handleStandardPasswordChange} className="space-y-4">
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <Label
                                                    htmlFor="settings-current-pwd"
                                                    className="text-xs font-bold text-slate-700">
                                                    Current Admin Password *
                                                </Label>
                                                <button
                                                    type="button"
                                                    onClick={() => setPwdMode("master")}
                                                    className="text-xs text-blue-600 hover:text-blue-800 font-semibold transition-colors">
                                                    Forgot? Use Master Key
                                                </button>
                                            </div>
                                            <div className="relative">
                                                <Input
                                                    id="settings-current-pwd"
                                                    name="currentPassword"
                                                    type={showCurrentPwd ? "text" : "password"}
                                                    placeholder="Enter current administrator password"
                                                    value={currentPassword}
                                                    onChange={(e) =>
                                                        setCurrentPassword(e.target.value)
                                                    }
                                                    className="pr-10 rounded-xl text-xs"
                                                    required
                                                    autoComplete="current-password"
                                                    disabled={isSavingPwd}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setShowCurrentPwd(!showCurrentPwd)
                                                    }
                                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                                                    {showCurrentPwd ? (
                                                        <EyeOff className="w-4 h-4" />
                                                    ) : (
                                                        <Eye className="w-4 h-4" />
                                                    )}
                                                </button>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label
                                                htmlFor="settings-new-pwd"
                                                className="text-xs font-bold text-slate-700">
                                                New Administrator Password *
                                            </Label>
                                            <div className="relative">
                                                <Input
                                                    id="settings-new-pwd"
                                                    name="newPassword"
                                                    type={showNewPwd ? "text" : "password"}
                                                    placeholder="Choose a strong password (min. 6 chars)"
                                                    value={newPassword}
                                                    onChange={(e) => setNewPassword(e.target.value)}
                                                    className="pr-10 rounded-xl text-xs"
                                                    required
                                                    autoComplete="new-password"
                                                    disabled={isSavingPwd}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowNewPwd(!showNewPwd)}
                                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                                                    {showNewPwd ? (
                                                        <EyeOff className="w-4 h-4" />
                                                    ) : (
                                                        <Eye className="w-4 h-4" />
                                                    )}
                                                </button>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label
                                                htmlFor="settings-confirm-pwd"
                                                className="text-xs font-bold text-slate-700">
                                                Confirm New Password *
                                            </Label>
                                            <Input
                                                id="settings-confirm-pwd"
                                                name="confirmPassword"
                                                type="password"
                                                placeholder="Re-enter your new password"
                                                value={confirmPassword}
                                                onChange={(e) => setConfirmPassword(e.target.value)}
                                                className="rounded-xl text-xs"
                                                required
                                                autoComplete="new-password"
                                                disabled={isSavingPwd}
                                            />
                                        </div>

                                        <Button
                                            type="submit"
                                            disabled={isSavingPwd}
                                            className="w-full bg-gradient-to-r from-blue-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 text-white rounded-xl py-2.5 font-semibold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2">
                                            {isSavingPwd ? (
                                                <>
                                                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                                                    <span>{pwdLoadingMsg}</span>
                                                </>
                                            ) : (
                                                <span>Update Admin Password</span>
                                            )}
                                        </Button>
                                    </form>
                                ) : (
                                    <form onSubmit={handleMasterKeyReset} className="space-y-4">
                                        <div className="p-3 bg-amber-50/80 border border-amber-200/70 rounded-xl text-xs text-amber-900 space-y-1">
                                            <div className="font-bold flex items-center gap-1.5 text-amber-950">
                                                <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                                                Master Key Recovery & Setup
                                            </div>
                                            <p className="text-[11px] text-amber-800 leading-relaxed">
                                                No previous password is required. Enter your secret Master Key configured in your hosting environment to establish a new admin password.
                                            </p>
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label
                                                htmlFor="settings-master-key"
                                                className="text-xs font-bold text-slate-700">
                                                Master Verification Key *
                                            </Label>
                                            <div className="relative">
                                                <Input
                                                    id="settings-master-key"
                                                    name="masterKey"
                                                    type={showMasterKey ? "text" : "password"}
                                                    placeholder="Enter your Master Key"
                                                    value={masterKey}
                                                    onChange={(e) => setMasterKey(e.target.value)}
                                                    className="pr-10 rounded-xl text-xs font-mono"
                                                    required
                                                    autoComplete="off"
                                                    disabled={isSavingPwd}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setShowMasterKey(!showMasterKey)
                                                    }
                                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                                                    {showMasterKey ? (
                                                        <EyeOff className="w-4 h-4" />
                                                    ) : (
                                                        <Eye className="w-4 h-4" />
                                                    )}
                                                </button>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label
                                                htmlFor="settings-master-new-pwd"
                                                className="text-xs font-bold text-slate-700">
                                                New Administrator Password *
                                            </Label>
                                            <div className="relative">
                                                <Input
                                                    id="settings-master-new-pwd"
                                                    name="newPassword"
                                                    type={showNewPwd ? "text" : "password"}
                                                    placeholder="Enter new password (min. 6 chars)"
                                                    value={newPassword}
                                                    onChange={(e) => setNewPassword(e.target.value)}
                                                    className="pr-10 rounded-xl text-xs"
                                                    required
                                                    autoComplete="new-password"
                                                    disabled={isSavingPwd}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowNewPwd(!showNewPwd)}
                                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                                                    {showNewPwd ? (
                                                        <EyeOff className="w-4 h-4" />
                                                    ) : (
                                                        <Eye className="w-4 h-4" />
                                                    )}
                                                </button>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label
                                                htmlFor="settings-master-confirm-pwd"
                                                className="text-xs font-bold text-slate-700">
                                                Confirm New Password *
                                            </Label>
                                            <Input
                                                id="settings-master-confirm-pwd"
                                                name="confirmPassword"
                                                type="password"
                                                placeholder="Confirm new password"
                                                value={confirmPassword}
                                                onChange={(e) => setConfirmPassword(e.target.value)}
                                                className="rounded-xl text-xs"
                                                required
                                                autoComplete="new-password"
                                                disabled={isSavingPwd}
                                            />
                                        </div>

                                        <Button
                                            type="submit"
                                            disabled={isSavingPwd}
                                            className="w-full bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white rounded-xl py-2.5 font-semibold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2">
                                            {isSavingPwd ? (
                                                <>
                                                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                                                    <span>{pwdLoadingMsg}</span>
                                                </>
                                            ) : (
                                                <span>Reset & Save New Password</span>
                                            )}
                                        </Button>
                                    </form>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Brick 2: ERP Portal Button Link Card */}
                    <div className="break-inside-avoid mb-6">
                        <Card className="bg-white rounded-2xl border-slate-200/80 shadow-sm overflow-hidden">
                            <CardHeader className="p-5 border-b border-slate-100 flex flex-row items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-red-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                                        <Link2 className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <CardTitle className="text-base font-bold text-blue-950">
                                            Navbar ERP Portal Button
                                        </CardTitle>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            Assign a destination URL for the orange ERP Portal button in the top navigation bar
                                        </p>
                                    </div>
                                </div>
                                <span
                                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                                        activeErpUrl
                                            ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                            : "bg-amber-100 text-amber-800 border border-amber-200"
                                    }`}>
                                    {activeErpUrl ? "Opens in New Tab" : "Default Notice"}
                                </span>
                            </CardHeader>
                            <CardContent className="p-5 space-y-3.5">
                                <form onSubmit={handleSaveErpUrl} className="space-y-3">
                                    <div className="space-y-1.5">
                                        <Label
                                            htmlFor="settings-erp-url"
                                            className="text-xs font-bold text-slate-700">
                                            ERP Portal URL (leave blank to retain integration notice)
                                        </Label>
                                        <div className="flex flex-col sm:flex-row gap-2">
                                            <Input
                                                id="settings-erp-url"
                                                name="erpUrl"
                                                type="text"
                                                placeholder="https://erp.theresonance.co.in"
                                                value={erpUrlInput}
                                                onChange={(e) => setErpUrlInput(e.target.value)}
                                                className="rounded-xl text-xs font-mono bg-slate-50 focus:bg-white flex-1"
                                                disabled={isSavingErp}
                                            />
                                            <Button
                                                type="submit"
                                                disabled={isSavingErp}
                                                className="rounded-xl bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white text-xs font-semibold shrink-0">
                                                {isSavingErp ? "Saving..." : "Save ERP Link"}
                                            </Button>
                                        </div>
                                    </div>
                                </form>

                                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                                    {activeErpUrl ? (
                                        <>
                                            <a
                                                href={activeErpUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1.5 font-semibold text-blue-600 hover:underline truncate max-w-xs sm:max-w-sm">
                                                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                                <span className="truncate">{activeErpUrl}</span>
                                            </a>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={handleClearErpUrl}
                                                disabled={isSavingErp}
                                                className="h-7 text-xs text-slate-600 hover:text-red-600 border-slate-200 rounded-lg">
                                                <RotateCcw className="w-3 h-3 mr-1" />
                                                Clear Link
                                            </Button>
                                        </>
                                    ) : (
                                        <p className="text-[11px] text-slate-500 leading-relaxed">
                                            No link assigned. Clicking <strong>ERP Portal</strong> currently shows{" "}
                                            <em>"ERP Portal is currently under integration."</em>
                                        </p>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Brick 3: Legal Pages (Privacy Policy & Terms of Use) */}
                    <div className="break-inside-avoid mb-6">
                        <Card className="bg-white rounded-2xl border-slate-200/80 shadow-sm overflow-hidden">
                            <CardHeader className="p-5 border-b border-slate-100">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center shrink-0 shadow-sm">
                                        <Scale className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <CardTitle className="text-base font-bold text-blue-950">
                                            Legal Pages
                                        </CardTitle>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            Edit Privacy Policy &amp; Terms of Use linked in the site footer
                                        </p>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="p-5 space-y-3">
                                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-bold text-blue-950 flex items-center gap-1.5">
                                                <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                                                {legal.privacyPolicyTitle?.trim() || "Privacy Policy"}
                                            </span>
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                                    legal.privacyPolicyContent?.trim()
                                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                        : "bg-slate-100 text-slate-600 border-slate-200"
                                                }`}>
                                                {legal.privacyPolicyContent?.trim() ? "Custom" : "Default"}
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-slate-500 mt-1">
                                            /privacy-policy &middot; Updated {legal.privacyPolicyUpdated?.trim() || "December 2026"}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <Link
                                            to="/privacy-policy"
                                            target="_blank"
                                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-blue-600 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white">
                                            <ExternalLink className="w-3 h-3" />
                                            View
                                        </Link>
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={() => openLegalEditor("privacy")}
                                            className="h-8 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded-lg">
                                            Edit
                                        </Button>
                                    </div>
                                </div>

                                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-bold text-blue-950 flex items-center gap-1.5">
                                                <FileText className="w-4 h-4 text-orange-500 shrink-0" />
                                                {legal.termsTitle?.trim() || "Terms of Use"}
                                            </span>
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                                    legal.termsContent?.trim()
                                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                        : "bg-slate-100 text-slate-600 border-slate-200"
                                                }`}>
                                                {legal.termsContent?.trim() ? "Custom" : "Default"}
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-slate-500 mt-1">
                                            /terms &middot; Updated {legal.termsUpdated?.trim() || "December 2026"}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <Link
                                            to="/terms"
                                            target="_blank"
                                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-blue-600 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white">
                                            <ExternalLink className="w-3 h-3" />
                                            View
                                        </Link>
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={() => openLegalEditor("terms")}
                                            className="h-8 text-xs bg-orange-600 hover:bg-orange-700 text-white rounded-lg">
                                            Edit
                                        </Button>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Brick 4: Announcement Strip Card */}
                    <div className="break-inside-avoid mb-6">
                        <Card className="bg-white rounded-2xl border-slate-200/80 shadow-sm">
                            <CardHeader className="p-5 border-b border-slate-100">
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <CardTitle className="text-base font-bold text-blue-950 flex items-center gap-2">
                                            <Megaphone className="w-5 h-5 text-orange-500" />
                                            Top Announcement Strip
                                        </CardTitle>
                                        <p className="text-xs text-slate-500 mt-1">
                                            Optional dismissible banner displayed above the navbar across public pages. Leave blank to hide.
                                        </p>
                                    </div>
                                    <span
                                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 border ${
                                            settings.announcementText?.trim()
                                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                : "bg-slate-100 text-slate-600 border-slate-200"
                                        }`}>
                                        {settings.announcementText?.trim() ? "Live" : "Hidden"}
                                    </span>
                                </div>
                            </CardHeader>
                            <CardContent className="p-5 space-y-4">
                                <form onSubmit={handleSaveAnnouncement} className="space-y-3">
                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <Label htmlFor="announcement-text" className="text-xs font-semibold text-slate-700">
                                                Announcement Message
                                            </Label>
                                            <span className={`text-[10px] tabular-nums ${announcementTextInput.length > 200 ? "text-amber-600 font-semibold" : "text-slate-400"}`}>
                                                {announcementTextInput.length}/220
                                            </span>
                                        </div>
                                        <Input
                                            id="announcement-text"
                                            maxLength={220}
                                            value={announcementTextInput}
                                            onChange={(e) => setAnnouncementTextInput(e.target.value)}
                                            placeholder="e.g. Registrations open for National Apprenticeship Conclave 2026!"
                                            className="rounded-xl text-sm"
                                        />
                                    </div>
                                    <div>
                                        <Label htmlFor="announcement-url" className="text-xs font-semibold text-slate-700 mb-1 block">
                                            Optional Link URL (https://, /events, or #section)
                                        </Label>
                                        <Input
                                            id="announcement-url"
                                            value={announcementUrlInput}
                                            onChange={(e) => setAnnouncementUrlInput(e.target.value)}
                                            placeholder="/events or https://..."
                                            className="rounded-xl text-sm"
                                        />
                                    </div>
                                    {announcementTextInput.trim() && (
                                        <div className="rounded-xl px-4 py-2 text-xs font-medium text-white bg-gradient-to-r from-[#1e3d6a] via-[#2E5C9D] to-orange-600 flex items-center justify-center gap-2">
                                            <Megaphone className="w-3.5 h-3.5 text-orange-200 shrink-0" />
                                            <span className="truncate">{announcementTextInput.trim()}</span>
                                        </div>
                                    )}
                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                        <Button
                                            type="submit"
                                            size="sm"
                                            className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold">
                                            Save Announcement
                                        </Button>
                                        {(settings.announcementText?.trim() || announcementTextInput.trim()) && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={handleClearAnnouncement}
                                                className="text-xs text-slate-600 hover:text-red-600 rounded-xl">
                                                <RotateCcw className="w-3 h-3 mr-1" />
                                                Hide Strip
                                            </Button>
                                        )}
                                    </div>
                                </form>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Brick 5: Default Social Share (OG) Image Card */}
                    <div className="break-inside-avoid mb-6">
                        <Card className="bg-white rounded-2xl border-slate-200/80 shadow-sm">
                            <CardHeader className="p-5 border-b border-slate-100">
                                <CardTitle className="text-base font-bold text-blue-950 flex items-center gap-2">
                                    <ImageIcon className="w-5 h-5 text-blue-600" />
                                    Default Social Share Image (OpenGraph)
                                </CardTitle>
                                <p className="text-xs text-slate-500 mt-1">
                                    Fallback preview image URL synced across deployments for social link previews (WhatsApp, LinkedIn, X).
                                </p>
                            </CardHeader>
                            <CardContent className="p-5 space-y-4">
                                <div className="w-full aspect-[1200/630] max-w-md rounded-xl overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center relative">
                                    {ogImageInput ? (
                                        <img
                                            src={ogImageInput}
                                            alt="Default OpenGraph social share preview"
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className="text-center p-4 text-slate-400 text-xs space-y-1">
                                            <ImageIcon className="w-7 h-7 mx-auto text-slate-300" />
                                            <p className="font-semibold text-slate-500">Using default site logo fallback</p>
                                            <p className="text-[11px]">Recommended: 1200 × 630 px (1.91:1)</p>
                                        </div>
                                    )}
                                </div>

                                <p className="text-[11px] text-slate-500">
                                    Recommended: <strong>1200 × 630 px</strong> (1.91:1 ratio). Use a hosted JPG, PNG, or WebP URL (avoid SVG or inline base64 data URLs).
                                </p>

                                <form onSubmit={handleSaveOgImage} className="space-y-3">
                                    <div>
                                        <Label htmlFor="og-image-url" className="text-xs font-semibold text-slate-700 mb-1 block">
                                            Hosted Image URL (/media/..., /api/media/..., or https://...)
                                        </Label>
                                        <Input
                                            id="og-image-url"
                                            value={ogImageInput}
                                            onChange={(e) => setOgImageInput(e.target.value)}
                                            placeholder="/media/share-banner.jpg or https://..."
                                            className="rounded-xl text-xs"
                                        />
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button
                                            type="submit"
                                            size="sm"
                                            className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold">
                                            Save Share Image
                                        </Button>
                                        {ogImageInput && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setOgImageInput("")}
                                                className="rounded-xl text-xs text-red-600 border-red-200 hover:bg-red-50">
                                                Clear Field
                                            </Button>
                                        )}
                                    </div>
                                </form>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Brick 6: Security Posture & Preferences */}
                    <div className="break-inside-avoid mb-6">
                        <Card className="bg-white rounded-2xl border-slate-200/80 shadow-sm">
                            <CardHeader className="p-5 border-b border-slate-100">
                                <CardTitle className="text-base font-bold text-blue-950 flex items-center gap-2">
                                    <ShieldCheck className="w-5 h-5 text-emerald-600" />
                                    Security Posture & Preferences
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-5 space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                            Credential Status
                                        </span>
                                        <div className="mt-1 flex items-center gap-1.5 font-bold text-sm text-blue-950">
                                            <Sparkles className="w-4 h-4 text-emerald-600" />
                                            {isPwdInitialized
                                                ? "Custom Password Active"
                                                : "Default / Env Credentials"}
                                        </div>
                                    </div>
                                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                            Last Backup Archive
                                        </span>
                                        <div className="mt-1 font-bold text-sm text-blue-950">
                                            {lastBackupAt
                                                ? format(new Date(lastBackupAt), "MMM d, yyyy h:mm a")
                                                : "Not downloaded yet"}
                                        </div>
                                    </div>
                                </div>

                                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                                    <span className="text-xs font-bold text-slate-700 block">
                                        Global Section Visibility
                                    </span>
                                    <div className="flex flex-wrap gap-3">
                                        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer bg-slate-50 hover:bg-slate-100 px-3 py-2 rounded-xl border border-slate-200 transition-colors">
                                            <input
                                                type="checkbox"
                                                checked={settings.showTeamOnHome}
                                                onChange={(e) => {
                                                    saveStoredSettings({
                                                        ...settings,
                                                        showTeamOnHome: e.target.checked,
                                                    });
                                                    toast.success("Updated Homepage team visibility");
                                                }}
                                                className="w-4 h-4 rounded text-blue-600"
                                            />
                                            <span>Show Team on Homepage</span>
                                        </label>

                                        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer bg-slate-50 hover:bg-slate-100 px-3 py-2 rounded-xl border border-slate-200 transition-colors">
                                            <input
                                                type="checkbox"
                                                checked={settings.showTeamOnAbout}
                                                onChange={(e) => {
                                                    saveStoredSettings({
                                                        ...settings,
                                                        showTeamOnAbout: e.target.checked,
                                                    });
                                                    toast.success("Updated About page team visibility");
                                                }}
                                                className="w-4 h-4 rounded text-blue-600"
                                            />
                                            <span>Show Team on About Page</span>
                                        </label>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Brick 7: Connected Sessions Card */}
                    <div className="break-inside-avoid mb-6">
                        <Card className="bg-white rounded-2xl border-slate-200/80 shadow-sm">
                            <CardHeader className="p-5 border-b border-slate-100 flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle className="text-base font-bold text-blue-950">
                                        Signed-In Admin Devices ({sessions.length})
                                    </CardTitle>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Active browser sessions with administrator access
                                    </p>
                                </div>
                                {otherSessionsCount > 0 && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                            if (
                                                window.confirm(
                                                    "Log out all other connected devices?",
                                                )
                                            ) {
                                                revokeAllOtherSessions();
                                                toast.success("Other sessions terminated");
                                            }
                                        }}
                                        className="text-xs text-red-600 border-red-200 hover:bg-red-50 rounded-xl">
                                        <LogOut className="w-3.5 h-3.5 mr-1.5" />
                                        Revoke Others
                                    </Button>
                                )}
                            </CardHeader>
                            <CardContent className="p-5 space-y-2.5">
                                {sessions.map((s) => (
                                    <div
                                        key={s.id}
                                        className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/70 flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div
                                                className={`p-2 rounded-lg shrink-0 ${
                                                    s.isCurrent
                                                        ? "bg-blue-600 text-white"
                                                        : "bg-slate-200 text-slate-700"
                                                }`}>
                                                {s.os === "iOS" || s.os === "Android" ? (
                                                    <Smartphone className="w-4 h-4" />
                                                ) : (
                                                    <Laptop className="w-4 h-4" />
                                                )}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-bold text-slate-900 truncate">
                                                        {s.deviceName}
                                                    </span>
                                                    {s.isCurrent && (
                                                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded-full">
                                                            Current
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[11px] text-slate-500 truncate">
                                                    {s.browser} • {s.os}
                                                    {s.userEmail ? ` • ${s.userEmail}` : ""}
                                                </p>
                                                {s.deviceId && (
                                                    <p className="text-[10px] text-slate-400 font-mono truncate">
                                                        ID: {s.deviceId}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                        {!s.isCurrent && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => {
                                                    revokeSession(s.id);
                                                    toast.success(`Logged out ${s.deviceName}`);
                                                }}
                                                className="h-7 text-xs text-red-600 hover:bg-red-50">
                                                Revoke
                                            </Button>
                                        )}
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            )}

            {/* ================= TAB 2: WEBSITE DATA BROWSER ================= */}
            {activeTab === "resources" && (
                <div className="space-y-6">
                    {/* Summary KPI Strip */}
                    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                        <Card className="bg-white rounded-2xl border-slate-200/80 shadow-sm">
                            <CardContent className="p-4">
                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                    Total Resources
                                </span>
                                <div className="text-2xl font-extrabold text-blue-950 mt-1">
                                    {report.totals.totalResources}
                                </div>
                                <p className="text-[11px] text-emerald-700 font-semibold mt-1">
                                    {report.totals.inUseCount} active • {report.totals.unusedCount} unused/presets
                                </p>
                            </CardContent>
                        </Card>

                        <Card className="bg-white rounded-2xl border-slate-200/80 shadow-sm">
                            <CardContent className="p-4">
                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                    Uploaded / Embedded
                                </span>
                                <div className="text-2xl font-extrabold text-indigo-950 mt-1">
                                    {report.totals.uploadedMediaCount +
                                        report.totals.inlineImageCount}
                                </div>
                                <p className="text-[11px] text-slate-500 mt-1">
                                    {formatByteSize(
                                        report.totals.uploadedMediaBytes +
                                            report.totals.inlineImageBytes,
                                    )}{" "}
                                    media data
                                </p>
                            </CardContent>
                        </Card>

                        <Card className="bg-white rounded-2xl border-slate-200/80 shadow-sm">
                            <CardContent className="p-4">
                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                    Static Public Files
                                </span>
                                <div className="text-2xl font-extrabold text-blue-950 mt-1">
                                    {report.totals.staticAssetCount}
                                </div>
                                <p className="text-[11px] text-slate-500 mt-1">
                                    Built-in /public images & SVGs
                                </p>
                            </CardContent>
                        </Card>

                        <Card className="bg-white rounded-2xl border-slate-200/80 shadow-sm">
                            <CardContent className="p-4">
                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                    External URLs & Widgets
                                </span>
                                <div className="text-2xl font-extrabold text-blue-950 mt-1">
                                    {report.totals.externalImageCount +
                                        report.totals.linksAndWidgetsCount}
                                </div>
                                <p className="text-[11px] text-slate-500 mt-1">
                                    {report.totals.externalImageCount} images •{" "}
                                    {report.totals.linksAndWidgetsCount} links/scripts
                                </p>
                            </CardContent>
                        </Card>

                        <Card className="bg-white rounded-2xl border-slate-200/80 shadow-sm col-span-2 lg:col-span-1">
                            <CardContent className="p-4">
                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                    Data Collections
                                </span>
                                <div className="text-2xl font-extrabold text-blue-950 mt-1">
                                    {report.collections.length}
                                </div>
                                <p className="text-[11px] text-slate-500 mt-1">
                                    {formatByteSize(report.totals.totalJsonBytes)} structured JSON
                                </p>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Sub-view Switcher: Media & Usage Map vs Data Collections */}
                    <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                            <div className="inline-flex bg-slate-100 p-1 rounded-xl gap-1 self-start">
                                <button
                                    type="button"
                                    onClick={() => setBrowserSubView("media")}
                                    className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                                        browserSubView === "media"
                                            ? "bg-white text-blue-950 shadow-sm"
                                            : "text-slate-600 hover:text-slate-900"
                                    }`}>
                                    <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                                    Images, Links & Usage Map ({report.resources.length})
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setBrowserSubView("collections")}
                                    className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                                        browserSubView === "collections"
                                            ? "bg-white text-blue-950 shadow-sm"
                                            : "text-slate-600 hover:text-slate-900"
                                    }`}>
                                    <FileJson className="w-3.5 h-3.5 text-indigo-600" />
                                    Content & Data Collections ({report.collections.length})
                                </button>
                            </div>

                            {browserSubView === "media" && (
                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="relative flex-1 sm:w-64">
                                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                        <Input
                                            type="search"
                                            placeholder="Search file, page, event, blog..."
                                            value={resourceSearch}
                                            onChange={(e) => setResourceSearch(e.target.value)}
                                            className="pl-9 h-9 text-xs rounded-xl bg-slate-50"
                                        />
                                    </div>
                                    {groupedResources.length > 0 && !isSearchingResources && (
                                        <div className="inline-flex items-center gap-1">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={expandAllGroups}
                                                title="Expand all groups"
                                                className="h-9 px-2.5 text-xs rounded-xl">
                                                <ChevronsUpDown className="w-3.5 h-3.5 mr-1" />
                                                Expand
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={collapseAllGroups}
                                                title="Collapse all groups"
                                                className="h-9 px-2.5 text-xs rounded-xl">
                                                <ChevronsDownUp className="w-3.5 h-3.5 mr-1" />
                                                Collapse
                                            </Button>
                                        </div>
                                    )}
                                    <div className="inline-flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                                        <button
                                            type="button"
                                            onClick={() => setLayoutMode("grid")}
                                            title="Thumbnail Grid View"
                                            className={`p-1.5 rounded-md ${
                                                layoutMode === "grid"
                                                    ? "bg-white text-blue-700 shadow-sm"
                                                    : "text-slate-500"
                                            }`}>
                                            <LayoutGrid className="w-4 h-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setLayoutMode("list")}
                                            title="Grouped List View"
                                            className={`p-1.5 rounded-md ${
                                                layoutMode === "list"
                                                    ? "bg-white text-blue-700 shadow-sm"
                                                    : "text-slate-500"
                                            }`}>
                                            <List className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {browserSubView === "media" && (
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    {(
                                        [
                                            { id: "all", label: "All Types" },
                                            { id: "uploaded-image", label: "Uploaded Media" },
                                            { id: "inline-image", label: "Base64 Images" },
                                            { id: "static-image", label: "Static Assets" },
                                            { id: "external-image", label: "External Images" },
                                            { id: "links-widgets", label: "Links & Widgets" },
                                        ] as { id: ResourceFilter; label: string }[]
                                    ).map((f) => (
                                        <button
                                            key={f.id}
                                            type="button"
                                            onClick={() => setResourceFilter(f.id)}
                                            className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                                                resourceFilter === f.id
                                                    ? "bg-blue-600 text-white"
                                                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                            }`}>
                                            {f.label}
                                        </button>
                                    ))}
                                </div>

                                <div className="flex items-center gap-1.5">
                                    {(
                                        [
                                            { id: "all", label: "All Status" },
                                            { id: "in-use", label: "In Use" },
                                            { id: "unused", label: "Unused / Presets" },
                                        ] as const
                                    ).map((u) => (
                                        <button
                                            key={u.id}
                                            type="button"
                                            onClick={() => setUsageFilter(u.id)}
                                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                                                usageFilter === u.id
                                                    ? "border-blue-600 bg-blue-50 text-blue-800"
                                                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                                            }`}>
                                            {u.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* SUBVIEW A: RESOURCES GROUPED BY PLACE IN WEBSITE */}
                    {browserSubView === "media" && (
                        <>
                            {groupedResources.length === 0 ? (
                                <Card className="p-12 text-center bg-white rounded-2xl border-dashed border-2 border-slate-200">
                                    <FolderOpen className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                                    <p className="text-sm font-bold text-slate-700">
                                        No matching website resources found
                                    </p>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Try clearing the search filter or switching resource categories.
                                    </p>
                                </Card>
                            ) : (
                                <div className="space-y-4">
                                    {groupedResources.map((group) => {
                                        const collapsed = isGroupCollapsed(group.id);
                                        return (
                                            <Card
                                                key={group.id}
                                                className="bg-white rounded-2xl border-slate-200/80 shadow-sm overflow-hidden">
                                                {/* Collapsible Group Header */}
                                                <div
                                                    role="button"
                                                    tabIndex={0}
                                                    aria-expanded={!collapsed}
                                                    onClick={() => toggleResourceGroup(group.id)}
                                                    onKeyDown={(e) => {
                                                        if (
                                                            e.key === "Enter" ||
                                                            e.key === " "
                                                        ) {
                                                            e.preventDefault();
                                                            toggleResourceGroup(group.id);
                                                        }
                                                    }}
                                                    className="w-full px-4 py-3.5 bg-slate-50/80 hover:bg-slate-100/80 transition-colors flex items-center justify-between gap-3 cursor-pointer select-none border-b border-slate-100">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600 shrink-0 shadow-2xs">
                                                            {collapsed ? (
                                                                <ChevronRight className="w-4 h-4" />
                                                            ) : (
                                                                <ChevronDown className="w-4 h-4" />
                                                            )}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                <h3 className="text-sm font-bold text-blue-950">
                                                                    {group.title}
                                                                </h3>
                                                                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800">
                                                                    {group.items.length}
                                                                </span>
                                                            </div>
                                                            <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                                                {group.description}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div
                                                        className="hidden sm:flex items-center gap-2 shrink-0"
                                                        onClick={(e) => e.stopPropagation()}>
                                                        {group.publicRoute && group.publicLabel && (
                                                            <Link
                                                                to={group.publicRoute}
                                                                target="_blank"
                                                                className="px-2.5 py-1 rounded-lg bg-white hover:bg-blue-50 border border-slate-200 text-[11px] font-semibold text-blue-700 inline-flex items-center gap-1">
                                                                <span>{group.publicLabel}</span>
                                                                <ExternalLink className="w-3 h-3" />
                                                            </Link>
                                                        )}
                                                        {group.adminRoute && group.adminLabel && (
                                                            <Link
                                                                to={group.adminRoute}
                                                                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[11px] font-semibold text-indigo-700">
                                                                Edit {group.adminLabel} →
                                                            </Link>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Group Body */}
                                                {!collapsed && (
                                                    layoutMode === "grid" ? (
                                                        <div className="p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-3">
                                                            {group.items.map((res) => (
                                                                <div
                                                                    key={`${group.id}:${res.id}`}
                                                                    onClick={() =>
                                                                        setPreviewResource(res)
                                                                    }
                                                                    title={res.label}
                                                                    className={`group relative aspect-square rounded-xl border border-slate-200/80 hover:border-blue-400 hover:shadow-md transition-all overflow-hidden cursor-pointer ${
                                                                        res.isPreviewableImage
                                                                            ? "bg-slate-100/90 flex items-center justify-center p-2"
                                                                            : "bg-gradient-to-br from-slate-50 to-slate-100 flex flex-col items-center justify-center p-3 text-center"
                                                                    }`}>
                                                                    {res.isPreviewableImage ? (
                                                                        <img
                                                                            src={res.url}
                                                                            alt={res.label}
                                                                            loading="lazy"
                                                                            className="max-h-full max-w-full object-contain rounded transition-transform duration-200 group-hover:scale-105"
                                                                            onError={(e) => {
                                                                                (
                                                                                    e.currentTarget as HTMLImageElement
                                                                                ).src =
                                                                                    "/media/placeholder.png";
                                                                            }}
                                                                        />
                                                                    ) : (
                                                                        <>
                                                                            {res.kind ===
                                                                            "widget-script" ? (
                                                                                <Code2 className="w-7 h-7 text-amber-600 mb-1.5 shrink-0" />
                                                                            ) : (
                                                                                <Link2 className="w-7 h-7 text-emerald-600 mb-1.5 shrink-0" />
                                                                            )}
                                                                            <span className="text-[11px] font-semibold text-slate-700 line-clamp-2 leading-tight">
                                                                                {res.label}
                                                                            </span>
                                                                        </>
                                                                    )}

                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            setPreviewResource(res);
                                                                        }}
                                                                        aria-label={`View details for ${res.label}`}
                                                                        title="View details"
                                                                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-white/95 hover:bg-blue-600 text-slate-700 hover:text-white border border-slate-200/90 shadow-sm flex items-center justify-center transition-colors cursor-pointer">
                                                                        <Info className="w-3.5 h-3.5" />
                                                                    </button>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <div className="overflow-x-auto">
                                                            <table className="w-full text-left border-collapse text-xs">
                                                                <thead>
                                                                    <tr className="bg-slate-50/60 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                                        <th className="p-3">Preview</th>
                                                                        <th className="p-3">
                                                                            Resource & Path
                                                                        </th>
                                                                        <th className="p-3">Type</th>
                                                                        <th className="p-3">Used Where</th>
                                                                        <th className="p-3 text-right">
                                                                            Actions
                                                                        </th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody className="divide-y divide-slate-100">
                                                                    {group.items.map((res) => {
                                                                        const badge =
                                                                            KIND_BADGE_MAP[res.kind];
                                                                        return (
                                                                            <tr
                                                                                key={`${group.id}:${res.id}`}
                                                                                className="hover:bg-slate-50/70">
                                                                                <td className="p-3 w-16">
                                                                                    {res.isPreviewableImage ? (
                                                                                        <img
                                                                                            src={
                                                                                                res.url
                                                                                            }
                                                                                            alt={
                                                                                                res.label
                                                                                            }
                                                                                            onClick={() =>
                                                                                                setPreviewResource(
                                                                                                    res,
                                                                                                )
                                                                                            }
                                                                                            className="w-11 h-11 rounded-lg object-contain bg-slate-100 border border-slate-200 p-0.5 cursor-pointer"
                                                                                        />
                                                                                    ) : (
                                                                                        <div
                                                                                            onClick={() =>
                                                                                                setPreviewResource(
                                                                                                    res,
                                                                                                )
                                                                                            }
                                                                                            className="w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center cursor-pointer">
                                                                                            {res.kind ===
                                                                                            "widget-script" ? (
                                                                                                <Code2 className="w-4 h-4 text-amber-600" />
                                                                                            ) : (
                                                                                                <Link2 className="w-4 h-4 text-emerald-600" />
                                                                                            )}
                                                                                        </div>
                                                                                    )}
                                                                                </td>
                                                                                <td className="p-3 max-w-xs">
                                                                                    <div className="font-bold text-blue-950 truncate">
                                                                                        {res.label}
                                                                                    </div>
                                                                                    <div className="font-mono text-[11px] text-slate-500 truncate">
                                                                                        {
                                                                                            res.displayUrl
                                                                                        }
                                                                                    </div>
                                                                                </td>
                                                                                <td className="p-3 whitespace-nowrap">
                                                                                    <span
                                                                                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.className}`}>
                                                                                        {
                                                                                            badge.label
                                                                                        }
                                                                                    </span>
                                                                                </td>
                                                                                <td className="p-3">
                                                                                    {res.usages
                                                                                        .length ===
                                                                                    0 ? (
                                                                                        <span className="text-slate-400 italic">
                                                                                            Unused /
                                                                                            Preset
                                                                                        </span>
                                                                                    ) : (
                                                                                        <div className="space-y-1">
                                                                                            {res.usages.map(
                                                                                                (
                                                                                                    u,
                                                                                                    i,
                                                                                                ) => (
                                                                                                    <div
                                                                                                        key={
                                                                                                            i
                                                                                                        }
                                                                                                        className="flex flex-wrap items-center gap-1.5">
                                                                                                        <span className="font-semibold text-slate-800">
                                                                                                            {
                                                                                                                u.section
                                                                                                            }
                                                                                                            :{" "}
                                                                                                            {
                                                                                                                u.itemTitle
                                                                                                            }
                                                                                                        </span>
                                                                                                        <Link
                                                                                                            to={
                                                                                                                u.adminRoute
                                                                                                            }
                                                                                                            className="text-indigo-600 hover:underline font-medium">
                                                                                                            (Edit)
                                                                                                        </Link>
                                                                                                    </div>
                                                                                                ),
                                                                                            )}
                                                                                        </div>
                                                                                    )}
                                                                                </td>
                                                                                <td className="p-3 text-right whitespace-nowrap">
                                                                                    <div className="inline-flex items-center gap-1">
                                                                                        <Button
                                                                                            variant="ghost"
                                                                                            size="icon"
                                                                                            onClick={() =>
                                                                                                setPreviewResource(
                                                                                                    res,
                                                                                                )
                                                                                            }
                                                                                            title="View details"
                                                                                            className="h-7 w-7 text-slate-500 hover:text-blue-700">
                                                                                            <Info className="w-3.5 h-3.5" />
                                                                                        </Button>
                                                                                        <Button
                                                                                            variant="ghost"
                                                                                            size="sm"
                                                                                            onClick={() =>
                                                                                                copyText(
                                                                                                    res.url,
                                                                                                    res.id,
                                                                                                )
                                                                                            }
                                                                                            className="h-7 text-xs">
                                                                                            {copiedId ===
                                                                                            res.id ? (
                                                                                                <Check className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                                                                                            ) : (
                                                                                                <Copy className="w-3.5 h-3.5 mr-1" />
                                                                                            )}
                                                                                            Copy
                                                                                        </Button>
                                                                                    </div>
                                                                                </td>
                                                                            </tr>
                                                                        );
                                                                    })}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    )
                                                )}
                                            </Card>
                                        );
                                    })}
                                </div>
                            )}
                        </>
                    )}

                    {/* SUBVIEW B: DATA COLLECTIONS EXPLORER */}
                    {browserSubView === "collections" && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            {report.collections.map((col) => (
                                <Card
                                    key={col.key}
                                    className="bg-white rounded-2xl border-slate-200/80 shadow-sm hover:shadow-md transition-all">
                                    <CardContent className="p-5 space-y-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <h3 className="font-bold text-base text-blue-950">
                                                        {col.title}
                                                    </h3>
                                                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                                        {col.recordCount} item
                                                        {col.recordCount === 1 ? "" : "s"}
                                                    </span>
                                                </div>
                                                <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                                                    {col.storageKey} •{" "}
                                                    {formatByteSize(col.estimatedBytes)}
                                                </p>
                                            </div>
                                            <Layers className="w-5 h-5 text-blue-600 shrink-0" />
                                        </div>

                                        <p className="text-xs text-slate-600 leading-relaxed">
                                            {col.description}
                                        </p>

                                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                            <span className="font-bold text-slate-500">
                                                Rendered on:
                                            </span>
                                            {col.publicRoutes.length === 0 ? (
                                                <span className="text-slate-400 italic">
                                                    Currently hidden
                                                </span>
                                            ) : (
                                                col.publicRoutes.map((r, i) => (
                                                    <Link
                                                        key={i}
                                                        to={r.path}
                                                        target="_blank"
                                                        className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-blue-50 text-blue-700 font-semibold inline-flex items-center gap-1">
                                                        {r.label}
                                                        <ExternalLink className="w-2.5 h-2.5" />
                                                    </Link>
                                                ))
                                            )}
                                        </div>

                                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => setInspectCollection(col)}
                                                    className="h-8 text-xs rounded-lg">
                                                    <FileJson className="w-3.5 h-3.5 mr-1.5 text-indigo-600" />
                                                    Browse Raw Data
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() =>
                                                        copyText(
                                                            JSON.stringify(col.data, null, 2),
                                                            `col-${col.key}`,
                                                        )
                                                    }
                                                    className="h-8 text-xs rounded-lg text-slate-600">
                                                    <Copy className="w-3.5 h-3.5 mr-1" />
                                                    Copy JSON
                                                </Button>
                                            </div>

                                            <Link
                                                to={col.adminRoute}
                                                className="text-xs font-bold text-blue-600 hover:text-blue-800">
                                                Open {col.adminLabel} →
                                            </Link>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* ================= TAB 3: BACKUP & RESTORE (ZIP) ================= */}
            {activeTab === "backup" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                    {/* Left: Create & Download Backup ZIP */}
                    <Card className="bg-white rounded-2xl border-slate-200/80 shadow-sm overflow-hidden">
                        <div className="bg-gradient-to-r from-emerald-800 to-teal-900 text-white p-6">
                            <div className="flex items-center gap-3">
                                <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                                    <Download className="w-5 h-5 text-emerald-300" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold">
                                        Export Full Website Backup (.ZIP)
                                    </h2>
                                    <p className="text-emerald-100 text-xs mt-0.5">
                                        Bundles all texts, blogs, events, settings, and image files into one portable ZIP archive.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <CardContent className="p-6 space-y-5">
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                                    <span className="text-slate-500 block">Programs & Services</span>
                                    <span className="font-extrabold text-sm text-blue-950">
                                        {programs.length + services.length} items
                                    </span>
                                </div>
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                                    <span className="text-slate-500 block">Team & Advisory</span>
                                    <span className="font-extrabold text-sm text-blue-950">
                                        {team.length + advisors.length} profiles
                                    </span>
                                </div>
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                                    <span className="text-slate-500 block">Events & Albums</span>
                                    <span className="font-extrabold text-sm text-blue-950">
                                        {events.length + albums.length} entries
                                    </span>
                                </div>
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                                    <span className="text-slate-500 block">Blog Articles</span>
                                    <span className="font-extrabold text-sm text-blue-950">
                                        {blogs.length} posts
                                    </span>
                                </div>
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                                    <span className="text-slate-500 block">Enquiries</span>
                                    <span className="font-extrabold text-sm text-blue-950">
                                        {enquiries.length} messages
                                    </span>
                                </div>
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                                    <span className="text-slate-500 block">Tracked Images</span>
                                    <span className="font-extrabold text-sm text-blue-950">
                                        {
                                            report.resources.filter((r) => r.isPreviewableImage)
                                                .length
                                        }{" "}
                                        files
                                    </span>
                                </div>
                            </div>

                            <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={includeStaticInBackup}
                                    onChange={(e) => setIncludeStaticInBackup(e.target.checked)}
                                    disabled={isBackingUp}
                                    className="w-4 h-4 rounded text-emerald-600 mt-0.5"
                                />
                                <div className="text-xs">
                                    <span className="font-bold text-emerald-950 block">
                                        Include all static /public website images inside ZIP
                                    </span>
                                    <span className="text-emerald-800/90 text-[11px]">
                                        Downloads and packages logos, partner emblems, founder portraits, and gallery vectors alongside uploaded media so the archive is 100% self-contained.
                                    </span>
                                </div>
                            </label>

                            {backupProgress && (
                                <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 space-y-2">
                                    <div className="flex items-center justify-between text-xs font-semibold text-blue-950">
                                        <span>{backupProgress.stage}</span>
                                        <span>
                                            {Math.round(
                                                (backupProgress.current /
                                                    Math.max(1, backupProgress.total)) *
                                                    100,
                                            )}
                                            %
                                        </span>
                                    </div>
                                    <div className="w-full h-2 bg-blue-200/70 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-blue-600 transition-all duration-200"
                                            style={{
                                                width: `${Math.min(
                                                    100,
                                                    Math.round(
                                                        (backupProgress.current /
                                                            Math.max(1, backupProgress.total)) *
                                                            100,
                                                    ),
                                                )}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            )}

                            <Button
                                type="button"
                                onClick={handleDownloadBackup}
                                disabled={isBackingUp}
                                className="w-full bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white rounded-xl py-2.5 font-semibold text-sm shadow-md flex items-center justify-center gap-2">
                                {isBackingUp ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Building ZIP Backup...</span>
                                    </>
                                ) : (
                                    <>
                                        <Archive className="w-4 h-4" />
                                        <span>Download Full Site Backup (.ZIP)</span>
                                    </>
                                )}
                            </Button>
                        </CardContent>
                    </Card>

                    {/* Right: Restore from Backup ZIP */}
                    <Card className="bg-white rounded-2xl border-slate-200/80 shadow-sm overflow-hidden">
                        <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white p-6">
                            <div className="flex items-center gap-3">
                                <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                                    <Upload className="w-5 h-5 text-orange-300" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold">
                                        Restore Website from Backup (.ZIP)
                                    </h2>
                                    <p className="text-blue-200 text-xs mt-0.5">
                                        Upload a previously exported Resonance .zip archive to inspect and restore all content, images, and settings.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <CardContent className="p-6 space-y-5">
                            <div
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    const f = e.dataTransfer.files?.[0];
                                    handleSelectRestoreFile(f);
                                }}
                                className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-2xl p-6 text-center bg-slate-50/70 transition-colors">
                                <Archive className="w-9 h-9 text-blue-500 mx-auto mb-2" />
                                <p className="text-xs sm:text-sm font-bold text-blue-950">
                                    Drop your Resonance backup .zip here
                                </p>
                                <p className="text-[11px] text-slate-500 mt-1 mb-3">
                                    Validates archive integrity and previews contents before restoring anything
                                </p>
                                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer shadow-sm transition-colors">
                                    {isInspectingZip ? (
                                        <>
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            <span>Reading ZIP...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Upload className="w-3.5 h-3.5" />
                                            <span>Select Backup .ZIP File</span>
                                        </>
                                    )}
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept=".zip,application/zip"
                                        onChange={(e) =>
                                            handleSelectRestoreFile(e.target.files?.[0])
                                        }
                                        className="hidden"
                                        disabled={isInspectingZip || isRestoring}
                                    />
                                </label>
                            </div>

                            {/* Inspected Archive Summary & Selective Restore Controls */}
                            {inspectedBackup && (
                                <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-4">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                                                <CheckCircle2 className="w-3 h-3" />
                                                Verified Backup Archive
                                            </span>
                                            <h3 className="font-bold text-sm text-blue-950 mt-1">
                                                {inspectedBackup.fileName} (
                                                {formatByteSize(inspectedBackup.fileSizeBytes)})
                                            </h3>
                                            <p className="text-[11px] text-slate-600">
                                                Created:{" "}
                                                {format(
                                                    new Date(inspectedBackup.manifest.createdAt),
                                                    "MMM d, yyyy h:mm a",
                                                )}{" "}
                                                • Source:{" "}
                                                {inspectedBackup.manifest.sourceEnvironment.toUpperCase()}
                                            </p>
                                        </div>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setInspectedBackup(null)}
                                            disabled={isRestoring}
                                            className="h-7 text-xs text-slate-500">
                                            Clear
                                        </Button>
                                    </div>

                                    <div className="grid grid-cols-3 gap-2 text-[11px]">
                                        <div className="bg-white p-2 rounded-lg border border-blue-100">
                                            <span className="text-slate-500 block">Programs/Services</span>
                                            <span className="font-bold text-blue-950">
                                                {inspectedBackup.manifest.counts.programs +
                                                    inspectedBackup.manifest.counts.services}
                                            </span>
                                        </div>
                                        <div className="bg-white p-2 rounded-lg border border-blue-100">
                                            <span className="text-slate-500 block">Team & Advisors</span>
                                            <span className="font-bold text-blue-950">
                                                {inspectedBackup.manifest.counts.team +
                                                    inspectedBackup.manifest.counts.advisors}
                                            </span>
                                        </div>
                                        <div className="bg-white p-2 rounded-lg border border-blue-100">
                                            <span className="text-slate-500 block">Events & Albums</span>
                                            <span className="font-bold text-blue-950">
                                                {inspectedBackup.manifest.counts.events +
                                                    inspectedBackup.manifest.counts.albums}
                                            </span>
                                        </div>
                                        <div className="bg-white p-2 rounded-lg border border-blue-100">
                                            <span className="text-slate-500 block">Blogs</span>
                                            <span className="font-bold text-blue-950">
                                                {inspectedBackup.manifest.counts.blogs}
                                            </span>
                                        </div>
                                        <div className="bg-white p-2 rounded-lg border border-blue-100">
                                            <span className="text-slate-500 block">Enquiries</span>
                                            <span className="font-bold text-blue-950">
                                                {inspectedBackup.manifest.counts.enquiries}
                                            </span>
                                        </div>
                                        <div className="bg-white p-2 rounded-lg border border-blue-100">
                                            <span className="text-slate-500 block">Packaged Media</span>
                                            <span className="font-bold text-blue-950">
                                                {inspectedBackup.mediaIndex.length} files
                                            </span>
                                        </div>
                                    </div>

                                    {/* Checkboxes */}
                                    <div className="space-y-2 pt-2 border-t border-blue-200/70 text-xs">
                                        <span className="font-bold text-blue-950 block">
                                            Select sections to restore:
                                        </span>
                                        {[
                                            {
                                                checked: restoreContentOpt,
                                                set: setRestoreContentOpt,
                                                label: "Site Content (Programs, Services, Team, Advisory, Gallery, Events, Contact)",
                                            },
                                            {
                                                checked: restoreMediaOpt,
                                                set: setRestoreMediaOpt,
                                                label: "Packaged Images & Uploaded Media Mapping",
                                            },
                                            {
                                                checked: restoreBlogsOpt,
                                                set: setRestoreBlogsOpt,
                                                label: "Blog Articles (Published & Drafts)",
                                            },
                                            {
                                                checked: restoreSettingsOpt,
                                                set: setRestoreSettingsOpt,
                                                label: "Display & Events Portal Settings",
                                            },
                                            {
                                                checked: restoreEnquiriesOpt,
                                                set: setRestoreEnquiriesOpt,
                                                label: "Enquiries & Visitor Analytics",
                                            },
                                        ].map((opt, idx) => (
                                            <label
                                                key={idx}
                                                className="flex items-center gap-2 text-slate-800 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={opt.checked}
                                                    onChange={(e) => opt.set(e.target.checked)}
                                                    disabled={isRestoring}
                                                    className="w-4 h-4 rounded text-blue-600"
                                                />
                                                <span>{opt.label}</span>
                                            </label>
                                        ))}
                                    </div>

                                    {isRestoring && restoreProgress && (
                                        <div className="p-3 rounded-xl bg-white border border-blue-200 flex items-center gap-2 text-xs font-semibold text-blue-900">
                                            <RefreshCw className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
                                            <span>{restoreProgress}</span>
                                        </div>
                                    )}

                                    <Button
                                        type="button"
                                        onClick={handleConfirmRestore}
                                        disabled={
                                            isRestoring ||
                                            (!restoreContentOpt &&
                                                !restoreBlogsOpt &&
                                                !restoreSettingsOpt &&
                                                !restoreEnquiriesOpt)
                                        }
                                        className="w-full bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white rounded-xl py-2.5 font-semibold text-xs sm:text-sm shadow-md">
                                        {isRestoring
                                            ? "Restoring Site Data..."
                                            : "Confirm & Restore Selected Data"}
                                    </Button>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* Resource Details & Preview Dialog */}
            <Dialog
                open={Boolean(previewResource)}
                onOpenChange={(open) => !open && setPreviewResource(null)}>
                <DialogContent className="max-w-2xl bg-white rounded-2xl max-h-[88vh] flex flex-col">
                    <DialogHeader>
                        <div className="flex flex-wrap items-center gap-2 pr-6">
                            {previewResource && (
                                <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                        KIND_BADGE_MAP[previewResource.kind].className
                                    }`}>
                                    {KIND_BADGE_MAP[previewResource.kind].label}
                                </span>
                            )}
                            <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    previewResource?.isInUse
                                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                        : "bg-slate-100 text-slate-600"
                                }`}>
                                {previewResource?.isInUse
                                    ? `Used in ${previewResource.usages.length} place${
                                          previewResource.usages.length > 1 ? "s" : ""
                                      }`
                                    : "Unused / Preset"}
                            </span>
                        </div>
                        <DialogTitle className="text-lg font-bold text-blue-950 pt-1">
                            {previewResource?.label}
                        </DialogTitle>
                        <DialogDescription className="text-xs font-mono break-all">
                            {previewResource?.displayUrl}
                        </DialogDescription>
                    </DialogHeader>
                    {previewResource && (
                        <div className="space-y-4 overflow-y-auto pr-1">
                            {previewResource.isPreviewableImage ? (
                                <div className="bg-slate-100 rounded-xl p-4 flex items-center justify-center max-h-[42vh] overflow-hidden border border-slate-200">
                                    <img
                                        src={previewResource.url}
                                        alt={previewResource.label}
                                        className="max-h-[38vh] max-w-full object-contain rounded"
                                    />
                                </div>
                            ) : (
                                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3">
                                    {previewResource.kind === "widget-script" ? (
                                        <Code2 className="w-6 h-6 text-amber-600 shrink-0" />
                                    ) : (
                                        <Link2 className="w-6 h-6 text-emerald-600 shrink-0" />
                                    )}
                                    <span className="text-xs font-mono text-slate-700 break-all">
                                        {previewResource.url}
                                    </span>
                                </div>
                            )}

                            {/* Metadata Summary */}
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                                    <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                        Category
                                    </span>
                                    <span className="font-semibold text-slate-800">
                                        {previewResource.category}
                                    </span>
                                </div>
                                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                                    <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                        Format / MIME
                                    </span>
                                    <span className="font-mono text-slate-800">
                                        {previewResource.mimeType || "URL / Resource"}
                                    </span>
                                </div>
                                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                                    <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                        Size
                                    </span>
                                    <span className="font-semibold text-slate-800">
                                        {formatByteSize(previewResource.sizeBytes)}
                                    </span>
                                </div>
                            </div>

                            {/* Usage Locations */}
                            <div className="space-y-2">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                                    Where Used on Website
                                </span>
                                {previewResource.usages.length === 0 ? (
                                    <p className="text-xs text-slate-500 italic p-3 rounded-xl bg-slate-50 border border-slate-100">
                                        Not currently referenced on active pages (available in library).
                                    </p>
                                ) : (
                                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                                        {previewResource.usages.map((u, idx) => (
                                            <div
                                                key={idx}
                                                className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs">
                                                <div className="font-bold text-slate-800">
                                                    {u.section}: {u.itemTitle}
                                                </div>
                                                <div className="text-slate-500 text-[11px] mt-0.5">
                                                    {u.fieldLabel}
                                                </div>
                                                <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                                                    <Link
                                                        to={u.publicRoute}
                                                        target="_blank"
                                                        className="text-[11px] font-semibold text-blue-600 hover:underline inline-flex items-center gap-1">
                                                        {u.publicLabel}
                                                        <ExternalLink className="w-3 h-3" />
                                                    </Link>
                                                    <span className="text-slate-300">•</span>
                                                    <Link
                                                        to={u.adminRoute}
                                                        onClick={() => setPreviewResource(null)}
                                                        className="text-[11px] font-semibold text-indigo-600 hover:underline">
                                                        Edit in {u.adminLabel} →
                                                    </Link>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 text-xs">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                        copyText(previewResource.url, previewResource.id)
                                    }>
                                    {copiedId === previewResource.id ? (
                                        <Check className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
                                    ) : (
                                        <Copy className="w-3.5 h-3.5 mr-1.5" />
                                    )}
                                    Copy URL / Path
                                </Button>
                                {previewResource.isPreviewableImage ? (
                                    <a
                                        href={previewResource.url}
                                        download={
                                            previewResource.label
                                                .toLowerCase()
                                                .replace(/[^a-z0-9]+/g, "-") || "image"
                                        }
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                                        <Download className="w-3.5 h-3.5" />
                                        Open / Save
                                    </a>
                                ) : (
                                    <a
                                        href={previewResource.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                                        <ExternalLink className="w-3.5 h-3.5" />
                                        Open Link
                                    </a>
                                )}
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Raw Collection Data Inspector Dialog */}
            <Dialog
                open={Boolean(inspectCollection)}
                onOpenChange={(open) => !open && setInspectCollection(null)}>
                <DialogContent className="max-w-3xl bg-white rounded-2xl max-h-[85vh] flex flex-col">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-blue-950 flex items-center gap-2">
                            <FileJson className="w-5 h-5 text-indigo-600" />
                            {inspectCollection?.title} — Live Data Inspector
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Storage Key: <code>{inspectCollection?.storageKey}</code> •{" "}
                            {inspectCollection?.recordCount} records (
                            {formatByteSize(inspectCollection?.estimatedBytes)})
                        </DialogDescription>
                    </DialogHeader>
                    {inspectCollection && (
                        <div className="flex-1 overflow-hidden flex flex-col gap-3">
                            <pre className="flex-1 overflow-auto p-4 rounded-xl bg-slate-950 text-slate-100 text-[11px] font-mono leading-relaxed">
                                {JSON.stringify(inspectCollection.data, null, 2)}
                            </pre>
                            <div className="flex items-center justify-between">
                                <Link
                                    to={inspectCollection.adminRoute}
                                    onClick={() => setInspectCollection(null)}
                                    className="text-xs font-bold text-blue-600 hover:underline">
                                    Edit in {inspectCollection.adminLabel} →
                                </Link>
                                <Button
                                    size="sm"
                                    onClick={() =>
                                        copyText(
                                            JSON.stringify(inspectCollection.data, null, 2),
                                            `modal-${inspectCollection.key}`,
                                        )
                                    }
                                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs">
                                    <Copy className="w-3.5 h-3.5 mr-1.5" />
                                    Copy JSON
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Legal Page Editor Modal (Privacy Policy / Terms of Use) */}
            <Dialog
                open={editingLegalDoc !== null}
                onOpenChange={(open) => !open && setEditingLegalDoc(null)}>
                <DialogContent className="max-w-5xl bg-white rounded-2xl p-6 max-h-[92vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-bold text-blue-950 flex items-center gap-2">
                            <Scale className="w-5 h-5 text-blue-600" />
                            Edit {editingLegalDoc === "privacy" ? "Privacy Policy" : "Terms of Use"}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500">
                            Changes go live immediately at{" "}
                            <span className="font-mono text-slate-700">
                                {editingLegalDoc === "privacy" ? "/privacy-policy" : "/terms"}
                            </span>
                            . Supports visual formatting, Markdown, HTML, and pasted Word documents.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 mt-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <Label htmlFor="legal-page-title" className="text-xs font-semibold text-slate-700">
                                    Page Heading
                                </Label>
                                <Input
                                    id="legal-page-title"
                                    maxLength={160}
                                    value={legalDraftTitle}
                                    onChange={(e) => setLegalDraftTitle(e.target.value)}
                                    placeholder={editingLegalDoc === "privacy" ? "Privacy Policy" : "Terms of Use"}
                                    className="mt-1 rounded-xl text-sm"
                                />
                            </div>
                            <div>
                                <Label htmlFor="legal-page-updated" className="text-xs font-semibold text-slate-700">
                                    Last Updated Label
                                </Label>
                                <Input
                                    id="legal-page-updated"
                                    maxLength={160}
                                    value={legalDraftUpdated}
                                    onChange={(e) => setLegalDraftUpdated(e.target.value)}
                                    placeholder="e.g. December 2026"
                                    className="mt-1 rounded-xl text-sm"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <Label className="text-xs font-semibold text-slate-700">
                                    Document Content
                                </Label>
                                <button
                                    type="button"
                                    onClick={handleLoadDefaultLegalTemplate}
                                    className="text-[11px] font-semibold text-blue-600 hover:underline">
                                    Load Default Template
                                </button>
                            </div>
                            <RichBlogEditor
                                value={legalDraftHtml}
                                onChange={setLegalDraftHtml}
                                onUploadImage={(file) => processImageFile(file, 1200, 0.9, true)}
                                placeholder="Write or paste your legal document here..."
                            />
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={handleRevertLegalToDefault}
                                className="rounded-xl text-xs text-slate-600 hover:text-red-600 hover:border-red-200">
                                <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                                Revert to Built-in Default
                            </Button>

                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setEditingLegalDoc(null)}
                                    className="rounded-xl text-xs">
                                    Cancel
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={handleSaveLegal}
                                    className="rounded-xl text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4">
                                    <Save className="w-3.5 h-3.5 mr-1.5" />
                                    Save Legal Page
                                </Button>
                            </div>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default AdminSettings;
