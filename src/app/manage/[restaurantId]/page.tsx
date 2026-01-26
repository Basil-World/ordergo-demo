import { redirect } from "next/navigation";

export default async function RedirectToDashboard({ params }: { params: Promise<{ restaurantId: string }> }) {
  const { restaurantId } = await params;
  redirect(`/manage/${restaurantId}/dashboard`);
}
