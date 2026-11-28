// components/reports/export-modal.tsx
"use client";

import { useEffect, useState } from "react";
import { Loader2 as Loader2Icon, X } from "lucide-react";
import {
    exportReports,
    todayISO,
    type ReportType,
    type ExportFormat,
    type ReportDateRange,
} from "@/lib/report";

interface ExportModalProps {
    defaultRange: ReportDateRange;
    locationId?: string;
    clinicOnly: boolean;
    onClose: () => void;
}

export default function ExportModal({
    defaultRange,
    locationId,
    clinicOnly,
    onClose,
}: Readonly<ExportModalProps>) {
    const [from, setFrom] = useState(defaultRange.from);
    const [to, setTo] = useState(defaultRange.to);
    const [types, setTypes] = useState<ReportType[]>(clinicOnly ? ["clinic"] : ["sales"]);
    const [format, setFormat] = useState<ExportFormat>("xlsx");
    const [exporting, setExporting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Close on Escape
    useEffect(() => {
        function onKey(e: KeyboardEvent) {
            if (e.key === "Escape" && !exporting) onClose();
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose, exporting]);

    const options: { type: ReportType; label: string }[] = [
        ...(clinicOnly
            ? []
            : [
                  { type: "sales" as const, label: "Sales" },
                  { type: "inventory" as const, label: "Inventory" },
              ]),
        { type: "clinic" as const, label: "Clinic Operations" },
    ];

    function toggle(t: ReportType) {
        setTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
    }

    const rangeInvalid = !from || !to || new Date(from) > new Date(to);
    const invalid = rangeInvalid || types.length === 0;

    async function handleDownload() {
        if (invalid) return;
        setExporting(true);
        setError(null);
        try {
            await exportReports({ reports: types, format, from, to, locationId });
            onClose();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Export failed.");
        } finally {
            setExporting(false);
        }
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            onClick={() => !exporting && onClose()}
            role="presentation"
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="export-title"
                className="w-full max-w-md rounded-2xl bg-pry-clr p-5 pry-ff shadow-xl"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="mb-4 flex items-center justify-between">
                    <h3 id="export-title" className="text-base font-semibold text-slate-800">
                        Download report
                    </h3>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={exporting}
                        aria-label="Close"
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-50 hover:text-slate-600 disabled:opacity-50"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Date range */}
                <div className="mb-1 flex gap-3">
                    <div className="flex-1">
                        <label htmlFor="export-from" className="mb-1 block text-xs font-medium text-slate-500">
                            From
                        </label>
                        <input
                            id="export-from"
                            type="date"
                            value={from}
                            max={to || todayISO()}
                            onChange={(e) => setFrom(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-acc-clr"
                        />
                    </div>
                    <div className="flex-1">
                        <label htmlFor="export-to" className="mb-1 block text-xs font-medium text-slate-500">
                            To
                        </label>
                        <input
                            id="export-to"
                            type="date"
                            value={to}
                            min={from || undefined}
                            max={todayISO()}
                            onChange={(e) => setTo(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-acc-clr"
                        />
                    </div>
                </div>
                {from && to && rangeInvalid && (
                    <p className="mb-2 text-xs text-red-500">Start date must be before end date.</p>
                )}

                {/* Report types */}
                <fieldset className="mb-4 mt-4">
                    <legend className="mb-2 text-xs font-medium text-slate-500">Reports to include</legend>
                    <div className="flex flex-wrap gap-4">
                        {options.map((o) => (
                            <label key={o.type} className="flex items-center gap-1.5 text-sm text-slate-600">
                                <input
                                    type="checkbox"
                                    checked={types.includes(o.type)}
                                    onChange={() => toggle(o.type)}
                                    className="rounded border-slate-300 text-acc-clr focus:ring-acc-clr"
                                />
                                {o.label}
                            </label>
                        ))}
                    </div>
                    {types.length === 0 && (
                        <p className="mt-2 text-xs text-red-500">Select at least one report.</p>
                    )}
                </fieldset>

                {/* Format */}
                <div className="mb-4">
                    <label htmlFor="export-format" className="mb-1 block text-xs font-medium text-slate-500">
                        Format
                    </label>
                    <select
                        id="export-format"
                        value={format}
                        onChange={(e) => setFormat(e.target.value as ExportFormat)}
                        className="rounded-lg border border-slate-200 bg-pry-clr px-2.5 py-1.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-acc-clr"
                    >
                        <option value="xlsx">XLSX</option>
                        <option value="csv">CSV</option>
                    </select>
                </div>

                {error && <p className="mb-3 text-sm text-red-500">{error}</p>}

                <div className="flex justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={exporting}
                        className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleDownload}
                        disabled={exporting || invalid}
                        className="flex items-center gap-2 rounded-lg bg-acc-clr px-4 py-2 text-sm font-medium text-pry-clr hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {exporting && <Loader2Icon className="h-3.5 w-3.5 animate-spin" />}
                        Download
                    </button>
                </div>
            </div>
        </div>
    );
}