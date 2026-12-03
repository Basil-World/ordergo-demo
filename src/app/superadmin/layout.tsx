import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Super admin - OrderGo",
    // Keep the page out of search results.
    robots: { index: false, follow: false },
};

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
    return children;
}
