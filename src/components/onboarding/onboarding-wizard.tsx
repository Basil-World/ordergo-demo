"use client";

// The one cafe onboarding wizard, at /get-started.
// - "public": a new cafe sends its details and wanted features as a request;
//   a super admin approves it on Manage → New onboardings.
// - "admin": a super admin creates the cafe straight away, with logo, owner
//   login and staff.
import { useState } from "react";
import Link from "next/link";
import { useAction, useMutation } from "convex/react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
    ArrowLeft,
    ArrowRight,
    Check,
    CheckCircle2,
    Copy,
    RefreshCw,
    Send,
    ChefHat,
    ExternalLink,
    LoaderCircle,
    Pencil,
    QrCode,
    Plus,
    Trash2,
    TriangleAlert,
    UserPlus,
    Users,
    UtensilsCrossed,
} from "lucide-react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ImageUploadInput } from "@/components/image-upload-input";
import { ThemeColorPicker } from "@/components/admin/theme-color-picker";
import { FeatureChecklist, usePricing } from "@/components/admin/feature-checklist";
import { FEATURE_KEYS, FEATURES, PRESETS, monthlyPrice, planById, roleAvailable, type FeatureKey } from "@/../convex/lib/features";
import { ROLE_LABELS, SHOP_ROLES, type ShopRole } from "@/../convex/lib/roles";
import {
    MIN_PASSWORD_LENGTH,
    USERNAME_HINT,
    normalizeUsername,
    passwordProblem,
    usernameProblem,
} from "@/../convex/lib/logins";
import { convexErrorText } from "@/lib/convex-error";
import { DashboardWidgetChecklist } from "@/components/admin/dashboard-widget-checklist";
import {
    DASHBOARD_WIDGET_KEYS,
    DEFAULT_DASHBOARD_WIDGETS,
    dashboardWidgetInfo,
    visibleDashboardWidgets,
} from "@/../convex/lib/dashboardWidgets";
import { DEFAULT_RESTAURANT_THEME, getRestaurantTheme } from "@/../convex/lib/themes";
import { FSSAI_MESSAGE, FSSAI_PATTERN, GSTIN_MESSAGE, GSTIN_PATTERN, normalizeFssai, normalizeGstin } from "@/../convex/lib/licences";
import { handleError } from "@/lib/error-handler";
import { cn } from "@/lib/utils";

export type OnboardingMode = "public" | "admin";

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
    fssaiNumber: z
        .string()
        .refine((s) => FSSAI_PATTERN.test(normalizeFssai(s)), FSSAI_MESSAGE),
    gstNumber: z
        .string()
        .refine((s) => normalizeGstin(s) === "" || GSTIN_PATTERN.test(normalizeGstin(s)), GSTIN_MESSAGE),
    currency: z.string().min(3, "Choose a currency"),
    logoStorageId: z.custom<Id<"_storage">>().optional(),
    ownerName: z.string().trim().min(2, "Enter the owner's name"),
    ownerEmail: z.string().trim().email("Enter a valid email"),
    // Username login for the owner, handed over by the super admin.
    // Required when a super admin onboards; unused on public requests.
    ownerUsername: z.string().trim(),
    ownerPassword: z.string(),
    // Public requests only.
    tables: z
        .string()
        .trim()
        .refine((t) => t === "" || (/^\d+$/.test(t) && Number(t) >= 1 && Number(t) <= 500), "Enter a number from 1 to 500"),
    message: z.string().max(1000, "Keep it under 1000 characters"),
    themeColor: z.string(),
    features: z.array(z.enum(FEATURE_KEYS)),
    dashboardWidgets: z.array(z.enum(DASHBOARD_WIDGET_KEYS)),
    // Staff to add right away (Staff step, only with Staff management).
    staff: z.array(
        z.object({
            name: z.string().trim().min(2, "Enter their name"),
            role: z.enum(SHOP_ROLES),
            email: z.string().trim().email("Enter a valid email").or(z.literal("")),
            username: z.string().trim(),
            password: z.string(),
        })
    ),
});
type Values = z.infer<typeof schema>;

