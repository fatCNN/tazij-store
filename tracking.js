(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const SUPABASE_URL = window.TAZIJ_SUPABASE_URL;
  const SUPABASE_KEY = window.TAZIJ_SUPABASE_KEY;

  if (!SUPABASE_URL || !SUPABASE_KEY || !window.supabase) {
    document.body.innerHTML =
      "<p style='padding:30px'>إعدادات Supabase غير موجودة. راجعي supabase-config.js</p>";
    return;
  }

  const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  let map = null;
  let markers = null;

  let drivers = [];
  let orders = [];

  let refreshTimer = null;
  let currentRole = null;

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
  // الرسائل والمساعدة
  // =========================================

  function message(id, text, success = false) {
    const el = $(id);

    if (!el) return;

    el.textContent = text || "";
    el.style.color = success ? "#16834a" : "#bd3030";
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function money(value) {
    return Number(value || 0).toLocaleString("en-US") + " د.ع";
  }

  function isServerOwner() {
    return currentRole === "server_owner";
  }

  // =========================================
  // التحقق من صلاحيات المستخدم
  // =========================================

  async function checkAdmin() {
    const {
      data: userData,
      error: userError
    } = await db.auth.getUser();

    if (userError || !userData.user) {
      throw new Error("يرجى تسجيل الدخول من جديد.");
    }

    const {
      data: admin,
      error: adminError
    } = await db
      .from("admin_users")
      .select("role")
      .eq("user_id", userData.user.id)
      .maybeSingle();

    if (adminError) {
      console.error("Role check error:", adminError);

      throw new Error(
        "تعذر التحقق من صلاحيات الحساب. تأكدي من السماح للمستخدم بقراءة رتبة حسابه في جدول admin_users."
      );
    }

    const role = admin?.role || "";

    if (!["admin", "server_owner"].includes(role)) {
      throw new Error("هذا الحساب لا يملك صلاحية دخول لوحة المتابعة.");
    }

    currentRole = role;

    // إظهار قسم إضافة المندوب لمالك السيرفر فقط
    const managementPanel = $("driverManagementPanel");

    if (managementPanel) {
      managementPanel.classList.toggle(
        "hidden",
        !isServerOwner()
      );
    }

    return role;
  }

  // =========================================
  // الخريطة
  // =========================================

  function initMap() {
    if (map) return;

    map = L.map("map").setView([33.3128, 44.3615], 11);

    L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap"
      }
    ).addTo(map);

    markers = L.layerGroup().addTo(map);
  }

  // =========================================
  // تحميل المندوبين
  // =========================================

  async function loadDrivers() {
    const { data, error } = await db
      .from("delivery_drivers")
      .select(`
        id,
        user_id,
        name,
        phone,
        vehicle_type,
        is_active,
        current_latitude,
        current_longitude,
        last_location_update,
        created_at
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;

    drivers = data || [];

    $("driversCount").textContent = drivers.length;

    renderDrivers();
    renderMap();
  }

  // =========================================
  // تحميل طلبات التوصيل
  // =========================================

  async function loadOrders() {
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
        created_at,
        delivery_driver_id,
        delivery_area,
        delivery_fee
      `)
      .eq("fulfillment_type", "delivery")
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) throw error;

    orders = (data || []).filter((order) =>
      !["delivered", "cancelled", "rejected"].includes(order.status)
    );

    $("ordersCount").textContent = orders.length;

    $("activeCount").textContent = orders.filter(
      (order) => order.status === "on_the_way"
    ).length;

    renderOrders();
  }

  // =========================================
  // عرض قائمة المندوبين
  // =========================================

  function renderDrivers() {
    const root = $("driversList");

    if (!root) return;

    if (!drivers.length) {
      root.innerHTML =
        '<div class="empty">ماكو مندوبين مضافين حالياً.</div>';
      return;
    }

    root.innerHTML = drivers.map((driver) => {
      const lat = Number(driver.current_latitude);
      const lng = Number(driver.current_longitude);

      const hasLocation =
        driver.current_latitude !== null &&
        driver.current_longitude !== null &&
        Number.isFinite(lat) &&
        Number.isFinite(lng);

      return `
        <article class="item-card">
          <div class="item-row">
            <div>
              <h3>${escapeHTML(driver.name)}</h3>

              <p>
                الهاتف:
                ${escapeHTML(driver.phone || "غير مسجل")}
              </p>

              <p>
                المركبة:
                ${escapeHTML(driver.vehicle_type || "غير محددة")}
              </p>

              <p>
                ${hasLocation ? "الموقع متوفر" : "لم يشارك الموقع بعد"}
              </p>

              <span class="status ${driver.is_active ? "active" : "off"}">
                ${driver.is_active ? "فعال" : "غير فعال"}
              </span>
            </div>

            ${
              hasLocation
                ? `
                  <a
                    class="btn light"
                    target="_blank"
                    rel="noopener"
                    href="https://www.google.com/maps?q=${lat},${lng}"
                  >
                    عرض الموقع
                  </a>
                `
                : ""
            }
          </div>
        </article>
      `;
    }).join("");
  }

  // =========================================
  // عرض مواقع المندوبين على الخريطة
  // =========================================

  function renderMap() {
    if (!map || !markers) return;

    markers.clearLayers();

    const visibleDrivers = drivers.filter((driver) => {
      const lat = Number(driver.current_latitude);
      const lng = Number(driver.current_longitude);

      return (
        driver.is_active &&
        driver.current_latitude !== null &&
        driver.current_longitude !== null &&
        Number.isFinite(lat) &&
        Number.isFinite(lng)
      );
    });

    visibleDrivers.forEach((driver) => {
      const lat = Number(driver.current_latitude);
      const lng = Number(driver.current_longitude);

      L.marker([lat, lng])
        .bindPopup(
          `<b>${escapeHTML(driver.name)}</b><br>` +
          `${escapeHTML(driver.phone || "")}<br>` +
          `آخر تحديث: ${escapeHTML(
            driver.last_location_update || "غير معروف"
          )}`
        )
        .addTo(markers);
    });

    if (visibleDrivers.length === 1) {
      const driver = visibleDrivers[0];

      map.setView(
        [
          Number(driver.current_latitude),
          Number(driver.current_longitude)
        ],
        15
      );
    } else if (visibleDrivers.length > 1) {
      const points = visibleDrivers.map((driver) => [
        Number(driver.current_latitude),
        Number(driver.current_longitude)
      ]);

      map.fitBounds(points, {
        padding: [30, 30],
        maxZoom: 14
      });
    }
  }

  // =========================================
  // عرض طلبات التوصيل
  // =========================================

  function renderOrders() {
    const root = $("ordersList");

    if (!root) return;

    if (!orders.length) {
      root.innerHTML =
        '<div class="empty">ماكو طلبات توصيل مفتوحة حالياً.</div>';
      return;
    }

    root.innerHTML = orders.map((order) => {
      const assignedDriver = drivers.find(
        (driver) => driver.id === order.delivery_driver_id
      );

      const options = [
        '<option value="">اختاري المندوب</option>',
        ...drivers
          .filter((driver) => driver.is_active)
          .map((driver) => `
            <option
              value="${escapeHTML(driver.id)}"
              ${driver.id === order.delivery_driver_id ? "selected" : ""}
            >
              ${escapeHTML(driver.name)}
            </option>
          `)
      ].join("");

      const mapLink = order.map_url
        ? `
          <a
            href="${escapeHTML(order.map_url)}"
            target="_blank"
            rel="noopener"
          >
            موقع الزبون
          </a>
        `
        : "";

      return `
        <article class="item-card">
          <div class="item-row">
            <div>
              <h3>
                طلب رقم:
                ${escapeHTML(order.order_number || order.id)}
              </h3>

              <p>
                الزبون:
                ${escapeHTML(order.customer_name || "غير مسجل")}
              </p>

              <p>
                الهاتف:
                ${escapeHTML(order.customer_phone || "غير مسجل")}
              </p>

              <p>
                العنوان:
                ${escapeHTML(order.address || "غير مسجل")}
              </p>

              <p>
                المنطقة:
                ${escapeHTML(order.delivery_area || "غير محددة")}
              </p>

              <p>المبلغ: ${money(order.total)}</p>

              <p>أجرة التوصيل: ${money(order.delivery_fee)}</p>

              <p>
                الحالة:
                <span class="status">
                  ${escapeHTML(
                    statusNames[order.status] ||
                    order.status ||
                    "غير محددة"
                  )}
                </span>
              </p>

              <p>
                المندوب:
                ${escapeHTML(assignedDriver?.name || "لم يتم التعيين")}
              </p>

              ${mapLink}
            </div>

            <div>
              <label for="driver-${escapeHTML(order.id)}">
                تعيين المندوب
              </label>

              <select id="driver-${escapeHTML(order.id)}">
                ${options}
              </select>

              <button
                class="btn primary assign-btn"
                data-order-id="${escapeHTML(order.id)}"
                type="button"
              >
                حفظ التعيين
              </button>
            </div>
          </div>
        </article>
      `;
    }).join("");

    root.querySelectorAll(".assign-btn").forEach((button) => {
      button.addEventListener("click", () => {
        assignDriver(button.dataset.orderId);
      });
    });
  }

  // =========================================
  // تعيين مندوب للطلب
  // =========================================

  async function assignDriver(orderId) {
    const select = $("driver-" + orderId);
    const driverId = select?.value;

    if (!driverId) {
      alert("اختاري المندوب أولاً.");
      return;
    }

    const button = document.querySelector(
      `.assign-btn[data-order-id="${orderId}"]`
    );

    if (button) button.disabled = true;

    try {
      const { error } = await db.rpc("assign_delivery_driver", {
        p_order_id: orderId,
        p_driver_id: driverId
      });

      if (error) throw error;

      alert("تم تعيين المندوب بنجاح.");

      await refreshAll();

    } catch (error) {
      alert("تعذر تعيين المندوب: " + error.message);

    } finally {
      if (button) button.disabled = false;
    }
  }

  // =========================================
  // إضافة مندوب جديد
  // مالك السيرفر فقط
  // =========================================

  async function addDriver(event) {
    event.preventDefault();

    if (!isServerOwner()) {
      message(
        "driverMessage",
        "إضافة المندوبين متاحة لمالك السيرفر فقط."
      );
      return;
    }

    const button = $("addDriverBtn");

    const email = $("driverEmail").value.trim();
    const password = $("driverPassword").value;
    const fullName = $("driverName").value.trim();
    const phone = $("driverPhone").value.trim();
    const vehicle = $("driverVehicle").value.trim();

    if (!fullName || !email || !password || !phone) {
      message(
        "driverMessage",
        "أكملي الاسم ورقم الهاتف والإيميل والباسورد."
      );
      return;
    }

    if (password.length < 8) {
      message(
        "driverMessage",
        "كلمة المرور يجب أن تكون 8 أحرف على الأقل."
      );
      return;
    }

    if (button) {
      button.disabled = true;
      button.textContent = "جاري إنشاء الحساب...";
    }

    message(
      "driverMessage",
      "جاري إنشاء حساب المندوب...",
      true
    );

    try {
      // إعادة التحقق من الجلسة والرتبة قبل استدعاء الوظيفة
      const role = await checkAdmin();

      if (role !== "server_owner") {
        throw new Error(
          "إضافة المندوبين متاحة لمالك السيرفر فقط."
        );
      }

      const { data, error } = await db.functions.invoke(
        "create-driver",
        {
          body: {
            email,
            password,
            full_name: fullName,
            phone,
            vehicle
          }
        }
      );

      if (error) {
        let details = error.message;

        try {
          const response = error.context;

          if (response && typeof response.json === "function") {
            const responseBody = await response.json();

            details =
              responseBody.error ||
              responseBody.message ||
              details;
          }
        } catch (_) {}

        throw new Error(details);
      }

      if (!data || !data.success) {
        throw new Error(
          data?.error || "تعذر إنشاء حساب المندوب."
        );
      }

      $("driverForm").reset();

      message(
        "driverMessage",
        "تم إنشاء حساب المندوب وربطه بنجاح. يمكنه تسجيل الدخول بإيميله وباسورده.",
        true
      );

      await loadDrivers();

    } catch (error) {
      message(
        "driverMessage",
        "تعذرت إضافة المندوب: " + error.message
      );

    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "إضافة المندوب وإنشاء حسابه";
      }
    }
  }

  // =========================================
  // تحديث البيانات
  // =========================================

  async function refreshAll() {
    try {
      message(
        "pageMessage",
        "جاري تحديث البيانات...",
        true
      );

      await Promise.all([
        loadDrivers(),
        loadOrders()
      ]);

      message(
        "pageMessage",
        "تم تحديث البيانات.",
        true
      );

    } catch (error) {
      message(
        "pageMessage",
        "خطأ في تحميل البيانات: " + error.message
      );
    }
  }

  // =========================================
  // عرض لوحة المتابعة
  // =========================================

  async function showDashboard() {
    await checkAdmin();

    $("loginPanel").classList.add("hidden");
    $("dashboard").classList.remove("hidden");
    $("logoutBtn").classList.remove("hidden");

    initMap();

    setTimeout(() => {
      if (map) map.invalidateSize();
    }, 100);

    await refreshAll();

    if (refreshTimer) {
      clearInterval(refreshTimer);
    }

    refreshTimer = setInterval(refreshAll, 15000);
  }

  // =========================================
  // تسجيل الدخول
  // =========================================

  async function login(event) {
    event.preventDefault();

    message(
      "loginMessage",
      "جاري تسجيل الدخول...",
      true
    );

    const { error } = await db.auth.signInWithPassword({
      email: $("email").value.trim(),
      password: $("password").value
    });

    if (error) {
      message(
        "loginMessage",
        "فشل تسجيل الدخول: " + error.message
      );
      return;
    }

    try {
      await showDashboard();

    } catch (err) {
      await db.auth.signOut();

      currentRole = null;

      message(
        "loginMessage",
        err.message
      );
    }
  }

  // =========================================
  // تسجيل الخروج
  // =========================================

  async function logout() {
    if (refreshTimer) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }

    currentRole = null;

    await db.auth.signOut();

    location.reload();
  }

  // =========================================
  // ربط الأحداث
  // =========================================

  $("loginForm").addEventListener("submit", login);

  $("driverForm").addEventListener("submit", addDriver);

  $("logoutBtn").addEventListener("click", logout);

  $("refreshBtn").addEventListener("click", refreshAll);

  // =========================================
  // استعادة الجلسة عند فتح الصفحة
  // =========================================

  (async function start() {
    const {
      data,
      error
    } = await db.auth.getSession();

    if (error || !data.session) {
      return;
    }

    try {
      await showDashboard();

    } catch (error) {
      await db.auth.signOut();

      currentRole = null;

      message(
        "loginMessage",
        error.message
      );
    }
  })();

})();
