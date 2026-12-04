"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

// Slot on the right of the board heading, e.g. "Kitchen" (rendered by StaffTopNav in
// the shared staff layout). A staff page puts its own control there by
// wrapping it in <StaffPanelAction>.
export const STAFF_PANEL_ACTION_ID = "staff-panel-action";

const noSubscription = () => () => {};
const findSlot = () => document.getElementById(STAFF_PANEL_ACTION_ID);
const noSlotOnServer = () => null;

export function StaffPanelAction({ children }: { children: ReactNode }) {
    // The slot is in the layout's DOM; null on the server and during hydration.
    const target = useSyncExternalStore(noSubscription, findSlot, noSlotOnServer);
    return target ? createPortal(children, target) : null;
}
