(function () {
  "use strict";

  const $ = id => document.getElementById(id);

  const BRANCH = "اليرموك";

  const FINISHED = ["delivered", "rejected", "cancelled"];

  const LABELS = {
    new: "جديد",
    accepted: "مقبول",
    preparing: "قيد التحضير",
    ready: "جاهز",
    out_for_delivery: "خرج للتوصيل",
    delivered: "تم التسليم",
    rejected: "مرفوض",
    cancelled: "ملغي"
  };

  const STATUSES = Object.keys(LABELS);

  let db = null;
  let user = null;
  let orders = [];
  let items = [];
  let activeTab = "current";
  let busy = false;
  let selectedPrintCard = null;

  /* =====================================================
     الأدوات العامة
  ===================================================== */

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function money(value) {
    return (Number(value) || 0).toLocaleString("en-US") + " د.ع";
  }

  // عرض التاريخ والوقت حسب توقيت بغداد
  function date(value) {
    if (!value) return "—";

    const d = new Date(value);

    if (isNaN(d.getTime())) return "—";

    return new Intl.DateTimeFormat("ar-IQ", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Baghdad"
    }).format(d);
  }

  function toast(message) {
    $("toast").textContent = message;
    $("toast").style.display = "block";

    setTimeout(() => {
      $("toast").style.display = "none";
    }, 3000);
  }

  function showLogin(message) {
    $("dashboard").classList.add("hidden");
    $("login").classList.remove("hidden");
    $("loginMsg").textContent = message;
    $("refreshBtn").classList.add("hidden");
    $("logoutBtn").classList.add("hidden");
  }

  function showDashboard() {
    $("login").classList.add("hidden");
    $("dashboard").classList.remove("hidden");
    $("refreshBtn").classList.remove("hidden");
    $("logoutBtn").classList.remove("hidden");
  }

  /* =====================================================
     التحقق من صلاحيات المدير
  ===================================================== */

  async function verifyAdmin() {
    try {
      const { data, error } = await db.auth.getSession();

      if (error) throw error;

      if (!data.session) {
        showLogin("لا توجد جلسة دخول. سجّل الدخول من لوحة الإدارة أولاً.");
        return false;
      }

      const { data: userData, error: userError } =
        await db.auth.getUser();

      if (userError) throw userError;

      user = userData.user;

      if (!user) {
        showLogin("تعذر التحقق من حسابك. سجّل الدخول مجدداً.");
        return false;
      }

      const { data: admin, error: adminError } = await db
        .from("admin_users")
        .select("user_id, role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (adminError) throw adminError;

      if (!admin || !["admin", "server_owner"].includes(admin.role)) {
        await db.auth.signOut();

        user = null;

        showLogin("هذا الحساب لا يمتلك صلاحية إدارة الطلبات.");
        return false;
      }

      return true;

    } catch (error) {
      console.error("Admin verification error:", error);

      showLogin(
        "تعذر التحقق من صلاحيات المدير: " + error.message
      );

      return false;
    }
  }

  /* =====================================================
     تحميل الطلبات
  ===================================================== */

  async function loadOrders() {
    if (busy) return;

    busy = true;

    $("loading").classList.remove("hidden");
    $("pageMsg").textContent = "";

    try {
      const { data, error } = await db
        .from("orders")
        .select("*")
        .eq("branch_name", BRANCH)
        .order("created_at", { ascending: false });

      if (error) throw error;

      orders = data || [];

      if (orders.length) {
        const ids = orders.map(order => order.id);

        const result = await db
          .from("order_items")
          .select("*")
          .in("order_id", ids);

        if (result.error) throw result.error;

        items = result.data || [];

      } else {
        items = [];
      }

      renderStats();
      renderOrders();

    } catch (error) {
      console.error(error);

      $("pageMsg").textContent =
        "تعذر تحميل الطلبات: " + error.message;

    } finally {
      $("loading").classList.add("hidden");
      busy = false;
    }
  }

  /* =====================================================
     الإحصائيات
  ===================================================== */

  function renderStats() {
    $("sAll").textContent = orders.length;

    $("sNew").textContent = orders.filter(
      o => o.status === "new"
    ).length;

    $("sPreparing").textContent = orders.filter(
      o => ["accepted", "preparing"].includes(o.status)
    ).length;

    $("sReady").textContent = orders.filter(
      o => ["ready", "out_for_delivery"].includes(o.status)
    ).length;

    $("sDone").textContent = orders.filter(
      o => o.status === "delivered"
    ).length;
  }

  /* =====================================================
     عرض الطلبات الحالية والمنتهية
  ===================================================== */

  function renderOrders() {
    const query = $("search").value.trim().toLowerCase();
    const filter = $("statusFilter").value;

    const filtered = orders.filter(order => {
      const finished = FINISHED.includes(order.status);

      if (activeTab === "current" && finished) {
        return false;
      }

      if (activeTab === "finished" && !finished) {
        return false;
      }

      if (filter && order.status !== filter) {
        return false;
      }

      const values = [
        order.order_number,
        order.customer_name,
        order.customer_phone
      ];

      return !query || values.some(value =>
        String(value || "").toLowerCase().includes(query)
      );
    });

    if (!filtered.length) {
      $("ordersList").innerHTML =
        '<div class="empty">لا توجد طلبات مطابقة حالياً.</div>';

      return;
    }

    $("ordersList").innerHTML =
      filtered.map(renderOrder).join("");
  }

  /* =====================================================
     تجهيز رقم الهاتف للواتساب
  ===================================================== */

  function normalizePhone(value) {
    let phone = String(value || "").replace(/\D/g, "");

    if (phone.startsWith("00")) {
      phone = phone.slice(2);
    }

    if (phone.startsWith("964")) {
      return phone;
    }

    if (phone.startsWith("0")) {
      return "964" + phone.slice(1);
    }

    if (phone.startsWith("7")) {
      return "964" + phone;
    }

    return phone;
  }

  /* =====================================================
     بطاقة الطلب
  ===================================================== */

  function renderOrder(order) {
    const orderItems = items.filter(
      item => item.order_id === order.id
    );

    const phone = normalizePhone(order.customer_phone);

    const itemHTML = orderItems.map(item => `
      <div class="itemRow">
        <span>
          ${esc(item.product_name)} × ${esc(item.quantity)}
        </span>

        <b>${money(item.line_total)}</b>
      </div>
    `).join("");

    const options = STATUSES.map(status => `
      <option
        value="${esc(status)}"
        ${order.status === status ? "selected" : ""}
      >
        ${esc(LABELS[status])}
      </option>
    `).join("");

    const whatsapp = phone ? `
      <a
        class="wa"
        target="_blank"
        rel="noopener"
        href="https://wa.me/${encodeURIComponent(phone)}"
      >
        واتساب الزبون
      </a>
    ` : "";

    const map =
      order.map_url &&
      /^https?:\/\//i.test(order.map_url)
        ? `
          <p>
            <a
              href="${esc(order.map_url)}"
              target="_blank"
              rel="noopener"
            >
              فتح موقع الزبون على الخريطة
            </a>
          </p>
        `
        : "";

    // إظهار تاريخ التسليم للطلبات المسلّمة فقط
    const deliveryTime = order.status === "delivered" ? `
      <div class="info delivery-time">
        <small>تاريخ ووقت التسليم</small>
        <b>${date(order.delivered_at)}</b>
      </div>
    ` : "";

    return `
      <article class="order" data-id="${esc(order.id)}">

        <div class="orderHead">
          <div>
            <div class="orderNo">
              طلب رقم: ${esc(order.order_number)}
            </div>

            <div class="meta">
              تاريخ إنشاء الطلب: ${date(order.created_at)}
            </div>
          </div>

          <span class="status ${esc(order.status)}">
            ${esc(LABELS[order.status] || order.status)}
          </span>
        </div>

        <div class="orderGrid">

          <div class="info">
            <small>اسم الزبون</small>
            <b>${esc(order.customer_name)}</b>
          </div>

          <div class="info">
            <small>رقم الهاتف</small>
            <b dir="ltr">${esc(order.customer_phone)}</b>
          </div>

          <div class="info">
            <small>نوع الطلب</small>
            <b>
              ${order.fulfillment_type === "delivery"
                ? "توصيل"
                : "استلام"}
            </b>
          </div>

          <div class="info">
            <small>العنوان</small>
            <b>${esc(order.address || "—")}</b>
          </div>

          <div class="info">
            <small>أجرة التوصيل</small>
            <b>${money(order.delivery_fee)}</b>
          </div>

          <div class="info">
            <small>الإجمالي</small>
            <b>${money(order.total)}</b>
          </div>

          ${deliveryTime}

        </div>

        ${map}

        ${
          order.notes
            ? `<p><b>ملاحظات:</b> ${esc(order.notes)}</p>`
            : ""
        }

        <div class="items">
          <b>المنتجات</b>

          ${
            itemHTML ||
            '<p class="meta">لا توجد تفاصيل منتجات.</p>'
          }

          <div class="total">
            المجموع: ${money(order.subtotal)}
          </div>
        </div>

        <div class="orderFoot">

          <select
            class="statusSelect"
            aria-label="تغيير حالة الطلب"
          >
            ${options}
          </select>

          <button class="smallBtn saveStatus" type="button">
            حفظ الحالة
          </button>

          ${whatsapp}

          <button class="smallBtn printOrder" type="button">
            طباعة الطلب
          </button>

          <button class="smallBtn historyBtn" type="button">
            سجل الحالة
          </button>

        </div>

        <div class="history hidden"></div>

      </article>
    `;
  }

  /* =====================================================
     تحديث حالة الطلب وتسجيل وقت التسليم
  ===================================================== */

  async function updateStatus(card) {
    const id = card.dataset.id;

    const order = orders.find(item => item.id === id);

    const nextStatus =
      card.querySelector(".statusSelect").value;

    if (!order || nextStatus === order.status) {
      toast("الحالة لم تتغير.");
      return;
    }

    const button = card.querySelector(".saveStatus");

    button.disabled = true;

    try {
      const now = new Date().toISOString();

      const updateData = {
        status: nextStatus,
        updated_at: now
      };

      /*
        إذا أصبحت حالة الطلب "تم التسليم":
        نسجل وقت التسليم.
        وإذا كان وقت التسليم مسجلاً سابقاً فلا نستبدله.
      */
      if (nextStatus === "delivered") {
        updateData.delivered_at =
          order.delivered_at || now;
      }

      const { data: updated, error } = await db
        .from("orders")
        .update(updateData)
        .eq("id", id)
        .select("id");

      if (error) throw error;

      if (!updated || !updated.length) {
        throw new Error(
          "لم يتم تحديث الطلب. تحقق من صلاحيات قاعدة البيانات."
        );
      }

      // تسجيل التغيير في سجل حالات الطلب
      const { error: historyError } = await db
        .from("order_status_history")
        .insert({
          order_id: id,
          old_status: order.status,
          new_status: nextStatus,
          changed_by: user.id
        });

      if (historyError) {
        throw new Error(
          "تم تحديث الحالة، لكن تعذر تسجيل تاريخ التغيير: " +
          historyError.message
        );
      }

      toast(
        nextStatus === "delivered"
          ? "تم تأكيد التسليم وتسجيل تاريخه ووقته."
          : "تم تحديث حالة الطلب وتسجيل المدير المسؤول."
      );

      await loadOrders();

    } catch (error) {
      console.error(error);

      toast(
        "تعذر تحديث الحالة: " + error.message
      );

    } finally {
      button.disabled = false;
    }
  }

  /* =====================================================
     سجل حالات الطلب
  ===================================================== */

  async function showHistory(card) {
    const box = card.querySelector(".history");

    if (!box.classList.contains("hidden")) {
      box.classList.add("hidden");
      return;
    }

    box.classList.remove("hidden");
    box.textContent = "جارٍ تحميل سجل الحالة...";

    const { data, error } = await db
      .from("order_status_history")
      .select("*")
      .eq("order_id", card.dataset.id)
      .order("created_at", { ascending: false });

    if (error) {
      box.textContent =
        "تعذر تحميل السجل: " + error.message;

      return;
    }

    if (!data || !data.length) {
      box.textContent = "لا توجد تغييرات مسجلة.";
      return;
    }

    box.innerHTML = data.map(entry => `
      <p>
        ${date(entry.created_at)}
        —
        ${esc(
          LABELS[entry.old_status] ||
          entry.old_status ||
          "بداية"
        )}
        ←
        <b>
          ${esc(
            LABELS[entry.new_status] ||
            entry.new_status
          )}
        </b>

        ${
          entry.note
            ? " · " + esc(entry.note)
            : ""
        }
      </p>
    `).join("");
  }

  /* =====================================================
     اختيار حجم الورق للطباعة
  ===================================================== */

  function openPrintPicker(card) {
    selectedPrintCard = card;

    const picker = $("printPicker");

    picker.classList.add("open");
    picker.setAttribute("aria-hidden", "false");

    const firstButton =
      picker.querySelector("[data-paper]");

    if (firstButton) firstButton.focus();
  }

  function closePrintPicker() {
    const picker = $("printPicker");

    picker.classList.remove("open");
    picker.setAttribute("aria-hidden", "true");

    selectedPrintCard = null;
  }

  /* =====================================================
     طباعة الطلب
  ===================================================== */

  function printOrder(card, paper) {
    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      toast("اسمحي بالنوافذ المنبثقة للطباعة.");
      return;
    }

    const pageRules = paper === "58"
      ? "@page{size:58mm auto;margin:2mm;} body{width:54mm;}"
      : paper === "80"
        ? "@page{size:80mm auto;margin:3mm;} body{width:74mm;}"
        : "@page{size:A4 portrait;margin:12mm;} body{width:auto;max-width:190mm;margin:0 auto;}";

    const printStyles = `
      * {
        box-sizing: border-box;
      }

      html, body {
        margin: 0;
        padding: 0;
        background: #fff;
        color: #111;
      }

      body {
        font-family: Tahoma, Arial, sans-serif;
        font-size: ${
          paper === "58"
            ? "10px"
            : paper === "80"
              ? "12px"
              : "14px"
        };
        line-height: 1.55;
        direction: rtl;
      }

      ${pageRules}

      .order {
        width: 100%;
        border: 1px solid #888;
        padding: ${
          paper === "58"
            ? "2mm"
            : paper === "80"
              ? "3mm"
              : "7mm"
        };
        margin: 0 auto;
        break-inside: avoid;
      }

      .orderHead {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 8px;
        padding-bottom: 8px;
        border-bottom: 1px solid #aaa;
        margin-bottom: 10px;
      }

      .orderNo {
        font-size: 1.25em;
        font-weight: bold;
      }

      .meta {
        color: #555;
        font-size: .9em;
        margin-top: 3px;
      }

      .status {
        border: 1px solid #888;
        border-radius: 5px;
        padding: 2px 6px;
        white-space: nowrap;
      }

      .orderGrid {
        display: grid;
        grid-template-columns: ${
          paper === "a4" ? "1fr 1fr" : "1fr"
        };
        gap: 7px;
        margin: 10px 0;
      }

      .info {
        display: flex;
        flex-direction: column;
        gap: 2px;
        border-bottom: 1px dotted #ccc;
        padding: 3px 0;
        min-width: 0;
      }

      .info small {
        color: #555;
        font-size: .88em;
      }

      .info b {
        overflow-wrap: anywhere;
      }

      .items {
        margin-top: 12px;
        border-top: 1px solid #888;
        padding-top: 8px;
      }

      .itemRow {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 8px;
        padding: 5px 0;
        border-bottom: 1px dotted #ccc;
      }

      .itemRow span {
        min-width: 0;
        overflow-wrap: anywhere;
      }

      .itemRow b {
        white-space: nowrap;
      }

      .total {
        font-weight: bold;
        text-align: left;
        margin-top: 10px;
        padding-top: 7px;
        border-top: 1px solid #888;
      }

      p {
        overflow-wrap: anywhere;
      }

      a {
        color: #111;
        text-decoration: none;
        overflow-wrap: anywhere;
      }

      .orderFoot,
      .history {
        display: none !important;
      }

      @media print {
        body {
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
      }
    `;

    printWindow.document.open();

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="ar" dir="rtl">
      <head>
        <meta charset="UTF-8">
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1"
        >
        <title>فاتورة الطلب</title>
        <style>${printStyles}</style>
      </head>

      <body>
        ${card.innerHTML}
      </body>
      </html>
    `);

    printWindow.document.close();

    printWindow.onload = () => {
      printWindow.focus();

      setTimeout(() => {
        printWindow.print();
      }, 250);
    };
  }

  /* =====================================================
     تسجيل الخروج
  ===================================================== */

  async function logout() {
    const button = $("logoutBtn");

    button.disabled = true;

    try {
      const { error } = await db.auth.signOut();

      if (error) throw error;

      window.location.replace("admin.html");

    } catch (error) {
      toast(
        "تعذر تسجيل الخروج: " + error.message
      );

      button.disabled = false;
    }
  }

  /* =====================================================
     الأحداث
  ===================================================== */

  $("refreshBtn").addEventListener(
    "click",
    loadOrders
  );

  $("logoutBtn").addEventListener(
    "click",
    logout
  );

  $("search").addEventListener(
    "input",
    renderOrders
  );

  $("statusFilter").addEventListener(
    "change",
    renderOrders
  );

  document.querySelector(".tabs").addEventListener(
    "click",
    event => {
      const button = event.target.closest("[data-tab]");

      if (!button) return;

      activeTab = button.dataset.tab;

      document.querySelectorAll(".tab").forEach(tab => {
        tab.classList.toggle(
          "active",
          tab === button
        );
      });

      renderOrders();
    }
  );

  $("ordersList").addEventListener(
    "click",
    event => {
      const card = event.target.closest(".order");

      if (!card) return;

      if (event.target.closest(".saveStatus")) {
        updateStatus(card);
      }

      if (event.target.closest(".historyBtn")) {
        showHistory(card);
      }

      if (event.target.closest(".printOrder")) {
        openPrintPicker(card);
      }
    }
  );

  $("printPicker").addEventListener(
    "click",
    event => {
      const paperButton =
        event.target.closest("[data-paper]");

      if (paperButton && selectedPrintCard) {
        const card = selectedPrintCard;
        const paper = paperButton.dataset.paper;

        closePrintPicker();
        printOrder(card, paper);

        return;
      }

      if (
        event.target === $("printPicker") ||
        event.target.closest("#cancelPrint")
      ) {
        closePrintPicker();
      }
    }
  );

  document.addEventListener(
    "keydown",
    event => {
      if (
        event.key === "Escape" &&
        $("printPicker").classList.contains("open")
      ) {
        closePrintPicker();
      }
    }
  );

  /* =====================================================
     تشغيل الصفحة
  ===================================================== */

  async function start() {
    const url = window.TAZIJ_SUPABASE_URL;
    const key = window.TAZIJ_SUPABASE_KEY;

    if (!url || !key || !window.supabase) {
      showLogin(
        "تعذر تحميل إعدادات الاتصال بـ Supabase."
      );

      return;
    }

    try {
      db = window.supabase.createClient(url, key);

      const allowed = await verifyAdmin();

      if (!allowed) return;

      showDashboard();

      await loadOrders();

    } catch (error) {
      console.error(error);

      showLogin(
        "حدث خطأ أثناء تشغيل الصفحة: " + error.message
      );
    }
  }

  start();

})();
