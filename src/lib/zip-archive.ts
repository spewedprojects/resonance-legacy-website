/**
 * Standards-compliant PKZIP 2.0 archive creator & reader.
 * Uses Central Directory parsing and Web Compression Streams ("deflate-raw")
 * with automatic STORE fallback — zero external dependencies.
 */

export interface ZipInputEntry {
    path: string;
    data: Uint8Array | string;
    compress?: boolean;
    lastModified?: Date;
}

export interface ZipExtractedEntry {
    path: string;
    data: Uint8Array;
    size: number;
    compressedSize: number;
}

export interface ParsedZipArchive {
    entries: Map<string, ZipExtractedEntry>;
    listPaths: () => string[];
    getBytes: (path: string) => Uint8Array | undefined;
    getText: (path: string) => string | undefined;
    getJson: <T = unknown>(path: string) => T | undefined;
}

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) {
            c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }
        table[n] = c >>> 0;
    }
    return table;
})();

export function computeCrc32(bytes: Uint8Array): number {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
        crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
}

function normalizeZipPath(raw: string): string {
    return raw
        .replace(/\\/g, "/")
        .replace(/^\/+/, "")
        .replace(/\/+/g, "/");
}

function toArrayBufferSlice(bytes: Uint8Array): ArrayBuffer {
    return bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;
}

function dateToDos(date: Date): { dosTime: number; dosDate: number } {
    const year = Math.max(1980, Math.min(2107, date.getFullYear()));
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const seconds = Math.floor(date.getSeconds() / 2);

    const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
    const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
    return { dosTime, dosDate };
}

function shouldDeflateByPath(path: string, explicit?: boolean): boolean {
    if (typeof explicit === "boolean") return explicit;
    const lower = path.toLowerCase();
    return (
        lower.endsWith(".json") ||
        lower.endsWith(".svg") ||
        lower.endsWith(".txt") ||
        lower.endsWith(".md") ||
        lower.endsWith(".html") ||
        lower.endsWith(".css") ||
        lower.endsWith(".xml") ||
        lower.endsWith(".csv")
    );
}

async function deflateRaw(input: Uint8Array): Promise<Uint8Array | null> {
    if (typeof CompressionStream === "undefined" || input.byteLength < 64) {
        return null;
    }
    try {
        const stream = new Blob([toArrayBufferSlice(input)])
            .stream()
            .pipeThrough(new CompressionStream("deflate-raw"));
        const buf = await new Response(stream).arrayBuffer();
        return new Uint8Array(buf);
    } catch {
        return null;
    }
}

async function inflateRaw(input: Uint8Array): Promise<Uint8Array> {
    if (typeof DecompressionStream === "undefined") {
        throw new Error("This browser does not support ZIP DEFLATE decompression.");
    }
    const stream = new Blob([toArrayBufferSlice(input)])
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
}

