"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { ORDER_TRANSITIONS } from "@/lib/data";

const StoreContext = createContext(null);
const CART_STORAGE_KEY = "kantin-raden-fatah-cart-v1";
const LEGACY_STORAGE_KEY = "kantin-raden-fatah-demo-v1";

const mapCanteen = (row) => ({
  id: row.id,
  ownerId: row.owner_id,
  name: row.name,
  description: row.description,
  location: row.location,
  image: row.image,
  status: row.status,
  hours: row.hours,
});

const mapProduct = (row) => ({
  id: row.id,
  canteenId: row.canteen_id,
  name: row.name,
  description: row.description,
  category: row.category,
  price: row.price,
  image: row.image,
  available: row.available,
});

const mapOrder = (row) => ({
  id: row.id,
  userId: row.user_id,
  customerName: row.customer_name,
  phone: row.phone,
  canteenId: row.canteen_id,
  items: (row.order_items || []).map((item) => ({
    productId: item.product_id,
    productName: item.product_name,
    price: item.unit_price,
    quantity: item.quantity,
    subtotal: item.subtotal,
  })),
  total: row.total,
  note: row.note,
  fulfillmentMethod: row.fulfillment_method,
  pickupMethod: "Ambil di Kantin",
  status: row.status,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapProfile = (row, canteens, application) => {
  const canteen = canteens.find((item) => item.ownerId === row.id);
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    phone: row.phone,
    role: row.role,
    status: row.status,
    canteenId: canteen?.id || null,
    applicationProducts: application?.products_list || "",
  };
};

function throwOnError(result) {
  if (result.error) throw result.error;
  return result.data;
}

export function StoreProvider({ children }) {
  const [owners, setOwners] = useState([]);
  const [canteens, setCanteens] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [hydrated, setHydrated] = useState(false);
  const [backendStatus, setBackendStatus] = useState(
    isSupabaseConfigured() ? "loading" : "unconfigured",
  );
  const [backendError, setBackendError] = useState("");
  const [toasts, setToasts] = useState([]);
  const [confirmation, setConfirmation] = useState(null);
  const confirmResolver = useRef(null);
  const currentUserId = useRef(null);

  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      const savedCart = JSON.parse(
        window.localStorage.getItem(CART_STORAGE_KEY) || "[]",
      );
      if (Array.isArray(savedCart)) {
        setCart(
          savedCart
            .filter(
              (item) =>
                item &&
                typeof item.productId === "string" &&
                Number.isFinite(Number(item.quantity)) &&
                Number(item.quantity) > 0,
            )
            .map((item) => ({
              productId: item.productId,
              quantity: Math.max(1, Math.min(99, Math.trunc(item.quantity))),
            })),
        );
      }
    } catch (error) {
      console.warn("Data lokal lama tidak dapat dibersihkan.", error);
    } finally {
      setCartHydrated(true);
    }
  }, []);

  const notify = useCallback((message, tone = "success") => {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    setToasts((items) => [...items, { id, message, tone }]);
    window.setTimeout(
      () => setToasts((items) => items.filter((item) => item.id !== id)),
      4200,
    );
  }, []);

  const refreshData = useCallback(async (userId) => {
    const supabase = getSupabaseClient();
    const requestedUserId =
      userId === undefined ? currentUserId.current : userId;
    const profileRequest = requestedUserId
      ? supabase
          .from("profiles")
          .select("*")
          .eq("id", requestedUserId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null });
    const [profileResult, canteenResult, productResult] = await Promise.all([
      profileRequest,
      supabase.from("canteens").select("*").order("name"),
      supabase.from("products").select("*").order("name"),
    ]);

    const profile = throwOnError(profileResult);
    const nextCanteens = throwOnError(canteenResult).map(mapCanteen);
    const nextProducts = throwOnError(productResult).map(mapProduct);
    currentUserId.current = profile?.id || null;

    let ownerProfiles = [];
    let applications = [];
    let nextOrders = [];
    if (profile?.role === "admin") {
      const [ownerResult, applicationResult, orderResult] = await Promise.all([
        supabase.from("profiles").select("*").eq("role", "owner").order("name"),
        supabase.from("owner_applications").select("*"),
        supabase
          .from("orders")
          .select("*, order_items(*)")
          .order("created_at", { ascending: false }),
      ]);
      ownerProfiles = throwOnError(ownerResult);
      applications = throwOnError(applicationResult);
      nextOrders = throwOnError(orderResult).map(mapOrder);
    } else if (profile?.role === "owner") {
      ownerProfiles = [profile];
      const [applicationResult, orderResult] = await Promise.all([
        supabase
          .from("owner_applications")
          .select("*")
          .eq("owner_id", profile.id),
        supabase
          .from("orders")
          .select("*, order_items(*)")
          .order("created_at", { ascending: false }),
      ]);
      applications = throwOnError(applicationResult);
      nextOrders = throwOnError(orderResult).map(mapOrder);
    } else if (profile?.role === "student") {
      const orderResult = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .order("created_at", { ascending: false });
      nextOrders = throwOnError(orderResult).map(mapOrder);
    }

    setCanteens(nextCanteens);
    setProducts(nextProducts);
    setOwners(
      ownerProfiles.map((owner) =>
        mapProfile(
          owner,
          nextCanteens,
          applications.find((application) => application.owner_id === owner.id),
        ),
      ),
    );
    setOrders(nextOrders);
    setCurrentUser(
      profile
        ? mapProfile(
            profile,
            nextCanteens,
            applications.find(
              (application) => application.owner_id === profile.id,
            ),
          )
        : null,
    );
    setBackendStatus("ready");
    setBackendError("");
    setHydrated(true);
  }, []);

  const syncSession = useCallback(
    async (session) => {
      if (!session) {
        currentUserId.current = null;
        setCurrentUser(null);
        setOrders([]);
        setOwners([]);
      }
      try {
        await refreshData(session?.user?.id || null);
      } catch (error) {
        setBackendStatus("error");
        setBackendError(error.message || "Tidak dapat memuat data aplikasi.");
        setHydrated(true);
      }
    },
    [refreshData],
  );

  useEffect(() => {
    let active = true;
    if (!isSupabaseConfigured()) {
      setBackendError(
        "Aplikasi belum terhubung ke Supabase. Siapkan variabel environment sesuai README.",
      );
      setHydrated(true);
      return () => {
        active = false;
      };
    }

    const supabase = getSupabaseClient();
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) throw error;
        if (active) void syncSession(data.session);
      })
      .catch((error) => {
        if (!active) return;
        setBackendStatus("error");
        setBackendError(error.message || "Tidak dapat memeriksa sesi.");
        setHydrated(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        if (active) void syncSession(session);
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [syncSession]);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (error) {
      console.warn("Keranjang tidak dapat disimpan di perangkat ini.", error);
    }
  }, [cart, cartHydrated]);

  const dismissToast = useCallback(
    (id) => setToasts((items) => items.filter((item) => item.id !== id)),
    [],
  );

  const requestConfirmation = useCallback(
    (options) =>
      new Promise((resolve) => {
        confirmResolver.current = resolve;
        setConfirmation(options);
      }),
    [],
  );

  const settleConfirmation = useCallback((value) => {
    setConfirmation(null);
    confirmResolver.current?.(value);
    confirmResolver.current = null;
  }, []);

  const addToCart = useCallback(
    (productId, quantity = 1) => {
      if (currentUser && currentUser.role !== "student") {
        notify("Akun pemilik dan admin tidak dapat membuat pesanan.", "error");
        return false;
      }
      const product = products.find((item) => item.id === productId);
      if (!product || !product.available) {
        notify("Produk sedang tidak tersedia.", "error");
        return false;
      }
      const canteen = canteens.find((item) => item.id === product.canteenId);
      if (canteen?.status !== "Buka") {
        notify(
          "Kantin sedang tutup dan belum dapat menerima pesanan.",
          "error",
        );
        return false;
      }
      const currentCanteen = cart.length
        ? products.find((item) => item.id === cart[0].productId)?.canteenId
        : null;
      if (currentCanteen && currentCanteen !== product.canteenId) {
        notify(
          "Satu pesanan hanya untuk satu kantin. Selesaikan atau kosongkan keranjang terlebih dahulu.",
          "error",
        );
        return false;
      }
      const safeQuantity = Math.max(1, Math.min(99, Number(quantity) || 1));
      setCart((items) => {
        const existing = items.find((item) => item.productId === productId);
        return existing
          ? items.map((item) =>
              item.productId === productId
                ? {
                    ...item,
                    quantity: Math.min(99, item.quantity + safeQuantity),
                  }
                : item,
            )
          : [...items, { productId, quantity: safeQuantity }];
      });
      notify(`${product.name} ditambahkan ke keranjang.`);
      return true;
    },
    [canteens, cart, currentUser, notify, products],
  );

  const setCartQuantity = useCallback((productId, quantity) => {
    const safeQuantity = Math.max(1, Math.min(99, Number(quantity) || 1));
    setCart((items) =>
      items.map((item) =>
        item.productId === productId
          ? { ...item, quantity: safeQuantity }
          : item,
      ),
    );
  }, []);

  const removeCartItem = useCallback(
    (productId) => {
      setCart((items) => items.filter((item) => item.productId !== productId));
      notify("Produk dihapus dari keranjang.");
    },
    [notify],
  );

  const clearCart = useCallback(() => setCart([]), []);

  const placeOrder = useCallback(
    async (form) => {
      if (currentUser?.role !== "student") {
        notify(
          "Masuk sebagai mahasiswa atau staf untuk membuat pesanan.",
          "error",
        );
        return null;
      }
      if (!cart.length) return null;
      try {
        const supabase = getSupabaseClient();
        const orderId = throwOnError(
          await supabase.rpc("place_order", {
            p_items: cart.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
            })),
            p_customer_name: form.name.trim(),
            p_phone: form.phone.trim(),
            p_note: form.note.trim(),
          }),
        );
        setCart([]);
        await refreshData(currentUser.id);
        notify("Pesanan berhasil dibuat.");
        return { id: orderId };
      } catch (error) {
        notify(error.message || "Pesanan tidak dapat dibuat.", "error");
        return null;
      }
    },
    [cart, currentUser, notify, refreshData],
  );

  const updateOrderStatus = useCallback(
    async (orderId, status) => {
      const order = orders.find((item) => item.id === orderId);
      if (!order || !ORDER_TRANSITIONS[order.status]?.includes(status)) {
        notify("Perubahan status tidak tersedia untuk pesanan ini.", "error");
        return false;
      }
      try {
        const supabase = getSupabaseClient();
        throwOnError(
          await supabase.rpc("transition_order", {
            p_order_id: orderId,
            p_status: status,
          }),
        );
        await refreshData();
        notify(`Status pesanan diperbarui menjadi ${status}.`);
        return true;
      } catch (error) {
        notify(error.message || "Status pesanan gagal diperbarui.", "error");
        return false;
      }
    },
    [notify, orders, refreshData],
  );

  const addProduct = useCallback(
    async (values) => {
      try {
        const supabase = getSupabaseClient();
        const result = throwOnError(
          await supabase
            .from("products")
            .insert({
              canteen_id: currentUser?.canteenId,
              name: values.name.trim(),
              description: values.description.trim(),
              category: values.category,
              price: Number(values.price),
              image: values.image || "/menu/nasi-goreng.webp",
              available: Boolean(values.available),
            })
            .select("*")
            .single(),
        );
        await refreshData();
        notify("Produk berhasil ditambahkan.");
        return mapProduct(result);
      } catch (error) {
        notify(error.message || "Produk gagal ditambahkan.", "error");
        return null;
      }
    },
    [currentUser?.canteenId, notify, refreshData],
  );

  const updateProduct = useCallback(
    async (id, changes) => {
      try {
        const supabase = getSupabaseClient();
        throwOnError(
          await supabase
            .from("products")
            .update({
              name: changes.name.trim(),
              description: changes.description.trim(),
              category: changes.category,
              price: Number(changes.price),
              image: changes.image || "/menu/nasi-goreng.webp",
              available: Boolean(changes.available),
            })
            .eq("id", id)
            .select("id")
            .single(),
        );
        await refreshData();
        notify("Perubahan produk berhasil disimpan.");
        return true;
      } catch (error) {
        notify(error.message || "Perubahan produk gagal disimpan.", "error");
        return false;
      }
    },
    [notify, refreshData],
  );

  const deleteProduct = useCallback(
    async (id) => {
      try {
        const supabase = getSupabaseClient();
        throwOnError(
          await supabase
            .from("products")
            .delete()
            .eq("id", id)
            .select("id")
            .single(),
        );
        setCart((items) => items.filter((item) => item.productId !== id));
        await refreshData();
        notify("Produk berhasil dihapus.");
        return true;
      } catch (error) {
        notify(error.message || "Produk gagal dihapus.", "error");
        return false;
      }
    },
    [notify, refreshData],
  );

  const addOwner = useCallback(
    async (values) => {
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!session)
          throw new Error("Sesi admin berakhir. Silakan masuk lagi.");

        const response = await fetch("/api/admin/invite-owner", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify(values),
        });
        const result = await response.json();
        if (!response.ok)
          throw new Error(result.error || "Undangan gagal dikirim.");
        await refreshData();
        notify("Undangan pemilik berhasil dikirim melalui email.");
        return true;
      } catch (error) {
        notify(error.message || "Undangan pemilik gagal dikirim.", "error");
        return false;
      }
    },
    [notify, refreshData],
  );

  const updateOwner = useCallback(
    async (id, changes) => {
      try {
        const supabase = getSupabaseClient();
        throwOnError(
          await supabase.rpc("update_owner_details", {
            p_owner_id: id,
            p_name: changes.name,
            p_username: changes.username,
            p_phone: changes.phone,
            p_canteen_name: changes.canteenName,
            p_location: changes.location,
            p_description: changes.description,
          }),
        );
        await refreshData();
        notify("Data pemilik kantin berhasil diperbarui.");
        return true;
      } catch (error) {
        notify(error.message || "Data pemilik gagal diperbarui.", "error");
        return false;
      }
    },
    [notify, refreshData],
  );

  const toggleOwner = useCallback(
    async (id) => {
      const owner = owners.find((item) => item.id === id);
      if (!owner || !["Aktif", "Nonaktif"].includes(owner.status)) {
        notify(
          "Pengajuan baru harus diputuskan melalui halaman verifikasi.",
          "error",
        );
        return false;
      }
      try {
        const supabase = getSupabaseClient();
        throwOnError(
          await supabase
            .from("profiles")
            .update({ status: owner.status === "Aktif" ? "Nonaktif" : "Aktif" })
            .eq("id", id)
            .select("id")
            .single(),
        );
        await refreshData();
        notify("Status akun pemilik diperbarui.");
        return true;
      } catch (error) {
        notify(error.message || "Status akun gagal diperbarui.", "error");
        return false;
      }
    },
    [notify, owners, refreshData],
  );

  const reviewOwner = useCallback(
    async (id, approved) => {
      try {
        const supabase = getSupabaseClient();
        throwOnError(
          await supabase.rpc("review_owner", {
            p_owner_id: id,
            p_approved: approved,
          }),
        );
        await refreshData();
        notify(
          approved
            ? "Pemilik berhasil diverifikasi."
            : "Pendaftaran pemilik ditolak.",
        );
        return true;
      } catch (error) {
        notify(
          error.message || "Keputusan verifikasi gagal disimpan.",
          "error",
        );
        return false;
      }
    },
    [notify, refreshData],
  );

  const updateCanteen = useCallback(
    async (id, changes) => {
      try {
        const supabase = getSupabaseClient();
        throwOnError(
          await supabase
            .from("canteens")
            .update({
              name: changes.name.trim(),
              location: changes.location.trim(),
              description: changes.description.trim(),
              status: changes.status,
              hours: changes.hours.trim(),
            })
            .eq("id", id)
            .select("id")
            .single(),
        );
        await refreshData();
        notify("Profil kantin berhasil diperbarui.");
        return true;
      } catch (error) {
        notify(error.message || "Profil kantin gagal diperbarui.", "error");
        return false;
      }
    },
    [notify, refreshData],
  );

  const authenticate = useCallback(
    async (email, password) => {
      try {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        await refreshData(data.user.id);
        notify("Berhasil masuk.");
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", data.user.id)
          .single();
        if (profileError) throw profileError;
        return profile;
      } catch (error) {
        notify(error.message || "Tidak dapat masuk.", "error");
        return null;
      }
    },
    [notify, refreshData],
  );

  const registerStudent = useCallback(
    async (values) => {
      try {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase.auth.signUp({
          email: values.email.trim(),
          password: values.password,
          options: {
            emailRedirectTo: `${window.location.origin}/login`,
            data: {
              name: values.name.trim(),
              username: values.username.trim().toLowerCase(),
              phone: values.phone.trim(),
              role: "student",
            },
          },
        });
        if (error) throw error;
        if (data.session) await refreshData(data.user.id);
        notify(
          data.session
            ? "Akun berhasil dibuat."
            : "Akun dibuat. Periksa email untuk mengonfirmasi pendaftaran.",
        );
        return data.session ? "signed-in" : "confirmation-required";
      } catch (error) {
        notify(error.message || "Pendaftaran gagal.", "error");
        return false;
      }
    },
    [notify, refreshData],
  );

  const registerOwner = useCallback(
    async (values) => {
      try {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase.auth.signUp({
          email: values.email.trim(),
          password: values.password,
          options: {
            emailRedirectTo: `${window.location.origin}/login`,
            data: {
              name: values.name.trim(),
              username: values.username.trim().toLowerCase(),
              phone: values.phone.trim(),
              role: "owner",
              canteen_name: values.canteenName.trim(),
              location: values.location.trim(),
              description: values.description.trim(),
              products_list: values.products.trim(),
            },
          },
        });
        if (error) throw error;
        if (data.session) await refreshData(data.user.id);
        notify(
          data.session
            ? "Pendaftaran terkirim dan menunggu verifikasi admin."
            : "Pendaftaran terkirim. Periksa email untuk mengonfirmasi akun sebelum verifikasi admin.",
        );
        return data.session ? "signed-in" : "confirmation-required";
      } catch (error) {
        notify(error.message || "Pendaftaran pemilik gagal.", "error");
        return false;
      }
    },
    [notify, refreshData],
  );

  const signOut = useCallback(async () => {
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setCart([]);
      await syncSession(null);
      notify("Anda berhasil keluar.");
    } catch (error) {
      notify(error.message || "Tidak dapat keluar.", "error");
    }
  }, [notify, syncSession]);

  const value = useMemo(
    () => ({
      owners,
      canteens,
      products,
      orders,
      cart,
      currentUser,
      hydrated,
      backendStatus,
      backendError,
      toasts,
      confirmation,
      addToCart,
      setCartQuantity,
      removeCartItem,
      clearCart,
      placeOrder,
      updateOrderStatus,
      addProduct,
      updateProduct,
      deleteProduct,
      addOwner,
      updateOwner,
      toggleOwner,
      updateCanteen,
      authenticate,
      registerStudent,
      registerOwner,
      reviewOwner,
      signOut,
      refreshData,
      notify,
      dismissToast,
      requestConfirmation,
      settleConfirmation,
    }),
    [
      owners,
      canteens,
      products,
      orders,
      cart,
      currentUser,
      hydrated,
      backendStatus,
      backendError,
      toasts,
      confirmation,
      addToCart,
      setCartQuantity,
      removeCartItem,
      clearCart,
      placeOrder,
      updateOrderStatus,
      addProduct,
      updateProduct,
      deleteProduct,
      addOwner,
      updateOwner,
      toggleOwner,
      updateCanteen,
      authenticate,
      registerStudent,
      registerOwner,
      reviewOwner,
      signOut,
      refreshData,
      notify,
      dismissToast,
      requestConfirmation,
      settleConfirmation,
    ],
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useStore must be used inside StoreProvider");
  return value;
}