type StepId = "details" | "look" | "staff" | "review";
const ALL_STEPS: readonly { id: StepId; title: string; description: string; fields: readonly (keyof Values)[] }[] = [
    { id: "details", title: "Cafe details", description: "Name, address and owner", fields: ["name", "address", "phone", "fssaiNumber", "gstNumber", "currency", "tables", "ownerName", "ownerEmail", "ownerUsername", "ownerPassword"] },
    { id: "look", title: "Look & features", description: "Colour theme and what they get", fields: ["themeColor", "features", "dashboardWidgets"] },
    { id: "staff", title: "Staff", description: "Team logins for the chosen features", fields: ["staff"] },
    { id: "review", title: "Review", description: "Check and create", fields: ["message"] },
];

// The Staff step only appears when a super admin sets up a cafe with Staff
// management; new cafes add their staff after approval.
function stepsFor(features: readonly FeatureKey[], mode: OnboardingMode) {
    return ALL_STEPS.filter((s) => s.id !== "staff" || (mode === "admin" && features.includes("staff"))).map((s) =>
        mode !== "public"
            ? s
            : s.id === "review"
              ? { ...s, description: "Check and send" }
              : s.id === "look"
                ? { ...s, description: "Colour theme and what you need" }
                : s
    );
}

// Why each role is offered: the feature that makes it useful.
const ROLE_HINTS: Record<ShopRole, string> = {
    manager: "Runs the cafe day to day and manages the other staff.",
    waiter: "Takes and serves orders (QR ordering & order board).",
    kitchen: "Prepares orders on the kitchen display.",
    cashier: "Takes payments and closes the day (billing).",
    cleaner: "Marks tables clean (table cleaning).",
};

const rolesFor = (features: readonly FeatureKey[]) => SHOP_ROLES.filter((r) => roleAvailable(features, r));

// Checks zod cannot express per step: logins need an email or a username,
// a username needs a valid password, and roles must fit the features.
function extraIssues(stepId: StepId, v: Values, mode: OnboardingMode): { path: string; message: string }[] {
    const issues: { path: string; message: string }[] = [];
    // New cafes must leave a phone number so we can reach them.
    if (stepId === "details" && mode === "public" && !/^[+\d][\d\s-]{6,19}$/.test(v.phone?.trim() ?? "")) {
        issues.push({ path: "phone", message: "Enter a valid phone number" });
    }
    if (stepId === "details" && mode !== "public" && !v.ownerUsername) {
        issues.push({ path: "ownerUsername", message: "Set a username for the owner" });
    }
    if (stepId === "details" && v.ownerUsername) {
        const u = usernameProblem(v.ownerUsername);
        if (u) issues.push({ path: "ownerUsername", message: u });
        const p = passwordProblem(v.ownerPassword);
        if (p) issues.push({ path: "ownerPassword", message: p });
    }
    if (stepId === "staff") {
        const roles = rolesFor(v.features);
        const seen = new Set<string>();
        if (v.ownerUsername) seen.add(normalizeUsername(v.ownerUsername));
        v.staff.forEach((m, i) => {
            if (!roles.includes(m.role)) {
                issues.push({ path: `staff.${i}.role`, message: "This cafe's features do not include this role." });
            }
            if (!m.email && !m.username) {
                issues.push({ path: `staff.${i}.username`, message: "Give an email, a username, or both." });
            }
            if (m.username) {
                const u = usernameProblem(m.username);
                if (u) issues.push({ path: `staff.${i}.username`, message: u });
                else if (seen.has(normalizeUsername(m.username))) {
                    issues.push({ path: `staff.${i}.username`, message: "This username is already used above." });
                }
                seen.add(normalizeUsername(m.username));
                const p = passwordProblem(m.password);
                if (p) issues.push({ path: `staff.${i}.password`, message: p });
            }
        });
    }
    return issues;
}

type SetupResult = { label: string; ok: boolean; detail: string };

