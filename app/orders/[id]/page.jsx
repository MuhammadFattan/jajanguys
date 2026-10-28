import OrderDetail from "@/components/OrderDetail";

export default async function OrderPage({ params }) {
  const { id } = await params;
  return <OrderDetail orderId={id} />;
}
