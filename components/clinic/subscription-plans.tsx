// components/clinic/subscription-plans.tsx

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
    initiateSubscriptionUpgrade,
    previewCredit,
    PLAN_PRICING,
    AUTO_RENEW_CONSENT_TEXT,
    type SubscriptionPlan,
    type PurchasablePlan,
    type BillingCycle,
} from "@/lib/subscription";
import { useSubscription } from "@/hooks/use-subscription";
import AutoRenewalCard from "@/components/clinic/auto-renewal-card";
import {
    Check,
    X,
    Loader2,
    Zap,
    Layers,
    Rocket,
    Sparkles,
    Building2,
    Gift,
    Stethoscope,
    HeartPulse,
} from "lucide-react";

type Track = "full" | "cms";

interface PlanDefinition {
    id: SubscriptionPlan;
    name: string;
    icon: typeof Zap;
    tagline: string;
    features: string[];
    // Shown struck-out so clinics see exactly what the CMS-only plans leave out
    notIncluded?: string[];
    purchasable: boolean;
    highlighted?: boolean;
    // Which side of the switch shows this card
    track: "both" | Track;
}

const PLANS: PlanDefinition[] = [
  {
    id: "free",
    name: "Free",
    icon: Zap,
    tagline: "Get to know PetArk with the essentials of clinic management",
    features: [
      "1 staff account",
      "Primary clinic location",
      "Appointment management",
      "Manual SOAP notes",
      "Pet profiles and visit history",
      "Unlimited patients",
      "10 treatments per month",
      "10 reminders per month",
      "Self-service help center and setup guides",
    ],
    purchasable: false,
    track: "both",
  },
  {
    id: "starter",
    name: "Starter",
    icon: Layers,
    tagline: "For small clinics moving from paper to digital records",
    features: [
      "Up to 3 staff accounts",
      "Up to 3 custom roles",
      "Primary clinic location",
      "Unlimited patients",
      "25 inventory SKUs",
      "80 treatments per month",
      "160 reminders per month",
      "Lab results access",
      "Inventory and point of sale (POS)",
      "Treatment and visit summaries",
      "Basic clinic, sales and inventory reports",
      "Email support during business hours",
      "Onboarding checklist and Excel/CSV import template",
      "Everything in Free",
    ],
    purchasable: true,
    track: "full",
  },
  {
    id: "cms_starter",
    name: "CMS Starter",
    icon: Stethoscope,
    tagline: "Clinic management only, for small clinics that don't need inventory or POS",
    features: [
      "Up to 3 staff accounts",
      "Up to 3 custom roles",
      "Primary clinic location",
      "Unlimited patients",
      "80 treatments per month",
      "160 reminders per month",
      "Lab results access",
      "Treatment and visit summaries",
      "Basic clinic report",
      "Email support during business hours",
      "Onboarding checklist and Excel/CSV import template",
      "Everything in Free",
    ],
    notIncluded: ["Inventory and point of sale (POS)", "Sales and inventory reports"],
    purchasable: true,
    track: "cms",
  },
  {
    id: "standard",
    name: "Standard",
    icon: Rocket,
    tagline: "For growing clinics that need more capacity and hands-on help",
    features: [
      "Up to 8 staff accounts",
      "Up to 8 custom roles",
      "1 additional branch",
      "Unlimited patients",
      "100 inventory SKUs",
      "160 treatments per month",
      "300 reminders per month",
      "Lab results",
      "Drug dosage calculator",
      "Receive referrals from other clinics",
      "Priority support",
      "Guided onboarding session",
      "Assisted Excel/CSV data migration",
      "Everything in Starter",
    ],
    purchasable: true,
    highlighted: true,
    track: "full",
  },
  {
    id: "cms_standard",
    name: "CMS Standard",
    icon: HeartPulse,
    tagline: "Clinic management only, with more capacity and referrals for growing clinics",
    features: [
      "Up to 8 staff accounts",
      "Up to 8 custom roles",
      "Primary clinic location",
      "Unlimited patients",
      "160 treatments per month",
      "300 reminders per month",
      "Lab results",
      "Drug dosage calculator",
      "Receive referrals from other clinics",
      "Priority support",
      "Guided onboarding session",
      "Assisted Excel/CSV data migration",
      "Everything in CMS Starter",
    ],
    notIncluded: [
      "Inventory and point of sale (POS)",
      "Sales and inventory reports",
      "Additional branches",
    ],
    purchasable: true,
    highlighted: true,
    track: "cms",
  },
  {
    id: "pro",
    name: "Pro",
    icon: Sparkles,
    tagline: "For busy, multi-branch clinics that need advanced tools and no limits",
    features: [
      "Up to 15 staff accounts",
      "Up to 15 custom roles",
      "Up to 2 additional branches",
      "Unlimited patients",
      "Unlimited inventory and POS",
      "Unlimited treatments",
      "Unlimited reminders (fair use)",
      "Vitals trends",
      "Revenue and appointment analytics",
      "Cross-clinic referrals",
      "Dedicated onboarding and managed data migration",
      "Staff training and go-live assistance",
      "Same-day support for standard issues",
      "Everything in Standard",
    ],
    purchasable: true,
    track: "both",
  },
//   {
//     id: "enterprise",
//     name: "Enterprise",
//     icon: Building2,
//     tagline: "For multi-location and franchise clinics",
//     features: [
//       "Unlimited staff accounts",
//       "Unlimited custom roles",
//       "Unlimited branches",
//       "Unlimited patients",
//       "Unlimited inventory & POS",
//       "Unlimited treatments",
//       "Unlimited reminders",
//       "Lab results",
//       "Drug dosage calculator",
//       "Custom pricing",
//       "Dedicated support",
//       "Custom enterprise solutions",
//     ],
//     purchasable: false,
//     track: "both",
//   },
];

