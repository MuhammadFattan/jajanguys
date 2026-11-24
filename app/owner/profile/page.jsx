"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MapPin, Save, Store } from "lucide-react";
import ConsoleShell from "@/components/ConsoleShell";
import FoodImage from "@/components/FoodImage";
import { Button, FormField, PageHeading, StatusBadge } from "@/components/ui";
import { useStore } from "@/context/StoreContext";

export default function OwnerProfilePage() {
  const { currentUser, owners, canteens, updateCanteen } = useStore();
  const owner = owners.find((item) => item.id === currentUser?.id);
  const canteen = canteens.find((item) => item.ownerId === owner?.id);
  const [values, setValues] = useState({
    name: "",
    location: "",
    description: "",
    status: "Tutup",
    hours: "",
  });
  const [qrisFile, setQrisFile] = useState(null);
  const [qrisPreview, setQrisPreview] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  useEffect(() => {
    if (qrisFile) {
      const objectUrl = URL.createObjectURL(qrisFile);
      setQrisPreview(objectUrl);
      return () => URL.revokeObjectURL(objectUrl);
    }
    setQrisPreview("");
  }, [qrisFile]);

  useEffect(() => {
    if (imageFile) {
      const objectUrl = URL.createObjectURL(imageFile);
      setImagePreview(objectUrl);
      return () => URL.revokeObjectURL(objectUrl);
    }
    setImagePreview("");
  }, [imageFile]);

  useEffect(() => {
    if (!canteen) return;
    setValues({
      name: canteen.name || "",
      location: canteen.location || "",
      description: canteen.description || "",
      status: canteen.status || "Tutup",
      hours: canteen.hours || "",
    });
  }, [canteen]);

  function change(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (canteen) {
      const saved = await updateCanteen(canteen.id, {
        ...values,
        imageFile,
        image: canteen.image,
        qrisFile,
        qrisImage: canteen.qrisImage,
      });
      if (saved) {
        setImageFile(null);
        setQrisFile(null);
      }
    }
  }

  return (
    <ConsoleShell type="owner" title="Profil Kantin">
      <PageHeading
        eyebrow="Informasi usaha"
        title="Profil kantin"
        description="Atur informasi yang ditampilkan kepada pelanggan dan status penerimaan pesanan."
      />
      <div className="profile-card">
        <div className="profile-preview">
          <FoodImage src={imagePreview || canteen?.image} alt={canteen?.name} />
          <div>
            <b>{values.name || "Nama kantin"}</b>
            <small>
              <MapPin size={11} style={{ verticalAlign: "-2px" }} />{" "}
              {values.location || "Lokasi kantin"}
            </small>
            <div style={{ marginTop: 8 }}>
              <StatusBadge status={values.status} />
            </div>
          </div>
        </div>
        <section className="form-card">
          <form onSubmit={submit}>
            <h2>
              <Store
                size={17}
                style={{ verticalAlign: "-4px", marginRight: 7 }}
              />
              Informasi publik
            </h2>
            <div className="form-grid">
              <FormField id="profile-name" label="Nama kantin" required>
                <input
                  className="field-input"
                  id="profile-name"
                  required
                  value={values.name}
                  onChange={(event) => change("name", event.target.value)}
                />
              </FormField>
              <FormField id="profile-location" label="Lokasi" required>
                <input
                  className="field-input"
                  id="profile-location"
                  required
                  value={values.location}
                  onChange={(event) => change("location", event.target.value)}
                />
              </FormField>
              <FormField id="profile-hours" label="Jam buka">
                <input
                  className="field-input"
                  id="profile-hours"
                  value={values.hours}
                  onChange={(event) => change("hours", event.target.value)}
                  placeholder="08.00–16.00"
                />
              </FormField>
              <FormField id="profile-status" label="Status kantin">
                <select
                  className="field-select"
                  id="profile-status"
                  value={values.status}
                  onChange={(event) => change("status", event.target.value)}
                >
                  <option>Buka</option>
                  <option>Tutup</option>
                </select>
              </FormField>
              <div className="span-two">
                <FormField id="profile-description" label="Deskripsi">
                  <textarea
                    className="field-textarea"
                    id="profile-description"
                    value={values.description}
                    onChange={(event) =>
                      change("description", event.target.value)
                    }
                    placeholder="Ceritakan usaha dan menu andalan kantin."
                  />
                </FormField>
              </div>
              <div className="span-two">
                <FormField
                  id="profile-image"
                  label="Foto profil UMKM"
                  hint="Unggah JPG, PNG, atau WebP. Maksimal 5 MB."
                >
                  <input
                    className="field-input"
                    id="profile-image"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(event) =>
                      setImageFile(event.target.files?.[0] || null)
                    }
                  />
                </FormField>
                {(imageFile || canteen?.image) && (
                  <div className="profile-image-preview">
                    <FoodImage
                      src={imagePreview || canteen?.image}
                      alt={`Foto ${canteen?.name || "UMKM"}`}
                    />
                  </div>
                )}
              </div>
              <div className="span-two">
                <FormField
                  id="profile-qris"
                  label="Kode QRIS untuk pembayaran online"
                  hint="Unggah gambar QRIS (JPG, PNG, atau WebP, maksimal 5 MB)."
                >
                  <input
                    className="field-input"
                    id="profile-qris"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(event) =>
                      setQrisFile(event.target.files?.[0] || null)
                    }
                  />
                </FormField>
                {(qrisFile || canteen?.qrisImage) && (
                  <img
                    className="owner-qris-preview"
                    src={qrisPreview || canteen.qrisImage}
                    alt="Pratinjau kode QRIS"
                  />
                )}
              </div>
            </div>
            <div className="pickup-note">
              <MapPin size={15} />
              <span>
                Pelanggan mengambil pesanan langsung di kantin setelah status
                pesanan siap.
              </span>
            </div>
            <div className="form-footer">
              <Link href="/owner" className="button button-secondary button-md">
                Kembali
              </Link>
              <Button type="submit">
                <Save size={15} />
                Simpan profil
              </Button>
            </div>
          </form>
        </section>
      </div>
    </ConsoleShell>
  );
}