export async function createZipBytes(entries: ZipInputEntry[]): Promise<Uint8Array> {
    const encoder = new TextEncoder();
    const localChunks: Uint8Array[] = [];
    const centralChunks: Uint8Array[] = [];

    let offset = 0;
    let recordCount = 0;

    for (const item of entries) {
        const cleanPath = normalizeZipPath(item.path);
        if (!cleanPath || cleanPath.endsWith("/")) continue;

        const nameBytes = encoder.encode(cleanPath);
        const rawBytes =
            typeof item.data === "string" ? encoder.encode(item.data) : item.data;

        const crc = computeCrc32(rawBytes);
        const uncompressedSize = rawBytes.byteLength;

        let method = 0;
        let payloadBytes = rawBytes;

        if (shouldDeflateByPath(cleanPath, item.compress)) {
            const deflated = await deflateRaw(rawBytes);
            if (deflated && deflated.byteLength < uncompressedSize) {
                method = 8;
                payloadBytes = deflated;
            }
        }

        const compressedSize = payloadBytes.byteLength;
        const { dosTime, dosDate } = dateToDos(item.lastModified ?? new Date());
        const flags = 0x0800; // UTF-8 filename encoding

        // Local File Header (30 + filename length)
        const localHeader = new Uint8Array(30 + nameBytes.byteLength);
        const lv = new DataView(localHeader.buffer);
        lv.setUint32(0, 0x04034b50, true); // Local file header signature
        lv.setUint16(4, 20, true); // Version needed to extract (2.0)
        lv.setUint16(6, flags, true); // General purpose bit flag
        lv.setUint16(8, method, true); // Compression method
        lv.setUint16(10, dosTime, true);
        lv.setUint16(12, dosDate, true);
        lv.setUint32(14, crc, true);
        lv.setUint32(18, compressedSize, true);
        lv.setUint32(22, uncompressedSize, true);
        lv.setUint16(26, nameBytes.byteLength, true);
        lv.setUint16(28, 0, true); // Extra field length
        localHeader.set(nameBytes, 30);

        // Central Directory File Header (46 + filename length)
        const centralHeader = new Uint8Array(46 + nameBytes.byteLength);
        const cv = new DataView(centralHeader.buffer);
        cv.setUint32(0, 0x02014b50, true); // Central directory file header signature
        cv.setUint16(4, 20, true); // Version made by
        cv.setUint16(6, 20, true); // Version needed to extract
        cv.setUint16(8, flags, true);
        cv.setUint16(10, method, true);
        cv.setUint16(12, dosTime, true);
        cv.setUint16(14, dosDate, true);
        cv.setUint32(16, crc, true);
        cv.setUint32(20, compressedSize, true);
        cv.setUint32(24, uncompressedSize, true);
        cv.setUint16(28, nameBytes.byteLength, true);
        cv.setUint16(30, 0, true); // Extra length
        cv.setUint16(32, 0, true); // Comment length
        cv.setUint16(34, 0, true); // Disk number start
        cv.setUint16(36, 0, true); // Internal attributes
        cv.setUint32(38, 0, true); // External attributes
        cv.setUint32(42, offset, true); // Relative offset of local header
        centralHeader.set(nameBytes, 46);

        localChunks.push(localHeader, payloadBytes);
        centralChunks.push(centralHeader);

        offset += localHeader.byteLength + payloadBytes.byteLength;
        recordCount += 1;
    }

    const centralDirOffset = offset;
    let centralDirSize = 0;
    for (const c of centralChunks) {
        centralDirSize += c.byteLength;
    }

    // End of Central Directory Record (22 bytes)
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, recordCount, true);
    ev.setUint16(10, recordCount, true);
    ev.setUint32(12, centralDirSize, true);
    ev.setUint32(16, centralDirOffset, true);
    ev.setUint16(20, 0, true);

    const totalSize = centralDirOffset + centralDirSize + eocd.byteLength;
    const output = new Uint8Array(totalSize);
    let cursor = 0;
    for (const chunk of localChunks) {
        output.set(chunk, cursor);
        cursor += chunk.byteLength;
    }
    for (const chunk of centralChunks) {
        output.set(chunk, cursor);
        cursor += chunk.byteLength;
    }
    output.set(eocd, cursor);
    return output;
}

export async function createZipArchive(entries: ZipInputEntry[]): Promise<Blob> {
    const bytes = await createZipBytes(entries);
    return new Blob([toArrayBufferSlice(bytes)], { type: "application/zip" });
}

