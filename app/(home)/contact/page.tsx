import type { Metadata } from "next";
import { Building2, Mail, MapPin } from "lucide-react";
import Navbar from "@/components/home/navbar";
import Footer from "@/components/home/footer";
import ContactForm from "@/components/home/contact-form";

export const metadata: Metadata = {
  title: "Contact PetArk | Enterprise and Multi-Branch Veterinary Clinics",
  description:
    "Talk to the PetArk team about Enterprise plans, multi-branch clinics, switching from paper or Excel, or getting set up.",
  alternates: { canonical: "/contact" },
  openGraph: {
    title: "Contact PetArk",
    description: "Talk to us about Enterprise plans and multi-branch clinics.",
    url: "https://usepetark.com/contact",
    siteName: "PetArk",
    type: "website",
  },
};

const details = [
  {
    icon: Building2,
    title: "Enterprise and multi-branch",
    text: "Running several locations or need something tailored? Tell us how your clinic works and we will shape the setup around it.",
  },
  {
    icon: Mail,
    title: "Email",
    text: "hello@usepetark.com",
    href: "mailto:hello@usepetark.com",
  },
  {
    icon: MapPin,
    title: "Office",
    text: "15 Edinco Avenue by NDDC pipeline, Eneka, Port Harcourt, Rivers State",
  },
];

export default function ContactPage() {
  return (
    <main className="min-h-screen bg-pry-clr font-sans text-[#333333]">
      <Navbar />

      <section className="mx-auto max-w-6xl px-5 py-14 sm:py-20">
        <div className="max-w-2xl">
          <h1 className="sec-ff text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Let us talk about your clinic
          </h1>
          <p className="pry-ff mt-3 text-slate-600">
            Questions about Enterprise, switching from paper or Excel, or getting set up? Send us a message and a real
            person will reply.
          </p>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-14">
          <ul className="space-y-6">
            {details.map(({ icon: Icon, title, text, href }) => (
              <li key={title} className="flex gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-green-50 text-[#319C5A]">
                  <Icon size={19} />
                </span>
                <div>
                  <h2 className="sec-ff font-bold text-slate-900">{title}</h2>
                  {href ? (
                    <a href={href} className="pry-ff mt-1 block text-sm text-[#319C5A] hover:underline">
                      {text}
                    </a>
                  ) : (
                    <p className="pry-ff mt-1 text-sm leading-relaxed text-slate-600">{text}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <ContactForm />
        </div>
      </section>

      <Footer />
    </main>
  );
}