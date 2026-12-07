"use client";

import { format } from "date-fns";
import { DEFAULT_SAC, splitGst } from "@/../convex/lib/payments";

interface OrderItem {
  itemId: string;
  name: string;
  price: number;
  quantity: number;
}

interface OrderReceiptProps {
  order: {
    _id: string;
    totalAmount: number;
    customerName?: string;
    createdAt: number;
    paidAt?: number;
    items: string;
  };
  restaurant: {
    name: string;
    address: string;
    phone?: string;
    currency: string;
    // GST as it applies to this cafe (off unless both are set).
    gstEnabled?: boolean;
    gstPercentage?: number;
    gstNumber?: string;
    sacCode?: string;
  };
  tableNumber: number;
  showPrintButton?: boolean;
  onPrint?: () => void;
}

export function OrderReceipt({
  order,
  restaurant,
  tableNumber,
  showPrintButton = false,
  onPrint,
}: OrderReceiptProps) {
  const items: OrderItem[] = JSON.parse(order.items);
  const orderId = order._id.slice(-4).toUpperCase();
  const orderDate = new Date(order.createdAt);

  // GST is added on top of the item total, split into CGST + SGST.
  const rate = restaurant.gstEnabled ? restaurant.gstPercentage ?? 0 : 0;
  const subtotal = order.totalAmount;
  const gstAmount = Math.round(subtotal * rate) / 100;
  const { cgst, sgst, halfRate } = splitGst(gstAmount, rate);
  const total = Math.round((subtotal + gstAmount) * 100) / 100;

  const currencySymbol = restaurant.currency === "INR" ? "₹" : "$";

  const handlePrint = () => {
    if (onPrint) {
      onPrint();
    } else {
      window.print();
    }
  };

  return (
    <div className="receipt-container">
      {/* Print-only styles */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .receipt-container,
          .receipt-container * {
            visibility: visible;
          }
          .receipt-container {
            position: absolute;
            left: 0;
            top: 0;
            width: 58mm;
            max-width: 58mm;
            min-width: 58mm;
            padding: 0;
            margin: 0;
            font-size: 9px;
            line-height: 1.1;
          }
          .no-print {
            display: none !important;
          }
          @page {
            size: 58mm auto;
            margin: 0;
            padding: 0;
          }
        }
      `}</style>

      <div className="font-mono text-xs bg-white text-black p-2 max-w-[58mm] mx-auto border border-gray-300 print:border-0" style={{width: '58mm', maxWidth: '58mm', minWidth: '58mm', fontSize: '9px', lineHeight: '1.1'}}>
        {/* Header */}
        <div className="text-center border-b-2 border-dashed border-gray-400 pb-2 mb-2">
          <h1 className="text-sm font-bold uppercase" style={{fontSize: '14px'}}>{restaurant.name}</h1>
          <p className="text-xs mt-1" style={{fontSize: '9px'}}>{restaurant.address}</p>
          {restaurant.phone && (
            <p className="text-xs" style={{fontSize: '9px'}}>Phone: {restaurant.phone}</p>
          )}
        </div>

        {/* Order Info */}
        <div className="border-b border-dashed border-gray-400 pb-2 mb-2" style={{fontSize: '9px'}}>
          <div className="flex justify-between">
            <span>Order #{orderId}</span>
            <span>Table: {tableNumber}</span>
          </div>
          <div className="flex justify-between mt-1">
            <span>{format(orderDate, "dd/MM/yyyy")}</span>
            <span>{format(orderDate, "hh:mm a")}</span>
          </div>
          {order.customerName && (
            <div className="mt-1">
              <span>Customer: {order.customerName}</span>
            </div>
          )}
        </div>

        {/* Items Header */}
        <div className="border-b border-gray-400 pb-1 mb-1 font-bold" style={{fontSize: '9px'}}>
          <div className="flex justify-between">
            <span className="w-6">Qty</span>
            <span className="flex-1">Item</span>
            <span className="w-16 text-right">Amount</span>
          </div>
        </div>

        {/* Items List */}
        <div className="border-b border-dashed border-gray-400 pb-2 mb-2 space-y-1" style={{fontSize: '9px'}}>
          {items.map((item, idx) => (
            <div key={idx} className="flex justify-between">
              <span className="w-6">{item.quantity}</span>
              <span className="flex-1 truncate pr-1">{item.name}</span>
              <span className="w-16 text-right">
                {currencySymbol}{(item.price * item.quantity).toFixed(2)}
              </span>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="border-b-2 border-dashed border-gray-400 pb-2 mb-2" style={{fontSize: '9px'}}>
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{currencySymbol}{subtotal.toFixed(2)}</span>
          </div>
          {rate > 0 && (
            <>
              <div className="flex justify-between mt-1">
                <span>CGST @ {halfRate}%</span>
                <span>{currencySymbol}{cgst.toFixed(2)}</span>
              </div>
              <div className="flex justify-between mt-1">
                <span>SGST @ {halfRate}%</span>
                <span>{currencySymbol}{sgst.toFixed(2)}</span>
              </div>
            </>
          )}
          <div className="flex justify-between mt-2 font-bold" style={{fontSize: '11px'}}>
            <span>TOTAL</span>
            <span>{currencySymbol}{total.toFixed(2)}</span>
          </div>
          {rate > 0 && (
            <p className="mt-1 text-center">
              {restaurant.gstNumber ? `GSTIN ${restaurant.gstNumber} · ` : ""}SAC {restaurant.sacCode || DEFAULT_SAC}
            </p>
          )}
        </div>

        {/* Payment Status */}
        {order.paidAt && (
          <div className="text-center mb-2 border-b border-dashed border-gray-400 pb-2" style={{fontSize: '9px'}}>
            <span className="font-bold">PAID</span>
            <span className="ml-2">{format(order.paidAt, "dd/MM/yyyy hh:mm a")}</span>
          </div>
        )}

        {/* Footer */}
        <div className="text-center" style={{fontSize: '9px'}}>
          <p className="font-bold">Thank you for dining!</p>
          <p className="mt-1">Please visit again</p>
        </div>

        {/* Print Button - hidden when printing */}
        {showPrintButton && (
          <div className="no-print mt-4 text-center">
            <button
              onClick={handlePrint}
              className="bg-orange-500 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-orange-600 transition-colors"
            >
              Print Receipt
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
