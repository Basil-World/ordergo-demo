"use client";

// "Print bill" in Billing: the thermal printer when the cafe has thermal
// printing (whole bill, CGST/SGST), otherwise the classic browser receipt.
import { toast } from "sonner";
import { featuresOf, hasFeature } from "@/../convex/lib/features";
import { printOrderReceipt } from "@/lib/print-receipt";
import { printBill } from "@/lib/printing/printers";
import type { PrintOrder } from "@/lib/printing/documents";
import type { BillingRestaurant } from "./billing-docs";

export async function printBillFor(
  rows: (PrintOrder & { _id: string; tableLabel: string; tableNumber: number })[],
  restaurant: BillingRestaurant
) {
  if (rows.length === 0) return;
  try {
    if (hasFeature(featuresOf(restaurant), "thermalPrinting")) {
      const tables = [...new Set(rows.map((r) => r.tableLabel))].join(" + ");
      await printBill(rows, restaurant, tables);
    } else {
      printOrderReceipt(rows[0], restaurant, rows[0].tableNumber);
    }
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Couldn't print the bill");
  }
}
