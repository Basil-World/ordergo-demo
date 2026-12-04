"use client";

import { BackButton } from "@/components/back-button";
import { useQuery, useMutation, useAction } from "convex/react";
import { convexErrorText } from "@/lib/convex-error";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { KeyRound, Plus } from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { useShopAccess } from "@/hooks/use-shop-role";
import { canManageRoleInShop, roleAvailable } from "@/../convex/lib/features";
import { canManageRole, ROLE_LABELS, SHOP_ROLES, type ShopRole } from "@/../convex/lib/roles";
import {
  MIN_PASSWORD_LENGTH,
  USERNAME_HINT,
  isPlaceholderEmail,
  normalizeUsername,
  passwordProblem,
  usernameProblem,
} from "@/../convex/lib/logins";

// Adding someone: they sign in with Google / email (needs an email), with a
// username and password you set here, or both.
const addStaffSchema = z
  .object({
    name: z.string().trim().min(2, "Name required"),
    email: z.string().trim().email("Invalid email").or(z.literal("")),
    role: z.enum(SHOP_ROLES),
    username: z.string().trim(),
    password: z.string(),
  })
  .superRefine((v, ctx) => {
    if (!v.email && !v.username) {
      ctx.addIssue({ code: "custom", path: ["username"], message: "Give an email, a username, or both." });
    }
    if (v.username) {
      const u = usernameProblem(v.username);
      if (u) ctx.addIssue({ code: "custom", path: ["username"], message: u });
      const p = passwordProblem(v.password);
      if (p) ctx.addIssue({ code: "custom", path: ["password"], message: p });
    }
  });

const editStaffSchema = z.object({
  name: z.string().trim().min(2, "Name required"),
  email: z.string(),
  role: z.enum(SHOP_ROLES),
  isActive: z.boolean().optional(),
  username: z.string().trim(),
  password: z.string(),
});

const errorText = convexErrorText;

const inputClass =
  "bg-white/50 dark:bg-white/5 border-gray-200 dark:border-white/10 rounded-xl backdrop-blur-md focus-visible:ring-orange-500";