export function OnboardingWizard({
    mode,
    planId,
    email,
    title,
    subtitle,
}: {
    mode: OnboardingMode;
    // Owner email typed on the landing page, to prefill.
    email?: string;
    // A plan picked on the pricing section (?plan=billing).
    planId?: string;
    title: string;
    subtitle?: string;
}) {
    const isPublic = mode === "public";
    const submitApplication = useMutation(api.functions.applications.submit);
    const [sentTo, setSentTo] = useState<string | null>(null);
    const createRestaurant = useMutation(api.functions.restaurants.create);
    const addStaff = useMutation(api.functions.staff.add);
    const addStaffWithLogin = useAction(api.functions.logins.addStaffWithLogin);
    const setOwnerLogin = useAction(api.functions.logins.setOwnerLogin);
    const pricing = usePricing(isPublic);
    const [step, setStep] = useState(0);
    const [logoPreview, setLogoPreview] = useState<string | undefined>();
    const [creating, setCreating] = useState(false);
    const [createdId, setCreatedId] = useState<Id<"restaurants"> | null>(null);
    const [results, setResults] = useState<SetupResult[]>([]);

    const form = useForm<Values>({
        resolver: zodResolver(schema),
        mode: "onTouched",
        defaultValues: {
            name: "",
            address: "",
            phone: "",
            fssaiNumber: "",
            gstNumber: "",
            currency: "INR",
            logoStorageId: undefined,
            ownerName: "",
            ownerEmail: email?.trim() ?? "",
            tables: "",
            message: "",
            themeColor: DEFAULT_RESTAURANT_THEME,
            features: [...(planById(planId ?? "") ?? PRESETS.find((p) => p.id === (isPublic ? "menu" : "billing")) ?? PRESETS[0]).features] as FeatureKey[],
            dashboardWidgets: [...DEFAULT_DASHBOARD_WIDGETS],
            ownerUsername: "",
            ownerPassword: "",
            staff: [],
        },
    });
    const values = form.watch();
    const staffRows = useFieldArray({ control: form.control, name: "staff" });
    const steps = stepsFor(values.features, mode);
    const stepId = steps[Math.min(step, steps.length - 1)].id;
    const goTo = (id: StepId) => setStep(Math.max(0, steps.findIndex((s) => s.id === id)));

    // Checks every field of the current step at once and shows all problems
    // together, then moves on only when the step is complete.
    const stepIsValid = () => {
        const fields = steps[step].fields;
        const current = form.getValues();
        const result = schema.safeParse(current);
        const issues = [
            ...(result.success ? [] : result.error.issues.filter((i) => fields.includes(i.path[0] as keyof Values)))
                .map((i) => ({ path: i.path.join("."), message: i.message })),
            ...extraIssues(steps[step].id, current, mode),
        ];
        for (const field of fields) form.clearErrors(field);
        for (const issue of issues) {
            form.setError(issue.path as keyof Values, { type: "manual", message: issue.message });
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
        setStep((s) => Math.min(s + 1, steps.length - 1));
        window.scrollTo({ top: 0, behavior: "smooth" });
    };
    const back = () => {
        setStep((s) => Math.max(s - 1, 0));
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    // Public: send the request for approval.
    const sendRequest = async (v: Values) => {
        setCreating(true);
        try {
            await submitApplication({
                name: v.name,
                address: v.address,
                phone: v.phone ?? "",
                fssaiNumber: normalizeFssai(v.fssaiNumber),
                gstNumber: normalizeGstin(v.gstNumber) || undefined,
                currency: v.currency,
                tables: v.tables ? Number(v.tables) : undefined,
                ownerName: v.ownerName,
                ownerEmail: v.ownerEmail,
                themeColor: v.themeColor,
                features: v.features,
                dashboardWidgets: v.features.includes("dashboard") ? v.dashboardWidgets : undefined,
                message: v.message.trim() || undefined,
            });
            setSentTo(v.ownerEmail.trim());
            window.scrollTo({ top: 0, behavior: "smooth" });
        } catch (error) {
            handleError(error, "Couldn't send your request");
        } finally {
            setCreating(false);
        }
    };

    const create = async (v: Values) => {
        if (isPublic) return sendRequest(v);
        setCreating(true);
        let id: Id<"restaurants">;
        try {
            id = await createRestaurant({
                name: v.name.trim(),
                address: v.address.trim(),
                phone: v.phone?.trim() || undefined,
                fssaiNumber: normalizeFssai(v.fssaiNumber),
                gstNumber: normalizeGstin(v.gstNumber) || undefined,
                currency: v.currency,
                logoStorageId: v.logoStorageId,
                ownerName: v.ownerName.trim(),
                ownerEmail: v.ownerEmail.trim(),
                themeColor: v.themeColor,
                features: v.features,
                dashboardWidgets: v.dashboardWidgets,
            });
        } catch (error) {
            handleError(error, "Could not create the cafe");
            setCreating(false);
            return;
        }

        // The cafe exists now; logins and staff are set up one by one, and
        // anything that fails is listed on the next screen to fix later.
        const done: SetupResult[] = [];
        if (v.ownerUsername) {
            try {
                await setOwnerLogin({ restaurantId: id, username: v.ownerUsername, password: v.ownerPassword });
                done.push({ label: `Owner login: ${normalizeUsername(v.ownerUsername)}`, ok: true, detail: "Ready to sign in." });
            } catch (error) {
                done.push({ label: "Owner login", ok: false, detail: convexErrorText(error, "Could not set the owner's login.") });
            }
        }
        const staff = v.features.includes("staff") ? v.staff : [];
        for (const m of staff) {
            const label = `${m.name.trim()} (${ROLE_LABELS[m.role]})`;
            try {
                if (m.username) {
                    await addStaffWithLogin({
                        restaurantId: id,
                        name: m.name,
                        email: m.email || undefined,
                        role: m.role,
                        username: m.username,
                        password: m.password,
                    });
                    done.push({ label, ok: true, detail: `Signs in as ${normalizeUsername(m.username)}.` });
                } else {
                    await addStaff({ restaurantId: id, name: m.name, email: m.email, role: m.role, isActive: true });
                    done.push({ label, ok: true, detail: `Signs in with ${m.email}.` });
                }
            } catch (error) {
                done.push({ label, ok: false, detail: convexErrorText(error, "Could not add this person.") });
            }
        }
        setResults(done);
        setCreatedId(id);
        setCreating(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    if (sentTo) return <RequestSent name={values.name} email={sentTo} />;

    if (createdId) {
        return (
            <Done
                restaurantId={createdId}
                name={values.name}
                ownerEmail={values.ownerEmail}
                ownerUsername={values.ownerUsername ? normalizeUsername(values.ownerUsername) : null}
                ownerPassword={values.ownerPassword}
                results={results}
            />
        );
    }

    const theme = getRestaurantTheme(values.themeColor);

    return (
        <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:py-8">
            {!isPublic && (
                <Link href="/manage" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
                    <ArrowLeft className="h-4 w-4" /> All cafes
                </Link>
            )}
            <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
            <p className="text-muted-foreground">
                {subtitle ?? `Set up the cafe in ${steps.length === 4 ? "four" : "three"} short steps.`}
            </p>

            <Stepper steps={steps} step={step} />

            <Form {...form}>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (step < steps.length - 1) next();
                        else form.handleSubmit(create)();
                    }}
                    className="mt-6 space-y-6"
                >
                    {stepId === "details" && (
                        <>
                            <Section title="About the cafe">
                                {!isPublic && (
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
                                )}
                                <FormField
                                    control={form.control}
                                    name="name"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Cafe name</FormLabel>
                                            <FormControl>
                                                <Input placeholder="e.g. Blue Bean Cafe" autoFocus maxLength={80} {...field} />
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
                                                <Textarea rows={2} placeholder="Street, area, city" maxLength={300} {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <FormField
                                        control={form.control}
                                        name="fssaiNumber"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>FSSAI licence number</FormLabel>
                                                <FormControl>
                                                    <Input inputMode="numeric" placeholder="14-digit number" maxLength={20} {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={form.control}
                                        name="gstNumber"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>GSTIN (optional)</FormLabel>
                                                <FormControl>
                                                    <Input
                                                        placeholder="e.g. 32ABCDE1234F1Z5"
                                                        maxLength={20}
                                                        className="uppercase placeholder:normal-case"
                                                        {...field}
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <FormField
                                        control={form.control}
                                        name="phone"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>{isPublic ? "Phone" : "Phone (optional)"}</FormLabel>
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
                                    {isPublic && (
                                        <FormField
                                            control={form.control}
                                            name="tables"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Number of tables (optional)</FormLabel>
                                                    <FormControl>
                                                        <Input inputMode="numeric" maxLength={3} placeholder="e.g. 12" {...field} />
                                                    </FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                    )}
                                </div>
                            </Section>

                            <Section
                                title={isPublic ? "About you" : "Owner"}
                                description={
                                    isPublic
                                        ? "The owner's account. Once approved, you sign up with this email to manage the cafe and add your staff."
                                        : "The owner signs up with this email to manage the cafe and add their staff."
                                }
                            >
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <FormField
                                        control={form.control}
                                        name="ownerName"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>{isPublic ? "Your name" : "Owner name"}</FormLabel>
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
                                                <FormLabel>{isPublic ? "Email" : "Owner email"}</FormLabel>
                                                <FormControl>
                                                    <Input type="email" placeholder="owner@example.com" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                                {!isPublic && (
                                <div className="space-y-3 rounded-xl border p-3">
                                    <div>
                                        <p className="text-sm font-semibold">Owner login</p>
                                        <p className="text-xs text-muted-foreground">
                                            The owner signs in at /login with this username and password. You will see both again when the cafe is set up, to hand over.
                                        </p>
                                    </div>
                                    <div className="grid gap-4">
                                        <FormField
                                            control={form.control}
                                            name="ownerUsername"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Username</FormLabel>
                                                    <FormControl>
                                                        <Input placeholder="e.g. cafe.owner" autoComplete="off" autoCapitalize="none" {...field} />
                                                    </FormControl>
                                                    <FormDescription>{USERNAME_HINT}</FormDescription>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                        <FormField
                                            control={form.control}
                                            name="ownerPassword"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Password</FormLabel>
                                                    <div className="flex gap-2">
                                                        <FormControl>
                                                            <Input
                                                                autoComplete="off"
                                                                autoCapitalize="none"
                                                                spellCheck={false}
                                                                placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                                                                {...field}
                                                            />
                                                        </FormControl>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            className="shrink-0 gap-1.5"
                                                            onClick={() => form.setValue("ownerPassword", generatePassword(), { shouldValidate: true })}
                                                        >
                                                            <RefreshCw className="h-4 w-4" /> Generate
                                                        </Button>
                                                    </div>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                    </div>
                                </div>
                                )}
                            </Section>
                        </>
                    )}

                    {stepId === "look" && (
                        <>
                            <Section
                                title="Colour theme"
                                description={isPublic ? "Used on your staff screens and customer menu." : "Used on the cafe's staff screens and customer menu."}
                            >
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
                                description={
                                    isPublic
                                        ? "Pick a plan or tick what you need. We'll confirm the price when we approve your cafe."
                                        : "Start from a preset, then tick or untick. The cafe only gets what is ticked."
                                }
                            >
                                <FormField
                                    control={form.control}
                                    name="features"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormControl>
                                                <FeatureChecklist value={field.value} onChange={field.onChange} hidePrices={isPublic} />
                                            </FormControl>
                                        </FormItem>
                                    )}
                                />
                            </Section>

                            {values.features.includes("dashboard") && (
                                <Section
                                    title="Owner dashboard"
                                    description={
                                        isPublic
                                            ? "What do you want to see on your Home screen? Only ticked cards are shown."
                                            : "Ask the owner what they want to see on their Home screen. Only ticked cards are shown."
                                    }
                                >
                                    <FormField
                                        control={form.control}
                                        name="dashboardWidgets"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormControl>
                                                    <DashboardWidgetChecklist
                                                        value={field.value}
                                                        onChange={field.onChange}
                                                        features={values.features}
                                                    />
                                                </FormControl>
                                            </FormItem>
                                        )}
                                    />
                                </Section>
                            )}
                        </>
                    )}

                    {stepId === "staff" && (
                        <Section
                            title="Staff"
                            description="Add the team now, based on the features you picked. Each person signs in with their email, a username and password you set, or both. You can skip this and add staff later from the Staff page."
                        >
                            <div className="space-y-2">
                                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Roles for this cafe
                                </p>
                                <div className="grid gap-2 sm:grid-cols-2">
                                    {rolesFor(values.features).map((role) => (
                                        <button
                                            key={role}
                                            type="button"
                                            onClick={() =>
                                                staffRows.append({ name: "", role, email: "", username: "", password: "" })
                                            }
                                            className="flex items-start gap-3 rounded-xl border p-3 text-left transition-colors hover:bg-muted"
                                        >
                                            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                <Plus className="h-3.5 w-3.5" />
                                            </span>
                                            <span className="min-w-0 leading-tight">
                                                <span className="block text-sm font-semibold">Add {ROLE_LABELS[role].toLowerCase()}</span>
                                                <span className="block text-xs text-muted-foreground">{ROLE_HINTS[role]}</span>
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {staffRows.fields.length === 0 ? (
                                <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                                    <Users className="h-6 w-6" />
                                    No staff yet. Pick a role above, or continue to add them later.
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {staffRows.fields.map((row, i) => (
                                        <div key={row.id} className="space-y-3 rounded-xl border p-3">
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="text-sm font-semibold">Staff member {i + 1}</p>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-8 w-8 text-muted-foreground hover:text-red-600"
                                                    onClick={() => staffRows.remove(i)}
                                                    aria-label={`Remove staff member ${i + 1}`}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                            <div className="grid gap-3 sm:grid-cols-2">
                                                <FormField
                                                    control={form.control}
                                                    name={`staff.${i}.name`}
                                                    render={({ field }) => (
                                                        <FormItem>
                                                            <FormLabel>Name</FormLabel>
                                                            <FormControl>
                                                                <Input placeholder="Full name" {...field} />
                                                            </FormControl>
                                                            <FormMessage />
                                                        </FormItem>
                                                    )}
                                                />
                                                <FormField
                                                    control={form.control}
                                                    name={`staff.${i}.role`}
                                                    render={({ field }) => (
                                                        <FormItem>
                                                            <FormLabel>Role</FormLabel>
                                                            <Select value={field.value} onValueChange={field.onChange}>
                                                                <FormControl>
                                                                    <SelectTrigger>
                                                                        <SelectValue placeholder="Choose a role" />
                                                                    </SelectTrigger>
                                                                </FormControl>
                                                                <SelectContent>
                                                                    {rolesFor(values.features).map((r) => (
                                                                        <SelectItem key={r} value={r}>
                                                                            {ROLE_LABELS[r]}
                                                                        </SelectItem>
                                                                    ))}
                                                                </SelectContent>
                                                            </Select>
                                                            <FormMessage />
                                                        </FormItem>
                                                    )}
                                                />
                                                <FormField
                                                    control={form.control}
                                                    name={`staff.${i}.email`}
                                                    render={({ field }) => (
                                                        <FormItem className="sm:col-span-2">
                                                            <FormLabel>
                                                                Email <span className="font-normal text-muted-foreground">(optional)</span>
                                                            </FormLabel>
                                                            <FormControl>
                                                                <Input type="email" placeholder="name@example.com" {...field} />
                                                            </FormControl>
                                                            <FormMessage />
                                                        </FormItem>
                                                    )}
                                                />
                                                <FormField
                                                    control={form.control}
                                                    name={`staff.${i}.username`}
                                                    render={({ field }) => (
                                                        <FormItem>
                                                            <FormLabel>Username</FormLabel>
                                                            <FormControl>
                                                                <Input placeholder="e.g. ravi.kitchen" autoComplete="off" autoCapitalize="none" {...field} />
                                                            </FormControl>
                                                            <FormMessage />
                                                        </FormItem>
                                                    )}
                                                />
                                                <FormField
                                                    control={form.control}
                                                    name={`staff.${i}.password`}
                                                    render={({ field }) => (
                                                        <FormItem>
                                                            <FormLabel>Password</FormLabel>
                                                            <FormControl>
                                                                <PasswordInput
                                                                    autoComplete="new-password"
                                                                    placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                                                                    {...field}
                                                                />
                                                            </FormControl>
                                                            <FormMessage />
                                                        </FormItem>
                                                    )}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                    <p className="text-xs text-muted-foreground">{USERNAME_HINT}</p>
                                </div>
                            )}
                        </Section>
                    )}

                    {stepId === "review" && (
                        <>
                            <ReviewBlock title="Cafe details" onEdit={() => goTo("details")}>
                                <ReviewRow label="Cafe" value={values.name} />
                                <ReviewRow label="Address" value={values.address} />
                                <ReviewRow label="Phone" value={values.phone || "Not given"} />
                                <ReviewRow label="FSSAI licence" value={normalizeFssai(values.fssaiNumber)} />
                                <ReviewRow label="GSTIN" value={normalizeGstin(values.gstNumber) || "Not given"} />
                                <ReviewRow label="Currency" value={values.currency} />
                                {isPublic && values.tables && <ReviewRow label="Tables" value={values.tables} />}
                                <ReviewRow label="Owner" value={`${values.ownerName} · ${values.ownerEmail}`} />
                                {values.ownerUsername && (
                                    <ReviewRow label="Owner login" value={`Username ${normalizeUsername(values.ownerUsername)}`} />
                                )}
                            </ReviewBlock>
                            <ReviewBlock title="Look & features" onEdit={() => goTo("look")}>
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
                                {values.features.includes("dashboard") && (
                                    <div className="pt-1">
                                        <p className="mb-1.5 text-sm text-muted-foreground">Owner dashboard</p>
                                        {visibleDashboardWidgets(values.dashboardWidgets, values.features).length === 0 ? (
                                            <p className="text-sm">Welcome card only</p>
                                        ) : (
                                            <ul className="grid gap-1 text-sm sm:grid-cols-2">
                                                {visibleDashboardWidgets(values.dashboardWidgets, values.features).map((k) => (
                                                    <li key={k} className="flex items-center gap-2">
                                                        <Check className="h-4 w-4 text-emerald-600" /> {dashboardWidgetInfo(k).label}
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>
                                )}
                            </ReviewBlock>
                            {values.features.includes("staff") && (
                                <ReviewBlock title="Staff" onEdit={() => goTo("staff")}>
                                    {values.staff.length === 0 ? (
                                        <p className="text-sm text-muted-foreground">None yet: add them later from the Staff page.</p>
                                    ) : (
                                        <ul className="space-y-1.5 text-sm">
                                            {values.staff.map((m, i) => (
                                                <li key={i} className="flex flex-wrap items-center gap-x-2">
                                                    <span className="font-medium">{m.name}</span>
                                                    <span className="text-muted-foreground">{ROLE_LABELS[m.role]}</span>
                                                    <span className="text-muted-foreground">
                                                        ·{" "}
                                                        {[m.username && `username ${normalizeUsername(m.username)}`, m.email]
                                                            .filter(Boolean)
                                                            .join(" / ")}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </ReviewBlock>
                            )}
                            {isPublic ? (
                                <Section title="Anything else? (optional)">
                                    <FormField
                                        control={form.control}
                                        name="message"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormControl>
                                                    <Textarea
                                                        rows={3}
                                                        maxLength={1000}
                                                        placeholder="Opening date, existing POS or KOT system, questions…"
                                                        {...field}
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </Section>
                            ) : (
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
                            )}
                        </>
                    )}

                    <div className="flex items-center justify-between gap-3 border-t pt-5">
                        {step > 0 ? (
                            <Button type="button" variant="outline" onClick={back}>
                                <ArrowLeft className="h-4 w-4" /> Back
                            </Button>
                        ) : (
                            <Button type="button" variant="ghost" asChild>
                                <Link href={isPublic ? "/" : "/manage"}>Cancel</Link>
                            </Button>
                        )}
                        {step < steps.length - 1 ? (
                            <Button type="submit">
                                Continue <ArrowRight className="h-4 w-4" />
                            </Button>
                        ) : (
                            <Button type="submit" disabled={creating}>
                                {creating ? (
                                    <LoaderCircle className="h-4 w-4 animate-spin" />
                                ) : isPublic ? (
                                    <Send className="h-4 w-4" />
                                ) : (
                                    <Check className="h-4 w-4" />
                                )}
                                {isPublic ? "Send for approval" : "Create cafe"}
                            </Button>
                        )}
                    </div>
                </form>
            </Form>
        </div>
    );
}

function Stepper({ steps, step }: { steps: readonly { title: string; description: string }[]; step: number }) {
    return (
        <ol className={cn("mt-6 grid gap-2", steps.length === 4 ? "grid-cols-4" : "grid-cols-3")} aria-label="Onboarding steps">
            {steps.map((s, i) => {
                const done = i < step;
                const current = i === step;
                return (
                    <li key={s.title} aria-current={current ? "step" : undefined} className="space-y-2">
                        {/* Brand orange, to match the Taalbe logo. */}
                        <div className={cn("h-1.5 rounded-full", done || current ? "bg-orange-500" : "bg-muted")} />
                        <div className="flex items-start gap-2">
                            <span
                                className={cn(
                                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                                    done
                                        ? "bg-orange-500 text-white"
                                        : current
                                          ? "border-2 border-orange-500 text-orange-600 dark:text-orange-400"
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

function Done({
    restaurantId,
    name,
    ownerEmail,
    ownerUsername,
    ownerPassword,
    results,
}: {
    restaurantId: Id<"restaurants">;
    name: string;
    ownerEmail: string;
    ownerUsername: string | null;
    ownerPassword: string;
    results: SetupResult[];
}) {
    const ownerLoginOk = !!ownerUsername && results.some((r) => r.ok && r.label.startsWith("Owner login"));
    const steps = [
        ownerLoginOk
            ? {
                  icon: UserPlus,
                  title: "Hand over the owner's login",
                  body: (
                      <>
                          They sign in at <span className="font-medium">/login</span> with the username and
                          password above. You can set a new password any time from the cafe&apos;s edit page.
                      </>
                  ),
              }
            : {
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

            {ownerLoginOk && ownerUsername && (
                <section className="mt-8 rounded-2xl border-2 border-orange-200 bg-orange-50/60 p-4 dark:border-orange-900 dark:bg-orange-950/30">
                    <h2 className="font-semibold">Owner login to hand over</h2>
                    <p className="text-xs text-muted-foreground">
                        Copy these now: the password is not shown again. Sign in at {typeof window !== "undefined" ? window.location.origin : ""}/login
                    </p>
                    <div className="mt-3 space-y-2">
                        <CredentialRow label="Username" value={ownerUsername} />
                        <CredentialRow label="Password" value={ownerPassword} />
                    </div>
                    <CopyButton
                        className="mt-3 w-full"
                        label="Copy both"
                        text={`${name}\nLogin: ${typeof window !== "undefined" ? window.location.origin : ""}/login\nUsername: ${ownerUsername}\nPassword: ${ownerPassword}`}
                    />
                </section>
            )}

            {results.length > 0 && (
                <section className="mt-8 space-y-2 rounded-2xl border p-4">
                    <h2 className="font-semibold">Logins and staff</h2>
                    <ul className="space-y-1.5 text-sm">
                        {results.map((r, i) => (
                            <li key={i} className="flex items-start gap-2">
                                {r.ok ? (
                                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                ) : (
                                    <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                                )}
                                <span>
                                    <span className="font-medium">{r.label}</span>{" "}
                                    <span className="text-muted-foreground">{r.detail}</span>
                                </span>
                            </li>
                        ))}
                    </ul>
                    {results.some((r) => !r.ok) && (
                        <p className="text-xs text-muted-foreground">
                            Fix the ones marked with a warning from the Staff page, or the cafe&apos;s edit dialog for the owner.
                        </p>
                    )}
                </section>
            )}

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
                <Button variant="outline" onClick={() => window.location.assign("/get-started")}>
                    Add another cafe
                </Button>
                <Button asChild>
                    <Link href="/manage">Back to all cafes</Link>
                </Button>
            </div>
        </div>
    );
}

function RequestSent({ name, email }: { name: string; email: string }) {
    return (
        <div className="mx-auto w-full max-w-2xl px-4 py-12">
            <section className="flex flex-col items-center rounded-2xl border p-8 text-center sm:p-12">
                <CheckCircle2 className="h-14 w-14 text-emerald-600" />
                <h1 className="mt-4 text-3xl font-bold tracking-tight">Request sent</h1>
                <p className="mt-3 max-w-md text-muted-foreground">
                    Thanks! Our team will review <strong>{name}</strong> and get back to you, usually within one working day.
                </p>
                <p className="mt-3 max-w-md text-sm text-muted-foreground">
                    Once approved, we&apos;ll email <strong>{email}</strong>. Then create your account with that email to set
                    up your menu and tables.
                </p>
                <Button asChild variant="outline" className="mt-8">
                    <Link href="/">
                        <ArrowLeft className="h-4 w-4" /> Back to home
                    </Link>
                </Button>
            </section>
        </div>
    );
}

// Easy-to-read random password: no 0/O or 1/l/I to mix up when read aloud.
function generatePassword(length = 10) {
    const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = new Uint32Array(length);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

function CredentialRow({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-center gap-2 rounded-xl border bg-background px-3 py-2">
            <span className="w-20 shrink-0 text-xs text-muted-foreground">{label}</span>
            <span className="min-w-0 flex-1 truncate font-mono text-sm font-medium">{value}</span>
            <CopyButton text={value} label="Copy" size="sm" />
        </div>
    );
}

function CopyButton({
    text,
    label,
    className,
    size,
}: {
    text: string;
    label: string;
    className?: string;
    size?: "sm";
}) {
    const [copied, setCopied] = useState(false);
    return (
        <Button
            type="button"
            variant="outline"
            size={size}
            className={cn("gap-1.5", className)}
            onClick={async () => {
                await navigator.clipboard.writeText(text);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
            }}
        >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : label}
        </Button>
    );
}
