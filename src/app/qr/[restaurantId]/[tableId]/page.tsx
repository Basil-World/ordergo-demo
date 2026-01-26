import { Suspense } from "react";
import QRMenuClient from "./QRMenuClient";

export default function QRMenuPage() {
  return (
    <Suspense fallback={<div className="flex justify-center items-center h-screen">Loading menu...</div>}>
      <QRMenuClient />
    </Suspense>
  );
}
