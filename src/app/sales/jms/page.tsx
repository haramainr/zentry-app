import SalesFormPageView from "@/components/SalesFormPageView";

export default async function SalesJmsPage({
  searchParams,
}: {
  searchParams: Promise<{ draft_id?: string }>;
}) {
  return <SalesFormPageView searchParams={searchParams} isJmsMode={true} />;
}
