/**
 * Website Resource & Data Graph Analyzer
 * Maps every image, uploaded media asset, static public asset, inline base64 image,
 * external URL, registration widget, and structured data collection to the exact
 * public pages and admin screens where it is used.
 */

import type {
    Advisor,
    Album,
    ContactInfo,
    EventsConfig,
    LegalContent,
    PageCopyContent,
    Program,
    ResonanceEvent,
    Service,
    SiteSettings,
    TeamMember,
    VisitorStats,
} from "./siteData";

export interface ResourceBlogItem {
    _id?: string;
    title: string;
    subtitle?: string;
    slug: string;
    content?: string;
    excerpt?: string;
    author?: string;
    image?: string;
    tags?: string[];
    status?: "draft" | "published";
    publishedAt?: string | null;
    createdAt?: string;
}

export interface ResourceEnquiryItem {
    _id?: string;
    name: string;
    email: string;
    phone?: string;
    topic?: string;
    message: string;
    internalNote?: string;
    status?: "new" | "contacted" | "in_progress" | "closed" | "read" | "replied";
    createdAt?: string;
}

export interface UploadedMediaMeta {
    id: string;
    url: string;
    contentType: string;
    sizeBytes?: number;
    createdAt?: string;
}

export type ResourceKind =
    | "uploaded-image"
    | "inline-image"
    | "static-image"
    | "external-image"
    | "external-link"
    | "widget-script";

export interface ResourceUsageLocation {
    section: string;
    itemTitle: string;
    fieldLabel: string;
    publicRoute: string;
    publicLabel: string;
    adminRoute: string;
    adminLabel: string;
}

export interface TrackedResource {
    id: string;
    url: string;
    displayUrl: string;
    label: string;
    kind: ResourceKind;
    category: string;
    mimeType?: string;
    sizeBytes?: number;
    createdAt?: string;
    mediaId?: string;
    isPreviewableImage: boolean;
    usages: ResourceUsageLocation[];
    isInUse: boolean;
}

export interface DataCollectionSummary {
    key: string;
    title: string;
    storageKey: string;
    description: string;
    recordCount: number;
    estimatedBytes: number;
    publicRoutes: { label: string; path: string }[];
    adminRoute: string;
    adminLabel: string;
    data: unknown;
}

export interface WebsiteResourceReport {
    resources: TrackedResource[];
    collections: DataCollectionSummary[];
    totals: {
        totalResources: number;
        inUseCount: number;
        unusedCount: number;
        uploadedMediaCount: number;
        uploadedMediaBytes: number;
        orphanedUploadCount: number;
        inlineImageCount: number;
        inlineImageBytes: number;
        staticAssetCount: number;
        externalImageCount: number;
        linksAndWidgetsCount: number;
        totalJsonBytes: number;
    };
}

interface StaticAssetDefinition {
    path: string;
    label: string;
    category: string;
    hardcodedUsages: ResourceUsageLocation[];
}

