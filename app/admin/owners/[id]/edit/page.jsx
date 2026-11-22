import OwnerForm from "@/components/OwnerForm";

export default async function EditOwnerPage({ params }) {
  const { id } = await params;
  return <OwnerForm ownerId={id} />;
}
