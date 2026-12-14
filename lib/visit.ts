// lib/visit.ts

import api from "./api";
import axiosError from "axios";
import { type ClinicService } from "./user";

export type CustomVitalValue = number | string | null;

export interface CustomVitalField {
    _id: string;
    label: string;
    unit: string;
    type: "number" | "text";
    archived?: boolean;
}

interface Vitals {
    weight: number | null;
    temp: number | null;
    pulse: number | null;
    respiration: number | null;
    appetite: "normal" | "reduced" | "increased" | "absent" | null;
    activity: "active" | "lethargic" | "hyperactive" | "normal" | null;
    // Older visits have no `custom`, so always read it as `vitals.custom ?? {}`
    custom?: Record<string, CustomVitalValue>;
}

interface Billing {
    total: number;
    servicesTotal?: number;
    chargesTotal?: number;
}

export interface VisitCharge {
    _id: string;
    description: string;
    quantity: number;
    unitPrice: number;
    total: number;
    addedAt?: string;
}

export type PaymentMethod = "cash" | "transfer" | "pos_card";

interface FollowUp {
    serviceId: string | null;
    serviceName: string;
    date: string | null;
    time: string | null;
    notes: string;
    createdAt: string;
}

interface Pet {
    _id: string;
    name: string;
    species: string;
    breed: string;
    age: string;
    weight: string;
    gender: "male" | "female";
    photo?: string;
}

interface Vet {
    _id: string;
    name?: string;
}

interface SOAP {
    subjective: string;
    objective: string;
    assessment: string;
    plan: string;
}

export interface CompleteVisitPayload {
    soap: {
        subjective?: string;
        objective: string;
        assessment: string;
        plan: string;
    };
}

interface ApiVisitResponse {
    _id: string;
    appointmentId: string;
    petId: string;
    userId: string;
    clinicId: string;
    vetId: string | null;
    status: "in-progress" | "completed";
    vitals: Vitals;
    soap: SOAP;
    servicesProvided?: string[] | ClinicService[];
    selectedServices?: ClinicService[];
    followUps: FollowUp[];
    billing: Billing;
    otherCharges?: VisitCharge[];
    paymentStatus: "unpaid" | "paid";
    paymentMethod?: PaymentMethod;
    paidBy?: string;
    createdAt: string;
    completedAt: string | null;
    paidAt: string | null;
    pet: Pet;
    vet?: Vet;
}


export interface Visit extends ApiVisitResponse {
    administeredBy: string;
}

interface GetVisitResponse {
    status: string;
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    results: number;
    data: ApiVisitResponse[];
}

export interface CreateVisitPayload {
    appointmentId?: string;
    clinicPatientId?: string;
    vetId?: string;
    servicesProvided?: string[];
    vitals?: Partial<Vitals>;
    chiefComplaint?: string;
    followUps?: Omit<FollowUp, "createdAt">[];
}

interface CreateVisitResponse {
    status: string;
    data: ApiVisitResponse;
}

export interface UpdateVisitVitalsPayload {
    vitals?: Partial<Vitals>;
}

// The backend returns the visit directly as `data` (not `data.visit`)
interface UpdateVisitVitalsResponse {
    status: string;
    data: ApiVisitResponse;
}

export interface MarkVisitPaidPayload {
    paymentMethod: PaymentMethod;
}

export interface VitalsTrendPoint {
    date: string;
    label: string;
    temp: number | null;
    pulse: number | null;
    respiration: number | null;
    appetite: string | null;
    activity: string | null;
    diagnosis: string | null;
}

export interface WeightTrendPoint {
    date: string;
    label: string;
    weight: number | null;
    diagnosis: string | null;
}

export interface PetTrendsResponse {
    status: string;
    results: number;
    data: {
        vitalsTrend: VitalsTrendPoint[];
        weightTrend: WeightTrendPoint[];
    };
}

export type PetTrends = PetTrendsResponse["data"];

// What getPetTrends hands back: either the data, or "this plan doesn't include it".
// Locked is a normal outcome, not an error.
export type PetTrendsResult =
    | { locked: true; requiredPlan: string }
    | { locked: false; data: PetTrends };