const buildStaticAssetsCatalog = (): StaticAssetDefinition[] => {
    const list: StaticAssetDefinition[] = [
        // Brand & Logos
        {
            path: "/media/resonanceLogoNav.png",
            label: "Navigation Header Brand Logo",
            category: "Brand & Logos",
            hardcodedUsages: [
                {
                    section: "Global Layout",
                    itemTitle: "Top Navigation Bar & Mobile Drawer",
                    fieldLabel: "Navbar Brand Image + Global Avatar Fallback",
                    publicRoute: "/",
                    publicLabel: "All Public Pages (Navbar)",
                    adminRoute: "/admin",
                    adminLabel: "Built-in Layout",
                },
            ],
        },
        {
            path: "/images/page1/resonancelogo.svg",
            label: "Homepage Hero Emblem Logo (SVG)",
            category: "Brand & Logos",
            hardcodedUsages: [
                {
                    section: "Homepage Hero",
                    itemTitle: "Hero Brand Emblem",
                    fieldLabel: "Hero Section Top Logo",
                    publicRoute: "/",
                    publicLabel: "Home (/)",
                    adminRoute: "/admin",
                    adminLabel: "Homepage Template",
                },
            ],
        },
        {
            path: "/media/resonanceLogo.png",
            label: "Resonance Full Logo Component",
            category: "Brand & Logos",
            hardcodedUsages: [],
        },
        {
            path: "/images/page1/logo.png",
            label: "Primary Brand Logo (PNG)",
            category: "Brand & Logos",
            hardcodedUsages: [],
        },
        {
            path: "/images/page1/logowh.svg",
            label: "White Brand Logo Variant (SVG)",
            category: "Brand & Logos",
            hardcodedUsages: [],
        },
        {
            path: "/media/logos.svg",
            label: "Brand Mark Variant S (SVG)",
            category: "Brand & Logos",
            hardcodedUsages: [],
        },
        {
            path: "/media/logot.svg",
            label: "Brand Mark Variant T (SVG)",
            category: "Brand & Logos",
            hardcodedUsages: [],
        },
        {
            path: "/media/placeholder.png",
            label: "Global Image Fallback Placeholder",
            category: "Brand & Logos",
            hardcodedUsages: [
                {
                    section: "Global Fallback",
                    itemTitle: "Broken/Missing Image Fallback",
                    fieldLabel: "Gallery, Events, About & Event Carousel Fallback",
                    publicRoute: "/events",
                    publicLabel: "Events, Gallery & About",
                    adminRoute: "/admin/events",
                    adminLabel: "Events & Gallery",
                },
            ],
        },

        // Homepage & About Section Illustrations
        {
            path: "/media/workforce1.png",
            label: "Skilled Workforce Hero Illustration",
            category: "Page Illustrations",
            hardcodedUsages: [
                {
                    section: "Homepage",
                    itemTitle: "Hero / Workforce Section",
                    fieldLabel: "Primary Section Illustration",
                    publicRoute: "/",
                    publicLabel: "Home (/)",
                    adminRoute: "/admin",
                    adminLabel: "Homepage Template",
                },
            ],
        },
        {
            path: "/media/audience.png",
            label: "Who We Serve / Audience Illustration",
            category: "Page Illustrations",
            hardcodedUsages: [
                {
                    section: "Homepage",
                    itemTitle: "Target Audience Section",
                    fieldLabel: "Section Illustration",
                    publicRoute: "/",
                    publicLabel: "Home (/)",
                    adminRoute: "/admin",
                    adminLabel: "Homepage Template",
                },
            ],
        },
        {
            path: "/media/vision.png",
            label: "Vision Statement Illustration",
            category: "Page Illustrations",
            hardcodedUsages: [
                {
                    section: "Homepage",
                    itemTitle: "Our Vision Section",
                    fieldLabel: "Section Illustration",
                    publicRoute: "/",
                    publicLabel: "Home (/)",
                    adminRoute: "/admin",
                    adminLabel: "Homepage Template",
                },
            ],
        },
        {
            path: "/media/bonding.png",
            label: "Ecosystem & Bonding Illustration",
            category: "Page Illustrations",
            hardcodedUsages: [
                {
                    section: "Homepage",
                    itemTitle: "Mission / Bonding Section",
                    fieldLabel: "Section Illustration",
                    publicRoute: "/",
                    publicLabel: "Home (/)",
                    adminRoute: "/admin",
                    adminLabel: "Homepage Template",
                },
            ],
        },
        {
            path: "/media/focusArea.png",
            label: "Focus Areas & Mission/Vision Illustration",
            category: "Page Illustrations",
            hardcodedUsages: [
                {
                    section: "Homepage",
                    itemTitle: "Focus Areas Section",
                    fieldLabel: "Section Illustration",
                    publicRoute: "/",
                    publicLabel: "Home (/)",
                    adminRoute: "/admin",
                    adminLabel: "Homepage Template",
                },
                {
                    section: "About Us Page",
                    itemTitle: "Our Mission & Vision",
                    fieldLabel: "Right Column Feature Image",
                    publicRoute: "/about",
                    publicLabel: "About Us (/about)",
                    adminRoute: "/admin",
                    adminLabel: "About Template",
                },
            ],
        },
        {
            path: "/images/founder/found23.png",
            label: "Founder & MD Portrait (Vivek Somnath Sinare)",
            category: "Founder Assets",
            hardcodedUsages: [
                {
                    section: "Homepage",
                    itemTitle: "Founder & MD Section",
                    fieldLabel: "Portrait Photo",
                    publicRoute: "/",
                    publicLabel: "Home (/)",
                    adminRoute: "/admin",
                    adminLabel: "Homepage Template",
                },
            ],
        },
        {
            path: "/images/founder/found11.png",
            label: "Founder Alternate Portrait (PNG)",
            category: "Founder Assets",
            hardcodedUsages: [],
        },
        {
            path: "/images/founder/founder.svg",
            label: "Founder Graphic Vector (SVG)",
            category: "Founder Assets",
            hardcodedUsages: [],
        },
        {
            path: "/images/page14/1.svg",
            label: "Page 14 Decorative Graphic 1",
            category: "Other Static Assets",
            hardcodedUsages: [],
        },
        {
            path: "/images/page14/2.svg",
            label: "Page 14 Decorative Graphic 2",
            category: "Other Static Assets",
            hardcodedUsages: [],
        },
    ];

    // 21 Industry Partner Logos
    for (let i = 1; i <= 21; i++) {
        list.push({
            path: `/images/clients/${i}.svg`,
            label: `Industry Partner Logo #${i}`,
            category: "Industry Partner Logos",
            hardcodedUsages: [
                {
                    section: "Homepage Partners",
                    itemTitle: `Industry Partners Grid (Slot #${i})`,
                    fieldLabel: "Partner Logo",
                    publicRoute: "/",
                    publicLabel: "Home (/)",
                    adminRoute: "/admin",
                    adminLabel: "Homepage Partners Grid",
                },
            ],
        });
    }

    // 12 Government Partner Logos
    for (let i = 1; i <= 12; i++) {
        list.push({
            path: `/images/govlogo/${i}.svg`,
            label: `Government Partner Logo #${i}`,
            category: "Government Partner Logos",
            hardcodedUsages: [
                {
                    section: "Homepage Partners",
                    itemTitle: `Government Partners Grid (Slot #${i})`,
                    fieldLabel: "Government Partner Logo",
                    publicRoute: "/",
                    publicLabel: "Home (/)",
                    adminRoute: "/admin",
                    adminLabel: "Homepage Partners Grid",
                },
            ],
        });
    }

    // 8 Advisor Preset Avatars
    for (let i = 1; i <= 8; i++) {
        list.push({
            path: `/images/advisers/${i}.svg`,
            label: `Advisor Preset Portrait #${i}`,
            category: "Advisor Presets",
            hardcodedUsages: [],
        });
    }

    // 8 Gallery Preset Illustrations
    for (let i = 1; i <= 8; i++) {
        list.push({
            path: `/gallery/${i}.svg`,
            label: `Gallery Preset Illustration #${i}`,
            category: "Gallery Presets",
            hardcodedUsages: [],
        });
    }

    // 6 Team Preset Photos
    const teamPresets = [
        { name: "Arundhati Katdare", file: "Arundhati.JPG" },
        { name: "Imran Bagwan", file: "Imran.JPG" },
        { name: "Kirti Katti", file: "Kirti.JPG" },
        { name: "Vishakha Patil", file: "Vishakha.JPG" },
        { name: "Akshay", file: "Akshay.JPG" },
        { name: "Shyam Dhobale", file: "Shyam Dhobale.jpeg" },
    ];
    for (const preset of teamPresets) {
        list.push({
            path: `/team/${preset.file}`,
            label: `Team Preset Photo (${preset.name})`,
            category: "Team Presets",
            hardcodedUsages: [],
        });
    }

    return list;
};

export const STATIC_SITE_ASSETS = buildStaticAssetsCatalog();

export function normalizeResourceUrl(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    if (
        trimmed.startsWith("data:") ||
        trimmed.startsWith("http://") ||
        trimmed.startsWith("https://") ||
        trimmed.startsWith("mailto:") ||
        trimmed.startsWith("tel:")
    ) {
        return trimmed;
    }
    let normalized = trimmed.replace(/\\/g, "/");
    if (normalized.startsWith("./")) {
        normalized = normalized.slice(1);
    }
    if (!normalized.startsWith("/")) {
        normalized = `/${normalized}`;
    }
    return normalized;
}

export function estimateDataUrlBytes(dataUrl: string): number {
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx < 0) return dataUrl.length;
    const header = dataUrl.slice(0, commaIdx);
    const body = dataUrl.slice(commaIdx + 1);
    if (header.includes(";base64")) {
        const padding = body.endsWith("==") ? 2 : body.endsWith("=") ? 1 : 0;
        return Math.max(0, Math.floor((body.length * 3) / 4) - padding);
    }
    return body.length;
}

export function extractDataUrlMime(dataUrl: string): string {
    const match = dataUrl.match(/^data:([^;,]+)/i);
    return match ? match[1].toLowerCase() : "application/octet-stream";
}

export function mimeToExtension(mime?: string, fallbackUrl?: string): string {
    const clean = (mime || "").toLowerCase().split(";")[0].trim();
    switch (clean) {
        case "image/jpeg":
        case "image/jpg":
            return "jpg";
        case "image/png":
            return "png";
        case "image/webp":
            return "webp";
        case "image/gif":
            return "gif";
        case "image/svg+xml":
            return "svg";
    }
    if (fallbackUrl && !fallbackUrl.startsWith("data:")) {
        const cleanPath = fallbackUrl.split("?")[0].split("#")[0];
        const extMatch = cleanPath.match(/\.([a-z0-9]{2,5})$/i);
        if (extMatch) return extMatch[1].toLowerCase();
    }
    return "jpg";
}

function inferImageKind(url: string): { kind: ResourceKind; mediaId?: string } {
    if (url.startsWith("data:")) {
        return { kind: "inline-image" };
    }
    const mediaMatch = url.match(/^\/api\/media\/([a-zA-Z0-9_-]+)/);
    if (mediaMatch) {
        return { kind: "uploaded-image", mediaId: mediaMatch[1] };
    }
    if (url.startsWith("http://") || url.startsWith("https://")) {
        return { kind: "external-image" };
    }
    return { kind: "static-image" };
}

