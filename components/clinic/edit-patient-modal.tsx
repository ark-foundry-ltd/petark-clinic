// components/clinic/edit-patient-modal.tsx
"use client";

import { useState } from "react";
import { AxiosError } from "axios";
import { Loader2, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import {
    updatePatient,
    updateHealthProfile,
    type ClinicPatientRecord,
    type HealthProfileInput,
    type UpdatePatientPayload,
} from "@/lib/clinic-patient";
import { SPECIES_OPTIONS } from "@/components/clinic/register-patient";
import HealthProfileFields from "@/components/clinic/health-profile-fields";
import { useHasPermission } from "@/hooks/use-has-permission";

const INPUT =
    "border border-gray-200 rounded-lg px-3 py-2 text-sm w-full disabled:bg-gray-50 disabled:text-gray-400";

const toHealth = (p: ClinicPatientRecord): HealthProfileInput => ({
    bloodType: p.healthProfile?.bloodType ?? null,
    allergies: p.healthProfile?.allergies ?? [],
    chronicConditions: p.healthProfile?.chronicConditions ?? [],
    knownDrugReactions: p.healthProfile?.knownDrugReactions ?? [],
    neutered: p.healthProfile?.neutered ?? null,
    microchipNo: p.healthProfile?.microchipNo ?? null,
    notes: p.healthProfile?.notes ?? null,
});

interface EditPatientModalProps {
    patient: ClinicPatientRecord;
    onSaved: () => void; // parent refetches the patient
}

export default function EditPatientModal({ patient, onSaved }: Readonly<EditPatientModalProps>) {
    const canEdit = useHasPermission("edit_patient"); // keep in step with the backend routes' permission
    const [open, setOpen] = useState(false);

    if (!canEdit) return null;

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-sec-clr hover:bg-gray-50 transition"
            >
                <Pencil size={13} /> Edit patient
            </button>
            {/* Mounted only while open, so the form always starts from the latest patient data */}
            {open && (
                <EditPatientForm
                    patient={patient}
                    onClose={() => setOpen(false)}
                    onSaved={() => {
                        setOpen(false);
                        onSaved();
                    }}
                />
            )}
        </>
    );
}

