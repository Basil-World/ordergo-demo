"use client";

// Super admin: cafes that asked to join from the "Get started" page, on
// Manage → New onboardings. Approve creates the cafe (features can be
// changed first); reject tells the owner by email.
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { formatDistanceToNow } from "date-fns";
import { Check, ExternalLink, Inbox, LoaderCircle, Mail, MapPin, Phone, SlidersHorizontal, X } from "lucide-react";
import { api } from "@/../convex/_generated/api";
import { featureInfo, type FeatureKey } from "@/../convex/lib/features";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { FeatureChecklist, FeatureSummary } from "@/components/admin/feature-checklist";
import { handleError, handleSuccess } from "@/lib/error-handler";

type Request = FunctionReturnType<typeof api.functions.applications.list>[number];
export type RequestStatus = Request["status"];

const EMPTY: Record<RequestStatus, string> = {
  pending: "No new onboardings. Requests from the Get started page show up here.",
  approved: "No approved requests yet.",
  rejected: "No rejected requests.",
};

export function CafeRequestList({ status }: { status: RequestStatus }) {
  const requests = useQuery(api.functions.applications.list, { status });
  if (requests === undefined) {
    return (
      <div className="flex justify-center py-16">
        <LoaderCircle className="h-7 w-7 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed py-16 text-center text-muted-foreground">
        <Inbox className="h-10 w-10" />
        <p>{EMPTY[status]}</p>
      </div>
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {requests.map((r) => (r.status === "pending" ? <RequestCard key={r._id} request={r} /> : <HandledCard key={r._id} request={r} />))}
    </div>
  );
}

function RequestCard({ request }: { request: Request }) {
  const approve = useMutation(api.functions.applications.approve);
  const reject = useMutation(api.functions.applications.reject);
  const [features, setFeatures] = useState<FeatureKey[]>(request.features);
  const [editing, setEditing] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);

  const doApprove = async () => {
    setBusy("approve");
    try {
      await approve({ applicationId: request._id, features });
      handleSuccess(`${request.name} is approved. ${request.ownerEmail} can now create their account.`);
    } catch (e) {
      handleError(e, "Couldn't approve the request");
      setBusy(null);
    }
  };

  const doReject = async () => {
    setBusy("reject");
    try {
      await reject({ applicationId: request._id, reason: reason.trim() || undefined });
      handleSuccess(`Rejected ${request.name}`);
      setRejecting(false);
    } catch (e) {
      handleError(e, "Couldn't reject the request");
      setBusy(null);
    }
  };

  const changed = features.length !== request.features.length || features.some((f) => !request.features.includes(f));

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-orange-200 bg-orange-50/60 p-4 dark:border-orange-500/30 dark:bg-orange-500/5">
      <div>
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-semibold leading-tight">{request.name}</h3>
          <span className="shrink-0 text-xs text-muted-foreground">
            {formatDistanceToNow(request.createdAt, { addSuffix: true })}
          </span>
        </div>
        <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {request.city ? `${request.address}, ${request.city}` : request.address}
        </p>
      </div>

      <div className="space-y-1 text-sm">
        <p className="font-medium">{request.ownerName}</p>
        <p className="flex items-center gap-1.5 text-muted-foreground">
          <Mail className="h-3.5 w-3.5" />
          <a href={`mailto:${request.ownerEmail}`} className="truncate hover:underline">
            {request.ownerEmail}
          </a>
        </p>
        <p className="flex items-center gap-1.5 text-muted-foreground">
          <Phone className="h-3.5 w-3.5" />
          <a href={`tel:${request.phone}`} className="hover:underline">
            {request.phone}
          </a>
          {request.tables !== undefined && <span>· {request.tables} tables</span>}
          <span>· {request.currency}</span>
        </p>
        <p className="text-muted-foreground">
          FSSAI {request.fssaiNumber ?? "not given"} · GSTIN {request.gstNumber ?? "not given"}
        </p>
      </div>

      {request.message && (
        <p className="rounded-xl bg-background/70 px-3 py-2 text-sm italic text-muted-foreground">“{request.message}”</p>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">
            <FeatureSummary features={features} />
            {changed && <span className="ml-1 text-xs text-orange-600">(changed)</span>}
          </span>
          <Button size="sm" variant="ghost" className="h-7 gap-1 px-2" onClick={() => setEditing(true)}>
            <SlidersHorizontal className="h-3.5 w-3.5" /> Edit
          </Button>
        </div>
        <div className="flex flex-wrap gap-1">
          {features.map((f) => (
            <span key={f} className="rounded-full bg-background px-2 py-0.5 text-[11px] text-muted-foreground ring-1 ring-border">
              {featureInfo(f).label}
            </span>
          ))}
          {features.length === 0 && <span className="text-xs text-muted-foreground">Digital menu only</span>}
        </div>
      </div>

      <div className="mt-auto flex gap-2 pt-1">
        <Button className="flex-1 gap-1.5 bg-green-600 text-white hover:bg-green-700" disabled={busy !== null} onClick={doApprove}>
          {busy === "approve" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Approve
        </Button>
        <Button variant="outline" className="gap-1.5" disabled={busy !== null} onClick={() => setRejecting(true)}>
          <X className="h-4 w-4" />
          Reject
        </Button>
      </div>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Features for {request.name}</DialogTitle>
            <DialogDescription>What the cafe asked for is ticked. Change it before approving if needed.</DialogDescription>
          </DialogHeader>
          <FeatureChecklist value={features} onChange={setFeatures} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setFeatures(request.features)}>
              Reset to request
            </Button>
            <Button onClick={() => setEditing(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rejecting} onOpenChange={(o) => busy === null && setRejecting(o)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reject {request.name}?</DialogTitle>
            <DialogDescription>We&apos;ll email {request.ownerEmail}. A reason is optional and is included in the email.</DialogDescription>
          </DialogHeader>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={3} placeholder="Reason (optional)" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(false)} disabled={busy !== null}>
              Cancel
            </Button>
            <Button className="bg-red-600 text-white hover:bg-red-700" onClick={doReject} disabled={busy !== null}>
              {busy === "reject" && <LoaderCircle className="h-4 w-4 animate-spin" />}
              Reject request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// An approved or rejected request, for the record.
function HandledCard({ request }: { request: Request }) {
  const approved = request.status === "approved";
  return (
    <div className="flex flex-col gap-3 rounded-2xl border p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold leading-tight">{request.name}</h3>
          <p className="truncate text-sm text-muted-foreground">
            {request.ownerName} · {request.ownerEmail}
          </p>
        </div>
        <span
          className={
            approved
              ? "shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
              : "shrink-0 rounded-full bg-red-500/15 px-2.5 py-1 text-xs font-semibold text-red-700 dark:text-red-300"
          }
        >
          {approved ? "Approved" : "Rejected"}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        Asked {new Date(request.createdAt).toLocaleDateString("en-IN")}
        {request.reviewedAt && ` · ${approved ? "approved" : "rejected"} ${new Date(request.reviewedAt).toLocaleDateString("en-IN")}`}
        {request.reviewedBy && ` by ${request.reviewedBy}`}
      </p>
      {request.rejectReason && <p className="text-sm italic text-muted-foreground">“{request.rejectReason}”</p>}
      <div className="text-sm">
        <FeatureSummary features={request.features} />
      </div>
      {approved && request.restaurantId && (
        <Button asChild variant="outline" size="sm" className="mt-auto self-start">
          <Link href={`/manage/edit/${request.restaurantId}`}>
            Open cafe <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </Button>
      )}
    </div>
  );
}
