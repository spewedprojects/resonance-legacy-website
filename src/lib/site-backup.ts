/**
 * Site Data Backup & Restore Engine (ZIP Archive)
 * Packages all website content sections, blogs, enquiries, settings, analytics,
 * uploaded database media, inline base64 images, and static public images into
 * a single portable .zip archive, and restores them cleanly.
 */

import {
    createZipArchive,
    readZipArchive,
    type ParsedZipArchive,
    type ZipInputEntry,
} from "./zip-archive";
import {
    STATIC_SITE_ASSETS,
    extractDataUrlMime,
    mimeToExtension,
    normalizeResourceUrl,
    type AnalyzeResourcesInput,
    type ResourceBlogItem,
    type ResourceEnquiryItem,
} from "./site-resources";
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

export interface BackupSiteContentPayload {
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
}

export interface BackupMediaIndexItem {
    id: string;
    originalUrl: string;
    zipPath: string;
    contentType: string;
    sizeBytes: number;
    kind: "uploaded" | "inline" | "static" | "external";
}

export interface BackupManifest {
    schemaVersion: number;
    app: string;
    createdAt: string;
    sourceEnvironment: "nextjs" | "vite";
    counts: {
        programs: number;
        services: number;
        team: number;
        advisors: number;
        albums: number;
        events: number;
        blogs: number;
        enquiries: number;
        uploadedMedia: number;
        inlineImages: number;
        staticAssets: number;
        externalImages: number;
    };
}

export interface BackupInspectionResult {
    fileName: string;
    fileSizeBytes: number;
    manifest: BackupManifest;
    siteContent: Partial<BackupSiteContentPayload>;
    blogs: ResourceBlogItem[];
    enquiries: ResourceEnquiryItem[];
    analytics?: VisitorStats;
    mediaIndex: BackupMediaIndexItem[];
    archive: ParsedZipArchive;
}

export interface BackupProgressUpdate {
    stage: string;
    current: number;
    total: number;
}

function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array; mimeType: string } | null {
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx < 0) return null;
    const header = dataUrl.slice(0, commaIdx);
    const body = dataUrl.slice(commaIdx + 1);
    const mimeType = extractDataUrlMime(dataUrl);

    try {
        if (header.includes(";base64")) {
            const binary = atob(body.replace(/\s+/g, ""));
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
                bytes[i] = binary.charCodeAt(i);
            }
            return { bytes, mimeType };
        }
        const decoded = decodeURIComponent(body);
        return { bytes: new TextEncoder().encode(decoded), mimeType };
    } catch {
        return null;
    }
}

export function bytesToDataUrl(bytes: Uint8Array, mimeType: string): string {
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        const sub = bytes.subarray(i, i + chunkSize);
        binary += String.fromCharCode(...sub);
    }
    return `data:${mimeType};base64,${btoa(binary)}`;
}

function collectAllImageStrings(data: unknown, out: Set<string>) {
    if (!data) return;
    if (typeof data === "string") {
        const trimmed = data.trim();
        if (
            trimmed.startsWith("data:image/") ||
            trimmed.startsWith("/api/media/") ||
            trimmed.startsWith("/images/") ||
            trimmed.startsWith("/media/") ||
            trimmed.startsWith("/team/") ||
            trimmed.startsWith("/gallery/") ||
            trimmed.startsWith("./media/") ||
            trimmed.startsWith("\\media\\") ||
            trimmed.startsWith("\\images\\")
        ) {
            out.add(normalizeResourceUrl(trimmed));
        }
        // Also scan HTML/Markdown strings for embedded images
        if (trimmed.includes("<img") || trimmed.includes("![") || trimmed.includes("/api/media/")) {
            const imgRegex = /<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi;
            let m: RegExpExecArray | null;
            while ((m = imgRegex.exec(trimmed)) !== null) {
                const src = (m[1] || m[2] || m[3] || "").trim();
                if (src) out.add(normalizeResourceUrl(src));
            }
            const mdRegex = /!\[[^\]]*\]\(\s*([^\s)]+)(?:\s+["'][^"']*["'])?\s*\)/g;
            while ((m = mdRegex.exec(trimmed)) !== null) {
                const src = (m[1] || "").trim();
                if (src) out.add(normalizeResourceUrl(src));
            }
        }
        return;
    }
    if (Array.isArray(data)) {
        for (const item of data) collectAllImageStrings(item, out);
        return;
    }
    if (typeof data === "object") {
        for (const val of Object.values(data as Record<string, unknown>)) {
            collectAllImageStrings(val, out);
        }
    }
}

