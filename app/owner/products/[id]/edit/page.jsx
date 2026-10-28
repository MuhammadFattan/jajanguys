import OwnerProductForm from "@/components/OwnerProductForm";

export default async function EditProductPage({ params }) {
  const { id } = await params;
  return <OwnerProductForm productId={id} />;
}
