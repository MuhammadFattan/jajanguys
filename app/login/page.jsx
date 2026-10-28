"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { Button, FormField } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const { authenticate } = useStore();
  const [values, setValues] = useState({ email: "", password: "" });

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }
  async function submit(event) {
    event.preventDefault();
    const account = await authenticate(values.email, values.password);
    if (!account) return;
    router.push(
      account.role === "owner"
        ? "/owner"
        : account.role === "admin"
          ? "/admin"
          : "/",
    );
  }

  return (
    <div className="login-page">
      <div className="login-back">
        <Link href="/" className="back-link">
          <ArrowLeft size={15} />
          Kembali ke beranda
        </Link>
      </div>
      <div className="login-card">
        <div className="login-brand">
          <span className="brand-mark">
            <img src="/brand/kantin-icon.svg" alt="" />
          </span>
          <span>
            <b>JajanGuys</b>
            <small>Masuk ke akun kamu</small>
          </span>
        </div>
        <span className="eyebrow">Selamat datang</span>
        <h1>Masuk</h1>
        <p className="login-lede">
          Masuk menggunakan email dan kata sandi akun terdaftar.
        </p>
        <form onSubmit={submit} className="login-form">
          <FormField id="login-email" label="Email" required>
            <input
              className="field-input"
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={values.email}
              onChange={(event) => update("email", event.target.value)}
            />
          </FormField>
          <FormField id="login-password" label="Kata sandi" required>
            <input
              className="field-input"
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={values.password}
              onChange={(event) => update("password", event.target.value)}
            />
          </FormField>
          <Button
            type="submit"
            size="lg"
            style={{ width: "100%", marginTop: 5 }}
          >
            Masuk <ArrowRight size={16} />
          </Button>
        </form>
        <div className="signup-prompt">
          <Link href="/forgot-password">Lupa kata sandi?</Link>
        </div>
        <div className="signup-prompt">
          Belum punya akun? <Link href="/signup">Daftar sekarang</Link>
        </div>
      </div>
    </div>
  );
}