export default function StaffPage() {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;

  const staff = useQuery(api.functions.staff.list, { restaurantId });
  const access = useShopAccess(restaurantId);
  const myRole = access?.role;
  // Managers handle cashier/waiter/kitchen/cleaner; only owners appoint
  // managers. Roles the cafe's features do not cover are left out.
  const assignableRoles = access ? SHOP_ROLES.filter((r) => canManageRoleInShop(access.role, access.features, r)) : [];
  const addStaff = useMutation(api.functions.staff.add);
  const removeStaff = useMutation(api.functions.staff.remove);
  const updateStaff = useMutation(api.functions.staff.update);
  const addStaffWithLogin = useAction(api.functions.logins.addStaffWithLogin);
  const setStaffLogin = useAction(api.functions.logins.setStaffLogin);
  const [saving, setSaving] = useState(false);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<any>(null);

  const form = useForm<z.infer<typeof addStaffSchema>>({
    resolver: zodResolver(addStaffSchema),
    defaultValues: {
      name: "",
      email: "",
      role: "waiter",
      username: "",
      password: "",
    },
  });

  const editForm = useForm<z.infer<typeof editStaffSchema>>({
    resolver: zodResolver(editStaffSchema),
    defaultValues: {
      name: "",
      email: "",
      role: "waiter",
      isActive: true,
      username: "",
      password: "",
    },
  });

  const onSubmit = async (values: z.infer<typeof addStaffSchema>) => {
    setSaving(true);
    try {
      if (values.username) {
        await addStaffWithLogin({
          restaurantId,
          name: values.name,
          email: values.email || undefined,
          role: values.role,
          username: values.username,
          password: values.password,
        });
        toast.success(`Staff member added. They can sign in as ${normalizeUsername(values.username)}.`);
      } else {
        await addStaff({
          restaurantId,
          name: values.name,
          email: values.email,
          role: values.role,
          isActive: true,
        });
        toast.success("Staff member added");
      }
      setIsDialogOpen(false);
      form.reset();
    } catch (e) {
      toast.error(errorText(e, "Failed to add staff"));
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (member: any) => {
    if (!canManageRole(myRole, member.role)) {
      toast.info("Only the owner can change managers");
      return;
    }
    setEditingStaff(member);
    editForm.reset({
      name: member.name,
      email: isPlaceholderEmail(member.email) ? "" : member.email,
      role: member.role,
      isActive: member.isActive ?? true,
      username: member.username ?? "",
      password: "",
    });
    setIsEditDialogOpen(true);
  };

  const onEditSubmit = async (values: z.infer<typeof editStaffSchema>) => {
    if (!editingStaff) return;
    const hadLogin = !!editingStaff.username;
    const usernameChanged = normalizeUsername(values.username) !== (editingStaff.username ?? "");
    const loginChange = values.username !== "" && (usernameChanged || values.password !== "");

    // Check the login fields here so a typo does not leave half the changes saved.
    if (values.username === "" && hadLogin) {
      editForm.setError("username", { message: "A username cannot be removed, only changed." });
      return;
    }
    if (loginChange) {
      const u = usernameProblem(values.username);
      if (u) return editForm.setError("username", { message: u });
      if (values.password !== "" || !hadLogin) {
        const p = passwordProblem(values.password);
        if (p) return editForm.setError("password", { message: hadLogin ? p : `Set a password: ${p}` });
      }
    }

    setSaving(true);
    try {
      await updateStaff({
        restaurantId,
        staffId: editingStaff._id,
        name: values.name,
        role: values.role,
        isActive: values.isActive,
      });
      if (loginChange) {
        await setStaffLogin({
          restaurantId,
          staffId: editingStaff._id,
          username: values.username,
          password: values.password || undefined,
        });
      }
      toast.success(
        loginChange && values.password
          ? "Staff member updated. Their new password works now; other devices were signed out."
          : "Staff member updated"
      );
      setIsEditDialogOpen(false);
      setEditingStaff(null);
      editForm.reset();
    } catch (e) {
      toast.error(errorText(e, "Failed to update staff"));
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    if (!editingStaff) return;
    if (confirm("Are you sure you want to remove this staff member? This action cannot be undone.")) {
      try {
        await removeStaff({ restaurantId, staffId: editingStaff._id });
        toast.success("Staff removed");
        setIsEditDialogOpen(false);
        setEditingStaff(null);
      } catch (e: any) {
        toast.error(e?.message || "Failed to remove staff");
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <BackButton href={`/manage/${restaurantId}/settings`} />
          <h1 className="text-3xl font-bold tracking-tight">Staff</h1>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="rounded-full px-5 bg-gradient-to-br from-orange-500 to-amber-500 text-white hover:opacity-90 transition shadow-lg">
              <Plus className="mr-2 h-4 w-4" /> Add Staff
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md bg-white/95 dark:bg-black/95 backdrop-blur-xl border-gray-200 dark:border-white/10">
            <DialogHeader>
              <DialogTitle>Add New Staff</DialogTitle>
              <DialogDescription>
                Add an email so they can sign in with Google or email, and/or set a username and password for them.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="John Doe"
                          {...field}
                          className="bg-white/50 dark:bg-white/5 border-gray-200 dark:border-white/10 rounded-xl backdrop-blur-md focus-visible:ring-orange-500"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email <span className="font-normal text-muted-foreground">(optional)</span></FormLabel>
                      <FormControl>
                        <Input
                          placeholder="john@example.com"
                          type="email"
                          {...field}
                          className={inputClass}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Role</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger className="bg-white/50 dark:bg-white/5 border-gray-200 dark:border-white/10 rounded-xl backdrop-blur-md focus:ring-orange-500">
                            <SelectValue placeholder="Select a role" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-white/95 dark:bg-black/95 backdrop-blur-xl border-gray-200 dark:border-white/10 rounded-xl">
                          {assignableRoles.map((r) => (
                            <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="space-y-3 rounded-xl border border-gray-200 p-3 dark:border-white/10">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <KeyRound className="h-4 w-4 text-orange-500" /> Username login
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Optional. Share these with them; they sign in on the login page with the username and password.
                  </p>
                  <FormField
                    control={form.control}
                    name="username"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Username</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. ravi.waiter" autoComplete="off" autoCapitalize="none" {...field} className={inputClass} />
                        </FormControl>
                        <FormDescription>{USERNAME_HINT}</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Password</FormLabel>
                        <FormControl>
                          <PasswordInput autoComplete="new-password" placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`} {...field} className={inputClass} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <DialogFooter className="mt-4">
                  <Button type="submit" disabled={saving} className="w-full rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white hover:opacity-90 transition font-medium">Add Member</Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="space-y-3">
        {staff?.map((member) => (
          <div
            key={member._id}
            className="bg-white/70 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-2xl p-4 cursor-pointer hover:shadow-md transition-all"
            onClick={() => handleEdit(member)}
          >
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <span className="font-semibold text-lg text-gray-900 dark:text-white">{member.name}</span>
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {isPlaceholderEmail(member.email) ? "No email" : member.email}
                </span>
                {member.username && (
                  <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                    <KeyRound className="h-3 w-3" /> {member.username}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${member.role === 'manager' ? 'bg-orange-500 text-white' : 'bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300'}`}>
                  {ROLE_LABELS[member.role as ShopRole]}
                </span>
                {access && !roleAvailable(access.features, member.role as ShopRole) && (
                  <span
                    className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 dark:bg-white/10 text-gray-500"
                    title="This role is not part of the cafe's plan, so this person cannot sign in here until the plan changes."
                  >
                    Not in plan
                  </span>
                )}
                <div
                  className={`w-3 h-3 rounded-full ${(member.isActive ?? true) ? "bg-green-500" : "bg-gray-300"}`}
                  title={(member.isActive ?? true) ? "Active" : "Inactive"}
                />
              </div>
            </div>
          </div>
        ))}
        {staff?.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-gray-500 dark:text-gray-400">No staff members yet</p>
          </div>
        )}
      </div>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-md bg-white/95 dark:bg-black/95 backdrop-blur-xl border-gray-200 dark:border-white/10">
          <DialogHeader>
            <DialogTitle>Edit Staff Member</DialogTitle>
            <DialogDescription>
              Update staff details or change their status.
            </DialogDescription>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
              <FormField
                control={editForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="John Doe"
                        {...field}
                        className="bg-white/50 dark:bg-white/5 border-gray-200 dark:border-white/10 rounded-xl backdrop-blur-md focus-visible:ring-orange-500"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={editForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="john@example.com"
                        {...field}
                        disabled
                        className="bg-gray-100/50 dark:bg-white/5 border-gray-200 dark:border-white/10 rounded-xl opacity-60 cursor-not-allowed"
                      />
                    </FormControl>
                    <FormDescription>
                      {field.value ? "Email address cannot be changed." : "No email: signs in with a username only."}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={editForm.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Role</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="bg-white/50 dark:bg-white/5 border-gray-200 dark:border-white/10 rounded-xl backdrop-blur-md focus:ring-orange-500">
                          <SelectValue placeholder="Select a role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-white/95 dark:bg-black/95 backdrop-blur-xl border-gray-200 dark:border-white/10 rounded-xl">
                        {assignableRoles.map((r) => (
                          <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editForm.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-xl border border-gray-200 dark:border-white/10 p-3 shadow-sm bg-white/50 dark:bg-white/5">
                    <div className="space-y-0.5">
                      <FormLabel>Active Account</FormLabel>
                      <FormDescription>
                        Disable to block access for this staff member.
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <div className="space-y-3 rounded-xl border border-gray-200 p-3 dark:border-white/10">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <KeyRound className="h-4 w-4 text-orange-500" /> Username login
                </div>
                <FormField
                  control={editForm.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl>
                        <Input placeholder="Not set" autoComplete="off" autoCapitalize="none" {...field} className={inputClass} />
                      </FormControl>
                      <FormDescription>{USERNAME_HINT}</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{editingStaff?.username ? "New password" : "Password"}</FormLabel>
                      <FormControl>
                        <PasswordInput
                          autoComplete="new-password"
                          placeholder={editingStaff?.username ? "Leave blank to keep the current one" : `At least ${MIN_PASSWORD_LENGTH} characters`}
                          {...field}
                          className={inputClass}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <DialogFooter className="flex sm:justify-between gap-2 mt-4">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleRemove}
                  className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
                >
                  Remove Staff
                </Button>
                <Button type="submit" disabled={saving} className="flex-1 sm:flex-none rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white hover:opacity-90 transition font-medium">Update Member</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