export async function readZipArchive(
    source: Blob | ArrayBuffer | Uint8Array,
): Promise<ParsedZipArchive> {
    let bytes: Uint8Array;
    if (source instanceof Uint8Array) {
        bytes = source;
    } else if (source instanceof ArrayBuffer) {
        bytes = new Uint8Array(source);
    } else {
        bytes = new Uint8Array(await source.arrayBuffer());
    }

    if (bytes.byteLength < 22) {
        throw new Error("Invalid ZIP file: file is too small.");
    }

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    // Find End of Central Directory Record (scan backwards up to 65,557 bytes)
    let eocdOffset = -1;
    const minSearchOffset = Math.max(0, bytes.byteLength - 65557);
    for (let i = bytes.byteLength - 22; i >= minSearchOffset; i--) {
        if (view.getUint32(i, true) === 0x06054b50) {
            const commentLen = view.getUint16(i + 20, true);
            if (i + 22 + commentLen <= bytes.byteLength) {
                eocdOffset = i;
                break;
            }
        }
    }

    if (eocdOffset < 0) {
        throw new Error("Invalid or corrupted ZIP archive: Central Directory not found.");
    }

    const totalEntries = view.getUint16(eocdOffset + 10, true);
    const centralDirOffset = view.getUint32(eocdOffset + 16, true);

    const decoder = new TextDecoder("utf-8");
    const entries = new Map<string, ZipExtractedEntry>();

    let ptr = centralDirOffset;
    for (let idx = 0; idx < totalEntries; idx++) {
        if (ptr + 46 > bytes.byteLength) {
            throw new Error("Corrupted ZIP archive: truncated Central Directory.");
        }
        const sig = view.getUint32(ptr, true);
        if (sig !== 0x02014b50) {
            throw new Error("Corrupted ZIP archive: invalid Central Directory entry.");
        }

        const method = view.getUint16(ptr + 10, true);
        const expectedCrc = view.getUint32(ptr + 16, true);
        const compressedSize = view.getUint32(ptr + 20, true);
        const uncompressedSize = view.getUint32(ptr + 24, true);
        const fileNameLen = view.getUint16(ptr + 28, true);
        const extraLen = view.getUint16(ptr + 30, true);
        const commentLen = view.getUint16(ptr + 32, true);
        const localHeaderOffset = view.getUint32(ptr + 42, true);

        const rawName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + fileNameLen));
        const normalizedPath = normalizeZipPath(rawName);
        ptr += 46 + fileNameLen + extraLen + commentLen;

        // Skip directory entries and macOS resource forks
        if (
            !normalizedPath ||
            rawName.endsWith("/") ||
            normalizedPath.startsWith("__MACOSX/")
        ) {
            continue;
        }

        if (localHeaderOffset + 30 > bytes.byteLength) {
            throw new Error(`Corrupted ZIP entry "${normalizedPath}": invalid header offset.`);
        }
        if (view.getUint32(localHeaderOffset, true) !== 0x04034b50) {
            throw new Error(`Corrupted ZIP entry "${normalizedPath}": invalid local header.`);
        }

        const localNameLen = view.getUint16(localHeaderOffset + 26, true);
        const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
        const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
        const dataEnd = dataStart + compressedSize;

        if (dataEnd > bytes.byteLength) {
            throw new Error(`Corrupted ZIP entry "${normalizedPath}": truncated file data.`);
        }

        const compressedBytes = bytes.subarray(dataStart, dataEnd);
        let rawData: Uint8Array;

        if (method === 0) {
            rawData = new Uint8Array(compressedBytes);
        } else if (method === 8) {
            rawData = await inflateRaw(compressedBytes);
        } else {
            throw new Error(
                `Unsupported ZIP compression method (${method}) for "${normalizedPath}".`,
            );
        }

        if (uncompressedSize > 0 && rawData.byteLength !== uncompressedSize) {
            throw new Error(`Size mismatch while extracting "${normalizedPath}".`);
        }

        const actualCrc = computeCrc32(rawData);
        if (actualCrc !== expectedCrc) {
            throw new Error(`CRC integrity check failed for "${normalizedPath}".`);
        }

        entries.set(normalizedPath, {
            path: normalizedPath,
            data: rawData,
            size: rawData.byteLength,
            compressedSize,
        });
    }

    // Support archives where user zipped a parent folder (e.g., "resonance-backup/manifest.json")
    let rootPrefix = "";
    if (!entries.has("manifest.json")) {
        for (const key of entries.keys()) {
            if (key.endsWith("/manifest.json")) {
                const candidate = key.slice(0, key.length - "manifest.json".length);
                if (!candidate.includes("/", candidate.length - 1)) {
                    rootPrefix = candidate;
                    break;
                }
            }
        }
    }

    const resolveKey = (path: string): string => {
        const clean = normalizeZipPath(path);
        if (entries.has(clean)) return clean;
        if (rootPrefix && entries.has(rootPrefix + clean)) return rootPrefix + clean;
        return clean;
    };

    return {
        entries,
        listPaths: () =>
            Array.from(entries.keys()).map((k) =>
                rootPrefix && k.startsWith(rootPrefix) ? k.slice(rootPrefix.length) : k,
            ),
        getBytes: (path: string) => entries.get(resolveKey(path))?.data,
        getText: (path: string) => {
            const data = entries.get(resolveKey(path))?.data;
            return data ? decoder.decode(data) : undefined;
        },
        getJson: <T = unknown>(path: string): T | undefined => {
            const data = entries.get(resolveKey(path))?.data;
            if (!data) return undefined;
            return JSON.parse(decoder.decode(data)) as T;
        },
    };
}