function EditPatientForm({
    patient,
    onClose,
    onSaved,
}: Readonly<{ patient: ClinicPatientRecord; onClose: () => void; onSaved: () => void }>) {
    const { pet, owner } = patient;
    const ownerHasAccount = Boolean(owner?._id);

    // From the backend's `editable` flag; defaults to unlocked, the server still enforces it
    const identityLocked = patient.editable ? !patient.editable.petIdentity : false;

    const [registrationNo, setRegistrationNo] = useState(patient.registrationNo);
    const [petName, setPetName] = useState(pet.name);
    const [species, setSpecies] = useState(pet.species);
    const [gender, setGender] = useState<"male" | "female" | "">(pet.gender ?? "");
    const [breed, setBreed] = useState(pet.breed ?? "");
    const [age, setAge] = useState(pet.age != null ? String(pet.age) : "");
    const [ageUnit, setAgeUnit] = useState<"years" | "months">(pet.ageUnit ?? "years");
    const [color, setColor] = useState(pet.color ?? "");
    const [weight, setWeight] = useState(pet.weight != null ? String(pet.weight) : "");
    const [weightUnit, setWeightUnit] = useState<"kg" | "lbs">(pet.weightUnit ?? "kg");
    const [ownerName, setOwnerName] = useState(owner?.fullname ?? "");
    const [ownerPhone, setOwnerPhone] = useState(owner?.phoneNumber ?? "");
    const [ownerEmail, setOwnerEmail] = useState(owner?.email ?? "");

    const [origHealth] = useState(() => toHealth(patient));
    const [health, setHealth] = useState<HealthProfileInput>(origHealth);

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const speciesOptions =
        !pet.species || SPECIES_OPTIONS.includes(pet.species)
            ? SPECIES_OPTIONS
            : [pet.species, ...SPECIES_OPTIONS];

    const parseNumber = (value: string): number | null | "invalid" => {
        if (value.trim() === "") return null;
        const n = Number(value);
        return Number.isFinite(n) && n >= 0 ? n : "invalid";
    };

    const handleSave = async () => {
        setError(null);

        if (!registrationNo.trim()) return setError("Registration number is required.");
        if (!identityLocked) {
            if (!petName.trim()) return setError("Pet name is required.");
            if (!species) return setError("Species is required.");
        }

        const ageNum = parseNumber(age);
        const weightNum = parseNumber(weight);
        if (ageNum === "invalid") return setError("Age must be a positive number.");
        if (weightNum === "invalid") return setError("Weight must be a positive number.");

        // Send only what actually changed
        const payload: UpdatePatientPayload = {};
        if (registrationNo.trim() !== patient.registrationNo) payload.registrationNo = registrationNo.trim();
        if (!identityLocked) {
            if (petName.trim() !== pet.name) payload.petName = petName.trim();
            if (species !== pet.species) payload.species = species;
            if (gender !== (pet.gender ?? "")) payload.gender = gender;
            if (breed.trim() !== (pet.breed ?? "")) payload.breed = breed.trim();
            if (color.trim() !== (pet.color ?? "")) payload.color = color.trim();
        }
        if (age.trim() !== (pet.age != null ? String(pet.age) : "")) payload.age = ageNum;
        if (ageUnit !== (pet.ageUnit ?? "years")) payload.ageUnit = ageUnit;
        if (weight.trim() !== (pet.weight != null ? String(pet.weight) : "")) payload.weight = weightNum;
        if (weightUnit !== (pet.weightUnit ?? "kg")) payload.weightUnit = weightUnit;

        if (!ownerHasAccount) {
            if (ownerName.trim() !== (owner?.fullname ?? "")) {
                if (!ownerName.trim()) return setError("Owner name is required.");
                payload.fullname = ownerName.trim();
            }
            if (ownerPhone.trim() !== (owner?.phoneNumber ?? "")) {
                if (!ownerPhone.trim()) return setError("Owner phone number is required.");
                payload.phoneNumber = ownerPhone.trim();
            }
            if (ownerEmail.trim() !== (owner?.email ?? "")) payload.email = ownerEmail.trim();
        }

        const healthChanges: HealthProfileInput = {};
        (Object.keys(health) as (keyof HealthProfileInput)[]).forEach((k) => {
            if (JSON.stringify(health[k]) !== JSON.stringify(origHealth[k])) {
                (healthChanges as Record<string, unknown>)[k] = health[k];
            }
        });

        const tasks: { label: string; run: () => Promise<unknown> }[] = [];
        if (Object.keys(payload).length) {
            tasks.push({ label: "Patient details", run: () => updatePatient(patient._id, payload) });
        }
        if (Object.keys(healthChanges).length) {
            tasks.push({ label: "Health profile", run: () => updateHealthProfile(patient._id, healthChanges) });
        }

        if (!tasks.length) return setError("You haven't changed anything.");

        setSaving(true);
        const results = await Promise.allSettled(tasks.map((t) => t.run()));
        const failures = results.flatMap((r, i) => {
            if (r.status !== "rejected") return [];
            const data = r.reason instanceof AxiosError ? r.reason.response?.data : null;
            return [`${tasks[i].label}: ${data?.error ?? data?.message ?? "couldn't be saved."}`];
        });
        setSaving(false);

        if (failures.length) return setError(failures.join(" ")); // stay open, nothing typed is lost
        toast.success("Patient updated successfully!");
        onSaved();
    };

    return (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4 pry-ff">
            <div className="bg-pry-clr rounded-xl shadow-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between p-6 border-b border-gray-100">
                    <h2 className="text-lg font-bold text-sec-clr">Edit patient</h2>
                    <button onClick={onClose} disabled={saving} aria-label="Close">
                        <X className="w-5 h-5 text-gray-400 hover:text-gray-600" />
                    </button>
                </div>

                <div className="p-6 space-y-6">
                    {error && (
                        <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg p-3">
                            {error}
                        </div>
                    )}

                    <div>
                        <h3 className="font-semibold text-sec-clr mb-3">Registration number</h3>
                        <input
                            value={registrationNo}
                            onChange={(e) => setRegistrationNo(e.target.value)}
                            className={`${INPUT} md:w-1/2`}
                        />
                        <p className="text-xs text-gray-400 mt-1">Must be unique for this clinic.</p>
                    </div>

                    <div>
                        <h3 className="font-semibold text-sec-clr mb-3">Pet details</h3>
                        {identityLocked && (
                            <p className="text-xs text-gray-500 mb-3">
                                This pet belongs to its owner&apos;s account, so only the owner can change its name,
                                species, breed, colour and gender. Age and weight can still be updated.
                            </p>
                        )}
                        <div className="grid gap-3 md:grid-cols-2">
                            <input
                                value={petName}
                                onChange={(e) => setPetName(e.target.value)}
                                placeholder="Pet name"
                                disabled={identityLocked}
                                className={INPUT}
                            />
                            <select
                                value={species}
                                onChange={(e) => setSpecies(e.target.value)}
                                disabled={identityLocked}
                                className={`${INPUT} text-gray-700`}
                            >
                                {speciesOptions.map((s) => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                            <select
                                value={gender}
                                onChange={(e) => setGender(e.target.value as "male" | "female" | "")}
                                disabled={identityLocked}
                                className={`${INPUT} text-gray-700`}
                            >
                                <option value="">Gender not set</option>
                                <option value="male">Male</option>
                                <option value="female">Female</option>
                            </select>
                            <input
                                value={breed}
                                onChange={(e) => setBreed(e.target.value)}
                                placeholder="Breed"
                                disabled={identityLocked}
                                className={INPUT}
                            />
                            <div className="flex gap-2">
                                <input type="number" min={0} value={age} onChange={(e) => setAge(e.target.value)} placeholder="Age" className={`${INPUT} flex-1`} />
                                <select value={ageUnit} onChange={(e) => setAgeUnit(e.target.value as "years" | "months")} className="border border-gray-200 rounded-lg px-2 py-2 text-sm text-gray-600">
                                    <option value="years">yrs</option>
                                    <option value="months">mos</option>
                                </select>
                            </div>
                            <input
                                value={color}
                                onChange={(e) => setColor(e.target.value)}
                                placeholder="Color"
                                disabled={identityLocked}
                                className={INPUT}
                            />
                            <div className="flex gap-2">
                                <input type="number" min={0} value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="Weight" className={`${INPUT} flex-1`} />
                                <select value={weightUnit} onChange={(e) => setWeightUnit(e.target.value as "kg" | "lbs")} className="border border-gray-200 rounded-lg px-2 py-2 text-sm text-gray-600">
                                    <option value="kg">kg</option>
                                    <option value="lbs">lbs</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <div>
                        <h3 className="font-semibold text-sec-clr mb-3">Owner details</h3>
                        {ownerHasAccount ? (
                            <p className="text-sm text-gray-500 bg-gray-50 rounded-lg p-3">
                                {owner?.fullname} has a PetArk account, so only they can change their name, phone number or email.
                            </p>
                        ) : (
                            <div className="grid gap-3 md:grid-cols-2">
                                <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Owner name" className={INPUT} />
                                <input value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} placeholder="Phone number" className={INPUT} />
                                <input value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} placeholder="Email (optional)" className={`${INPUT} md:col-span-2`} />
                            </div>
                        )}
                    </div>

                    <div>
                        <h3 className="font-semibold text-sec-clr mb-3">Health profile</h3>
                        <HealthProfileFields value={health} onChange={setHealth} />
                    </div>
                </div>

                <div className="flex justify-end gap-3 p-6 border-t border-gray-100">
                    <button onClick={onClose} disabled={saving} className="px-4 py-2 rounded-lg text-sm font-medium text-gray-500 hover:bg-gray-50">
                        Cancel
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="px-4 py-2 bg-acc-clr text-pry-clr rounded-lg text-sm font-medium hover:opacity-90 transition flex items-center gap-2 disabled:opacity-50"
                    >
                        {saving ? (<><Loader2 className="w-4 h-4 animate-spin" /> Saving...</>) : "Save changes"}
                    </button>
                </div>
            </div>
        </div>
    );
}