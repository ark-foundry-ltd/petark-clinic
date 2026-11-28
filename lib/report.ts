// lib/reports.ts

import api from "@/lib/api";
import { AxiosError } from "axios";

// ─── Date helpers (local time, so Nigeria's UTC+1 doesn't shift the day) ───

export function toLocalISO(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

export function todayISO(): string {
    return toLocalISO(new Date());
}

export function startOfMonthISO(): string {
    const d = new Date();
    return toLocalISO(new Date(d.getFullYear(), d.getMonth(), 1));
}

// ─── Shared types ───────────────────────────────────────────────────────

export type PaymentMethod = "cash" | "transfer" | "pos_card";

export interface ReportDateRange {
    from: string;
    to: string;
}

export interface ReportParams {
    from?: string; // ISO date string — defaults to start of current month on the backend
    to?: string;   // ISO date string — defaults to now on the backend
    locationId?: string;
}

function toError(error: unknown, fallback: string, logLabel: string): Error {
    if (error instanceof AxiosError) {
        console.error(`${logLabel}:`, error.response?.data || error.message);
        return new Error(error.response?.data?.message || error.message || fallback);
    }
    console.error(`${logLabel}:`, error);
    return error instanceof Error ? error : new Error(fallback);
}

// ─── Sales report ───────────────────────────────────────────────────────

export interface SalesByPaymentMethod {
    _id: PaymentMethod;
    revenue: number;
    count: number;
}

export interface SalesByLocation {
    locationId: string | null;
    locationName: string;
    revenue: number;
    count: number;
}

export interface TopSoldItem {
    _id: string;
    name: string;
    quantitySold: number;
    revenue: number;
}

export interface SalesReport {
    range: ReportDateRange;
    totalRevenue: number;
    totalCost: number;
    grossProfit: number;
    salesCount: number;
    avgSaleValue: number;
    voidedCount: number;
    voidedValue: number;
    byPaymentMethod: SalesByPaymentMethod[];
    // Only populated when no locationId is passed — always empty when
    // scoped to a single location, since it'd just be a one-row echo.
    byLocation: SalesByLocation[];
    topItems: TopSoldItem[];
}

export async function getSalesReport(params: ReportParams = {}): Promise<SalesReport> {
    try {
        const response = await api.get("/reports/sales", { params });
        return response.data.data;
    } catch (error) {
        throw toError(error, "Couldn't load the sales report.", "Error fetching sales report");
    }
}

// ─── Inventory movement report ───────────────────────────────────────────

export type MovementType = "purchases" | "sales" | "wastage" | "expiry" | "adjustment" | "return";

export interface MovementSummary {
    quantity: number;
    value: number;
}

export interface InventoryReport {
    range: ReportDateRange;
    movements: Record<MovementType, MovementSummary>;
    currentLowStockCount: number;
}

export async function getInventoryReport(params: ReportParams = {}): Promise<InventoryReport> {
    try {
        const response = await api.get("/reports/inventory", { params });
        return response.data.data;
    } catch (error) {
        throw toError(error, "Couldn't load the inventory report.", "Error fetching inventory report");
    }
}

// ─── Clinic operations report ────────────────────────────────────────────
// NOTE: needs a GET /reports/clinic endpoint. Adjust these fields to match
// whatever your backend actually returns.

export interface ClinicReport {
    range: ReportDateRange;
    appointmentsCount: number;
    visitsCount: number;
    newPatientsCount: number;
}

export async function getClinicReport(params: ReportParams = {}): Promise<ClinicReport> {
    try {
        const response = await api.get("/reports/clinic", { params });
        return response.data.data;
    } catch (error) {
        throw toError(error, "Couldn't load the clinic report.", "Error fetching clinic report");
    }
}

// ─── Combined export ──────────────────────────────────────────────────────

export type ReportType = "sales" | "inventory" | "clinic";
export type ExportFormat = "xlsx" | "csv";

export interface ExportReportsParams extends ReportParams {
    reports: ReportType[];
    format: ExportFormat;
}

export async function exportReports(params: ExportReportsParams): Promise<void> {
    try {
        const response = await api.get("/reports/export", {
            params: { ...params, reports: params.reports.join(",") },
            responseType: "blob",
        });

        const contentDisposition = response.headers["content-disposition"] as string | undefined;
        const filenameMatch = contentDisposition?.match(/filename="(.+)"/);
        const filename = filenameMatch?.[1] ?? `petark-report.${params.format}`;

        const url = window.URL.createObjectURL(new Blob([response.data]));
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
    } catch (error) {
        if (error instanceof AxiosError) {
            console.error("Error exporting reports:", error.response?.data || error.message);
            throw new Error("Failed to export reports");
        }
        console.error("Error exporting reports:", error);
        throw error instanceof Error ? error : new Error("Failed to export reports");
    }
}