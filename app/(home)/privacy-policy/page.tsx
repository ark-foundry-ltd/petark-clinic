import type { Metadata } from "next";
import Navbar from "@/components/home/navbar";
import Footer from "@/components/home/footer";
import PrivacyCard from "@/components/auth/privacy-card";

export const metadata: Metadata = {
  title: "Privacy Policy | PetArk",
  description:
    "How PetArk collects, uses and protects information for veterinary clinics and pet owners, in line with the Nigeria Data Protection Act 2023.",
  alternates: { canonical: "/privacy-policy" },
};

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-pry-clr font-sans text-[#333333]">
      <Navbar />
      <PrivacyCard backLink={null} />
      <Footer />
    </main>
  );
}