function extractRichContentReferences(content: string): {
    images: string[];
    links: string[];
} {
    const images: string[] = [];
    const links: string[] = [];
    if (!content) return { images, links };

    // HTML <img src="...">
    const imgRegex = /<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi;
    let m: RegExpExecArray | null;
    while ((m = imgRegex.exec(content)) !== null) {
        const src = (m[1] || m[2] || m[3] || "").trim();
        if (src) images.push(src);
    }

    // Markdown ![alt](url "optional title")
    const mdImgRegex = /!\[[^\]]*\]\(\s*([^\s)]+)(?:\s+["'][^"']*["'])?\s*\)/g;
    while ((m = mdImgRegex.exec(content)) !== null) {
        const src = (m[1] || "").trim();
        if (src) images.push(src);
    }

    // HTML <a href="...">
    const linkRegex = /<a\b[^>]*?\bhref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi;
    while ((m = linkRegex.exec(content)) !== null) {
        const href = (m[1] || m[2] || m[3] || "").trim();
        if (href && href !== "#") links.push(href);
    }

    // Markdown [label](url) (not preceded by !)
    const mdLinkRegex = /(?<!!)\[[^\]]+\]\(\s*(https?:\/\/[^\s)]+)\s*\)/g;
    while ((m = mdLinkRegex.exec(content)) !== null) {
        const href = (m[1] || "").trim();
        if (href) links.push(href);
    }

    return { images, links };
}

function extractSnippetResources(snippet: string): {
    scripts: string[];
    links: string[];
} {
    const scripts: string[] = [];
    const links: string[] = [];
    if (!snippet) return { scripts, links };

    const scriptRegex = /<script\b[^>]*?\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi;
    let m: RegExpExecArray | null;
    while ((m = scriptRegex.exec(snippet)) !== null) {
        const src = (m[1] || m[2] || m[3] || "").trim();
        if (src) scripts.push(src);
    }

    const linkRegex = /<a\b[^>]*?\bhref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi;
    while ((m = linkRegex.exec(snippet)) !== null) {
        const href = (m[1] || m[2] || m[3] || "").trim();
        if (href && href !== "#") links.push(href);
    }

    return { scripts, links };
}

