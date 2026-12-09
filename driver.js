(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const URL = window.TAZIJ_SUPABASE_URL;
  const KEY = window.TAZIJ_SUPABASE_KEY;

  if (!URL || !KEY || !window.supabase) {
    document.body.innerHTML =
      "<p style='padding:30px'>إعدادات Supabase غير موجودة.</p>";
    return;
  }

  const db = window.supabase.createClient(URL, KEY);

  let driver = null;
  let watchId = null;
  let refreshTimer = null;
  let lastLocationSent = 0;

  const statusNames = {
    new: "جديد",
    pending: "قيد الانتظار",
    accepted: "تم القبول",
    preparing: "قيد التجهيز",
    ready: "جاهز",
    on_the_way: "قيد التوصيل",
    delivered: "تم التسليم",
    cancelled: "ملغي",
    rejected: "مرفوض"
  };

  // =========================================
  // حماية النصوص
  // =========================================

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  // =========================================
  // تنسيق المبالغ
  // =========================================

  function money(value) {
    return Number(value || 0).toLocaleString("en-US") + " د.ع";
  }

  // =========================================
  // رسائل النظام
  // =========================================

  function showMessage(id, text, success) {
    const el = $(id);

    if (!el) return;

    el.textContent = text || "";
    el.style.color = success ? "#16834a" : "#bd3030";
  }

  // =========================================
  // تحويل رقم الهاتف إلى صيغة واتساب
  // =========================================

  function normalizeIraqiPhone(phone) {
    let number = String(phone || "").replace(/\D/g, "");

    if (!number) return "";

    if (number.startsWith("00")) {
      number = number.slice(2);
    }

    if (number.startsWith("964")) {
      return number;
    }

    if (number.startsWith("0")) {
      return "964" + number.slice(1);
    }

    if (number.startsWith("7")) {
      return "964" + number;
    }

    return number;
  }

  // =========================================
  // تحميل بيانات المندوب
  // =========================================

  async function loadDriver() {
    const { data: userData, error: userError } =
      await db.auth.getUser();

    if (userError || !userData.user) {
      throw new Error("تعذر التحقق من حسابك.");
    }

    const { data, error } = await db
      .from("delivery_drivers")
      .select("id, name, phone, vehicle_type, is_active")
      .eq("user_id", userData.user.id)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      throw new Error("هذا الحساب غير مسجل كمندوب في النظام.");
    }

    if (!data.is_active) {
      throw new Error("حساب المندوب غير فعال.");
    }

    driver = data;

    $("driverName").textContent =
      "أهلاً " + driver.name;

    $("driverInfo").textContent =
      [
        driver.phone,
        driver.vehicle_type
      ].filter(Boolean).join(" • ") ||
      "طلبات التوصيل الخاصة بك";
  }

  // =========================================
  // تحميل الطلبات المسندة للمندوب
  // =========================================

  async function loadOrders() {
    if (!driver) return;

    const { data, error } = await db
      .from("orders")
      .select(`
        id,
        order_number,
        customer_name,
        customer_phone,
        address,
        map_url,
        status,
        total,
        delivery_area,
        delivery_fee,
        created_at
      `)
      .eq("delivery_driver_id", driver.id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) throw error;

    renderOrders(data || []);
  }

  // =========================================
  // عرض الطلبات
  // =========================================

  function renderOrders(orders) {
    const root = $("ordersList");

    if (!root) return;

    if (!orders.length) {
      root.innerHTML =
        '<div class="empty">ما عندك طلبات مسندة إليك حالياً.</div>';
      return;
    }

    root.innerHTML = orders.map((order) => {

      const finished = [
        "delivered",
        "cancelled",
        "rejected"
      ].includes(order.status);

      // زر تحديث الحالة
      const actionButton = order.status === "on_the_way"
        ? `
          <button class="btn primary status-btn"
            data-id="${escapeHTML(order.id)}"
            data-status="delivered">
            تأكيد التسليم
          </button>
        `
        : !finished
          ? `
            <button class="btn primary status-btn"
              data-id="${escapeHTML(order.id)}"
              data-status="on_the_way">
              بدء التوصيل
            </button>
          `
          : "";

      // رابط موقع الزبون
      const mapLink = order.map_url
        ? `
          <a class="btn primary"
             href="${escapeHTML(order.map_url)}"
             target="_blank"
             rel="noopener noreferrer">
            📍 فتح موقع الزبون
          </a>
        `
        : `
          <span class="empty">
            لا يوجد رابط لموقع الزبون
          </span>
        `;

      // زر واتساب الزبون
      const whatsappNumber =
        normalizeIraqiPhone(order.customer_phone);

      const whatsappLink = whatsappNumber
        ? `
          <a class="btn"
             href="https://wa.me/${escapeHTML(whatsappNumber)}"
             target="_blank"
             rel="noopener noreferrer">
            واتساب الزبون
          </a>
        `
        : "";

      // زر الاتصال
      const phoneLink = order.customer_phone
        ? `
          <a class="btn"
             href="tel:${escapeHTML(order.customer_phone)}">
            ☎ اتصال بالزبون
          </a>
        `
        : "";

      return `
        <article class="order-card">

          <h3>
            طلب رقم: ${escapeHTML(order.order_number || order.id)}
          </h3>

          <p>
            <b>الزبون:</b>
            ${escapeHTML(order.customer_name || "غير مسجل")}
          </p>

          <p>
            <b>الهاتف:</b>
            ${escapeHTML(order.customer_phone || "غير مسجل")}
          </p>

          <p>
            <b>العنوان:</b>
            ${escapeHTML(order.address || "غير مسجل")}
          </p>

          <p>
            <b>المنطقة:</b>
            ${escapeHTML(order.delivery_area || "غير محددة")}
          </p>

          <p>
            <b>أجرة التوصيل:</b>
            ${money(order.delivery_fee)}
          </p>

          <p>
            <b>إجمالي الطلب:</b>
            ${money(order.total)}
          </p>

          <p>
            <b>الحالة:</b>
            ${escapeHTML(
              statusNames[order.status] ||
              order.status ||
              "غير محددة"
            )}
          </p>

          <div class="order-actions">
            ${mapLink}
            ${whatsappLink}
            ${phoneLink}
            ${actionButton}
          </div>

        </article>
      `;
    }).join("");

    // ربط أزرار تحديث حالة الطلب
    root.querySelectorAll(".status-btn").forEach((button) => {
      button.addEventListener("click", () => {
        updateOrderStatus(
          button.dataset.id,
          button.dataset.status,
          button
        );
      });
    });
  }

  // =========================================
  // تحديث حالة الطلب
  // =========================================

  async function updateOrderStatus(orderId, status, button) {
    const confirmation = status === "delivered"
      ? "هل تؤكد تسليم الطلب للزبون؟"
      : "هل تريد بدء توصيل هذا الطلب؟";

    if (!confirm(confirmation)) return;

    button.disabled = true;

    try {
      const { error } = await db.rpc(
        "driver_update_order_status",
        {
          p_order_id: orderId,
          p_status: status
        }
      );

      if (error) throw error;

      alert("تم تحديث حالة الطلب.");

      await loadOrders();

    } catch (error) {
      alert("تعذر تحديث الطلب: " + error.message);

    } finally {
      button.disabled = false;
    }
  }

  // =========================================
  // حالة مشاركة الموقع
  // =========================================

  function updateLocationStatus(active) {
    $("locationStatus").textContent =
      active ? "الموقع يعمل" : "الموقع متوقف";

    $("locationStatus").classList.toggle("on", active);

    $("startLocationBtn").disabled = active;
    $("stopLocationBtn").disabled = !active;
  }

  // =========================================
  // إرسال موقع المندوب إلى Supabase
  // =========================================

  async function sendLocation(position) {
    const now = Date.now();

    // لا نرسل الموقع أكثر من مرة كل 10 ثوانٍ
    if (now - lastLocationSent < 10000) return;

    const { latitude, longitude } = position.coords;

    try {
      const { error } = await db.rpc(
        "update_driver_location",
        {
          p_lat: latitude,
          p_lng: longitude
        }
      );

      if (error) throw error;

      lastLocationSent = now;

      showMessage(
        "locationMessage",
        "تم تحديث موقعك بنجاح.",
        true
      );

    } catch (error) {
      showMessage(
        "locationMessage",
        "تعذر تحديث الموقع: " + error.message,
        false
      );
    }
  }

  // =========================================
  // بدء مشاركة الموقع
  // =========================================

  function startLocation() {
    if (!navigator.geolocation) {
      showMessage(
        "locationMessage",
        "المتصفح لا يدعم تحديد الموقع."
      );
      return;
    }

    if (!window.isSecureContext) {
      showMessage(
        "locationMessage",
        "مشاركة الموقع تحتاج إلى HTTPS أو localhost."
      );
      return;
    }

    if (watchId !== null) return;

    showMessage(
      "locationMessage",
      "جاري طلب إذن الموقع...",
      true
    );

    watchId = navigator.geolocation.watchPosition(
      sendLocation,

      (error) => {
        const errors = {
          1: "لم تسمحي بالوصول إلى الموقع.",
          2: "تعذر تحديد موقع الجهاز.",
          3: "انتهت مهلة تحديد الموقع."
        };

        showMessage(
          "locationMessage",
          errors[error.code] ||
            "حدث خطأ في تحديد الموقع."
        );

        stopLocation();
      },

      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 20000
      }
    );

    updateLocationStatus(true);
  }

  // =========================================
  // إيقاف مشاركة الموقع
  // =========================================

  function stopLocation() {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
      watchId = null;
    }

    updateLocationStatus(false);

    showMessage(
      "locationMessage",
      "تم إيقاف مشاركة الموقع.",
      true
    );
  }

  // =========================================
  // تحديث الطلبات
  // =========================================

  async function refresh() {
    try {
      await loadOrders();

    } catch (error) {
      showMessage(
        "locationMessage",
        "تعذر تحميل الطلبات: " + error.message,
        false
      );
    }
  }

  // =========================================
  // إظهار لوحة المندوب
  // =========================================

  async function showDriverPanel() {
    await loadDriver();

    $("loginPanel").classList.add("hidden");
    $("driverPanel").classList.remove("hidden");
    $("logoutBtn").classList.remove("hidden");

    await refresh();

    if (refreshTimer) {
      clearInterval(refreshTimer);
    }

    refreshTimer = setInterval(refresh, 15000);
  }

  // =========================================
  // تسجيل الدخول
  // =========================================

  async function login(event) {
    event.preventDefault();

    showMessage(
      "loginMessage",
      "جاري تسجيل الدخول...",
      true
    );

    const { error } = await db.auth.signInWithPassword({
      email: $("email").value.trim(),
      password: $("password").value
    });

    if (error) {
      showMessage(
        "loginMessage",
        "فشل الدخول: " + error.message,
        false
      );
      return;
    }

    try {
      await showDriverPanel();

    } catch (error) {
      await db.auth.signOut();

      showMessage(
        "loginMessage",
        error.message,
        false
      );
    }
  }

  // =========================================
  // تسجيل الخروج
  // =========================================

  async function logout() {
    stopLocation();

    if (refreshTimer) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }

    await db.auth.signOut();

    location.reload();
  }

  // =========================================
  // ربط الأزرار والنماذج
  // =========================================

  $("loginForm").addEventListener("submit", login);

  $("startLocationBtn").addEventListener(
    "click",
    startLocation
  );

  $("stopLocationBtn").addEventListener(
    "click",
    stopLocation
  );

  $("refreshBtn").addEventListener(
    "click",
    refresh
  );

  $("logoutBtn").addEventListener(
    "click",
    logout
  );

  window.addEventListener("beforeunload", () => {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
    }
  });

  // =========================================
  // استعادة جلسة المندوب
  // =========================================

  (async function start() {
    const { data } = await db.auth.getSession();

    if (!data.session) return;

    try {
      await showDriverPanel();

    } catch (error) {
      await db.auth.signOut();

      showMessage(
        "loginMessage",
        error.message,
        false
      );
    }
  })();

})();
