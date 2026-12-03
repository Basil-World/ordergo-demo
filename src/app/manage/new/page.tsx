"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
    ArrowLeft,
    ArrowRight,
    Check,
    ChefHat,
    ExternalLink,
    LoaderCircle,
    Pencil,
    QrCode,
    ShieldX,
    UserPlus,
    UtensilsCrossed,
} from "lucide-react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ImageUploadInput } from "@/components/image-upload-input";
import { ThemeColorPicker } from "@/components/admin/theme-color-picker";
import { FeatureChecklist, usePricing } from "@/components/admin/feature-checklist";
import { FEATURE_KEYS, FEATURES, PRESETS, monthlyPrice, type FeatureKey } from "@/../convex/lib/features";
import { DEFAULT_RESTAURANT_THEME, getRestaurantTheme } from "@/../convex/lib/themes";
import { handleError } from "@/lib/error-handler";
import { cn } from "@/lib/utils";
import { isSuperAdminEmail } from "../../../../super-admin";

const CURRENCIES = [
    { code: "INR", label: "Indian rupee (INR)" },
    { code: "USD", label: "US dollar (USD)" },
    { code: "EUR", label: "Euro (EUR)" },
    { code: "GBP", label: "British pound (GBP)" },
    { code: "AED", label: "UAE dirham (AED)" },
    { code: "SAR", label: "Saudi riyal (SAR)" },
] as const;

const schema = z.object({
    name: z.string().trim().min(2, "Enter the cafe's name"),
    address: z.string().trim().min(5, "Enter the full address"),
    phone: z.string().trim().optional(),
    currency: z.string().min(3, "Choose a currency"),
    logoStorageId: z.custom<Id<"_storage">>().optional(),
    ownerName: z.string().trim().min(2, "Enter the owner's name"),
    ownerEmail: z.string().trim().email("Enter a valid email"),
    themeColor: z.string(),
    features: z.array(z.enum(FEATURE_KEYS)),
});
type Values = z.infer<typeof schema>;

const STEPS = [
    { title: "Cafe details", description: "Name, address and owner", fields: ["name", "address", "phone", "currency", "ownerName", "ownerEmail"] },
    { title: "Look & features", description: "Colour theme and what they get", fields: ["themeColor", "features"] },
    { title: "Review", description: "Check and create", fields: [] },
] as const;

export default function NewCafePage() {
    const currentUser = useQuery(api.auth.getCurrentUser);

    if (currentUser === undefined) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <LoaderCircle className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }
    if (!isSuperAdminEmail(currentUser?.email)) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
                <ShieldX className="h-10 w-10 text-muted-foreground" />
                <div>
                    <p className="font-semibold">Only super admins can add cafes</p>
                    <p className="text-sm text-muted-foreground">Sign in on /superadmin to onboard a new cafe.</p>
                </div>
                <Button asChild variant="outline">
                    <Link href="/manage">Back to cafes</Link>
                </Button>
            </div>
        );
    }
    return <Onboarding />;
}

