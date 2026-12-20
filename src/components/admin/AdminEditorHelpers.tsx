import { useEffect } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";

export function CharCounter({
    value,
    max,
    recommended = false,
}: {
    value: string;
    max: number;
    recommended?: boolean;
}) {
    const len = value.length;
    const isOver = len > max;
    const isWarn = !isOver && len >= Math.floor(max * 0.85);

    return (
        <span
            className={`text-[11px] tabular-nums ${
                isOver
                    ? "text-red-600 font-semibold"
                    : isWarn
                      ? "text-amber-600 font-semibold"
                      : "text-slate-400"
            }`}>
            {len}/{max}
            {recommended ? " rec." : ""}
        </span>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useUnsavedChanges(isDirty: boolean) {
    useEffect(() => {
        if (!isDirty) return;
        const handler = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", handler);
        return () => window.removeEventListener("beforeunload", handler);
    }, [isDirty]);
}

export function StickySaveBar({
    isDirty,
    isSaving = false,
    savedLabel = "All changes saved",
    dirtyLabel = "Unsaved changes",
    meta,
    children,
}: {
    isDirty: boolean;
    isSaving?: boolean;
    savedLabel?: string;
    dirtyLabel?: string;
    meta?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <div className="sticky bottom-3 z-20 rounded-xl bg-white/95 backdrop-blur-sm border border-slate-200/90 shadow-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
                <span
                    className={`inline-flex items-center gap-1.5 font-semibold ${
                        isSaving
                            ? "text-blue-700"
                            : isDirty
                              ? "text-amber-700"
                              : "text-emerald-700"
                    }`}>
                    {isDirty ? (
                        <AlertCircle className="w-3.5 h-3.5" />
                    ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    {isSaving ? "Saving changes..." : isDirty ? dirtyLabel : savedLabel}
                </span>
                {meta && <span className="text-slate-400 hidden sm:inline">|</span>}
                {meta}
            </div>
            <div className="flex flex-wrap items-center gap-2">{children}</div>
        </div>
    );
}