// CMS-only plan -> the full-platform plan that adds inventory & POS.
// Moving up is a normal purchase of that plan at its full price.
const IMS_SIBLING: Partial<Record<SubscriptionPlan, SubscriptionPlan>> = {
    starter: "cms_starter",
    standard: "cms_standard",
};

function formatNaira(amount: number): string {
    return `₦${amount.toLocaleString("en-NG")}`;
}

export default function SubscriptionPlans() {
    const { subscription, error: loadError, refresh } = useSubscription();
    const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
    const [track, setTrack] = useState<Track>("full");
    const [upgradingPlan, setUpgradingPlan] = useState<PurchasablePlan | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [useCredit, setUseCredit] = useState(true);

    // Auto-renewal consent. Starts at the clinic's current setting (see effect below);
    // it is never pre-ticked for a clinic that hasn't opted in.
    const [autoRenew, setAutoRenew] = useState(false);
    const autoRenewSeeded = useRef(false);
    const checkoutRef = useRef<HTMLDivElement>(null);

    const loading = subscription === null && !errorMessage;

    const creditBalance = subscription?.creditBalance ?? 0;
    const applyingCredit = useCredit && creditBalance > 0;

    // A trial gives Pro features but is not a purchase, so Pro must stay buyable
    const onTrial = subscription?.isTrial === true;
    const isCmsClinic = !onTrial && !!subscription?.plan?.startsWith("cms_");
    const trialEndsLabel =
        onTrial && subscription?.expiresAt
            ? new Date(subscription.expiresAt).toLocaleDateString("en-NG", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
              })
            : null;

    // Show the load error through the existing errorMessage alert
    useEffect(() => {
        if (loadError) setErrorMessage(loadError);
    }, [loadError]);

    // Seed the checkbox and the plan switch once from the saved subscription
    useEffect(() => {
        if (subscription && !autoRenewSeeded.current) {
            autoRenewSeeded.current = true;
            setAutoRenew(subscription.autoRenew);
            if (subscription.plan.startsWith("cms_") && !subscription.isTrial) setTrack("cms");
        }
    }, [subscription]);

    async function handleUpgrade(targetPlan: PurchasablePlan) {
        setErrorMessage(null);
        setUpgradingPlan(targetPlan);
        try {
            const { authorizationUrl } = await initiateSubscriptionUpgrade({
                targetPlan,
                billingCycle,
                useCredit,
                autoRenew,
            });
            window.location.assign(authorizationUrl);
        } catch (err) {
            console.error("Upgrade checkout failed:", err);
            setErrorMessage("We couldn't start checkout. Please try again.");
            setUpgradingPlan(null);
        }
    }

    function priceFor(planId: SubscriptionPlan): { price: string; period?: string } {
        if (planId === "free") return { price: "₦0" };
        if (planId === "enterprise") return { price: "Custom" };

        const pricing = PLAN_PRICING[planId as PurchasablePlan];
        if (billingCycle === "monthly") {
            return { price: formatNaira(pricing.monthly), period: "/mo" };
        }
        return { price: formatNaira(pricing.annual), period: "/yr" };
    }

    function listPriceFor(planId: PurchasablePlan): number {
        return PLAN_PRICING[planId][billingCycle];
    }

    const visiblePlans = PLANS.filter((p) => p.track === "both" || p.track === track);

    return (
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 pry-ff">
            <div className="mb-8 text-center">
                <span className="mb-3 inline-block rounded-full bg-acc-clr/10 px-3 py-1 text-xs font-medium text-acc-clr">
                    Pricing
                </span>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                    Choose the plan that fits your clinic
                </h1>
                <p className="sec-ff mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-500">
                    Start with a 30-day free trial of every Pro feature. Then stay
                    on the plan that suits you, and upgrade whenever your clinic
                    needs more.
                </p>
            </div>

            {/* Trial banner */}
            {onTrial && (
                <div className="mx-auto mb-6 max-w-md rounded-xl border border-violet-100 bg-violet-50 px-4 py-3 text-center">
                    <p className="text-sm font-semibold text-violet-800">
                        You&apos;re on a free Pro trial
                    </p>
                    <p className="sec-ff mt-0.5 text-xs text-violet-700">
                        {trialEndsLabel
                            ? `It ends on ${trialEndsLabel}, then your clinic moves to Free.`
                            : "When it ends, your clinic moves to Free."}{" "}
                        Subscribe to any plan to keep your features.
                    </p>
                </div>
            )}

            {/* Plan type switch: with or without inventory */}
            <div className="mb-6 flex flex-col items-center gap-2">
                <div className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 p-1">
                    <button
                        type="button"
                        onClick={() => setTrack("full")}
                        className={`rounded-full px-5 py-2 text-sm font-medium transition sm:px-4 sm:py-1.5 ${
                            track === "full"
                                ? "bg-white text-slate-900 shadow-sm"
                                : "text-slate-500 hover:text-slate-700"
                        }`}
                    >
                        Full platform
                    </button>
                    <button
                        type="button"
                        onClick={() => setTrack("cms")}
                        className={`rounded-full px-5 py-2 text-sm font-medium transition sm:px-4 sm:py-1.5 ${
                            track === "cms"
                                ? "bg-white text-slate-900 shadow-sm"
                                : "text-slate-500 hover:text-slate-700"
                        }`}
                    >
                        Standalone CMS
                    </button>
                </div>
                <p className="sec-ff max-w-md text-center text-xs text-slate-500">
                    {track === "full"
                        ? "Clinic management plus inventory and point of sale."
                        : "Clinic management only. No inventory, POS or extra branches."}
                </p>
                {isCmsClinic && track === "cms" && (
                    <p className="sec-ff text-center text-xs text-slate-500">
                        Need inventory and POS?{" "}
                        <button
                            type="button"
                            onClick={() => setTrack("full")}
                            className="font-medium text-acc-clr hover:underline"
                        >
                            See Full platform plans
                        </button>
                    </p>
                )}
            </div>

            {/* Billing cycle toggle */}
            <div className="mb-6 flex flex-col items-center gap-2">
                <div className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 p-1">
                    <button
                        type="button"
                        onClick={() => setBillingCycle("monthly")}
                        className={`rounded-full px-5 py-2 text-sm font-medium transition sm:px-4 sm:py-1.5 ${
                            billingCycle === "monthly"
                                ? "bg-white text-slate-900 shadow-sm"
                                : "text-slate-500 hover:text-slate-700"
                        }`}
                    >
                        Monthly
                    </button>
                    <button
                        type="button"
                        onClick={() => setBillingCycle("annual")}
                        className={`rounded-full px-5 py-2 text-sm font-medium transition sm:px-4 sm:py-1.5 ${
                            billingCycle === "annual"
                                ? "bg-white text-slate-900 shadow-sm"
                                : "text-slate-500 hover:text-slate-700"
                        }`}
                    >
                        Annual
                    </button>
                </div>
                {billingCycle === "annual" && (
                    <span className="rounded-full bg-green-50 px-3 py-1 text-center text-xs font-semibold text-green-700 border border-green-100">
                        Pay for 10 months, get 12
                    </span>
                )}
            </div>

            {/* Referral credit */}
            <div className="mb-10 flex flex-col items-center gap-2">
                {creditBalance > 0 && (
                    <div className="flex max-w-md flex-col items-center gap-2 rounded-xl border border-acc-clr/20 bg-acc-clr/5 px-4 py-3 text-center">
                        <p className="text-sm font-semibold text-slate-900">
                            You have {formatNaira(creditBalance)} in referral credit
                        </p>
                        <p className="sec-ff text-xs leading-snug text-slate-500">
                            Credit covers up to half of any plan payment. Whatever is left
                            carries over to your next payment.
                        </p>
                        <label className="mt-1 flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                            <input
                                type="checkbox"
                                checked={useCredit}
                                onChange={(e) => setUseCredit(e.target.checked)}
                                className="h-4 w-4 rounded border-slate-300 accent-acc-clr"
                            />
                            Use my credit at checkout
                        </label>
                    </div>
                )}
                <Link
                    href="/dashboard/profile/refer-and-earn"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-acc-clr hover:underline"
                >
                    <Gift className="h-3.5 w-3.5" />
                    Refer a clinic and earn {formatNaira(2500)} credit
                </Link>
            </div>

            {errorMessage && (
                <div
                    role="alert"
                    className="mx-auto mb-8 max-w-md rounded-lg border border-red-100 bg-red-50 px-4 py-2.5 text-center text-sm text-red-600"
                >
                    {errorMessage}
                </div>
            )}

            {/* Auto-renewal ON/OFF control (paid, live subscriptions only; renders nothing otherwise) */}
            {subscription && !onTrial && (
                <AutoRenewalCard
                    subscription={subscription}
                    onTurnedOff={() => {
                        setAutoRenew(false);
                        refresh();
                    }}
                    onRequestEnable={() => {
                        setAutoRenew(true);
                        checkoutRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }}
                />
            )}

            {/* Checkout consent for automatic renewal */}
            <div ref={checkoutRef} className="mx-auto mb-8 max-w-xl">
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
                    <input
                        type="checkbox"
                        checked={autoRenew}
                        onChange={(e) => setAutoRenew(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-acc-clr"
                    />
                    <span className="sec-ff text-xs leading-relaxed text-slate-600">
                        {AUTO_RENEW_CONSENT_TEXT}
                    </span>
                </label>
            </div>

            <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
                {visiblePlans.map((plan) => {
                    // During a trial the clinic has Pro features but hasn't bought anything,
                    // so no card is "current" and Pro stays purchasable.
                    const isCurrent = subscription?.plan === plan.id && !onTrial;
                    const isUpgrading = upgradingPlan === plan.id;
                    const Icon = plan.icon;
                    const { price, period } = priceFor(plan.id);

                    // A CMS clinic looking at its IMS sibling: this purchase adds inventory & POS
                    const addsInventory =
                        !onTrial && IMS_SIBLING[plan.id] === subscription?.plan;

                    const credit =
                        plan.purchasable && applyingCredit
                            ? previewCredit(listPriceFor(plan.id as PurchasablePlan), creditBalance)
                            : null;

                    return (
                        <div
                            key={plan.id}
                            className={`relative flex flex-col rounded-2xl border bg-pry-clr p-5 transition-all duration-200 sm:p-6 ${
                                plan.highlighted
                                    ? "border-acc-clr shadow-lg shadow-acc-clr/10 xl:-translate-y-2"
                                    : "border-slate-100 shadow-sm hover:-translate-y-1 hover:shadow-md"
                            }`}
                        >
                            {plan.highlighted && (
                                <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-acc-clr px-3.5 py-1 text-[10px] font-semibold tracking-wide text-white shadow-sm">
                                    MOST POPULAR
                                </span>
                            )}

                            <div
                                className={`mb-4 mt-2 flex h-11 w-11 items-center justify-center rounded-xl ${
                                    plan.highlighted
                                        ? "bg-acc-clr text-white"
                                        : "bg-slate-100 text-slate-600"
                                }`}
                            >
                                <Icon className="h-5 w-5" />
                            </div>

                            <h2 className="text-lg font-semibold text-slate-900">
                                {plan.name}
                            </h2>
                            <p className="sec-ff mt-1 min-h-10 text-xs leading-snug text-slate-500">
                                {plan.tagline}
                            </p>

                            <div className="mt-5 flex h-9 items-baseline gap-1">
                                <span
                                    className={`text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl ${
                                        credit ? "line-through decoration-red-600 decoration-[3px]" : ""
                                    }`}
                                >
                                    {price}
                                </span>
                                <span className="text-sm font-medium text-slate-400">
                                    {period ?? ""}
                                </span>
                            </div>

                            {/* Same height on every card so the rows stay aligned */}
                            {applyingCredit && (
                                <div className="sec-ff mt-2 min-h-10 text-xs leading-snug">
                                    {credit && (
                                        <>
                                            <p className="text-green-700">
                                                Referral credit: −{formatNaira(credit.credit)}
                                            </p>
                                            <p className="font-semibold text-slate-900">
                                                You pay {formatNaira(credit.youPay)}
                                                {period ?? ""}
                                            </p>
                                        </>
                                    )}
                                </div>
                            )}

                            <div className="my-5 h-px bg-slate-100" />

                            <ul className="flex-1 space-y-3">
                                {plan.features.map((feature) => (
                                    <li
                                        key={feature}
                                        className="flex items-start gap-2.5 text-sm text-slate-600"
                                    >
                                        <span
                                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                                                plan.highlighted
                                                    ? "bg-acc-clr/10 text-acc-clr"
                                                    : "bg-slate-100 text-slate-500"
                                            }`}
                                        >
                                            <Check className="h-3 w-3" strokeWidth={3} />
                                        </span>
                                        <span className="leading-snug">{feature}</span>
                                    </li>
                                ))}
                                {plan.notIncluded?.map((feature) => (
                                    <li
                                        key={feature}
                                        className="flex items-start gap-2.5 text-sm text-slate-400"
                                    >
                                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-50 text-slate-300">
                                            <X className="h-3 w-3" strokeWidth={3} />
                                        </span>
                                        <span className="leading-snug">{feature}</span>
                                    </li>
                                ))}
                            </ul>

                            <div className="mt-6">
                                {loading ? (
                                    <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
                                ) : isCurrent ? (
                                    <button
                                        type="button"
                                        disabled
                                        className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 text-sm font-medium text-slate-400"
                                    >
                                        Current plan
                                    </button>
                                ) : plan.purchasable ? (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            handleUpgrade(plan.id as PurchasablePlan)
                                        }
                                        disabled={upgradingPlan !== null}
                                        className={`flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition disabled:opacity-60 ${
                                            plan.highlighted
                                                ? "bg-acc-clr text-white shadow-sm shadow-acc-clr/30 hover:opacity-90"
                                                : "bg-slate-900 text-white hover:opacity-90"
                                        }`}
                                    >
                                        {isUpgrading && (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                        )}
                                        {isUpgrading
                                            ? "Redirecting to checkout..."
                                            : addsInventory
                                              ? `Add inventory with ${plan.name}`
                                              : plan.id === "pro" && onTrial
                                                ? "Subscribe to Pro"
                                                : `Choose ${plan.name}`}
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        disabled
                                        className="w-full rounded-lg border border-dashed border-slate-200 py-2.5 text-sm font-medium text-slate-400"
                                    >
                                        {plan.id === "enterprise"
                                            ? "Coming soon"
                                            : "No checkout required"}
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            <p className="sec-ff mx-auto mt-10 max-w-2xl text-center text-xs leading-relaxed text-slate-400">
                Reminders are sent automatically through SMS, browser/PWA notifications
                and email. PWA notifications require a supported browser or the
                installed app, and notification permission from your client. Email
                is used when PWA notifications are unavailable.
            </p>
        </div>
    );
}