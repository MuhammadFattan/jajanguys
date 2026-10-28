import CanteenDetail from "@/components/CanteenDetail";

export default async function CanteenPage({ params }) {
  const { id } = await params;
  return <CanteenDetail canteenId={id} />;
}
