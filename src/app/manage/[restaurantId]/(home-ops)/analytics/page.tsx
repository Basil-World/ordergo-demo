import { Suspense } from "react";
import AnalyticsClient from "./AnalyticsClient";

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<div>Loading analytics...</div>}>
      <AnalyticsClient />
    </Suspense>
  );
}