export function formatByteSize(bytes?: number): string {
    if (bytes === undefined || bytes === null || Number.isNaN(bytes)) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface AnalyzeResourcesInput {
    advisors: Advisor[];
    team: TeamMember[];
    contact: ContactInfo;
    programs: Program[];
    services: Service[];
    albums: Album[];
    settings: SiteSettings;
    legal?: LegalContent;
    pageCopy?: PageCopyContent;
    eventsConfig: EventsConfig;
    events: ResonanceEvent[];
    blogs: ResourceBlogItem[];
    enquiries: ResourceEnquiryItem[];
    analytics: VisitorStats;
    uploadedMedia?: UploadedMediaMeta[];
}

export function analyzeWebsiteResources(
    input: AnalyzeResourcesInput,
): WebsiteResourceReport {
    const map = new Map<string, TrackedResource>();
    let inlineCounter = 0;

    const getOrCreateResource = (
        rawUrl: string,
        opts: {
            kind?: ResourceKind;
            label?: string;
            category?: string;
            mimeType?: string;
            sizeBytes?: number;
            createdAt?: string;
            mediaId?: string;
        } = {},
    ): TrackedResource | null => {
        const normalized = normalizeResourceUrl(rawUrl);
        if (!normalized) return null;

        const existing = map.get(normalized);
        if (existing) {
            if (opts.mimeType && !existing.mimeType) existing.mimeType = opts.mimeType;
            if (opts.sizeBytes !== undefined && existing.sizeBytes === undefined) {
                existing.sizeBytes = opts.sizeBytes;
            }
            if (opts.createdAt && !existing.createdAt) existing.createdAt = opts.createdAt;
            if (opts.mediaId && !existing.mediaId) existing.mediaId = opts.mediaId;
            return existing;
        }

        const inferred = inferImageKind(normalized);
        const kind = opts.kind ?? inferred.kind;
        const mediaId = opts.mediaId ?? inferred.mediaId;
        const isImage =
            kind === "uploaded-image" ||
            kind === "inline-image" ||
            kind === "static-image" ||
            kind === "external-image";

        let displayUrl = normalized;
        let mimeType = opts.mimeType;
        let sizeBytes = opts.sizeBytes;
        let defaultLabel = opts.label || normalized;

        if (kind === "inline-image") {
            inlineCounter += 1;
            mimeType = mimeType || extractDataUrlMime(normalized);
            sizeBytes = sizeBytes ?? estimateDataUrlBytes(normalized);
            displayUrl = `data:${mimeType};base64,... (${formatByteSize(sizeBytes)})`;
            defaultLabel = opts.label || `Embedded Image #${inlineCounter}`;
        } else if (kind === "uploaded-image") {
            defaultLabel = opts.label || `Uploaded Media (${mediaId?.slice(-8) || "DB"})`;
        } else if (kind === "static-image") {
            const filename = normalized.split("/").pop() || normalized;
            defaultLabel = opts.label || filename;
            const ext = mimeToExtension(undefined, normalized);
            if (!mimeType) {
                mimeType =
                    ext === "svg"
                        ? "image/svg+xml"
                        : ext === "png"
                          ? "image/png"
                          : ext === "webp"
                            ? "image/webp"
                            : "image/jpeg";
            }
        } else if (kind === "external-image") {
            try {
                const u = new URL(normalized);
                defaultLabel = opts.label || `${u.hostname}${u.pathname.slice(0, 32)}`;
            } catch {
                defaultLabel = opts.label || normalized;
            }
        }

        const category =
            opts.category ||
            (kind === "uploaded-image"
                ? "Uploaded Database Media"
                : kind === "inline-image"
                  ? "Inline Base64 Media"
                  : kind === "external-image"
                    ? "External Hosted Images"
                    : kind === "widget-script"
                      ? "Embedded Scripts & Widgets"
                      : kind === "external-link"
                        ? "External Links & Portals"
                        : "Static Public Assets");

        const created: TrackedResource = {
            id: kind === "inline-image" ? `inline-${inlineCounter}` : normalized,
            url: normalized,
            displayUrl,
            label: defaultLabel,
            kind,
            category,
            mimeType,
            sizeBytes,
            createdAt: opts.createdAt,
            mediaId,
            isPreviewableImage: isImage,
            usages: [],
            isInUse: false,
        };

        map.set(normalized, created);
        return created;
    };

    const addUsage = (res: TrackedResource | null, usage: ResourceUsageLocation) => {
        if (!res) return;
        const dup = res.usages.some(
            (u) =>
                u.section === usage.section &&
                u.itemTitle === usage.itemTitle &&
                u.fieldLabel === usage.fieldLabel,
        );
        if (!dup) {
            res.usages.push(usage);
            res.isInUse = true;
        }
    };

    // 1. Seed all static public assets
    for (const asset of STATIC_SITE_ASSETS) {
        const res = getOrCreateResource(asset.path, {
            kind: "static-image",
            label: asset.label,
            category: asset.category,
        });
        for (const u of asset.hardcodedUsages) {
            addUsage(res, u);
        }
    }

    // Seed built-in hardcoded external images on public templates
    const whyChooseUnsplash = getOrCreateResource(
        "https://images.unsplash.com/photo-1734519654307-ceb306e4073a?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
        {
            kind: "external-image",
            label: "Homepage 'Why Choose Resonance' Photo",
            category: "External Hosted Images",
        },
    );
    addUsage(whyChooseUnsplash, {
        section: "Homepage",
        itemTitle: "Why Choose Resonance Section",
        fieldLabel: "Feature Photo (Unsplash)",
        publicRoute: "/",
        publicLabel: "Home (/)",
        adminRoute: "/admin",
        adminLabel: "Homepage Template",
    });

    const blogFallbackUnsplash = getOrCreateResource(
        "https://images.unsplash.com/photo-1499750310107-5fef28a66643?q=80&w=1170&auto=format&fit=crop",
        {
            kind: "external-image",
            label: "Blog Default Cover Fallback Photo",
            category: "External Hosted Images",
        },
    );
    addUsage(blogFallbackUnsplash, {
        section: "Blog Listing",
        itemTitle: "Default Cover Fallback",
        fieldLabel: "Fallback when article has no cover image",
        publicRoute: "/blog",
        publicLabel: "Blog (/blog)",
        adminRoute: "/admin/blogs",
        adminLabel: "Manage Blogs",
    });

    // 2. Seed all uploaded database media (so orphaned DB uploads are surfaced!)
    if (Array.isArray(input.uploadedMedia)) {
        for (const media of input.uploadedMedia) {
            getOrCreateResource(media.url || `/api/media/${media.id}`, {
                kind: "uploaded-image",
                mediaId: media.id,
                mimeType: media.contentType,
                sizeBytes: media.sizeBytes,
                createdAt: media.createdAt,
                category: "Uploaded Database Media",
            });
        }
    }

    // 3. Scan Team Members
    const teamPublicLabel =
        input.settings.showTeamOnHome && input.settings.showTeamOnAbout
            ? "Home (/) & About (/about)"
            : input.settings.showTeamOnHome
              ? "Home (/)"
              : input.settings.showTeamOnAbout
                ? "About Us (/about)"
                : "Hidden on Public Pages";
    const teamPublicRoute = input.settings.showTeamOnAbout ? "/about" : "/";

    for (const member of input.team) {
        if (member.img) {
            const res = getOrCreateResource(member.img, {
                label: `${member.name} (Team Photo)`,
            });
            addUsage(res, {
                section: "Team Members",
                itemTitle: `${member.name}${member.isFormer ? " (Former)" : ""}`,
                fieldLabel: "Member Avatar Photo",
                publicRoute: teamPublicRoute,
                publicLabel: teamPublicLabel,
                adminRoute: "/admin/team?tab=team",
                adminLabel: "Team & Advisory -> Team",
            });
        }
    }

    // 4. Scan Advisory Board
    for (const advisor of input.advisors) {
        if (advisor.img) {
            const res = getOrCreateResource(advisor.img, {
                label: `${advisor.name} (Advisor Photo)`,
            });
            addUsage(res, {
                section: "Advisory Board",
                itemTitle: advisor.name,
                fieldLabel: "Advisor Portrait",
                publicRoute: "/",
                publicLabel: "Home (/) — Meet Our Best Advisory",
                adminRoute: "/admin/team?tab=advisory",
                adminLabel: "Team & Advisory -> Advisory",
            });
        }
    }

    // 5. Scan Gallery Albums
    for (const album of input.albums) {
        if (album.coverImage) {
            const res = getOrCreateResource(album.coverImage, {
                label: `${album.title} (Album Cover)`,
            });
            addUsage(res, {
                section: "Gallery Albums",
                itemTitle: album.title,
                fieldLabel: "Album Cover Image",
                publicRoute: "/gallery",
                publicLabel: "Gallery (/gallery)",
                adminRoute: "/admin/gallery",
                adminLabel: "Gallery Albums",
            });
        }
        if (Array.isArray(album.images)) {
            album.images.forEach((imgUrl, idx) => {
                if (!imgUrl) return;
                const res = getOrCreateResource(imgUrl, {
                    label: `${album.title} — Photo #${idx + 1}`,
                });
                addUsage(res, {
                    section: "Gallery Albums",
                    itemTitle: album.title,
                    fieldLabel: `Album Photo #${idx + 1}`,
                    publicRoute: "/gallery",
                    publicLabel: "Gallery (/gallery)",
                    adminRoute: "/admin/gallery",
                    adminLabel: "Gallery Albums",
                });
            });
        }
    }

    // 6. Scan Events Portal Config & ERP Portal Link
    if (input.settings?.erpUrl?.trim()) {
        const res = getOrCreateResource(input.settings.erpUrl, {
            kind: "external-link",
            label: "ERP Portal Button Link",
            category: "External Links & Portals",
        });
        addUsage(res, {
            section: "Navigation Bar",
            itemTitle: "ERP Portal Button (Desktop & Mobile)",
            fieldLabel: "Configured ERP Link (Opens in New Tab)",
            publicRoute: "/",
            publicLabel: "All Public Pages (Navbar)",
            adminRoute: "/admin/settings?tab=security",
            adminLabel: "Settings -> ERP Link",
        });
    }

    if (input.settings?.announcementUrl?.trim() && !input.settings.announcementUrl.trim().startsWith("#")) {
        const res = getOrCreateResource(input.settings.announcementUrl, {
            kind: "external-link",
            label: "Announcement Strip Link",
            category: "External Links & Portals",
        });
        addUsage(res, {
            section: "Site Settings",
            itemTitle: "Top Announcement Strip",
            fieldLabel: "Announcement Strip CTA Link",
            publicRoute: "/",
            publicLabel: "All Public Pages (Top Strip)",
            adminRoute: "/admin/settings?tab=security",
            adminLabel: "Settings -> Announcement Strip",
        });
    }

    if (input.settings?.defaultOgImage?.trim()) {
        const res = getOrCreateResource(input.settings.defaultOgImage, {
            label: "Default Social Share (OG) Image",
            category: "Brand & Logos",
        });
        addUsage(res, {
            section: "SEO & Social Sharing",
            itemTitle: "Default OpenGraph / Twitter Card Image",
            fieldLabel: "Site-Wide Share Image (1200x630)",
            publicRoute: "/",
            publicLabel: "All Public Pages (Meta OG)",
            adminRoute: "/admin/settings?tab=security",
            adminLabel: "Settings -> Social Share Image",
        });
    }

    if (input.pageCopy) {
        const pc = input.pageCopy;
        const pageImages: {
            url?: string;
            label: string;
            section: string;
            publicRoute: string;
            publicLabel: string;
        }[] = [
            { url: pc.homeHeroLogo, label: "Homepage Hero Emblem Logo (Custom)", section: "Homepage Hero", publicRoute: "/", publicLabel: "Home (/)" },
            { url: pc.homeEmpowerImage, label: "Empowerment Workforce Illustration (Custom)", section: "Homepage Content", publicRoute: "/", publicLabel: "Home (/)" },
            { url: pc.homeWelcomeImage, label: "Welcome Section Side Image (Custom)", section: "Homepage Content", publicRoute: "/", publicLabel: "Home (/)" },
            { url: pc.homeVisionImage, label: "Homepage Vision Illustration (Custom)", section: "Homepage Content", publicRoute: "/", publicLabel: "Home (/)" },
            { url: pc.homeMissionImage, label: "Homepage Mission Illustration (Custom)", section: "Homepage Content", publicRoute: "/", publicLabel: "Home (/)" },
            { url: pc.homeFocusImage, label: "Homepage Focus Areas Illustration (Custom)", section: "Homepage Content", publicRoute: "/", publicLabel: "Home (/)" },
            { url: pc.homeWhyChooseImage, label: "Why Choose Resonance Photo (Custom)", section: "Homepage Content", publicRoute: "/", publicLabel: "Home (/)" },
            { url: pc.homeFounderImage, label: "Founder & MD Portrait (Custom)", section: "Homepage Content", publicRoute: "/", publicLabel: "Home (/)" },
            { url: pc.aboutVisionImage, label: "About Us Mission/Vision Image (Custom)", section: "About Us Page", publicRoute: "/about", publicLabel: "About (/about)" },
        ];
        for (const img of pageImages) {
            if (!img.url?.trim()) continue;
            const res = getOrCreateResource(img.url.trim(), { label: img.label, category: img.section });
            addUsage(res, {
                section: img.section,
                itemTitle: img.label,
                fieldLabel: "Page Copy Custom Image",
                publicRoute: img.publicRoute,
                publicLabel: img.publicLabel,
                adminRoute: "/admin/page-copy",
                adminLabel: "Page Copy",
            });
        }
        const scanPartners = (list: typeof pc.industryPartners, groupTitle: string) => {
            if (!Array.isArray(list)) return;
            list.forEach((p, idx) => {
                if (p?.logo?.trim()) {
                    const res = getOrCreateResource(p.logo.trim(), {
                        label: `${groupTitle} — ${p.name || `#${idx + 1}`}`,
                        category: "Homepage Partner Logos",
                    });
                    addUsage(res, {
                        section: "Homepage Partner Logos",
                        itemTitle: p.name || `${groupTitle} #${idx + 1}`,
                        fieldLabel: p.hidden ? "Partner Logo (Hidden)" : "Partner Logo",
                        publicRoute: "/",
                        publicLabel: "Home (/)",
                        adminRoute: "/admin/page-copy",
                        adminLabel: "Page Copy -> Partners",
                    });
                }
            });
        };
        scanPartners(pc.industryPartners, "Industry Partner");
        scanPartners(pc.governmentPartners, "Government Partner");
    }

    if (input.eventsConfig?.portalUrl) {
        const res = getOrCreateResource(input.eventsConfig.portalUrl, {
            kind: "external-link",
            label: "Events Portal Primary URL",
            category: "External Links & Portals",
        });
        addUsage(res, {
            section: "Events Portal Config",
            itemTitle: input.eventsConfig.openDirectUrl
                ? "Direct External Portal Redirect (Active)"
                : "Secondary Portal Button Link",
            fieldLabel: "Navbar, Footer & Events Page CTA",
            publicRoute: "/events",
            publicLabel: "Navbar, Footer & /events",
            adminRoute: "/admin/events",
            adminLabel: "Events & Portal",
        });
    }

    for (const ev of input.events) {
        const eventSlugOrId = ev.slug || ev.id;
        const eventPublicRoute = `/events/${eventSlugOrId}`;
        const eventPublicLabel = ev.isHidden
            ? `Event Detail (${eventPublicRoute} — Hidden Draft)`
            : `Event Detail (${eventPublicRoute})`;
        const eventAdminRoute = `/admin/events/edit/${ev.id}`;

        if (ev.bannerImage) {
            const res = getOrCreateResource(ev.bannerImage, {
                label: `${ev.title} (Event Banner)`,
            });
            addUsage(res, {
                section: "Events",
                itemTitle: ev.title,
                fieldLabel: "Primary Event Banner",
                publicRoute: eventPublicRoute,
                publicLabel: eventPublicLabel,
                adminRoute: eventAdminRoute,
                adminLabel: "Event Editor",
            });
        }

        if (Array.isArray(ev.carouselSlides)) {
            ev.carouselSlides.forEach((slide, idx) => {
                if (slide.image) {
                    const res = getOrCreateResource(slide.image, {
                        label: `${ev.title} — Slide #${idx + 1} (${slide.title || "Speaker"})`,
                    });
                    addUsage(res, {
                        section: "Event Showcase Carousel",
                        itemTitle: ev.title,
                        fieldLabel: `Carousel Slide #${idx + 1}${slide.title ? `: ${slide.title}` : ""}`,
                        publicRoute: eventPublicRoute,
                        publicLabel: eventPublicLabel,
                        adminRoute: eventAdminRoute,
                        adminLabel: "Event Editor -> Carousel",
                    });
                }
                if (slide.description) {
                    const refs = extractRichContentReferences(slide.description);
                    refs.images.forEach((src) => {
                        const r = getOrCreateResource(src);
                        addUsage(r, {
                            section: "Event Showcase Carousel",
                            itemTitle: ev.title,
                            fieldLabel: `Slide #${idx + 1} Rich Description Image`,
                            publicRoute: eventPublicRoute,
                            publicLabel: eventPublicLabel,
                            adminRoute: eventAdminRoute,
                            adminLabel: "Event Editor -> Carousel",
                        });
                    });
                    refs.links.forEach((href) => {
                        const r = getOrCreateResource(href, {
                            kind: "external-link",
                            category: "External Links & Portals",
                        });
                        addUsage(r, {
                            section: "Event Showcase Carousel",
                            itemTitle: ev.title,
                            fieldLabel: `Slide #${idx + 1} Description Link`,
                            publicRoute: eventPublicRoute,
                            publicLabel: eventPublicLabel,
                            adminRoute: eventAdminRoute,
                            adminLabel: "Event Editor -> Carousel",
                        });
                    });
                }
            });
        }

        // Event Partner Sections (prefer structured partnerSections, fallback to legacy partners)
        const hasSections = Array.isArray(ev.partnerSections) && ev.partnerSections.length > 0;
        if (hasSections) {
            for (const sec of ev.partnerSections!) {
                for (const p of sec.partners || []) {
                    if (p.logo) {
                        const res = getOrCreateResource(p.logo, {
                            label: `${p.name || "Event Partner"} Logo`,
                        });
                        addUsage(res, {
                            section: "Event Partners",
                            itemTitle: `${ev.title} -> ${sec.title}`,
                            fieldLabel: `Partner Logo (${p.name || "Unnamed"})`,
                            publicRoute: eventPublicRoute,
                            publicLabel: eventPublicLabel,
                            adminRoute: eventAdminRoute,
                            adminLabel: "Event Editor -> Partners",
                        });
                    }
                    if (p.websiteUrl) {
                        const res = getOrCreateResource(p.websiteUrl, {
                            kind: "external-link",
                            label: `${p.name || "Partner"} Website`,
                            category: "External Links & Portals",
                        });
                        addUsage(res, {
                            section: "Event Partners",
                            itemTitle: `${ev.title} -> ${sec.title}`,
                            fieldLabel: `Partner Link (${p.name || "Unnamed"})`,
                            publicRoute: eventPublicRoute,
                            publicLabel: eventPublicLabel,
                            adminRoute: eventAdminRoute,
                            adminLabel: "Event Editor -> Partners",
                        });
                    }
                }
            }
        } else if (Array.isArray(ev.partners)) {
            for (const p of ev.partners) {
                if (p.logo) {
                    const res = getOrCreateResource(p.logo, {
                        label: `${p.name || "Event Partner"} Logo`,
                    });
                    addUsage(res, {
                        section: "Event Partners",
                        itemTitle: ev.title,
                        fieldLabel: `Partner Logo (${p.name || "Unnamed"})`,
                        publicRoute: eventPublicRoute,
                        publicLabel: eventPublicLabel,
                        adminRoute: eventAdminRoute,
                        adminLabel: "Event Editor -> Partners",
                    });
                }
                if (p.websiteUrl) {
                    const res = getOrCreateResource(p.websiteUrl, {
                        kind: "external-link",
                        label: `${p.name || "Partner"} Website`,
                        category: "External Links & Portals",
                    });
                    addUsage(res, {
                        section: "Event Partners",
                        itemTitle: ev.title,
                        fieldLabel: `Partner Link (${p.name || "Unnamed"})`,
                        publicRoute: eventPublicRoute,
                        publicLabel: eventPublicLabel,
                        adminRoute: eventAdminRoute,
                        adminLabel: "Event Editor -> Partners",
                    });
                }
            }
        }

        // Event People Sections (Speakers, Jury, Delegates)
        if (Array.isArray(ev.peopleSections)) {
            for (const sec of ev.peopleSections) {
                for (const person of sec.members || []) {
                    if (person.photo) {
                        const res = getOrCreateResource(person.photo, {
                            label: `${person.name || "Speaker"} Photo`,
                        });
                        addUsage(res, {
                            section: "Event Speakers & Guests",
                            itemTitle: `${ev.title} -> ${sec.title}`,
                            fieldLabel: `Speaker Photo (${person.name || "Guest"})`,
                            publicRoute: eventPublicRoute,
                            publicLabel: eventPublicLabel,
                            adminRoute: eventAdminRoute,
                            adminLabel: "Event Editor -> People",
                        });
                    }
                }
            }
        }

        if (ev.registrationUrl) {
            const res = getOrCreateResource(ev.registrationUrl, {
                kind: "external-link",
                label: `${ev.title} — Registration Link`,
                category: "External Links & Portals",
            });
            addUsage(res, {
                section: "Event Registration",
                itemTitle: ev.title,
                fieldLabel: "Registration Direct URL",
                publicRoute: eventPublicRoute,
                publicLabel: eventPublicLabel,
                adminRoute: eventAdminRoute,
                adminLabel: "Event Editor -> Registration",
            });
        }

        if (ev.registrationSnippet) {
            const snippetRefs = extractSnippetResources(ev.registrationSnippet);
            for (const scriptSrc of snippetRefs.scripts) {
                const res = getOrCreateResource(scriptSrc, {
                    kind: "widget-script",
                    label: `Widget Script (${scriptSrc.split("/").pop() || "embed"})`,
                    category: "Embedded Scripts & Widgets",
                });
                addUsage(res, {
                    section: "Event Registration Widget",
                    itemTitle: ev.title,
                    fieldLabel: "Embedded Registration Script",
                    publicRoute: eventPublicRoute,
                    publicLabel: eventPublicLabel,
                    adminRoute: eventAdminRoute,
                    adminLabel: "Event Editor -> Registration",
                });
            }
            for (const linkHref of snippetRefs.links) {
                const res = getOrCreateResource(linkHref, {
                    kind: "external-link",
                    label: `${ev.title} — Snippet CTA Link`,
                    category: "External Links & Portals",
                });
                addUsage(res, {
                    section: "Event Registration Widget",
                    itemTitle: ev.title,
                    fieldLabel: "Embedded HTML CTA Button",
                    publicRoute: eventPublicRoute,
                    publicLabel: eventPublicLabel,
                    adminRoute: eventAdminRoute,
                    adminLabel: "Event Editor -> Registration",
                });
            }
        }
    }

    // 7. Scan Blogs (Featured Cover Images + Inline Content Images + Article Links)
    for (const blog of input.blogs) {
        const isDraft = blog.status === "draft";
        const blogPublicRoute = `/blog/${blog.slug}`;
        const blogPublicLabel = isDraft
            ? `Blog (${blogPublicRoute} — Draft)`
            : `Blog (${blogPublicRoute})`;
        const blogAdminRoute = blog._id ? `/admin/blogs/edit/${blog._id}` : "/admin/blogs";

        if (blog.image) {
            const res = getOrCreateResource(blog.image, {
                label: `${blog.title} (Blog Cover)`,
            });
            addUsage(res, {
                section: "Blog Articles",
                itemTitle: `${blog.title}${isDraft ? " [Draft]" : ""}`,
                fieldLabel: "Featured Cover / Hero Backdrop",
                publicRoute: blogPublicRoute,
                publicLabel: blogPublicLabel,
                adminRoute: blogAdminRoute,
                adminLabel: "Blog Editor",
            });
        }

        if (blog.content) {
            const refs = extractRichContentReferences(blog.content);
            refs.images.forEach((src, idx) => {
                const res = getOrCreateResource(src, {
                    label: `${blog.title} — Body Image #${idx + 1}`,
                });
                addUsage(res, {
                    section: "Blog Body Content",
                    itemTitle: `${blog.title}${isDraft ? " [Draft]" : ""}`,
                    fieldLabel: `Inline Article Image #${idx + 1}`,
                    publicRoute: blogPublicRoute,
                    publicLabel: blogPublicLabel,
                    adminRoute: blogAdminRoute,
                    adminLabel: "Blog Editor",
                });
            });
            refs.links.forEach((href) => {
                const res = getOrCreateResource(href, {
                    kind: "external-link",
                    category: "External Links & Portals",
                });
                addUsage(res, {
                    section: "Blog Body Content",
                    itemTitle: `${blog.title}${isDraft ? " [Draft]" : ""}`,
                    fieldLabel: "Article Hyperlink",
                    publicRoute: blogPublicRoute,
                    publicLabel: blogPublicLabel,
                    adminRoute: blogAdminRoute,
                    adminLabel: "Blog Editor",
                });
            });
        }
    }

    const resources = Array.from(map.values()).sort((a, b) => {
        // Sort uploaded & inline first, then active usages, then alphabetical
        const kindRank: Record<ResourceKind, number> = {
            "uploaded-image": 1,
            "inline-image": 2,
            "static-image": 3,
            "external-image": 4,
            "widget-script": 5,
            "external-link": 6,
        };
        if (kindRank[a.kind] !== kindRank[b.kind]) {
            return kindRank[a.kind] - kindRank[b.kind];
        }
        if (a.isInUse !== b.isInUse) return a.isInUse ? -1 : 1;
        return a.label.localeCompare(b.label);
    });

    // 8. Build Structured Data Collections Summary
    const jsonSize = (val: unknown) => new TextEncoder().encode(JSON.stringify(val ?? null)).length;

    const collections: DataCollectionSummary[] = [
        {
            key: "programs",
            title: "Core Programs",
            storageKey: "resonance_programs_data",
            description: "Interactive expandable program cards (NATS, NAPS, AEDP, WISTA) on the Homepage.",
            recordCount: input.programs.length,
            estimatedBytes: jsonSize(input.programs),
            publicRoutes: [{ label: "Home (/)", path: "/" }],
            adminRoute: "/admin/programs?tab=programs",
            adminLabel: "Programs & Services -> Core Programs",
            data: input.programs,
        },
        {
            key: "services",
            title: "Key Services",
            storageKey: "resonance_services_data",
            description: "Service offering cards and 'View All Services' detailed scope modal on the Homepage.",
            recordCount: input.services.length,
            estimatedBytes: jsonSize(input.services),
            publicRoutes: [{ label: "Home (/)", path: "/" }],
            adminRoute: "/admin/programs?tab=services",
            adminLabel: "Programs & Services -> Key Services",
            data: input.services,
        },
        {
            key: "team",
            title: "Team Members",
            storageKey: "resonance_team_data",
            description: `Active team (${input.team.filter((m) => !m.isFormer).length}) and former alumni (${input.team.filter((m) => m.isFormer).length}).`,
            recordCount: input.team.length,
            estimatedBytes: jsonSize(input.team),
            publicRoutes: [
                ...(input.settings.showTeamOnHome ? [{ label: "Home (/)", path: "/" }] : []),
                ...(input.settings.showTeamOnAbout ? [{ label: "About (/about)", path: "/about" }] : []),
            ],
            adminRoute: "/admin/team?tab=team",
            adminLabel: "Team & Advisory -> Team Members",
            data: input.team,
        },
        {
            key: "advisors",
            title: "Advisory Board",
            storageKey: "resonance_advisors_data",
            description: "Distinguished advisory board members displayed in the 'Meet Our Best Advisory' grid.",
            recordCount: input.advisors.length,
            estimatedBytes: jsonSize(input.advisors),
            publicRoutes: [{ label: "Home (/)", path: "/" }],
            adminRoute: "/admin/team?tab=advisory",
            adminLabel: "Team & Advisory -> Advisory Board",
            data: input.advisors,
        },
        {
            key: "albums",
            title: "Gallery Albums",
            storageKey: "resonance_albums_data",
            description: "Photo albums, workshop galleries, and lightbox collections.",
            recordCount: input.albums.length,
            estimatedBytes: jsonSize(input.albums),
            publicRoutes: [{ label: "Gallery (/gallery)", path: "/gallery" }],
            adminRoute: "/admin/gallery",
            adminLabel: "Gallery Albums",
            data: input.albums,
        },
        {
            key: "events",
            title: "Events & Conclaves",
            storageKey: "resonance_events_data",
            description: `Published (${input.events.filter((e) => !e.isHidden).length}) and hidden draft (${input.events.filter((e) => e.isHidden).length}) events, agendas, speakers, and carousels.`,
            recordCount: input.events.length,
            estimatedBytes: jsonSize(input.events),
            publicRoutes: [
                { label: "Events (/events)", path: "/events" },
                { label: "Event Detail (/events/:slug)", path: "/events" },
            ],
            adminRoute: "/admin/events",
            adminLabel: "Events & Portal",
            data: input.events,
        },
        {
            key: "blogs",
            title: "Blog Articles",
            storageKey: "Blog Collection / resonance_blogs_data",
            description: `Published (${input.blogs.filter((b) => b.status !== "draft").length}) and draft (${input.blogs.filter((b) => b.status === "draft").length}) rich-text articles.`,
            recordCount: input.blogs.length,
            estimatedBytes: jsonSize(input.blogs),
            publicRoutes: [
                { label: "Blog (/blog)", path: "/blog" },
                { label: "Article (/blog/:slug)", path: "/blog" },
            ],
            adminRoute: "/admin/blogs",
            adminLabel: "Manage Blogs",
            data: input.blogs,
        },
        {
            key: "contact",
            title: "Contact Details",
            storageKey: "resonance_contact_data",
            description: "Company name, phone, primary & support email, address, and office hours.",
            recordCount: Object.keys(input.contact || {}).length,
            estimatedBytes: jsonSize(input.contact),
            publicRoutes: [
                { label: "Contact (/contact)", path: "/contact" },
                { label: "Footer (All Pages)", path: "/" },
            ],
            adminRoute: "/admin/contact",
            adminLabel: "Contact Details",
            data: input.contact,
        },
        {
            key: "settings",
            title: "Site Settings & ERP Link",
            storageKey: "resonance_site_settings_data",
            description: "Modular display flags (showTeamOnHome, showTeamOnAbout) and Navbar ERP Portal link (erpUrl).",
            recordCount: Object.keys(input.settings || {}).length,
            estimatedBytes: jsonSize(input.settings),
            publicRoutes: [
                { label: "Home (/)", path: "/" },
                { label: "About (/about)", path: "/about" },
            ],
            adminRoute: "/admin/settings",
            adminLabel: "Settings",
            data: input.settings,
        },
        ...(input.legal
            ? [
                  {
                      key: "legal",
                      title: "Legal Pages (Privacy Policy & Terms)",
                      storageKey: "resonance_legal_data",
                      description:
                          "Editable Privacy Policy and Terms of Use titles, dates, and rich HTML content (empty falls back to built-in defaults).",
                      recordCount: 2,
                      estimatedBytes: jsonSize(input.legal),
                      publicRoutes: [
                          { label: "Privacy Policy (/privacy-policy)", path: "/privacy-policy" },
                          { label: "Terms of Use (/terms)", path: "/terms" },
                      ],
                      adminRoute: "/admin/settings?tab=security",
                      adminLabel: "Settings -> Legal Pages",
                      data: input.legal,
                  },
              ]
            : []),
        {
            key: "eventsConfig",
            title: "Events Portal Configuration",
            storageKey: "resonance_events_config",
            description: "External events portal URL and direct navigation behavior.",
            recordCount: Object.keys(input.eventsConfig || {}).length,
            estimatedBytes: jsonSize(input.eventsConfig),
            publicRoutes: [
                { label: "Navbar & Footer", path: "/" },
                { label: "Events (/events)", path: "/events" },
            ],
            adminRoute: "/admin/events",
            adminLabel: "Events & Portal",
            data: input.eventsConfig,
        },
        {
            key: "enquiries",
            title: "Visitor Enquiries",
            storageKey: "Enquiry Collection / resonance_enquiries_data",
            description: "Messages submitted by visitors via the Contact Us form.",
            recordCount: input.enquiries.length,
            estimatedBytes: jsonSize(input.enquiries),
            publicRoutes: [{ label: "Submitted on /contact", path: "/contact" }],
            adminRoute: "/admin/enquiries",
            adminLabel: "Enquiries",
            data: input.enquiries,
        },
        {
            key: "analytics",
            title: "Visitor Analytics",
            storageKey: "SiteAnalytics / resonance_site_analytics",
            description: "Unique visitor count, total page impressions, and daily hit trends.",
            recordCount: input.analytics?.dailyHistory?.length || 1,
            estimatedBytes: jsonSize(input.analytics),
            publicRoutes: [{ label: "Tracked Site-Wide", path: "/" }],
            adminRoute: "/admin",
            adminLabel: "Dashboard -> Analytics",
            data: input.analytics,
        },
    ];

    const uploadedResources = resources.filter((r) => r.kind === "uploaded-image");
    const inlineResources = resources.filter((r) => r.kind === "inline-image");

    const totals = {
        totalResources: resources.length,
        inUseCount: resources.filter((r) => r.isInUse).length,
        unusedCount: resources.filter((r) => !r.isInUse).length,
        uploadedMediaCount: uploadedResources.length,
        uploadedMediaBytes: uploadedResources.reduce((acc, r) => acc + (r.sizeBytes || 0), 0),
        orphanedUploadCount: uploadedResources.filter((r) => !r.isInUse).length,
        inlineImageCount: inlineResources.length,
        inlineImageBytes: inlineResources.reduce((acc, r) => acc + (r.sizeBytes || 0), 0),
        staticAssetCount: resources.filter((r) => r.kind === "static-image").length,
        externalImageCount: resources.filter((r) => r.kind === "external-image").length,
        linksAndWidgetsCount: resources.filter(
            (r) => r.kind === "external-link" || r.kind === "widget-script",
        ).length,
        totalJsonBytes: collections.reduce((acc, c) => acc + c.estimatedBytes, 0),
    };

    return {
        resources,
        collections,
        totals,
    };
}

export type ResourcePlaceGroupId =
    | "global"
    | "homepage"
    | "partners"
    | "about"
    | "team-advisory"
    | "gallery"
    | "events"
    | "blogs"
    | "unused-uploads"
    | "unused-static";

export interface ResourcePlaceGroup {
    id: ResourcePlaceGroupId;
    title: string;
    description: string;
    publicRoute?: string;
    publicLabel?: string;
    adminRoute?: string;
    adminLabel?: string;
    items: TrackedResource[];
}

const GROUP_META: Omit<ResourcePlaceGroup, "items">[] = [
    {
        id: "global",
        title: "Global Layout, Navbar & Links",
        description: "Brand logos, global fallback image, ERP Portal link, and Events Portal endpoint",
        publicRoute: "/",
        publicLabel: "All Pages",
        adminRoute: "/admin/settings?tab=security",
        adminLabel: "Settings",
    },
    {
        id: "homepage",
        title: "Homepage Content & Illustrations",
        description: "Hero artwork, section illustrations, Why Choose Resonance photo, and Founder portrait",
        publicRoute: "/",
        publicLabel: "Home (/)",
        adminRoute: "/admin",
        adminLabel: "Dashboard",
    },
    {
        id: "partners",
        title: "Homepage Partner Logos",
        description: "21 Industry Partner logos and 12 Government Partner logos rendered on the Homepage",
        publicRoute: "/",
        publicLabel: "Home (/)",
    },
    {
        id: "about",
        title: "About Us Page",
        description: "Mission and Vision visual assets shown on /about",
        publicRoute: "/about",
        publicLabel: "About (/about)",
    },
    {
        id: "team-advisory",
        title: "Team Members & Advisory Board",
        description: "Staff portraits and Advisory Board member avatars",
        publicRoute: "/about",
        publicLabel: "Home & About",
        adminRoute: "/admin/team",
        adminLabel: "Team & Advisory",
    },
    {
        id: "gallery",
        title: "Gallery Albums",
        description: "Album covers and event photo sets shown on /gallery",
        publicRoute: "/gallery",
        publicLabel: "Gallery (/gallery)",
        adminRoute: "/admin/gallery",
        adminLabel: "Gallery Albums",
    },
    {
        id: "events",
        title: "Events, Speakers & Registration",
        description: "Event banners, carousel speaker posters, event partners, registration links & widgets",
        publicRoute: "/events",
        publicLabel: "Events (/events)",
        adminRoute: "/admin/events",
        adminLabel: "Events & Portal",
    },
    {
        id: "blogs",
        title: "Blog Articles & Listing",
        description: "Blog featured cover images, inline article images, hyperlinks & listing fallback",
        publicRoute: "/blog",
        publicLabel: "Blog (/blog)",
        adminRoute: "/admin/blogs",
        adminLabel: "Manage Blogs",
    },
    {
        id: "unused-uploads",
        title: "Orphaned & Unused Database Uploads",
        description: "Uploaded or inline images not currently linked to any active page or article",
    },
    {
        id: "unused-static",
        title: "Unused Static Assets & Presets",
        description: "Built-in public files and preset avatars available in the library",
    },
];

export function getWebsitePlaceGroupId(section: string): ResourcePlaceGroupId {
    switch (section) {
        case "Global Layout":
        case "Global Fallback":
        case "Navigation Bar":
        case "Events Portal Config":
            return "global";
        case "Homepage":
        case "Homepage Hero":
            return "homepage";
        case "Homepage Partners":
            return "partners";
        case "About Us Page":
            return "about";
        case "Team Members":
        case "Advisory Board":
            return "team-advisory";
        case "Gallery Albums":
            return "gallery";
        case "Events":
        case "Event Showcase Carousel":
        case "Event Partners":
        case "Event Speakers & Guests":
        case "Event Registration":
        case "Event Registration Widget":
            return "events";
        case "Blog Articles":
        case "Blog Body Content":
        case "Blog Listing":
            return "blogs";
        default:
            return "global";
    }
}

export function groupResourcesByWebsitePlace(
    resources: TrackedResource[],
): ResourcePlaceGroup[] {
    const buckets = new Map<ResourcePlaceGroupId, TrackedResource[]>();
    for (const meta of GROUP_META) {
        buckets.set(meta.id, []);
    }

    for (const res of resources) {
        if (res.usages.length === 0) {
            const targetId: ResourcePlaceGroupId =
                res.kind === "uploaded-image" || res.kind === "inline-image"
                    ? "unused-uploads"
                    : "unused-static";
            buckets.get(targetId)!.push(res);
            continue;
        }

        const matchedGroupIds = new Set<ResourcePlaceGroupId>();
        for (const u of res.usages) {
            matchedGroupIds.add(getWebsitePlaceGroupId(u.section));
        }
        for (const gid of matchedGroupIds) {
            buckets.get(gid)!.push(res);
        }
    }

    return GROUP_META.map((meta) => ({
        ...meta,
        items: buckets.get(meta.id) || [],
    })).filter((g) => g.items.length > 0);
}