// What the API actually sends. Below the required plan it is a normal 200 with
// locked: true and data: null (see softPlanGate on the backend).
interface PetTrendsApiResponse {
    status: string;
    locked?: boolean;
    requiredPlan?: string;
    results?: number;
    data: PetTrends | null;
}

// ─── API Functions ─────────────────────────────────────────────────────────

export async function createVisit(payload: CreateVisitPayload): Promise<ApiVisitResponse> {
    try {
        const response = await api.post<CreateVisitResponse>("/visit", payload);
        return response.data.data;
    } catch (error) {
        if (axiosError.isAxiosError(error)) {
            throw new Error(error.response?.data?.message || "Failed to create visit");
        }
        throw new Error("An unexpected error occurred while creating visit");
    }
}

export async function updateVisitVitals(
    visitId: string,
    payload: UpdateVisitVitalsPayload
): Promise<ApiVisitResponse> {
    try {
        const response = await api.patch<UpdateVisitVitalsResponse>(
            `/visit/vitals/${visitId}`,
            payload
        );
        return response.data.data;
    } catch (error) {
        if (axiosError.isAxiosError(error)) {
            throw new Error(error.response?.data?.message || "Failed to update visit");
        }
        throw new Error("An unexpected error occurred while updating visit");
    }
}

export async function getVisit(): Promise<Visit[]> {
    try {
        const response = await api.get<GetVisitResponse>("/visit/clinic");

        const visits: Visit[] = response.data.data.map((visit: ApiVisitResponse) => ({
            ...visit,
            administeredBy: visit.vetId ? "Vet" : "Clinic",
        }));

        return visits;
    } catch (error) {
        if (axiosError.isAxiosError(error)) {
            throw new Error(error.response?.data?.message || "Failed to fetch visit");
        }
        throw new Error("An unexpected error occurred while fetching visit");
    }
}

// ─── Custom vital fields ───────────────────────────────────────────────────

export async function getCustomVitalFields(): Promise<CustomVitalField[]> {
    try {
        const response = await api.get<{ status: string; data: { fields: CustomVitalField[] } }>(
            "/visit/vitals-fields"
        );
        return response.data.data.fields;
    } catch (error) {
        if (axiosError.isAxiosError(error)) {
            throw new Error(error.response?.data?.message || "Failed to load custom vital fields");
        }
        throw new Error("An unexpected error occurred while loading custom vital fields");
    }
}

export async function addCustomVitalField(payload: {
    label: string;
    unit?: string;
    type: "number" | "text";
}): Promise<CustomVitalField> {
    try {
        const response = await api.post<{ status: string; data: { field: CustomVitalField } }>(
            "/visit/vitals-fields",
            payload
        );
        return response.data.data.field;
    } catch (error) {
        if (axiosError.isAxiosError(error)) {
            throw new Error(error.response?.data?.message || "Failed to add custom field");
        }
        throw new Error("An unexpected error occurred while adding the custom field");
    }
}

export async function archiveCustomVitalField(fieldId: string): Promise<void> {
    try {
        await api.delete(`/visit/vitals-fields/${fieldId}`);
    } catch (error) {
        if (axiosError.isAxiosError(error)) {
            throw new Error(error.response?.data?.message || "Failed to remove custom field");
        }
        throw new Error("An unexpected error occurred while removing the custom field");
    }
}

// ─── Helper Functions ──────────────────────────────────────────────────────

export function getAdministeredByDisplay(visit: Visit): string {
    if (visit.vetId && visit.vet?.name) {
        return `Dr. ${visit.vet.name}`;
    }
    if (visit.vetId) {
        return "Vet";
    }
    return "Clinic Staff";
}

export async function completeVisit(
    visitId: string,
    payload: CompleteVisitPayload
): Promise<ApiVisitResponse> {
    try {
        const response = await api.patch<{ status: string; data: ApiVisitResponse }>(
            `/visit/complete/${visitId}`,
            payload
        );
        return response.data.data;
    } catch (error) {
        if (axiosError.isAxiosError(error)) {
            throw new Error(error.response?.data?.message || "Failed to complete visit");
        }
        throw new Error("An unexpected error occurred while completing visit");
    }
}

