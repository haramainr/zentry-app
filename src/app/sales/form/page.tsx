import SalesFormPageView from "@/components/SalesFormPageView";

export default async function SalesFormPage({
  searchParams,
}: {
  searchParams: Promise<{ draft_id?: string }>;
}) {
  return <SalesFormPageView searchParams={searchParams} isJmsMode={false} />;
}