async function fetchBinaryWithTimeout(
    url: string,
    timeoutMs = 8000,
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return null;
        const contentType =
            res.headers.get("content-type")?.split(";")[0].trim() ||
            "application/octet-stream";
        const buf = await res.arrayBuffer();
        if (buf.byteLength === 0) return null;
        return { bytes: new Uint8Array(buf), contentType };
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

export async function buildBackupZipBlob(
    input: AnalyzeResourcesInput,
    options: {
        sourceEnvironment: "nextjs" | "vite";
        includeStaticAssets?: boolean;
        onProgress?: (update: BackupProgressUpdate) => void;
    },
): Promise<{ blob: Blob; fileName: string; manifest: BackupManifest }> {
    const includeStatic = options.includeStaticAssets ?? true;
    const onProgress = options.onProgress;

    const siteContent: BackupSiteContentPayload = {
        advisors: input.advisors,
        team: input.team,
        contact: input.contact,
        programs: input.programs,
        services: input.services,
        albums: input.albums,
        settings: input.settings,
        legal: input.legal,
        pageCopy: input.pageCopy,
        eventsConfig: input.eventsConfig,
        events: input.events,
    };

    const referencedStrings = new Set<string>();
    collectAllImageStrings(siteContent, referencedStrings);
    collectAllImageStrings(input.blogs, referencedStrings);

    // Collect uploaded /api/media/* URLs (from DB list + any referenced in content)
    const uploadedUrls = new Set<string>();
    if (Array.isArray(input.uploadedMedia)) {
        for (const m of input.uploadedMedia) {
            uploadedUrls.add(normalizeResourceUrl(m.url || `/api/media/${m.id}`));
        }
    }
    for (const ref of referencedStrings) {
        if (ref.startsWith("/api/media/")) uploadedUrls.add(ref);
    }

    // Collect inline data:image/* URLs
    const inlineDataUrls: string[] = [];
    for (const ref of referencedStrings) {
        if (ref.startsWith("data:image/")) inlineDataUrls.push(ref);
    }

    // Collect static public paths
    const staticPaths = new Set<string>();
    if (includeStatic) {
        for (const asset of STATIC_SITE_ASSETS) {
            staticPaths.add(asset.path);
        }
        for (const ref of referencedStrings) {
            if (
                ref.startsWith("/") &&
                !ref.startsWith("/api/") &&
                !ref.startsWith("//")
            ) {
                staticPaths.add(ref);
            }
        }
    }

    // Collect external http(s) images referenced in content
    const externalImageUrls = new Set<string>();
    for (const ev of input.events) {
        if (ev.bannerImage?.startsWith("http")) externalImageUrls.add(ev.bannerImage);
    }
    for (const album of input.albums) {
        if (album.coverImage?.startsWith("http")) externalImageUrls.add(album.coverImage);
        for (const img of album.images || []) {
            if (img?.startsWith("http")) externalImageUrls.add(img);
        }
    }
    for (const blog of input.blogs) {
        if (blog.image?.startsWith("http")) externalImageUrls.add(blog.image);
    }

    const totalSteps =
        uploadedUrls.size +
        inlineDataUrls.length +
        staticPaths.size +
        externalImageUrls.size +
        2;
    let completedSteps = 0;

    const report = (stage: string) => {
        onProgress?.({ stage, current: completedSteps, total: totalSteps });
    };

    const zipEntries: ZipInputEntry[] = [];
    const mediaIndex: BackupMediaIndexItem[] = [];

    // 1. Download uploaded database media (/api/media/<id>)
    let uploadedSavedCount = 0;
    for (const mediaUrl of uploadedUrls) {
        report(`Downloading uploaded media (${uploadedSavedCount + 1}/${uploadedUrls.size})...`);
        const id = mediaUrl.replace(/^\/api\/media\//, "").split("?")[0];
        const fetched = await fetchBinaryWithTimeout(mediaUrl, 12000);
        completedSteps += 1;
        if (fetched) {
            const ext = mimeToExtension(fetched.contentType, mediaUrl);
            const zipPath = `media/uploads/${id}.${ext}`;
            zipEntries.push({
                path: zipPath,
                data: fetched.bytes,
                compress: ext === "svg",
            });
            mediaIndex.push({
                id,
                originalUrl: mediaUrl,
                zipPath,
                contentType: fetched.contentType,
                sizeBytes: fetched.bytes.byteLength,
                kind: "uploaded",
            });
            uploadedSavedCount += 1;
        }
    }

    // 2. Extract inline base64 images into readable image files inside media/inline/
    let inlineSavedCount = 0;
    inlineDataUrls.forEach((dataUrl, idx) => {
        report(`Extracting embedded images (${idx + 1}/${inlineDataUrls.length})...`);
        const decoded = dataUrlToBytes(dataUrl);
        completedSteps += 1;
        if (decoded) {
            const ext = mimeToExtension(decoded.mimeType);
            const id = `inline-${idx + 1}`;
            const zipPath = `media/inline/${id}.${ext}`;
            zipEntries.push({
                path: zipPath,
                data: decoded.bytes,
                compress: ext === "svg",
            });
            mediaIndex.push({
                id,
                originalUrl: `data:${decoded.mimeType};base64,[embedded-${idx + 1}]`,
                zipPath,
                contentType: decoded.mimeType,
                sizeBytes: decoded.bytes.byteLength,
                kind: "inline",
            });
            inlineSavedCount += 1;
        }
    });

    // 3. Bundle static public assets into media/static/
    let staticSavedCount = 0;
    const staticArray = Array.from(staticPaths);
    // Fetch in small parallel batches of 6 for speed
    for (let i = 0; i < staticArray.length; i += 6) {
        const batch = staticArray.slice(i, i + 6);
        report(
            `Packaging static website images (${Math.min(i + batch.length, staticArray.length)}/${staticArray.length})...`,
        );
        const results = await Promise.all(
            batch.map(async (assetPath) => {
                const fetched = await fetchBinaryWithTimeout(encodeURI(assetPath), 8000);
                return { assetPath, fetched };
            }),
        );
        for (const { assetPath, fetched } of results) {
            completedSteps += 1;
            if (fetched) {
                const cleanRel = assetPath.replace(/^\/+/, "");
                const zipPath = `media/static/${cleanRel}`;
                const ext = mimeToExtension(fetched.contentType, assetPath);
                zipEntries.push({
                    path: zipPath,
                    data: fetched.bytes,
                    compress: ext === "svg",
                });
                mediaIndex.push({
                    id: `static-${staticSavedCount + 1}`,
                    originalUrl: assetPath,
                    zipPath,
                    contentType: fetched.contentType,
                    sizeBytes: fetched.bytes.byteLength,
                    kind: "static",
                });
                staticSavedCount += 1;
            }
        }
    }

    // 4. Best-effort archive of external CORS-enabled images into media/external/
    let externalSavedCount = 0;
    let extIdx = 0;
    for (const extUrl of externalImageUrls) {
        extIdx += 1;
        report(`Archiving external images (${extIdx}/${externalImageUrls.size})...`);
        const fetched = await fetchBinaryWithTimeout(extUrl, 6000);
        completedSteps += 1;
        if (fetched && fetched.contentType.startsWith("image/")) {
            const ext = mimeToExtension(fetched.contentType, extUrl);
            const zipPath = `media/external/external-${extIdx}.${ext}`;
            zipEntries.push({
                path: zipPath,
                data: fetched.bytes,
                compress: ext === "svg",
            });
            mediaIndex.push({
                id: `external-${extIdx}`,
                originalUrl: extUrl,
                zipPath,
                contentType: fetched.contentType,
                sizeBytes: fetched.bytes.byteLength,
                kind: "external",
            });
            externalSavedCount += 1;
        }
    }

    // 5. Add JSON data files & manifest
    report("Serializing website texts, settings & manifest...");
    const createdAt = new Date().toISOString();
    const manifest: BackupManifest = {
        schemaVersion: 1,
        app: "Resonance Website Backup",
        createdAt,
        sourceEnvironment: options.sourceEnvironment,
        counts: {
            programs: siteContent.programs.length,
            services: siteContent.services.length,
            team: siteContent.team.length,
            advisors: siteContent.advisors.length,
            albums: siteContent.albums.length,
            events: siteContent.events.length,
            blogs: input.blogs.length,
            enquiries: input.enquiries.length,
            uploadedMedia: uploadedSavedCount,
            inlineImages: inlineSavedCount,
            staticAssets: staticSavedCount,
            externalImages: externalSavedCount,
        },
    };

    zipEntries.unshift(
        {
            path: "manifest.json",
            data: JSON.stringify(manifest, null, 2),
            compress: true,
        },
        {
            path: "README.txt",
            data: [
                "Resonance Solutions Website Backup Archive",
                `Created At: ${createdAt}`,
                `Environment: ${options.sourceEnvironment}`,
                "",
                "Folder Structure:",
                "  manifest.json            - Archive metadata and item counts",
                "  data/site-content.json   - Core Programs, Key Services, Team, Advisory, Gallery, Events, Contact & Display Settings",
                "  data/blogs.json          - Published and draft blog posts (HTML/Markdown)",
                "  data/enquiries.json      - Contact form enquiries",
                "  data/analytics.json      - Visitor hit counters & daily history",
                "  media/media-index.json   - Index of packaged media files",
                "  media/uploads/           - Uploaded database media binaries (/api/media/*)",
                "  media/inline/            - Extracted copies of embedded base64 images",
                "  media/static/            - Copies of static public site images",
                "  media/external/          - Cached copies of external images",
                "",
                "To restore this archive, go to Admin Panel -> Settings -> Backup & Restore and upload this .zip file.",
            ].join("\n"),
            compress: true,
        },
        {
            path: "data/site-content.json",
            data: JSON.stringify(siteContent, null, 2),
            compress: true,
        },
        {
            path: "data/blogs.json",
            data: JSON.stringify(input.blogs, null, 2),
            compress: true,
        },
        {
            path: "data/enquiries.json",
            data: JSON.stringify(input.enquiries, null, 2),
            compress: true,
        },
        {
            path: "data/analytics.json",
            data: JSON.stringify(input.analytics, null, 2),
            compress: true,
        },
        {
            path: "media/media-index.json",
            data: JSON.stringify(mediaIndex, null, 2),
            compress: true,
        },
    );
    completedSteps += 1;

    report("Compressing ZIP archive...");
    const blob = await createZipArchive(zipEntries);
    completedSteps = totalSteps;
    report("Backup archive ready!");

    const dateStamp = createdAt.slice(0, 10);
    const fileName = `resonance-site-backup-${dateStamp}.zip`;

    return { blob, fileName, manifest };
}

export async function inspectBackupZip(file: File): Promise<BackupInspectionResult> {
    const archive = await readZipArchive(file);

    const rawManifest = archive.getJson<Partial<BackupManifest>>("manifest.json");
    const siteContent =
        archive.getJson<Partial<BackupSiteContentPayload>>("data/site-content.json") ?? {};
    const blogs = archive.getJson<ResourceBlogItem[]>("data/blogs.json") ?? [];
    const enquiries = archive.getJson<ResourceEnquiryItem[]>("data/enquiries.json") ?? [];
    const analytics = archive.getJson<VisitorStats>("data/analytics.json");
    const mediaIndex =
        archive.getJson<BackupMediaIndexItem[]>("media/media-index.json") ?? [];

    const hasAnyContent =
        Object.keys(siteContent).length > 0 ||
        blogs.length > 0 ||
        enquiries.length > 0 ||
        mediaIndex.length > 0;

    if (!rawManifest && !hasAnyContent) {
        throw new Error(
            "This ZIP file does not appear to be a valid Resonance backup archive (missing manifest.json and data/*.json).",
        );
    }

    const manifest: BackupManifest = {
        schemaVersion: rawManifest?.schemaVersion ?? 1,
        app: rawManifest?.app ?? "Resonance Website Backup",
        createdAt: rawManifest?.createdAt ?? new Date(file.lastModified || Date.now()).toISOString(),
        sourceEnvironment: rawManifest?.sourceEnvironment ?? "nextjs",
        counts: {
            programs: Array.isArray(siteContent.programs) ? siteContent.programs.length : 0,
            services: Array.isArray(siteContent.services) ? siteContent.services.length : 0,
            team: Array.isArray(siteContent.team) ? siteContent.team.length : 0,
            advisors: Array.isArray(siteContent.advisors) ? siteContent.advisors.length : 0,
            albums: Array.isArray(siteContent.albums) ? siteContent.albums.length : 0,
            events: Array.isArray(siteContent.events) ? siteContent.events.length : 0,
            blogs: Array.isArray(blogs) ? blogs.length : 0,
            enquiries: Array.isArray(enquiries) ? enquiries.length : 0,
            uploadedMedia: mediaIndex.filter((m) => m.kind === "uploaded").length,
            inlineImages: mediaIndex.filter((m) => m.kind === "inline").length,
            staticAssets: mediaIndex.filter((m) => m.kind === "static").length,
            externalImages: mediaIndex.filter((m) => m.kind === "external").length,
        },
    };

    return {
        fileName: file.name,
        fileSizeBytes: file.size,
        manifest,
        siteContent,
        blogs: Array.isArray(blogs) ? blogs : [],
        enquiries: Array.isArray(enquiries) ? enquiries : [],
        analytics,
        mediaIndex: Array.isArray(mediaIndex) ? mediaIndex : [],
        archive,
    };
}

/**
 * Deeply rewrites any mapped media URLs (e.g. /api/media/<oldId> -> newUrl or dataUrl)
 * across all strings and HTML/Markdown text fields in a payload.
 */
export function rewriteMediaUrlsInPayload<T>(payload: T, urlMap: Map<string, string>): T {
    if (urlMap.size === 0 || !payload) return payload;

    const replaceInString = (str: string): string => {
        if (!str) return str;
        const direct = urlMap.get(str.trim());
        if (direct) return direct;
        let out = str;
        for (const [oldUrl, newUrl] of urlMap.entries()) {
            if (out.includes(oldUrl)) {
                out = out.split(oldUrl).join(newUrl);
            }
        }
        return out;
    };

    const visit = (node: unknown): unknown => {
        if (typeof node === "string") return replaceInString(node);
        if (Array.isArray(node)) return node.map(visit);
        if (node && typeof node === "object") {
            const clone: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
                clone[k] = visit(v);
            }
            return clone;
        }
        return node;
    };

    return visit(payload) as T;
}
