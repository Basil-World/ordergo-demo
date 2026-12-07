"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { convexErrorText } from "@/lib/convex-error";
import { toast } from "sonner";
import { Settings } from "lucide-react";
import { featuresOf, hasFeature } from "@/../convex/lib/features";

interface BillingSettingsDialogProps {
    restaurant: {
        _id: Id<"restaurants">;
        name: string;
        address: string;
        phone?: string;
        gstEnabled?: boolean;
        gstPercentage?: number;
        gstNumber?: string;
        sacCode?: string;
        features?: string[];
    };
}

export default function BillingSettingsDialog({ restaurant }: BillingSettingsDialogProps) {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);

    // Form state
    const [name, setName] = useState(restaurant.name);
    const [address, setAddress] = useState(restaurant.address);
    const [phone, setPhone] = useState(restaurant.phone || "");
    const [gstEnabled, setGstEnabled] = useState(restaurant.gstEnabled || false);
    const [gstPercentage, setGstPercentage] = useState(restaurant.gstPercentage?.toString() || "");
    const [gstNumber, setGstNumber] = useState(restaurant.gstNumber || "");
    const [sacCode, setSacCode] = useState(restaurant.sacCode || "");

    const updateSettings = useMutation(api.functions.restaurants.updateSettings);
    // GST settings come with the GST feature only.
    const showGst = hasFeature(featuresOf(restaurant), "gst");

    const handleSave = async () => {
        try {
            setLoading(true);
            await updateSettings({
                restaurantId: restaurant._id,
                name,
                address,
                phone,
                ...(showGst && {
                    gstEnabled,
                    gstPercentage: gstEnabled && gstPercentage ? parseFloat(gstPercentage) : undefined,
                    gstNumber: gstEnabled ? gstNumber : undefined,
                    sacCode: gstEnabled ? sacCode : undefined,
                }),
            });
            toast.success("Billing settings updated");
            setOpen(false);
        } catch (error) {
            toast.error(convexErrorText(error, "Failed to update settings"));
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" size="icon" className="h-10 w-10 rounded-full bg-white/80 dark:bg-white/10 backdrop-blur-md border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/20 transition-all shadow-sm">
                    <Settings className="h-5 w-5 text-gray-700 dark:text-gray-300" />
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] bg-white/95 dark:bg-[#121212]/95 backdrop-blur-xl border-gray-200 dark:border-white/10 rounded-3xl shadow-2xl p-6">
                <DialogHeader className="mb-4">
                    <DialogTitle className="text-xl font-bold text-center">Billing Settings</DialogTitle>
                    <DialogDescription className="text-center text-gray-500 dark:text-gray-400">
                        {showGst ? "Customize your invoice details and tax settings." : "Customize your invoice details."}
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-5 py-2">
                    <div className="grid gap-2">
                        <Label htmlFor="name" className="text-sm font-medium pl-1 text-gray-700 dark:text-gray-300">Cafe Name</Label>
                        <Input
                            id="name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="bg-gray-50 dark:bg-white/5 border-gray-200 dark:border-white/10 focus:border-orange-500 focus:ring-orange-500/20 rounded-xl transition-all"
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="address" className="text-sm font-medium pl-1 text-gray-700 dark:text-gray-300">Address</Label>
                        <Textarea
                            id="address"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            className="bg-gray-50 dark:bg-white/5 border-gray-200 dark:border-white/10 focus:border-orange-500 focus:ring-orange-500/20 rounded-xl transition-all min-h-[80px] resize-none"
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="phone" className="text-sm font-medium pl-1 text-gray-700 dark:text-gray-300">Phone / Contact</Label>
                        <Input
                            id="phone"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+91 1234567890"
                            className="bg-gray-50 dark:bg-white/5 border-gray-200 dark:border-white/10 focus:border-orange-500 focus:ring-orange-500/20 rounded-xl transition-all"
                        />
                    </div>

                    {showGst && (
                    <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-white/5 rounded-xl border border-gray-100 dark:border-white/5">
                        <Switch
                            id="gst-mode"
                            checked={gstEnabled}
                            onCheckedChange={setGstEnabled}
                            className="data-[state=checked]:bg-orange-500"
                        />
                        <Label htmlFor="gst-mode" className="font-medium cursor-pointer flex-1">Enable Additional GST / Tax</Label>
                    </div>

                    )}

                    {showGst && gstEnabled && (
                        <div className="grid grid-cols-2 gap-4 animate-in fade-in slide-in-from-top-2 duration-300">
                            <div className="grid gap-2">
                                <Label htmlFor="gst-percent" className="text-sm font-medium pl-1 text-gray-700 dark:text-gray-300">Tax %</Label>
                                <Input
                                    id="gst-percent"
                                    type="number"
                                    value={gstPercentage}
                                    onChange={(e) => setGstPercentage(e.target.value)}
                                    placeholder="e.g. 5"
                                    className="bg-gray-50 dark:bg-white/5 border-gray-200 dark:border-white/10 focus:border-orange-500 rounded-xl"
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="gst-number" className="text-sm font-medium pl-1 text-gray-700 dark:text-gray-300">GST Number</Label>
                                <Input
                                    id="gst-number"
                                    value={gstNumber}
                                    onChange={(e) => setGstNumber(e.target.value)}
                                    placeholder="GSTIN..."
                                    className="bg-gray-50 dark:bg-white/5 border-gray-200 dark:border-white/10 focus:border-orange-500 rounded-xl"
                                />
                            </div>
                            <div className="col-span-2 grid gap-2">
                                <Label htmlFor="sac-code" className="text-sm font-medium pl-1 text-gray-700 dark:text-gray-300">SAC code</Label>
                                <Input
                                    id="sac-code"
                                    value={sacCode}
                                    onChange={(e) => setSacCode(e.target.value)}
                                    placeholder="996331"
                                    inputMode="numeric"
                                    className="bg-gray-50 dark:bg-white/5 border-gray-200 dark:border-white/10 focus:border-orange-500 rounded-xl"
                                />
                                <p className="pl-1 text-xs text-muted-foreground">
                                    Restaurant service is 996331. Bills split the tax into CGST + SGST (half each); dishes can have their own HSN code in the menu.
                                </p>
                            </div>
                        </div>
                    )}
                </div>
                <DialogFooter className="mt-4">
                    <Button
                        type="submit"
                        onClick={handleSave}
                        disabled={loading}
                        className="w-full rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 hover:opacity-90 text-white shadow-lg transition-all h-11 text-base font-medium border-0"
                    >
                        {loading ? "Saving..." : "Save Changes"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
