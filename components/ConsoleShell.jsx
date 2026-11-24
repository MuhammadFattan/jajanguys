"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Package,
  Store,
  Users,
  ClipboardList,
  Menu,
  BadgeCheck,
  MessageSquareText,
} from "lucide-react";
import { useState } from "react";
import { useStore } from "@/context/StoreContext";

const adminNav = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/applications", label: "Verifikasi", icon: BadgeCheck },
  { href: "/admin/owners", label: "Pemilik Kantin", icon: Users },
  { href: "/admin/canteens", label: "Kantin / UMKM", icon: Store },
  { href: "/admin/feedback", label: "Kritik & Saran", icon: MessageSquareText },
];
const ownerNav = [
  { href: "/owner", label: "Dashboard", icon: LayoutDashboard },
  { href: "/owner/products", label: "Produk", icon: Package },
  { href: "/owner/orders", label: "Pesanan", icon: ClipboardList },
  { href: "/owner/profile", label: "Profil Kantin", icon: Store },
];

export default function ConsoleShell({ type = "owner", title, children }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { currentUser, owners, canteens, hydrated, signOut } = useStore();
  const [open, setOpen] = useState(false);
  const isAdmin = type === "admin";
  const navItems = isAdmin ? adminNav : ownerNav;
  const roleLabel = isAdmin ? "Administrator" : "Pemilik Kantin";
  const activeUser = isAdmin
    ? {
        name: currentUser?.role === "admin" ? currentUser.name : "Admin Kantin",
      }
    : currentUser;
  const activeOwner = owners.find((owner) => owner.id === currentUser?.id);
  const canAccess = isAdmin
    ? currentUser?.role === "admin" && currentUser.status === "Aktif"
    : currentUser?.role === "owner" &&
      activeOwner?.status === "Aktif" &&
      canteens.some((canteen) => canteen.ownerId === activeOwner.id);

  function leaveWorkspace() {
    signOut();
    router.push("/login");
  }

  if (!hydrated)
    return (
      <main className="console-access-page" role="status" aria-live="polite">
        <div className="console-access-card">
          <span className="access-icon">
            <Store size={22} />
          </span>
          <h1>Memuat akun…</h1>
          <p>Memeriksa sesi dan data kantin.</p>
        </div>
      </main>
    );
  if (!canAccess)
    return (
      <main className="console-access-page">
        <div className="console-access-card">
          <span className="access-icon">
            <Store size={22} />
          </span>
          <span className="eyebrow">Akses terbatas</span>
          <h1>Akses {roleLabel}</h1>
          <p>
            {currentUser?.role === "owner" &&
            currentUser.status === "Menunggu Verifikasi"
              ? "Pendaftaran kantin masih menunggu verifikasi admin."
              : `Masuk dengan akun ${roleLabel.toLowerCase()} yang aktif untuk membuka workspace ini.`}
          </p>
          <Link href="/login" className="button button-primary button-md">
            Masuk dengan akun lain
          </Link>
          <Link href="/" className="access-back-link">
            Kembali ke beranda
          </Link>
        </div>
      </main>
    );

  return (
    <div className={`console-layout ${open ? "sidebar-open" : ""}`}>
      <aside className="console-sidebar">
        <Link href="/" className="console-brand">
          <span className="brand-mark">
            <img src="/brand/kantin-icon.svg" alt="" />
          </span>
          <span>
            <strong>Kantin</strong>
          </span>
        </Link>
        <div className="console-role-label">
          WORKSPACE<span>{roleLabel}</span>
        </div>
        <nav className="console-nav" aria-label={`Menu ${roleLabel}`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/owner" || item.href === "/admin"
                ? pathname === item.href
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={active ? "console-nav-active" : ""}
                onClick={() => setOpen(false)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {active && (
                  <ChevronRight size={15} className="console-nav-chevron" />
                )}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <button
            type="button"
            className="logout-link"
            onClick={leaveWorkspace}
          >
            <LogOut size={17} />
            Keluar
          </button>
          <Link href="/" className="back-store-link">
            <ArrowLeft size={15} />
            Kembali ke storefront
          </Link>
        </div>
      </aside>
      <div className="console-content">
        <header className="console-topbar">
          <button
            className="console-menu-button"
            aria-label="Buka navigasi"
            onClick={() => setOpen((value) => !value)}
          >
            <Menu size={21} />
          </button>
          <div className="console-breadcrumb">
            <span>{isAdmin ? "Admin" : "Pemilik Kantin"}</span>
            <ChevronRight size={14} />
            {title}
          </div>
          <Link
            href={isAdmin ? "/admin" : "/owner/profile"}
            className="console-profile"
          >
            <span className="avatar-mini">{activeUser?.name?.[0] || "U"}</span>
            <span>
              {activeUser?.name ||
                (isAdmin ? "Admin Kantin" : "Pemilik Kantin")}
            </span>
          </Link>
        </header>
        <div className="console-page">{children}</div>
      </div>
      {open && (
        <button
          className="sidebar-scrim"
          aria-label="Tutup navigasi"
          onClick={() => setOpen(false)}
        />
      )}
    </div>
  );
}