export async function markVisitPaid(
    visitId: string,
    payload: MarkVisitPaidPayload
): Promise<ApiVisitResponse> {
    try {
        const response = await api.patch<{ status: string; data: ApiVisitResponse }>(
            `/visit/${visitId}/mark-paid`,
            payload
        );
        return response.data.data;
    } catch (error) {
        if (axiosError.isAxiosError(error)) {
            throw new Error(error.response?.data?.message || "Failed to mark visit as paid");
        }
        throw new Error("An unexpected error occurred while marking visit as paid");
    }
}

export async function getPetTrends(petId: string): Promise<PetTrendsResult> {
    try {
        const response = await api.get<PetTrendsApiResponse>(`/visit/pro/trends/${petId}`);
        const body = response.data;

        // Plan doesn't include trends: a locked state, not an error
        if (body.locked) {
            return { locked: true, requiredPlan: body.requiredPlan ?? "pro" };
        }

        if (!body.data) {
            throw new Error("Trends are unavailable right now");
        }

        return { locked: false, data: body.data };
    } catch (error) {
        if (axiosError.isAxiosError(error)) {
            throw new Error(error.response?.data?.message || "Failed to fetch pet trends");
        }
        if (error instanceof Error) throw error;
        throw new Error("An unexpected error occurred while fetching trends");
    }
}

export async function getCurrentVisitForPatient(clinicPatientId: string): Promise<ApiVisitResponse | null> {
    try {
        const response = await api.get<{ status: string; data: ApiVisitResponse | null }>(
            `/visit/patient/${clinicPatientId}/current`
        );
        return response.data.data;
    } catch (error) {
        if (axiosError.isAxiosError(error)) {
            throw new Error(error.response?.data?.message || "Failed to check for an existing visit");
        }
        throw new Error("An unexpected error occurred while checking for an existing visit");
    }
}

export function getVisitTotal(visit: Visit | null | undefined): number {
    if (!visit) return 0;

    // Prefer the total the backend calculated
    if (typeof visit.billing?.total === "number") return visit.billing.total;

    // Fall back to summing populated services
    const services: unknown[] = visit.selectedServices ?? visit.servicesProvided ?? [];
    return services.reduce<number>((sum, s) => {
        if (typeof s === "string") return sum;
        return sum + ((s as ClinicService).price ?? 0);
    }, 0);
}

// ─── Other charges ─────────────────────────────────────────────────────────

export interface ChargeInput {
    description: string;
    quantity: number;
    unitPrice: number;
}

export interface ChargesResult {
    otherCharges: VisitCharge[];
    billing: Visit["billing"];
}

export async function addVisitCharge(visitId: string, payload: ChargeInput): Promise<ChargesResult> {
    try {
        const response = await api.post<{ status: string; data: ChargesResult }>(
            `/visit/${visitId}/charges`,
            payload
        );
        return response.data.data;
    } catch (error) {
        if (axiosError.isAxiosError(error)) {
            throw new Error(error.response?.data?.message || "Failed to add charge");
        }
        throw new Error("An unexpected error occurred while adding the charge");
    }
}

export async function updateVisitCharge(
    visitId: string,
    chargeId: string,
    payload: Partial<ChargeInput>
): Promise<ChargesResult> {
    try {
        const response = await api.patch<{ status: string; data: ChargesResult }>(
            `/visit/${visitId}/charges/${chargeId}`,
            payload
        );
        return response.data.data;
    } catch (error) {
        if (axiosError.isAxiosError(error)) {
            throw new Error(error.response?.data?.message || "Failed to update charge");
        }
        throw new Error("An unexpected error occurred while updating the charge");
    }
}

export async function deleteVisitCharge(visitId: string, chargeId: string): Promise<ChargesResult> {
    try {
        const response = await api.delete<{ status: string; data: ChargesResult }>(
            `/visit/${visitId}/charges/${chargeId}`
        );
        return response.data.data;
    } catch (error) {
        if (axiosError.isAxiosError(error)) {
            throw new Error(error.response?.data?.message || "Failed to remove charge");
        }
        throw new Error("An unexpected error occurred while removing the charge");
    }
}