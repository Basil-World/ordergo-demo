import { Suspense } from "react";
import AnalyticsClient from "../analytics/AnalyticsClient";

export default function DashboardPage() {
  return (
    <Suspense fallback={<div>Loading dashboard...</div>}>
      <AnalyticsClient />
    </Suspense>
  );
}
