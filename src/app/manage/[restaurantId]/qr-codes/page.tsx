"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Printer, ExternalLink, QrCode, Trash2, Phone, User } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { authClient } from "@/lib/auth/auth-client";
import { SUPER_ADMINS } from "@/../super-admin";

export default function QRCodesPage() {
  const params = useParams();
  const router = useRouter();
  const restaurantId = params.restaurantId as Id<"restaurants">;

  const tables = useQuery(api.functions.tables.list, { restaurantId });
  const createTable = useMutation(api.functions.tables.create);
  const deleteTable = useMutation(api.functions.tables.remove);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isContactDialogOpen, setIsContactDialogOpen] = useState(false);
  const [tableNumber, setTableNumber] = useState("");
  const [tableLabel, setTableLabel] = useState("");
  const [selectedTable, setSelectedTable] = useState<any>(null);
  const [tableToDelete, setTableToDelete] = useState<any>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  useEffect(() => {
    const checkSuperAdmin = async () => {
      const { data } = await authClient.getSession();
      if (data?.user?.email && SUPER_ADMINS.includes(data.user.email)) {
        setIsSuperAdmin(true);
      }
    };
    checkSuperAdmin();
  }, []);

  // Can delete if super admin only
  const canDelete = isSuperAdmin;

  const handleCreateTable = async () => {
    try {
      await createTable({
        restaurantId,
        number: parseInt(tableNumber),
        label: tableLabel || `Table ${tableNumber}`,
      });
      toast.success("Table created");
      setIsDialogOpen(false);
      setTableNumber("");
      setTableLabel("");
    } catch (e) {
      toast.error("Failed to create table");
    }
  };

  const handleDeleteTable = async () => {
    if (!tableToDelete) return;
    try {
      await deleteTable({
        restaurantId,
        tableId: tableToDelete._id,
      });
      toast.success("Table deleted");
      setTableToDelete(null);
    } catch (e) {
      toast.error("Failed to delete table");
    }
  };

  const getQRUrl = (tableId: string) => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/qr/${restaurantId}/${tableId}`;
  };

  const tableCount = tables?.length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <h1 className="text-3xl font-bold tracking-tight">QR Codes</h1>
        {isSuperAdmin ? (
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="rounded-full px-5 bg-black dark:bg-white text-white dark:text-black hover:opacity-90 transition">
                <Plus className="mr-2 h-4 w-4" /> Add Table
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Table</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Table Number</Label>
                  <Input type="number" value={tableNumber} onChange={(e) => setTableNumber(e.target.value)} placeholder="1" />
                </div>
                <div className="space-y-2">
                  <Label>Label (Optional)</Label>
                  <Input value={tableLabel} onChange={(e) => setTableLabel(e.target.value)} placeholder="Window Seat" />
                </div>
              </div>
              <DialogFooter>
                <Button onClick={handleCreateTable}>Create</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        ) : (
          <Button className="rounded-full px-5 bg-black dark:bg-white text-white dark:text-black hover:opacity-90 transition" onClick={() => setIsContactDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Add Table
          </Button>
        )}
      </div>

      <Dialog open={isContactDialogOpen} onOpenChange={setIsContactDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Contact be.tech to Add Tables</DialogTitle>
            <DialogDescription>
              To add more tables, please contact be.tech support.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-center gap-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-background/50">
                <User className="h-5 w-5 text-orange-500" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Developer</p>
                <p className="font-medium">Muhammed Basil</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-background/50">
                <Phone className="h-5 w-5 text-orange-500" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Phone</p>
                <p className="font-medium">8129149078</p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsContactDialogOpen(false)}>
              Close
            </Button>
            <Button onClick={() => {
              setIsContactDialogOpen(false);
              router.push(`/manage/${restaurantId}/contact`);
            }}>
              View Contact Page
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {tables?.map((table) => (
          <div key={table._id} className="bg-white/70 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all">
            <div className="p-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">{table.label}</h3>
              <div className="flex items-center gap-2">
                {canDelete && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-full"
                    onClick={() => setTableToDelete(table)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
                <QrCode className="h-5 w-5 text-gray-400" />
              </div>
            </div>
            <div className="flex justify-center py-4 px-4">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(getQRUrl(table._id))}`}
                alt={`QR for ${table.label}`}
                className="rounded-xl border border-gray-100 dark:border-white/10 p-2 bg-white"
              />
            </div>
            <div className="flex gap-2 p-4 pt-0">
              <Button variant="outline" className="flex-1 rounded-full" onClick={() => setSelectedTable(table)}>
                <Printer className="mr-2 h-4 w-4" /> View
              </Button>
              <Link href={`/qr/${restaurantId}/${table._id}`} target="_blank" className="flex-1">
                <Button variant="secondary" className="w-full rounded-full">
                  <ExternalLink className="mr-2 h-4 w-4" /> Open
                </Button>
              </Link>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={!!selectedTable} onOpenChange={(open) => !open && setSelectedTable(null)}>
        <DialogContent className="sm:max-w-md print:shadow-none print:border-0">
          <DialogHeader className="bg-orange-500 -m-6 mb-0 p-4 rounded-t-lg" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
            <DialogTitle className="text-center text-xl text-white">Scan for menu</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center space-y-4 p-4">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(getQRUrl(selectedTable?._id || ""))}`}
              alt="QR Code"
              className="rounded-lg border p-4 bg-white"
            />
            <div className="bg-orange-500 px-6 py-2 rounded-lg" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
              <p className="text-center text-lg font-semibold text-white">
                {selectedTable?.label}
              </p>
            </div>
          </div>
          <DialogFooter className="sm:justify-center print:hidden">
            <Button onClick={() => window.print()}>
              <Printer className="mr-2 h-4 w-4" /> Print QR Code
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!tableToDelete} onOpenChange={(open) => !open && setTableToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Table</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{tableToDelete?.label}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTableToDelete(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteTable}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
