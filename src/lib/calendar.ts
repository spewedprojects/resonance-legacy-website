import type { ResonanceEvent } from "./siteData";

const IST_OFFSET_MINUTES = 330; // Asia/Kolkata is fixed UTC+05:30 (no DST)

function parseDateParts(dateStr?: string): { y: number; m: number; d: number } | null {
    if (!dateStr) return null;
    const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return null;
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    return { y, m, d };
}

function parseTimeParts(timeStr?: string): { hh: number; mm: number } | null {
    if (!timeStr) return null;
    const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return null;
    const hh = Number(match[1]);
    const mm = Number(match[2]);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
    return { hh, mm };
}

const pad2 = (n: number) => String(n).padStart(2, "0");

function formatUtcTimestamp(date: Date): string {
    return (
        `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
        `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
    );
}

function formatDateOnly(date: Date): string {
    return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}`;
}

function resolveEventRange(event: Pick<ResonanceEvent, "date" | "startTime" | "endTime">): {
    allDay: boolean;
    startStr: string;
    endStr: string;
} | null {
    const dp = parseDateParts(event.date);
    if (!dp) return null;

    const startTime = parseTimeParts(event.startTime);
    if (!startTime) {
        const startDate = new Date(Date.UTC(dp.y, dp.m - 1, dp.d));
        const endDate = new Date(Date.UTC(dp.y, dp.m - 1, dp.d + 1));
        return {
            allDay: true,
            startStr: formatDateOnly(startDate),
            endStr: formatDateOnly(endDate),
        };
    }

    const startUtcMs =
        Date.UTC(dp.y, dp.m - 1, dp.d, startTime.hh, startTime.mm, 0) -
        IST_OFFSET_MINUTES * 60_000;
    const endTime = parseTimeParts(event.endTime);

    let endUtcMs: number;
    if (endTime) {
        endUtcMs =
            Date.UTC(dp.y, dp.m - 1, dp.d, endTime.hh, endTime.mm, 0) -
            IST_OFFSET_MINUTES * 60_000;
        if (endUtcMs <= startUtcMs) {
            endUtcMs += 24 * 60 * 60_000;
        }
    } else {
        endUtcMs = startUtcMs + 2 * 60 * 60_000;
    }

    return {
        allDay: false,
        startStr: formatUtcTimestamp(new Date(startUtcMs)),
        endStr: formatUtcTimestamp(new Date(endUtcMs)),
    };
}

function escapeIcsText(value: string): string {
    return value
        .replace(/\\/g, "\\\\")
        .replace(/\r?\n/g, "\\n")
        .replace(/;/g, "\\;")
        .replace(/,/g, "\\,");
}

export function buildGoogleMapsDirectionsUrl(venue?: string): string {
    const query = (venue ?? "").trim();
    if (!query) return "";
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function buildGoogleCalendarUrl(
    event: Pick<
        ResonanceEvent,
        "title" | "purpose" | "description" | "venue" | "date" | "startTime" | "endTime"
    >,
    eventUrl?: string,
): string {
    const range = resolveEventRange(event);
    if (!range) return "";

    const detailParts = [
        event.purpose?.trim() || event.description?.trim() || "",
        eventUrl ? `\nEvent details: ${eventUrl}` : "",
    ].filter(Boolean);

    const params = new URLSearchParams({
        action: "TEMPLATE",
        text: event.title,
        dates: `${range.startStr}/${range.endStr}`,
        details: detailParts.join("\n"),
        location: event.venue?.trim() || "",
        ctz: "Asia/Kolkata",
    });

    return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildEventIcsContent(
    event: Pick<
        ResonanceEvent,
        "id" | "slug" | "title" | "purpose" | "description" | "venue" | "date" | "startTime" | "endTime"
    >,
    eventUrl?: string,
): string {
    const range = resolveEventRange(event);
    if (!range) return "";

    const uidBase = (event.slug || event.id || "event").replace(/[^a-zA-Z0-9-]/g, "");
    const dtStamp = formatUtcTimestamp(new Date());
    const descriptionParts = [
        event.purpose?.trim() || event.description?.trim() || "",
        eventUrl ? `Event details: ${eventUrl}` : "",
    ].filter(Boolean);

    const lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Resonance Solutions//Events//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        `UID:${uidBase}@theresonance.co.in`,
        `DTSTAMP:${dtStamp}`,
        range.allDay ? `DTSTART;VALUE=DATE:${range.startStr}` : `DTSTART:${range.startStr}`,
        range.allDay ? `DTEND;VALUE=DATE:${range.endStr}` : `DTEND:${range.endStr}`,
        `SUMMARY:${escapeIcsText(event.title)}`,
        ...(descriptionParts.length > 0
            ? [`DESCRIPTION:${escapeIcsText(descriptionParts.join("\n\n"))}`]
            : []),
        ...(event.venue?.trim() ? [`LOCATION:${escapeIcsText(event.venue.trim())}`] : []),
        ...(eventUrl ? [`URL:${eventUrl}`] : []),
        "END:VEVENT",
        "END:VCALENDAR",
    ];

    return lines.join("\r\n");
}

export function downloadEventIcs(
    event: Pick<
        ResonanceEvent,
        "id" | "slug" | "title" | "purpose" | "description" | "venue" | "date" | "startTime" | "endTime"
    >,
    eventUrl?: string,
): boolean {
    const content = buildEventIcsContent(event, eventUrl);
    if (!content) return false;

    const slug = (event.slug || event.title || "resonance-event")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 80);

    const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug || "resonance-event"}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return true;
}