function Onboarding() {
    const createRestaurant = useMutation(api.functions.restaurants.create);
    const pricing = usePricing();
    const [step, setStep] = useState(0);
    const [logoPreview, setLogoPreview] = useState<string | undefined>();
    const [creating, setCreating] = useState(false);
    const [createdId, setCreatedId] = useState<Id<"restaurants"> | null>(null);

    const form = useForm<Values>({
        resolver: zodResolver(schema),
        mode: "onTouched",
        defaultValues: {
            name: "",
            address: "",
            phone: "",
            currency: "INR",
            logoStorageId: undefined,
            ownerName: "",
            ownerEmail: "",
            themeColor: DEFAULT_RESTAURANT_THEME,
            features: [...(PRESETS.find((p) => p.id === "billing")?.features ?? [])] as FeatureKey[],
        },
    });
    const values = form.watch();

    // Checks every field of the current step at once and shows all problems
    // together, then moves on only when the step is complete.
    const stepIsValid = () => {
        const fields = STEPS[step].fields as readonly (keyof Values)[];
        const result = schema.safeParse(form.getValues());
        const issues = result.success ? [] : result.error.issues.filter((i) => fields.includes(i.path[0] as keyof Values));
        for (const field of fields) form.clearErrors(field);
        for (const issue of issues) {
            form.setError(issue.path[0] as keyof Values, { type: "manual", message: issue.message });
        }
        // Scroll to the first problem. (Not setFocus: with "onTouched" it
        // re-validates and hides the other messages.)
        if (issues.length > 0) {
            requestAnimationFrame(() =>
                document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ behavior: "smooth", block: "center" })
            );
        }
        return issues.length === 0;
    };

    const next = () => {
        if (!stepIsValid()) return;
        setStep((s) => Math.min(s + 1, STEPS.length - 1));
        window.scrollTo({ top: 0, behavior: "smooth" });
    };
    const back = () => {
        setStep((s) => Math.max(s - 1, 0));
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const create = async (v: Values) => {
        setCreating(true);
        try {
            const id = await createRestaurant({
                name: v.name.trim(),
                address: v.address.trim(),
                phone: v.phone?.trim() || undefined,
                currency: v.currency,
                logoStorageId: v.logoStorageId,
                ownerName: v.ownerName.trim(),
                ownerEmail: v.ownerEmail.trim(),
                themeColor: v.themeColor,
                features: v.features,
            });
            setCreatedId(id);
            window.scrollTo({ top: 0, behavior: "smooth" });
        } catch (error) {
            handleError(error, "Could not create the cafe");
        } finally {
            setCreating(false);
        }
    };

    if (createdId) {
        return <Done restaurantId={createdId} name={values.name} ownerEmail={values.ownerEmail} />;
    }

    const theme = getRestaurantTheme(values.themeColor);

    return (
        <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-10">
            <Link href="/manage" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
                <ArrowLeft className="h-4 w-4" /> All cafes
            </Link>
            <h1 className="mt-3 text-3xl font-bold tracking-tight">Add a new cafe</h1>
            <p className="text-muted-foreground">Set up the cafe in three short steps.</p>

            <Stepper step={step} />

            <Form {...form}>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (step < STEPS.length - 1) next();
                        else form.handleSubmit(create)();
                    }}
                    className="mt-6 space-y-6"
                >
                    {step === 0 && (
                        <>
                            <Section title="About the cafe">
                                <FormField
                                    control={form.control}
                                    name="logoStorageId"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Logo (optional)</FormLabel>
                                            <FormControl>
                                                <ImageUploadInput
                                                    initialPreviewUrl={logoPreview}
                                                    onUploadComplete={(id, url) => {
                                                        field.onChange(id);
                                                        setLogoPreview(url);
                                                    }}
                                                    onRemove={() => {
                                                        field.onChange(undefined);
                                                        setLogoPreview(undefined);
                                                    }}
                                                />
                                            </FormControl>
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="name"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Cafe name</FormLabel>
                                            <FormControl>
                                                <Input placeholder="e.g. Blue Bean Cafe" autoFocus {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="address"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Address</FormLabel>
                                            <FormControl>
                                                <Textarea rows={2} placeholder="Street, area, city" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <FormField
                                        control={form.control}
                                        name="phone"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Phone (optional)</FormLabel>
                                                <FormControl>
                                                    <Input type="tel" placeholder="+91 98765 43210" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={form.control}
                                        name="currency"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Currency</FormLabel>
                                                <Select value={field.value} onValueChange={field.onChange}>
                                                    <FormControl>
                                                        <SelectTrigger className="w-full">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        {CURRENCIES.map((c) => (
                                                            <SelectItem key={c.code} value={c.code}>
                                                                {c.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                            </Section>

                            <Section
                                title="Owner"
                                description="The owner signs up with this email to manage the cafe and add their staff."
                            >
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <FormField
                                        control={form.control}
                                        name="ownerName"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Owner name</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="Full name" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={form.control}
                                        name="ownerEmail"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Owner email</FormLabel>
                                                <FormControl>
                                                    <Input type="email" placeholder="owner@example.com" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                            </Section>
                        </>
                    )}

                    {step === 1 && (
                        <>
                            <Section title="Colour theme" description="Used on the cafe's staff screens and customer menu.">
                                <FormField
                                    control={form.control}
                                    name="themeColor"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormControl>
                                                <ThemeColorPicker value={field.value} onChange={field.onChange} />
                                            </FormControl>
                                        </FormItem>
                                    )}
                                />
                                <div
                                    className="flex items-center gap-3 rounded-xl border p-3"
                                    style={{ borderTopWidth: 4, borderTopColor: theme.hex }}
                                >
                                    <span
                                        className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-white"
                                        style={{ backgroundColor: theme.hex }}
                                    >
                                        {logoPreview ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={logoPreview} alt="" className="h-full w-full object-cover" />
                                        ) : (
                                            <ChefHat className="h-5 w-5" />
                                        )}
                                    </span>
                                    <div className="min-w-0">
                                        <p className="truncate font-semibold">{values.name || "Your cafe"}</p>
                                        <p className="text-xs text-muted-foreground">Preview</p>
                                    </div>
                                    <span
                                        className="ml-auto rounded-full px-3 py-1 text-xs font-semibold text-white"
                                        style={{ backgroundColor: theme.hex }}
                                    >
                                        Order
                                    </span>
                                </div>
                            </Section>

                            <Section
                                title="Features"
                                description="Start from a preset, then tick or untick. The cafe only gets what is ticked."
                            >
                                <FormField
                                    control={form.control}
                                    name="features"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormControl>
                                                <FeatureChecklist value={field.value} onChange={field.onChange} />
                                            </FormControl>
                                        </FormItem>
                                    )}
                                />
                            </Section>
                        </>
                    )}

                    {step === 2 && (
                        <>
                            <ReviewBlock title="Cafe details" onEdit={() => setStep(0)}>
                                <ReviewRow label="Cafe" value={values.name} />
                                <ReviewRow label="Address" value={values.address} />
                                <ReviewRow label="Phone" value={values.phone || "Not given"} />
                                <ReviewRow label="Currency" value={values.currency} />
                                <ReviewRow label="Owner" value={`${values.ownerName} · ${values.ownerEmail}`} />
                            </ReviewBlock>
                            <ReviewBlock title="Look & features" onEdit={() => setStep(1)}>
                                <ReviewRow
                                    label="Theme"
                                    value={
                                        <span className="inline-flex items-center gap-2">
                                            <span className="h-3 w-3 rounded-full" style={{ backgroundColor: theme.hex }} />
                                            {theme.label}
                                        </span>
                                    }
                                />
                                <div className="pt-1">
                                    <p className="mb-1.5 text-sm text-muted-foreground">Features</p>
                                    <ul className="grid gap-1 text-sm sm:grid-cols-2">
                                        <li className="flex items-center gap-2">
                                            <Check className="h-4 w-4 text-emerald-600" /> Digital menu &amp; QR codes
                                        </li>
                                        {FEATURES.filter((f) => values.features.includes(f.key)).map((f) => (
                                            <li key={f.key} className="flex items-center gap-2">
                                                <Check className="h-4 w-4 text-emerald-600" /> {f.label}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </ReviewBlock>
                            <div className="flex items-center justify-between rounded-xl bg-muted px-4 py-3">
                                <span className="font-medium">Monthly price</span>
                                <span className="text-xl font-bold tabular-nums">
                                    {new Intl.NumberFormat("en-IN", {
                                        style: "currency",
                                        currency: pricing.currency,
                                        maximumFractionDigits: 0,
                                    }).format(monthlyPrice(values.features, pricing))}
                                </span>
                            </div>
                        </>
                    )}

                    <div className="flex items-center justify-between gap-3 border-t pt-5">
                        {step > 0 ? (
                            <Button type="button" variant="outline" onClick={back}>
                                <ArrowLeft className="h-4 w-4" /> Back
                            </Button>
                        ) : (
                            <Button type="button" variant="ghost" asChild>
                                <Link href="/manage">Cancel</Link>
                            </Button>
                        )}
                        {step < STEPS.length - 1 ? (
                            <Button type="submit">
                                Continue <ArrowRight className="h-4 w-4" />
                            </Button>
                        ) : (
                            <Button type="submit" disabled={creating}>
                                {creating ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                                Create cafe
                            </Button>
                        )}
                    </div>
                </form>
            </Form>
        </div>
    );
}

function Stepper({ step }: { step: number }) {
    return (
        <ol className="mt-6 grid grid-cols-3 gap-2" aria-label="Onboarding steps">
            {STEPS.map((s, i) => {
                const done = i < step;
                const current = i === step;
                return (
                    <li key={s.title} aria-current={current ? "step" : undefined} className="space-y-2">
                        <div className={cn("h-1.5 rounded-full", done || current ? "bg-primary" : "bg-muted")} />
                        <div className="flex items-start gap-2">
                            <span
                                className={cn(
                                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                                    done
                                        ? "bg-primary text-primary-foreground"
                                        : current
                                          ? "border-2 border-primary text-primary"
                                          : "border text-muted-foreground"
                                )}
                            >
                                {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                            </span>
                            <div className="min-w-0 leading-tight">
                                <p className={cn("text-sm font-semibold", !current && !done && "text-muted-foreground")}>
                                    {s.title}
                                </p>
                                <p className="hidden text-xs text-muted-foreground sm:block">{s.description}</p>
                            </div>
                        </div>
                    </li>
                );
            })}
        </ol>
    );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
    return (
        <section className="space-y-4 rounded-2xl border p-4 sm:p-5">
            <div>
                <h2 className="text-lg font-semibold">{title}</h2>
                {description && <p className="text-sm text-muted-foreground">{description}</p>}
            </div>
            {children}
        </section>
    );
}

function ReviewBlock({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) {
    return (
        <section className="space-y-2 rounded-2xl border p-4 sm:p-5">
            <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">{title}</h2>
                <Button type="button" variant="ghost" size="sm" onClick={onEdit}>
                    <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
            </div>
            {children}
        </section>
    );
}

function ReviewRow({ label, value }: { label: string; value: React.ReactNode }) {
    return (
        <div className="flex gap-4 text-sm">
            <span className="w-24 shrink-0 text-muted-foreground">{label}</span>
            <span className="min-w-0 break-words font-medium">{value}</span>
        </div>
    );
}

function Done({ restaurantId, name, ownerEmail }: { restaurantId: Id<"restaurants">; name: string; ownerEmail: string }) {
    const steps = [
        {
            icon: UserPlus,
            title: "Owner creates their account",
            body: (
                <>
                    Ask them to sign up at <span className="font-medium">/signup</span> with{" "}
                    <span className="font-medium">{ownerEmail}</span> and confirm their email.
                </>
            ),
        },
        {
            icon: UtensilsCrossed,
            title: "Add the menu",
            body: "Categories, items and prices.",
            href: `/manage/${restaurantId}/menu`,
            action: "Open menu",
        },
        {
            icon: QrCode,
            title: "Add tables and print QR codes",
            body: "One QR code per table for customers to scan.",
            href: `/manage/${restaurantId}/qr-codes`,
            action: "Open QR codes",
        },
    ];

    return (
        <div className="mx-auto w-full max-w-2xl px-4 py-12">
            <div className="flex flex-col items-center text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600">
                    <Check className="h-7 w-7" />
                </span>
                <h1 className="mt-4 text-3xl font-bold tracking-tight">{name} is set up</h1>
                <p className="text-muted-foreground">Here is what happens next.</p>
            </div>

            <ol className="mt-8 space-y-3">
                {steps.map((s, i) => (
                    <li key={s.title} className="flex items-start gap-4 rounded-2xl border p-4">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
                            <s.icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="font-semibold">
                                {i + 1}. {s.title}
                            </p>
                            <p className="text-sm text-muted-foreground">{s.body}</p>
                        </div>
                        {s.href && (
                            <Button asChild variant="outline" size="sm">
                                <Link href={s.href}>
                                    {s.action} <ExternalLink className="h-3.5 w-3.5" />
                                </Link>
                            </Button>
                        )}
                    </li>
                ))}
            </ol>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
                {/* Full reload so the form starts empty again. */}
                <Button variant="outline" onClick={() => window.location.assign("/manage/new")}>
                    Add another cafe
                </Button>
                <Button asChild>
                    <Link href="/manage">Back to all cafes</Link>
                </Button>
            </div>
        </div>
    );
}
