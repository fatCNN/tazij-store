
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

  function date(value) {
    if (!value) return "—";

    const d = new Date(value);

    return isNaN(d)
      ? "—"
      : d.toLocaleString("ar-IQ");
  }

  function toast(message) {
    $("toast").textContent = message;
    $("toast").style.display = "block";

    setTimeout(() => {
      $("toast").style.display = "none";
    }, 3000);
  }

  function showLogin(message = "") {
    $("login").classList.remove("hidden");
    $("dashboard").classList.add("hidden");
    $("logoutBtn").classList.add("hidden");
    $("refreshBtn").classList.add("hidden");
    $("loginMsg").textContent = message;
  }

  function showDashboard() {
    $("login").classList.add("hidden");
    $("dashboard").classList.remove("hidden");
    $("logoutBtn").classList.remove("hidden");
    $("refreshBtn").classList.remove("hidden");
  }

  async function verifyAdmin() {
    const { data, error } = await db.auth.getUser();

    if (error || !data.user) {
      user = null;
      showLogin();
      return false;
    }

    const currentUser = data.user;

    const { data: admin, error: adminError } = await db
      .from("admin_users")
      .select("user_id, role")
      .eq("user_id", currentUser.id)
      .maybeSingle();

    if (
      adminError ||
      !admin ||
      admin.role !== "admin"
    ) {
      await db.auth.signOut();
      user = null;

      showLogin("هذا الحساب لا يملك صلاحية إدارة الطلبات.");
      return false;
    }

    user = currentUser;

    showDashboard();

    return true;
  }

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
      $("pageMsg").textContent =
        "تعذر تحميل الطلبات: " + error.message;

    } finally {
      $("loading").classList.add("hidden");
      busy = false;
    }
  }

  function renderStats() {
    $("sAll").textContent = orders.length;

    $("sNew").textContent =
      orders.filter(o => o.status === "new").length;

    $("sPreparing").textContent =
      orders.filter(o =>
        ["accepted", "preparing"].includes(o.status)
      ).length;

    $("sReady").textContent =
      orders.filter(o =>
        ["ready", "out_for_delivery"].includes(o.status)
      ).length;

    $("sDone").textContent =
      orders.filter(o => o.status === "delivered").length;
  }

  function renderOrders() {
    const query = $("search").value.trim().toLowerCase();
    const filter = $("statusFilter").value;

    const filtered = orders.filter(order => {
      const finished = FINISHED.includes(order.status);

      if (activeTab === "current" && finished) return false;
      if (activeTab === "finished" && !finished) return false;
      if (filter && order.status !== filter) return false;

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

  function renderOrder(order) {
    const orderItems = items.filter(
      item => item.order_id === order.id
    );

    let phone = String(order.customer_phone || "")
      .replace(/\D/g, "");

    if (phone.startsWith("0")) {
      phone = "964" + phone.slice(1);
    }

    const itemHTML = orderItems.map(item => `
      <div class="itemRow">
        <span>
          ${esc(item.product_name)} × ${esc(item.quantity)}
        </span>
        <b>${money(item.line_total)}</b>
      </div>
    `).join("");

    const options = STATUSES.map(status => `
      <option value="${status}"
        ${order.status === status ? "selected" : ""}>
        ${LABELS[status]}
      </option>
    `).join("");

    const whatsapp = phone
      ? `<a class="wa"
          target="_blank"
          rel="noopener"
          href="https://wa.me/${encodeURIComponent(phone)}">
          واتساب الزبون
        </a>`
      : "";

    const map = order.map_url
      ? `<p>
          <a href="${esc(order.map_url)}"
             target="_blank"
             rel="noopener">
            فتح موقع الزبون على الخريطة
          </a>
        </p>`
      : "";

    return `
      <article class="order" data-id="${esc(order.id)}">

        <div class="orderHead">
          <div>
            <div class="orderNo">
              طلب رقم: ${esc(order.order_number)}
            </div>
            <div class="meta">${date(order.created_at)}</div>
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

        </div>

        ${map}

        ${order.notes
          ? `<p><b>ملاحظات:</b> ${esc(order.notes)}</p>`
          : ""}

        <div class="items">
          <b>المنتجات</b>

          ${itemHTML || '<p class="meta">لا توجد تفاصيل منتجات.</p>'}

          <div class="total">
            المجموع: ${money(order.subtotal)}
          </div>
        </div>

        <div class="orderFoot">

          <select class="statusSelect" aria-label="تغيير حالة الطلب">
            ${options}
          </select>

          <button class="smallBtn saveStatus">
            حفظ الحالة
          </button>

          ${whatsapp}

          <button class="smallBtn printOrder">
            طباعة الطلب
          </button>

          <button class="smallBtn historyBtn">
            سجل الحالة
          </button>

        </div>

        <div class="history hidden"></div>

      </article>
    `;
  }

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
      const { error } = await db
        .from("orders")
        .update({
          status: nextStatus,
          updated_at: new Date().toISOString()
        })
        .eq("id", id);

      if (error) throw error;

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

      toast("تم تحديث حالة الطلب.");

      await loadOrders();

    } catch (error) {
      toast("تعذر تحديث الحالة: " + error.message);

    } finally {
      button.disabled = false;
    }
  }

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
        ${date(entry.created_at)} —
        ${esc(LABELS[entry.old_status] || entry.old_status || "بداية")}
        ←
        <b>${esc(LABELS[entry.new_status] || entry.new_status)}</b>
        ${entry.note ? " · " + esc(entry.note) : ""}
      </p>
    `).join("");
  }

  $("loginForm").addEventListener("submit", async event => {
    event.preventDefault();

    const button = $("loginBtn");

    button.disabled = true;
    $("loginMsg").textContent = "جارٍ التحقق من الحساب...";

    try {
      const { error } = await db.auth.signInWithPassword({
        email: $("email").value.trim(),
        password: $("password").value
      });

      if (error) throw error;

      if (await verifyAdmin()) {
        await loadOrders();
      }

    } catch (error) {
      $("loginMsg").textContent =
        "تعذر تسجيل الدخول: " + error.message;

    } finally {
      button.disabled = false;
    }
  });

  $("logoutBtn").addEventListener("click", async () => {
    await db.auth.signOut();
    showLogin("تم تسجيل الخروج.");
  });

  $("refreshBtn").addEventListener("click", loadOrders);

  $("search").addEventListener("input", renderOrders);

  $("statusFilter").addEventListener("change", renderOrders);

  document.querySelector(".tabs").addEventListener("click", event => {
    const button = event.target.closest("[data-tab]");

    if (!button) return;

    activeTab = button.dataset.tab;

    document.querySelectorAll(".tab").forEach(tab => {
      tab.classList.toggle("active", tab === button);
    });

    renderOrders();
  });

  $("ordersList").addEventListener("click", event => {
    const card = event.target.closest(".order");

    if (!card) return;

    if (event.target.closest(".saveStatus")) {
      updateStatus(card);
    }

    if (event.target.closest(".historyBtn")) {
      showHistory(card);
    }

    if (event.target.closest(".printOrder")) {
      const printWindow = window.open("", "_blank");

      if (!printWindow) {
        toast("اسمحي بالنوافذ المنبثقة للطباعة.");
        return;
      }

      printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
          <meta charset="UTF-8">
          <title>طباعة الطلب</title>
          <style>
            body { font-family: Tahoma; padding: 20px; }
            .order { border: 1px solid #aaa; padding: 15px; }
            .orderFoot, .history { display: none; }
            .orderGrid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
            .itemRow { display: flex; justify-content: space-between; padding: 5px; }
            .total { font-weight: bold; margin-top: 10px; }
          </style>
        </head>
        <body>
          ${card.innerHTML}
        </body>
        </html>
      `);

      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
    }
  });

  async function start() {
    const url = window.TAZIJ_SUPABASE_URL;
    const key = window.TAZIJ_SUPABASE_KEY;

    if (!url || !key || !window.supabase) {
      showLogin("تعذر تحميل إعدادات الاتصال بـ Supabase.");
      return;
    }

    db = window.supabase.createClient(url, key);

    try {
      if (await verifyAdmin()) {
        await loadOrders();
      }
    } catch (error) {
      showLogin("تعذر التحقق من الجلسة: " + error.message);
    }
  }

  start();

})();
