"use client";

import { toast } from "sonner";
import { getClinicPatientById, type ClinicPatientRecord } from "@/lib/clinic-patient";
import EditPatientModal from "@/components/clinic/edit-patient-modal";
import { InfoRow, Section, HealthView } from "@/components/patients/info-blocks";

export default function OverviewTab({
    patient,
    onChange,
}: Readonly<{ patient: ClinicPatientRecord; onChange: (p: ClinicPatientRecord) => void }>) {
    const { pet } = patient;

    const refresh = async () => {
        try {
            onChange(await getClinicPatientById(patient._id));
        } catch {
            toast.error("Saved, but couldn't refresh. Please reopen the patient.");
        }
    };

    return (
        <div className="space-y-8">
            <div className="flex justify-end">
                <EditPatientModal patient={patient} onSaved={refresh} />
            </div>

            {/* Pet and owner sit side by side on large screens */}
            <div className="grid lg:grid-cols-2 gap-8 lg:gap-0 lg:divide-x lg:divide-gray-100">
                <div className="lg:pr-8">
                    <Section title="Pet">
                        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5 capitalize">
                            <InfoRow label="Species" value={pet.species} />
                            <InfoRow label="Breed" value={pet.breed} />
                            <InfoRow label="Gender" value={pet.gender} />
                            <InfoRow label="Age" value={pet.age ? `${pet.age} ${pet.ageUnit ?? "yrs"}` : undefined} />
                            <InfoRow label="Color" value={pet.color} />
                            <InfoRow
                                label="Weight"
                                value={pet.weight ? `${pet.weight} ${pet.weightUnit ?? "kg"}` : undefined}
                            />
                        </dl>
                    </Section>
                </div>

                <div className="lg:pl-8">
                    <Section title="Owner">
                        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
                            <InfoRow label="Name" value={patient.owner?.fullname} />
                            <InfoRow label="Phone" value={patient.owner?.phoneNumber} />
                            <div className="sm:col-span-2 min-w-0 wrap-break-word">
                                <InfoRow label="Email" value={patient.owner?.email} />
                            </div>
                        </dl>
                    </Section>
                </div>
            </div>

            <div className="border-t border-gray-100 pt-8">
                <Section title="Registration">
                    <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-5 capitalize">
                        <InfoRow label="Status" value={patient.registrationStatus} />
                        <InfoRow
                            label="Registered"
                            value={
                                patient.registeredAt
                                    ? new Date(patient.registeredAt).toLocaleDateString("en-US", {
                                          month: "short",
                                          day: "numeric",
                                          year: "numeric",
                                      })
                                    : undefined
                            }
                        />
                        <InfoRow
                            label="Fee"
                            value={patient.registrationFee ? `₦${patient.registrationFee.toLocaleString()}` : "None"}
                        />
                        <InfoRow label="Fee waived" value={patient.feeWaived ? "Yes" : "No"} />
                    </dl>
                </Section>
            </div>

            <div className="border-t border-gray-100 pt-8">
                <Section title="Health profile">
                    <HealthView hp={patient.healthProfile} />
                </Section>
            </div>
        </div>
    );
}