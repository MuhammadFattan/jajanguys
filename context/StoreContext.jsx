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
import { getSiteUrl } from "@/lib/site-url";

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
  qrisImage: row.qris_image || "",
  status: row.status,
  hours: row.hours,
  ratingAverage: Number(row.rating_average || 0),
  ratingCount: Number(row.rating_count || 0),
  createdAt: row.created_at,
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
  ratingAverage: Number(row.rating_average || 0),
  ratingCount: Number(row.rating_count || 0),
  createdAt: row.created_at,
});

const mapOrder = (row, ratings = {}) => ({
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
  paymentMethod: row.payment_method || "cash",
  paymentStatus: row.payment_status || "Bayar di Tempat",
  paymentProofPath: row.payment_proof_path || "",
  pickupMethod: "Ambil di Kantin",
  status: row.status,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  canteenRating: ratings.canteenRating || null,
  productRatings: ratings.productRatings || [],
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

async function uploadProductImage(
  supabase,
  file,
  ownerId,
  canteenId,
  productId,
) {
  if (!canteenId || !productId) {
    throw new Error("Data kantin atau produk tidak ditemukan.");
  }

  // Ambil identitas pengguna dari sesi Supabase.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
  }

  // Pastikan pemilik sesuai dengan akun yang sedang login.
  if (ownerId !== user.id) {
    throw new Error("ID pemilik tidak sesuai dengan akun yang login.");
  }

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Foto produk harus berupa JPG, PNG, atau WebP.");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Ukuran foto produk maksimal 5 MB.");
  }

  const path = `${user.id}/${canteenId}/${productId}/photo`;

  const { error: uploadError } = await supabase.storage
    .from("product-images")
    .upload(path, file, {
      upsert: true,
      contentType: file.type,
      cacheControl: "0",
    });

  if (uploadError) throw uploadError;

  return supabase.storage.from("product-images").getPublicUrl(path).data
    .publicUrl;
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
  const [notificationSoundEnabled, setNotificationSoundEnabled] =
    useState(true);
  const [confirmation, setConfirmation] = useState(null);
  const confirmResolver = useRef(null);
  const currentUserId = useRef(null);
  const realtimeErrorNotified = useRef(false);
  const knownOrderStatuses = useRef(new Map());

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("jajanguys-notification-sound");
      if (saved !== null) setNotificationSoundEnabled(saved === "true");
    } catch (error) {
      console.warn("Preferensi suara notifikasi tidak dapat dibaca.", error);
    }
  }, []);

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

  const playNotificationSound = useCallback(() => {
    if (!notificationSoundEnabled || typeof window === "undefined") return;
    try {
      if (!window.AudioContext) return;
      const audio = new window.AudioContext();
      const oscillator = audio.createOscillator();
      const volume = audio.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = 880;
      volume.gain.setValueAtTime(0.12, audio.currentTime);
      volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.18);
      oscillator.connect(volume);
      volume.connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + 0.18);
      oscillator.onended = () => void audio.close();
    } catch (error) {
      console.warn("Suara notifikasi tidak dapat diputar.", error);
    }
  }, [notificationSoundEnabled]);

  const setNotificationSound = useCallback((enabled) => {
    setNotificationSoundEnabled(enabled);
    try {
      window.localStorage.setItem(
        "jajanguys-notification-sound",
        String(enabled),
      );
    } catch (error) {
      console.warn("Preferensi suara notifikasi tidak dapat disimpan.", error);
    }
  }, []);

  const alertActivity = useCallback(
    (_title, message) => {
      notify(message);
      playNotificationSound();
    },
    [notify, playNotificationSound],
  );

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
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false });

      const rawOrders = throwOnError(orderResult);

      if (rawOrders.length) {
        const orderIds = rawOrders.map((order) => order.id);

        const [canteenRatingResult, productRatingResult] = await Promise.all([
          supabase
            .from("canteen_ratings")
            .select("order_id, rating")
            .in("order_id", orderIds),
          supabase
            .from("product_ratings")
            .select("order_id, product_id, rating")
            .in("order_id", orderIds),
        ]);

        const ratingsByOrder = new Map();

        for (const rating of throwOnError(canteenRatingResult)) {
          ratingsByOrder.set(rating.order_id, {
            canteenRating: rating.rating,
            productRatings: [],
          });
        }

        for (const rating of throwOnError(productRatingResult)) {
          const current = ratingsByOrder.get(rating.order_id) || {
            canteenRating: null,
            productRatings: [],
          };

          current.productRatings.push({
            productId: rating.product_id,
            rating: rating.rating,
          });

          ratingsByOrder.set(rating.order_id, current);
        }

        // Petakan data Supabase satu kali saja.
        nextOrders = rawOrders.map((order) =>
          mapOrder(
            order,
            ratingsByOrder.get(order.id) || {
              canteenRating: null,
              productRatings: [],
            },
          ),
        );
      } else {
        nextOrders = [];
      }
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
    for (const order of orders) {
      knownOrderStatuses.current.set(order.id, order.status);
    }
  }, [orders]);

  useEffect(() => {
    if (!hydrated || !isSupabaseConfigured()) return;
    const supabase = getSupabaseClient();
    let active = true;
    let refreshTimer;
    const channel = supabase.channel(
      `jajanguys-live-${currentUser?.id || "guest"}`,
    );
    const tables = currentUser
      ? [
          "profiles",
          "owner_applications",
          "canteens",
          "products",
          "orders",
          "order_items",
        ]
      : ["canteens", "products"];

    for (const table of tables) {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        (payload) => {
          if (!active) return;
          if (
            table === "orders" &&
            ["INSERT", "UPDATE"].includes(payload.eventType)
          ) {
            const order = payload.new;
            const previousStatus = knownOrderStatuses.current.get(order.id);
            const statusChanged =
              payload.eventType === "UPDATE" &&
              previousStatus !== undefined &&
              previousStatus !== order.status;
            knownOrderStatuses.current.set(order.id, order.status);
            const isOwnerOrder =
              currentUser.role === "owner" &&
              currentUser.canteenId === order.canteen_id &&
              (payload.eventType === "INSERT" || statusChanged);
            const isCustomerOrder =
              currentUser.role === "student" &&
              order.user_id === currentUser.id &&
              statusChanged;
            if (isOwnerOrder || isCustomerOrder) {
              alertActivity(
                payload.eventType === "INSERT"
                  ? "Pesanan baru"
                  : "Status pesanan berubah",
                payload.eventType === "INSERT"
                  ? `Pesanan baru dari ${order.customer_name || "pelanggan"}.`
                  : statusChanged
                    ? `Status pesanan diperbarui menjadi ${order.status}.`
                    : "",
              );
            }
          }
          window.clearTimeout(refreshTimer);
          refreshTimer = window.setTimeout(() => {
            if (active) {
              void refreshData().catch((error) => {
                console.error("Pembaruan data realtime gagal.", error);
                notify(
                  "Pembaruan langsung gagal dimuat. Periksa koneksi lalu coba lagi.",
                  "error",
                );
              });
            }
          }, 120);
        },
      );
    }

    channel.subscribe((status) => {
      if (!active) return;
      if (status === "SUBSCRIBED") realtimeErrorNotified.current = false;
      if (
        (status === "CHANNEL_ERROR" || status === "TIMED_OUT") &&
        !realtimeErrorNotified.current
      ) {
        realtimeErrorNotified.current = true;
        notify(
          "Koneksi realtime terputus. Data akan diperbarui kembali saat koneksi pulih.",
          "error",
        );
      }
    });

    return () => {
      active = false;
      window.clearTimeout(refreshTimer);
      void supabase.removeChannel(channel);
    };
  }, [
    alertActivity,
    currentUser?.canteenId,
    currentUser?.id,
    currentUser?.role,
    hydrated,
    notify,
    refreshData,
  ]);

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

  const notifyCanteenOfOrderActivity = useCallback(
    async (orderId) => {
      const supabase = getSupabaseClient();
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session) throw new Error("Sesi berakhir. Masuk kembali.");
      const response = await fetch("/api/notifications/order-activity", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ orderId }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "Notifikasi kantin gagal dikirim.");
      if (result.failed) {
        notify(
          `Push diterima oleh ${result.sent} perangkat pemilik kantin; ${result.failed} perangkat gagal.`,
          "success",
        );
      }
      return result;
    },
    [notify],
  );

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
      if (!form.termsAccepted) {
        notify("Setujui ringkasan pesanan sebelum membuat pesanan.", "error");
        return null;
      }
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
            p_payment_method: form.paymentMethod,
            p_checkout_consent: true,
          }),
        );
        setCart([]);
        await refreshData(currentUser.id);
        notify("Pesanan berhasil dibuat.");
        try {
          await notifyCanteenOfOrderActivity(orderId);
        } catch (error) {
          console.error("Notifikasi pesanan baru gagal dikirim.", error);
        }
        return { id: orderId };
      } catch (error) {
        notify(error.message || "Pesanan tidak dapat dibuat.", "error");
        return null;
      }
    },
    [cart, currentUser, notify, notifyCanteenOfOrderActivity, refreshData],
  );

  const sendOrderReadyPushNotification = useCallback(
    async (orderId, requestId) => {
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!session)
          throw new Error(
            "Sesi berakhir. Masuk kembali untuk mengirim notifikasi.",
          );
        const response = await fetch("/api/notifications/order-ready", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            orderId,
            ...(requestId ? { requestId } : {}),
          }),
        });
        const result = await response.json();
        if (!response.ok)
          throw new Error(result.error || "Push notification gagal dikirim.");
        if (!result.subscribed) {
          notify(
            "Status pesanan berubah, tetapi pelanggan belum mengaktifkan push notification.",
            "error",
          );
          return false;
        }
        if (result.duplicate) {
          notify(
            result.pending
              ? "Push untuk status ini sedang diproses."
              : result.sent
                ? `Push untuk status ini sudah diterima oleh ${result.sent} perangkat${result.failed ? `; ${result.failed} gagal` : ""}.`
                : "Push untuk status ini sudah pernah diproses.",
            "success",
          );
          return true;
        }
        notify(
          result.failed
            ? `Push terkirim ke ${result.sent} perangkat; ${result.failed} gagal.`
            : result.sent
              ? "Push notification berhasil dikirim ke perangkat pembeli."
              : "Push untuk status ini sudah pernah dikirim.",
          "success",
        );
        return true;
      } catch (error) {
        notify(error.message || "Push notification gagal dikirim.", "error");
        return false;
      }
    },
    [notify],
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
        await sendOrderReadyPushNotification(orderId);
        return true;
      } catch (error) {
        notify(error.message || "Status pesanan gagal diperbarui.", "error");
        return false;
      }
    },
    [notify, orders, refreshData, sendOrderReadyPushNotification],
  );

  const cancelCustomerOrder = useCallback(
    async (orderId) => {
      try {
        const supabase = getSupabaseClient();
        throwOnError(
          await supabase.rpc("cancel_customer_order", {
            p_order_id: orderId,
          }),
        );
        await refreshData(currentUser?.id);
        notify("Pesanan berhasil dibatalkan.");
        try {
          await notifyCanteenOfOrderActivity(orderId);
        } catch (error) {
          console.error("Notifikasi pembatalan gagal dikirim.", error);
          notify(
            "Pesanan dibatalkan, tetapi notifikasi pemilik kantin gagal dikirim.",
            "error",
          );
        }
        return true;
      } catch (error) {
        notify(error.message || "Pesanan tidak dapat dibatalkan.", "error");
        return false;
      }
    },
    [currentUser?.id, notify, notifyCanteenOfOrderActivity, refreshData],
  );

  const submitOrderRating = useCallback(
    async (orderId, canteenRating, productRatings) => {
      try {
        if (currentUser?.role !== "student") {
          throw new Error("Masuk dengan akun pembeli untuk memberi rating.");
        }
        const supabase = getSupabaseClient();
        throwOnError(
          await supabase.rpc("submit_order_ratings", {
            p_order_id: orderId,
            p_canteen_rating: canteenRating,
            p_product_ratings: productRatings,
          }),
        );
        await refreshData(currentUser.id);
        notify("Terima kasih, rating berhasil dikirim.");
        return true;
      } catch (error) {
        notify(error.message || "Rating gagal dikirim.", "error");
        return false;
      }
    },
    [currentUser, notify, refreshData],
  );

  const submitPaymentProof = useCallback(
    async (orderId, file) => {
      try {
        if (
          !file ||
          !["image/jpeg", "image/png", "image/webp"].includes(file.type)
        ) {
          throw new Error("Unggah screenshot berformat JPG, PNG, atau WebP.");
        }
        if (file.size > 5 * 1024 * 1024) {
          throw new Error("Ukuran screenshot maksimal 5 MB.");
        }
        if (currentUser?.role !== "student") {
          throw new Error(
            "Masuk dengan akun pembeli untuk mengunggah bukti pembayaran.",
          );
        }

        const supabase = getSupabaseClient();
        const extension =
          file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
        const path = `${currentUser.id}/${orderId}.${extension}`;
        const { error: uploadError } = await supabase.storage
          .from("payment-proofs")
          .upload(path, file, {
            upsert: true,
            contentType: file.type,
          });
        if (uploadError) throw uploadError;
        throwOnError(
          await supabase.rpc("submit_payment_proof", {
            p_order_id: orderId,
            p_path: path,
          }),
        );
        await refreshData(currentUser.id);
        notify("Bukti pembayaran berhasil dikirim ke pemilik kantin.");
        return true;
      } catch (error) {
        notify(error.message || "Bukti pembayaran gagal diunggah.", "error");
        return false;
      }
    },
    [currentUser, notify, refreshData],
  );

  const getPaymentProofUrl = useCallback(async (path) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.storage
      .from("payment-proofs")
      .createSignedUrl(path, 300);
    if (error) throw error;
    return data.signedUrl;
  }, []);

  const addProduct = useCallback(
    async (values) => {
      try {
        const supabase = getSupabaseClient();
        const productId = crypto.randomUUID();
        const canteenId = values.canteenId || currentUser?.canteenId;
        const image = values.imageFile
          ? await uploadProductImage(
              supabase,
              values.imageFile,
              currentUser?.id,
              canteenId,
              productId,
            )
          : values.image || "/brand/image-placeholder.svg";
        const result = throwOnError(
          await supabase
            .from("products")
            .insert({
              id: productId,
              canteen_id: canteenId,
              name: values.name.trim(),
              description: (values.description || "").trim(),
              category: values.category,
              price: Number(values.price),
              image,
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
        const image = changes.imageFile
          ? await uploadProductImage(
              supabase,
              changes.imageFile,
              currentUser?.id,
              changes.canteenId || currentUser?.canteenId,
              id,
            )
          : changes.image || "/brand/image-placeholder.svg";
        throwOnError(
          await supabase
            .from("products")
            .update({
              name: changes.name.trim(),
              description: (changes.description || "").trim(),
              category: changes.category,
              price: Number(changes.price),
              image,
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
    [currentUser?.canteenId, notify, refreshData],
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

        let qrisImage = changes.qrisImage || "";
        let image = changes.image || "";

        if (changes.imageFile || changes.qrisFile) {
          const {
            data: { user },
            error: authError,
          } = await supabase.auth.getUser();

          if (authError || !user) {
            throw new Error(
              "Sesi login tidak ditemukan. Silakan login kembali.",
            );
          }

          if (changes.imageFile) {
            const file = changes.imageFile;

            if (
              !["image/jpeg", "image/png", "image/webp"].includes(file.type)
            ) {
              throw new Error("Foto UMKM harus berupa JPG, PNG, atau WebP.");
            }

            if (file.size > 5 * 1024 * 1024) {
              throw new Error("Ukuran foto UMKM maksimal 5 MB.");
            }

            // Folder pertama menggunakan UID pengguna.
            const path = `${id}/profile`;

            const { error: uploadError } = await supabase.storage
              .from("canteen-images")
              .upload(path, file, {
                upsert: true,
                contentType: file.type,
                cacheControl: "0",
              });

            if (uploadError) throw uploadError;

            image = supabase.storage.from("canteen-images").getPublicUrl(path)
              .data.publicUrl;
          }

          if (changes.qrisFile) {
            const file = changes.qrisFile;

            if (
              !["image/jpeg", "image/png", "image/webp"].includes(file.type)
            ) {
              throw new Error("QRIS harus berupa JPG, PNG, atau WebP.");
            }

            if (file.size > 5 * 1024 * 1024) {
              throw new Error("Ukuran gambar QRIS maksimal 5 MB.");
            }

            const extension =
              file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];

            const path = `${id}/qris.${extension}`;

            const { error: uploadError } = await supabase.storage
              .from("canteen-qris")
              .upload(path, file, {
                upsert: true,
                contentType: file.type,
              });

            if (uploadError) throw uploadError;

            qrisImage = supabase.storage.from("canteen-qris").getPublicUrl(path)
              .data.publicUrl;
          }
        }

        const updates = {
          name: changes.name.trim(),
          location: changes.location.trim(),
          description: (changes.description || "").trim(),
          image,
          hours: (changes.hours || "").trim(),
          qris_image: qrisImage,
        };
        if (changes.status) updates.status = changes.status;
        throwOnError(
          await supabase
            .from("canteens")
            .update(updates)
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

  const setCanteenStatus = useCallback(
    async (id, status) => {
      if (!["Buka", "Tutup"].includes(status)) {
        notify("Status kantin tidak valid.", "error");
        return false;
      }
      try {
        const supabase = getSupabaseClient();
        throwOnError(
          await supabase
            .from("canteens")
            .update({ status })
            .eq("id", id)
            .select("id")
            .single(),
        );
        await refreshData();
        notify(`Kantin sekarang ${status.toLowerCase()}.`);
        return true;
      } catch (error) {
        notify(error.message || "Status kantin gagal diperbarui.", "error");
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
            emailRedirectTo: `${getSiteUrl()}/login`,
            data: {
              name: values.name.trim(),
              username: values.username.trim().toLowerCase(),
              phone: values.phone.trim(),
              role: "student",
              terms_accepted: values.termsAccepted ? "true" : "false",
              privacy_accepted: values.privacyAccepted ? "true" : "false",
              age_confirmed: values.ageConfirmed ? "true" : "false",
              terms_version: "1.0",
              privacy_version: "1.0",
              age_version: "1.0",
              marketing_consent: values.marketingConsent ? "true" : "false",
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
            emailRedirectTo: `${getSiteUrl()}/login`,
            data: {
              name: values.name.trim(),
              username: values.username.trim().toLowerCase(),
              phone: values.phone.trim(),
              role: "owner",
              canteen_name: values.canteenName.trim(),
              location: values.location.trim(),
              description: (values.description || "").trim(),
              products_list: values.products.trim(),
              terms_accepted: values.termsAccepted ? "true" : "false",
              privacy_accepted: values.privacyAccepted ? "true" : "false",
              age_confirmed: values.ageConfirmed ? "true" : "false",
              terms_version: "1.0",
              privacy_version: "1.0",
              age_version: "1.0",
              marketing_consent: values.marketingConsent ? "true" : "false",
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
      notificationSoundEnabled,
      confirmation,
      addToCart,
      setCartQuantity,
      removeCartItem,
      clearCart,
      placeOrder,
      updateOrderStatus,
      cancelCustomerOrder,
      submitOrderRating,
      sendOrderReadyPushNotification,
      addProduct,
      updateProduct,
      deleteProduct,
      addOwner,
      updateOwner,
      toggleOwner,
      updateCanteen,
      setCanteenStatus,
      submitPaymentProof,
      getPaymentProofUrl,
      authenticate,
      registerStudent,
      registerOwner,
      reviewOwner,
      signOut,
      refreshData,
      notify,
      setNotificationSound,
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
      notificationSoundEnabled,
      confirmation,
      addToCart,
      setCartQuantity,
      removeCartItem,
      clearCart,
      placeOrder,
      updateOrderStatus,
      cancelCustomerOrder,
      submitOrderRating,
      sendOrderReadyPushNotification,
      addProduct,
      updateProduct,
      deleteProduct,
      addOwner,
      updateOwner,
      toggleOwner,
      updateCanteen,
      setCanteenStatus,
      submitPaymentProof,
      getPaymentProofUrl,
      authenticate,
      registerStudent,
      registerOwner,
      reviewOwner,
      signOut,
      refreshData,
      notify,
      setNotificationSound,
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
