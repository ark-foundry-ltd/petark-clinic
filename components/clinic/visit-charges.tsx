// components/clinic/visit-charges.tsx
"use client";

import { useState } from "react";
import { Check, Loader2, Pencil, Plus, Receipt, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
    addVisitCharge,
    deleteVisitCharge,
    updateVisitCharge,
    type ChargeInput,
    type ChargesResult,
    type Visit,
    type VisitCharge,
} from "@/lib/visit";
import { useHasPermission } from "@/hooks/use-has-permission";

const CARD = "bg-pry-clr rounded-xl border border-gray-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)]";
const INPUT = "border border-gray-200 rounded-lg px-3 py-2 text-sm w-full";
const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;

const EMPTY = { description: "", quantity: "1", unitPrice: "" };

// Returns the cleaned values, or a message to show the user
function parseDraft(d: typeof EMPTY): ChargeInput | string {
    const description = d.description.trim();
    const quantity = Number(d.quantity);
    const unitPrice = Number(d.unitPrice);
    if (!description) return "Describe what the charge is for.";
    if (!Number.isFinite(quantity) || quantity <= 0) return "Quantity must be more than 0.";
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) return "Enter the price for one item.";
    return { description, quantity, unitPrice };
}

interface VisitChargesProps {
    visit: Visit;
    onChange: (updated: Visit) => void;
}

export default function VisitCharges({ visit, onChange }: Readonly<VisitChargesProps>) {
    const canManage = useHasPermission("manage_visit_charges");
    const [draft, setDraft] = useState(EMPTY);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const charges = visit.otherCharges ?? [];
    const locked = visit.paymentStatus !== "unpaid";
    const editable = canManage && !locked;

    const total = visit.billing?.total ?? 0;
    const chargesTotal = visit.billing?.chargesTotal ?? 0;
    const servicesTotal = visit.billing?.servicesTotal ?? total - chargesTotal;

    // Nothing to show to someone who can't add charges
    if (charges.length === 0 && !editable) return null;

    const preview = Math.round((Number(draft.quantity) || 0) * (Number(draft.unitPrice) || 0) * 100) / 100;

    async function run(action: () => Promise<ChargesResult>, okMessage: string): Promise<boolean> {
        setBusy(true);
        try {
            const result = await action();
            onChange({ ...visit, otherCharges: result.otherCharges, billing: result.billing });
            toast.success(okMessage);
            return true;
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Something went wrong");
            return false;
        } finally {
            setBusy(false);
        }
    }

    async function submit() {
        const parsed = parseDraft(draft);
        if (typeof parsed === "string") {
            toast.error(parsed);
            return;
        }
        const ok = await run(
            () =>
                editingId
                    ? updateVisitCharge(visit._id, editingId, parsed)
                    : addVisitCharge(visit._id, parsed),
            editingId ? "Charge updated" : "Charge added"
        );
        if (ok) {
            setDraft(EMPTY);
            setEditingId(null);
        }
    }

    function startEdit(c: VisitCharge) {
        setEditingId(c._id);
        setDraft({ description: c.description, quantity: String(c.quantity), unitPrice: String(c.unitPrice) });
    }

    function cancelEdit() {
        setEditingId(null);
        setDraft(EMPTY);
    }

    async function remove(c: VisitCharge) {
        if (editingId === c._id) cancelEdit();
        await run(() => deleteVisitCharge(visit._id, c._id), "Charge removed");
    }

    return (
        <section className={CARD}>
            <header className="flex items-center gap-2.5 px-5 py-3.5 border-b border-gray-100">
                <span className="text-gray-400">
                    <Receipt size={17} />
                </span>
                <h2 className="text-sm font-semibold text-gray-900">Other charges</h2>
                <span className="ml-auto text-xs text-gray-500">Billed to the owner</span>
            </header>

            <div className="p-5 space-y-4">
                {charges.length > 0 && (
                    <ul className="divide-y divide-gray-100">
                        {charges.map((c) => (
                            <li key={c._id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                                <div className="min-w-0">
                                    <p className="text-sm text-gray-800 wrap-break-word">{c.description}</p>
                                    <p className="text-xs text-gray-500 tabular-nums">
                                        {c.quantity} × {naira(c.unitPrice)}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-sm font-medium text-gray-900 tabular-nums">{naira(c.total)}</span>
                                    {editable && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => startEdit(c)}
                                                disabled={busy}
                                                aria-label={`Edit ${c.description}`}
                                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                            >
                                                <Pencil size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => remove(c)}
                                                disabled={busy}
                                                aria-label={`Remove ${c.description}`}
                                                className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-50"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                )}

                {charges.length > 0 && (
                    <dl className="space-y-1.5 rounded-lg bg-gray-50 ring-1 ring-gray-200/70 px-4 py-3 text-sm">
                        <div className="flex justify-between">
                            <dt className="text-gray-500">Services</dt>
                            <dd className="tabular-nums text-gray-800">{naira(servicesTotal)}</dd>
                        </div>
                        <div className="flex justify-between">
                            <dt className="text-gray-500">Other charges</dt>
                            <dd className="tabular-nums text-gray-800">{naira(chargesTotal)}</dd>
                        </div>
                        <div className="flex justify-between pt-1.5 border-t border-gray-200 font-semibold">
                            <dt className="text-gray-900">Owner pays</dt>
                            <dd className="tabular-nums text-gray-900">{naira(total)}</dd>
                        </div>
                    </dl>
                )}

                {locked && charges.length > 0 && (
                    <p className="text-xs text-gray-500">Payment has started, so these charges are locked.</p>
                )}

                {editable && (
                    <div className="space-y-3 pt-1">
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">
                                {editingId ? "Edit charge" : "Add a charge"}
                            </label>
                            <input
                                value={draft.description}
                                onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                                maxLength={120}
                                placeholder="e.g. Syringes, gloves, bandage"
                                className={INPUT}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Quantity</label>
                                <input
                                    type="number"
                                    min={0}
                                    step="any"
                                    value={draft.quantity}
                                    onChange={(e) => setDraft((d) => ({ ...d, quantity: e.target.value }))}
                                    className={INPUT}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Price each (₦)</label>
                                <input
                                    type="number"
                                    min={0}
                                    step="any"
                                    value={draft.unitPrice}
                                    onChange={(e) => setDraft((d) => ({ ...d, unitPrice: e.target.value }))}
                                    className={INPUT}
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-between gap-3">
                            <span className="text-xs text-gray-500 tabular-nums">
                                {preview > 0 ? `Line total: ${naira(preview)}` : ""}
                            </span>
                            <div className="flex gap-2">
                                {editingId && (
                                    <button
                                        type="button"
                                        onClick={cancelEdit}
                                        disabled={busy}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                                    >
                                        <X size={14} /> Cancel
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={submit}
                                    disabled={busy}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-acc-clr text-pry-clr text-sm font-medium hover:opacity-90 transition disabled:opacity-50"
                                >
                                    {busy ? (
                                        <Loader2 size={14} className="animate-spin" />
                                    ) : editingId ? (
                                        <Check size={14} />
                                    ) : (
                                        <Plus size={14} />
                                    )}
                                    {editingId ? "Save changes" : "Add charge"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}