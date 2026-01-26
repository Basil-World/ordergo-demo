"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash, Edit } from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Badge } from "@/components/ui/badge";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";

const staffSchema = z.object({
  name: z.string().min(2, "Name required"),
  email: z.string().email("Invalid email"),
  role: z.enum(["admin", "staff"]),
  subrole: z.enum(["waiter", "kitchen", "cashier"]).optional(),
  isActive: z.boolean().optional(),
});

export default function StaffPage() {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;

  const staff = useQuery(api.functions.staff.list, { restaurantId });
  const addStaff = useMutation(api.functions.staff.add);
  const removeStaff = useMutation(api.functions.staff.remove);
  const updateStaff = useMutation(api.functions.staff.update);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<any>(null);

  const form = useForm<z.infer<typeof staffSchema>>({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      name: "",
      email: "",
      role: "staff",
      subrole: undefined,
      isActive: true,
    },
  });

  const editForm = useForm<z.infer<typeof staffSchema>>({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      name: "",
      email: "",
      role: "staff",
      subrole: undefined,
      isActive: true,
    },
  });

  const onSubmit = async (values: z.infer<typeof staffSchema>) => {
    try {
      await addStaff({
        restaurantId,
        name: values.name,
        email: values.email,
        role: values.role,
        subrole: values.role === "staff" ? values.subrole : undefined,
        isActive: true,
      });
      toast.success("Staff member added");
      setIsDialogOpen(false);
      form.reset();
    } catch (e: any) {
      toast.error(e.message || "Failed to add staff");
    }
  };

  const handleEdit = (member: any) => {
    setEditingStaff(member);
    editForm.reset({
      name: member.name,
      email: member.email,
      role: member.role,
      subrole: member.subrole || undefined,
      isActive: member.isActive ?? true,
    });
    setIsEditDialogOpen(true);
  };

  const onEditSubmit = async (values: z.infer<typeof staffSchema>) => {
    if (!editingStaff) return;
    try {
      await updateStaff({
        restaurantId,
        staffId: editingStaff._id,
        name: values.name,
        role: values.role,
        subrole: values.role === "staff" ? values.subrole : undefined,
        isActive: values.isActive,
      });
      toast.success("Staff member updated");
      setIsEditDialogOpen(false);
      setEditingStaff(null);
      editForm.reset();
    } catch (e: any) {
      toast.error(e.message || "Failed to update staff");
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
      } catch (e) {
        toast.error("Failed to remove staff");
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Staff</h1>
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
                Invite a new member to your team.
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
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="john@example.com"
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
                          <SelectItem value="staff">Staff</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {form.watch("role") === "staff" && (
                  <FormField
                    control={form.control}
                    name="subrole"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Type</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ""}>
                          <FormControl>
                            <SelectTrigger className="bg-white/50 dark:bg-white/5 border-gray-200 dark:border-white/10 rounded-xl backdrop-blur-md focus:ring-orange-500">
                              <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent className="bg-white/95 dark:bg-black/95 backdrop-blur-xl border-gray-200 dark:border-white/10 rounded-xl">
                            <SelectItem value="waiter">Waiter</SelectItem>
                            <SelectItem value="kitchen">Kitchen</SelectItem>
                            <SelectItem value="cashier">Cashier</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
                <DialogFooter className="mt-4">
                  <Button type="submit" className="w-full rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white hover:opacity-90 transition font-medium">Add Member</Button>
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
                <span className="text-sm text-gray-500 dark:text-gray-400">{member.email}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${member.role === 'admin' ? 'bg-gradient-to-br from-orange-500 to-amber-500 text-white' : 'bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300'}`}>
                  {member.role === 'admin' ? 'Admin' : member.subrole ? member.subrole.charAt(0).toUpperCase() + member.subrole.slice(1) : 'Staff'}
                </span>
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
                    <FormDescription>Email address cannot be changed.</FormDescription>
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
                        <SelectItem value="staff">Staff</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {editForm.watch("role") === "staff" && (
                <FormField
                  control={editForm.control}
                  name="subrole"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ""}>
                        <FormControl>
                          <SelectTrigger className="bg-white/50 dark:bg-white/5 border-gray-200 dark:border-white/10 rounded-xl backdrop-blur-md focus:ring-orange-500">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-white/95 dark:bg-black/95 backdrop-blur-xl border-gray-200 dark:border-white/10 rounded-xl">
                          <SelectItem value="waiter">Waiter</SelectItem>
                          <SelectItem value="kitchen">Kitchen</SelectItem>
                          <SelectItem value="cashier">Cashier</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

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

              <DialogFooter className="flex sm:justify-between gap-2 mt-4">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleRemove}
                  className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
                >
                  Remove Staff
                </Button>
                <Button type="submit" className="flex-1 sm:flex-none rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white hover:opacity-90 transition font-medium">Update Member</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
