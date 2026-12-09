(function () {
  "use strict";

  /* =====================================================
     1) إعدادات الموقع
  ===================================================== */

  var SUPABASE_URL = window.TAZIJ_SUPABASE_URL;
  var SUPABASE_KEY = window.TAZIJ_SUPABASE_KEY;

  var DELIVERY_FEE = 0;
  var MIN_ORDER = 0;
  var OFFERS = [];
  var REV = [];

  var BRANCH = {
    name: "اليرموك",
    phone: "078 3099 0044",
    whatsapp: "9647830990044",
    map: "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent("الطازج للحوم والتجهيزات الغذائية اليرموك بغداد")
  };

  var EM = {
    "دجاج": "🍗",
    "الكبة": "🥟",
    "لحم غنم": "🐑",
    "لحم عجل": "🐄",
    "المشاوي": "🍢"
  };

  var $ = function (id) {
    return document.getElementById(id);
  };

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[ch];
    });
  }

  function fmt(value) {
    return Number(value || 0).toLocaleString("en-US");
  }

  function normalizeSearch(value) {
    return String(value || "")
      .replace(/[\u064B-\u0652\u0640]/g, "")
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .toLowerCase()
      .trim();
  }

  /* =====================================================
     2) الحالة العامة والتخزين المحلي
  ===================================================== */

  var client = null;
  var currentUser = null;
  var currentSession = null;
  var authSubscription = null;

  var categories = [];
  var products = [];
  var productById = {};
  var productsByCategory = {};

  var deliveryAreas = [];
  var otherAreaFee = 3000;
  var deliveryAreasLoaded = false;

  var cart = {};
  var currentCategory = "";
  var toastTimer = null;
  var isSubmittingOrder = false;
  var isAuthBusy = false;
  var isProfileSaving = false;
  var isRedeemingReward = false;

  var PK = "tz_profile";
  var HK = "tz_hist";
  var CART_KEY = "tz_cart";

  var profile = loadLocal(PK, {});
  var history = loadLocal(HK, []);

  if (!profile || typeof profile !== "object") profile = {};
  if (!Array.isArray(history)) history = [];

  function loadLocal(key, fallback) {
    try {
      var value = JSON.parse(localStorage.getItem(key));
      return value == null ? fallback : value;
    } catch (error) {
      return fallback;
    }
  }

  function storeLocal(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      // تجاهل أخطاء التخزين المحلي.
    }
  }

  /* ---------- كاش البيانات (دقيقتان) ---------- */
  // يخزّن في الذاكرة + localStorage، فإذا كان localStorage ممنوع (متصفحات داخلية/وضع خاص)
  // يبقى الكاش شغال داخل الصفحة الحالية على الأقل.
  var DATA_TTL = 2 * 60 * 1000;
  var memCache = {};

  function cacheGet(key) {
    var entry = memCache[key] || loadLocal("tz_c_" + key, null);

    if (entry && Number(entry.expiresAt) > Date.now() && entry.data !== undefined) {
      memCache[key] = entry;
      return entry.data;
    }

    return undefined;
  }

  function cacheSet(key, data, ttl) {
    var entry = {
      savedAt: Date.now(),
      expiresAt: Date.now() + (ttl || DATA_TTL),
      data: data
    };

    memCache[key] = entry;
    storeLocal("tz_c_" + key, entry);
  }

  // مفاتيح بيانات الزبون تبدأ بـ u_ (نقاط، كوبونات، مكافآت).
  function cacheClearUser() {
    Object.keys(memCache).forEach(function (key) {
      if (key.indexOf("u_") === 0) delete memCache[key];
    });

    try {
      for (var i = localStorage.length - 1; i >= 0; i--) {
        var name = localStorage.key(i);
        if (name && name.indexOf("tz_c_u_") === 0) localStorage.removeItem(name);
      }
    } catch (error) {
      // تجاهل أخطاء التخزين المحلي.
    }
  }

  function toast(message) {
    var element = $("toast");
    if (!element) return;

    element.textContent = message;
    element.classList.add("on");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(function () {
      element.classList.remove("on");
    }, 2500);
  }

  function showMenuMessage(message) {
    var list = $("list");
    if (list) {
      list.innerHTML = '<p class="empty">' + esc(message) + "</p>";
    }
  }

  function getProductImage(product) {
    return product.image_url || "";
  }

  function getUserMetadata(key) {
    if (!currentUser || !currentUser.user_metadata) return "";
    return currentUser.user_metadata[key] || "";
  }

  /* =====================================================
     3) تهيئة Supabase
  ===================================================== */

  function initializeSupabase() {
    if (
      !window.supabase ||
      typeof window.supabase.createClient !== "function"
    ) {
      throw new Error("مكتبة Supabase لم يتم تحميلها.");
    }

    if (!SUPABASE_URL || !SUPABASE_KEY) {
      throw new Error("إعدادات Supabase غير موجودة.");
    }

    client = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_KEY,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      }
    );
  }

  /* =====================================================
     4) واجهة الحساب والتسجيل والدخول والمكافآت
  ===================================================== */

  function injectAccountAuthUI() {
    var modal = $("ov2");
    if (!modal || $("tzAuthArea")) return;

    var container = document.createElement("section");
    container.id = "tzAuthArea";

    container.innerHTML =
      '<div class="tz-auth-card">' +

        '<div id="tzAuthLoggedOut">' +
          '<h3>حساب الزبون</h3>' +
          '<p class="tz-auth-muted">أنشئي حساباً لمتابعة طلباتك ورصيد نقاط الولاء.</p>' +

          '<div class="tz-auth-tabs">' +
            '<button type="button" id="tzShowLogin" class="active">تسجيل الدخول</button>' +
            '<button type="button" id="tzShowSignup">إنشاء حساب</button>' +
          '</div>' +

          '<form id="tzLoginForm">' +
            '<label for="tzLoginEmail">البريد الإلكتروني</label>' +
            '<input id="tzLoginEmail" type="email" autocomplete="email" required>' +

            '<label for="tzLoginPassword">كلمة المرور</label>' +
            '<input id="tzLoginPassword" type="password" autocomplete="current-password" required minlength="6">' +

            '<button class="tz-auth-submit" type="submit">دخول</button>' +
          '</form>' +

          '<form id="tzSignupForm" hidden>' +
            '<label for="tzSignupName">الاسم الكامل</label>' +
            '<input id="tzSignupName" type="text" autocomplete="name" required maxlength="100">' +

            '<label for="tzSignupPhone">رقم الهاتف</label>' +
            '<input id="tzSignupPhone" type="tel" autocomplete="tel" required maxlength="30">' +

            '<label for="tzSignupEmail">البريد الإلكتروني</label>' +
            '<input id="tzSignupEmail" type="email" autocomplete="email" required>' +

            '<label for="tzSignupPassword">كلمة المرور</label>' +
            '<input id="tzSignupPassword" type="password" autocomplete="new-password" required minlength="6">' +

            '<button class="tz-auth-submit" type="submit">إنشاء الحساب</button>' +
          '</form>' +

          '<p id="tzAuthMessage" role="status" aria-live="polite"></p>' +
        '</div>' +

        '<div id="tzAuthLoggedIn" hidden>' +
          '<div class="tz-account-heading">' +
            '<div>' +
              '<h3 id="tzAccountName">مرحباً</h3>' +
              '<p id="tzAccountEmail" class="tz-auth-muted"></p>' +
            '</div>' +
            '<button type="button" id="tzLogoutButton" class="tz-logout">تسجيل الخروج</button>' +
          '</div>' +

          '<div class="tz-member-box">' +
            '<span>رقم العضوية</span>' +
            '<b id="tzMemberNumber">—</b>' +
          '</div>' +

          '<div class="tz-points-box">' +
            '<span>رصيد نقاط الولاء</span>' +
            '<b id="tzPointsBalance">0</b>' +
            '<small>نقطة واحدة لكل 500 دينار من قيمة المنتجات، وتُضاف بعد تسليم الطلب.</small>' +
          '</div>' +

          '<section class="tz-rewards-section">' +
            '<h4>🎁 المكافآت المتاحة</h4>' +
            '<div id="tzRewardsList">' +
              '<p class="tz-rewards-muted">جارٍ تحميل المكافآت...</p>' +
            '</div>' +
          '</section>' +

          '<section class="tz-rewards-section">' +
            '<h4>🎟️ كوبوناتي</h4>' +
            '<div id="tzRedemptionsList">' +
              '<p class="tz-rewards-muted">جارٍ تحميل الكوبونات...</p>' +
            '</div>' +
          '</section>' +

          '<p id="tzAccountMessage" role="status" aria-live="polite"></p>' +
        '</div>' +

      '</div>';

    var style = document.createElement("style");
    style.id = "tzAuthStyles";

    style.textContent =
      '#tzAuthArea{margin:0 0 18px}' +
      '.tz-auth-card{background:#fff;border:1px solid #eadbd4;border-radius:16px;padding:16px;color:#32140f}' +
      '.tz-auth-card h3{margin:0 0 8px;font-size:19px}' +
      '.tz-auth-muted{color:#786b66;font-size:13px;margin:5px 0 13px}' +
      '.tz-auth-card label{display:block;font-size:13px;font-weight:700;margin:11px 0 5px}' +
      '.tz-auth-card input{box-sizing:border-box;width:100%;min-height:43px;border:1px solid #ddcec7;border-radius:9px;padding:9px 11px;font:inherit;background:#fff;color:#32140f}' +
      '.tz-auth-tabs{display:flex;gap:8px;margin:13px 0}' +
      '.tz-auth-tabs button{flex:1;border:1px solid #e2d2ca;background:#fff8f4;color:#4b1111;padding:10px;border-radius:9px;font:inherit;cursor:pointer}' +
      '.tz-auth-tabs button.active{background:#4b1111;color:#fff;border-color:#4b1111}' +
      '.tz-auth-submit{width:100%;margin-top:15px;border:0;border-radius:9px;padding:12px;background:#4b1111;color:#fff;font:inherit;font-weight:700;cursor:pointer}' +
      '.tz-auth-submit:disabled{opacity:.6;cursor:wait}' +
      '#tzAuthMessage,#tzAccountMessage{font-size:13px;color:#8b2d1d;margin:10px 0 0;line-height:1.7}' +
      '.tz-account-heading{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}' +
      '.tz-logout{border:1px solid #a64a3c;background:#fff;color:#8a2b20;border-radius:8px;padding:8px 12px;cursor:pointer;font:inherit}' +
      '.tz-member-box,.tz-points-box{display:flex;flex-direction:column;gap:5px;border-radius:11px;padding:13px;margin-top:10px;background:#fff8f1}' +
      '.tz-member-box b,.tz-points-box b{font-size:21px;color:#4b1111}' +
      '.tz-points-box small{color:#766b67;line-height:1.7}' +
      '.tz-rewards-section{margin-top:17px;padding-top:14px;border-top:1px solid #eadbd4}' +
      '.tz-rewards-section h4{margin:0 0 10px;font-size:16px;color:#4b1111}' +
      '.tz-rewards-muted{font-size:13px;color:#786b66;margin:8px 0;line-height:1.7}' +
      '.tz-reward-card,.tz-coupon-card{border:1px solid #eadbd4;border-radius:11px;padding:12px;margin:9px 0;background:#fffdfb}' +
      '.tz-reward-card h5,.tz-coupon-card h5{margin:0 0 7px;font-size:15px;color:#4b1111}' +
      '.tz-reward-card p,.tz-coupon-card p{margin:5px 0;font-size:13px;line-height:1.7;color:#665650}' +
      '.tz-reward-action{width:100%;margin-top:9px;border:0;border-radius:8px;padding:10px;background:#4b1111;color:#fff;font:inherit;font-weight:700;cursor:pointer}' +
      '.tz-reward-action:disabled{opacity:.55;cursor:wait}' +
      '.tz-coupon-code{display:block;padding:9px;margin:8px 0;background:#fff4e9;border:1px dashed #c58b63;border-radius:8px;text-align:center;font-weight:800;letter-spacing:1px;color:#4b1111;direction:ltr;overflow-wrap:anywhere}' +
      '.tz-coupon-status{display:inline-block;padding:4px 8px;border-radius:6px;background:#f4eee8;color:#6c4b3e;font-size:12px}' +
      '#tzAuthArea [hidden]{display:none!important}';

    document.head.appendChild(style);

    var accountForm = $("af");

    if (accountForm && accountForm.parentNode) {
      accountForm.parentNode.insertBefore(container, accountForm);
    } else {
      modal.insertBefore(container, modal.firstChild);
    }

    $("tzShowLogin").addEventListener("click", function () {
      setAuthMode("login");
    });

    $("tzShowSignup").addEventListener("click", function () {
      setAuthMode("signup");
    });

    $("tzLoginForm").addEventListener("submit", handleLogin);
    $("tzSignupForm").addEventListener("submit", handleSignup);
    $("tzLogoutButton").addEventListener("click", handleLogout);

    container.addEventListener("click", function (event) {
      var target = event.target;

      if (!target || typeof target.closest !== "function") return;

      var redeemButton = target.closest("[data-redeem-reward]");

      if (redeemButton) {
        redeemLoyaltyReward(
          redeemButton.dataset.redeemReward,
          redeemButton
        );
        return;
      }

      var copyButton = target.closest("[data-copy-coupon]");

      if (copyButton) {
        copyCoupon(copyButton.dataset.copyCoupon);
      }
    });

    setAuthMode("login");
  }

  function setAuthMode(mode) {
    if (!$("tzLoginForm")) return;

    var isLogin = mode === "login";

    $("tzLoginForm").hidden = !isLogin;
    $("tzSignupForm").hidden = isLogin;

    $("tzShowLogin").classList.toggle("active", isLogin);
    $("tzShowSignup").classList.toggle("active", !isLogin);

    $("tzAuthMessage").textContent = "";
  }

  function setAuthMessage(message, isError) {
    if (!$("tzAuthMessage")) return;

    $("tzAuthMessage").textContent = message || "";
    $("tzAuthMessage").style.color = isError ? "#a52c20" : "#287345";
  }

  function setAccountMessage(message, isError) {
    if (!$("tzAccountMessage")) return;

    $("tzAccountMessage").textContent = message || "";
    $("tzAccountMessage").style.color = isError ? "#a52c20" : "#287345";
  }

  function setAuthBusy(busy, formId) {
    isAuthBusy = busy;

    var form = $(formId);
    if (!form) return;

    var button = form.querySelector('[type="submit"]');
    if (button) {
      button.disabled = busy;

      if (busy) {
        button.textContent = "يرجى الانتظار...";
      } else {
        button.textContent =
          formId === "tzLoginForm" ? "دخول" : "إنشاء الحساب";
      }
    }
  }

  async function handleSignup(event) {
    event.preventDefault();

    if (!client || isAuthBusy) return;

    var name = $("tzSignupName").value.trim();
    var phone = $("tzSignupPhone").value.trim();
    var email = $("tzSignupEmail").value.trim().toLowerCase();
    var password = $("tzSignupPassword").value;

    if (!name || !phone || !email || password.length < 6) {
      setAuthMessage(
        "أكملي البيانات وتأكدي أن كلمة المرور 6 أحرف على الأقل.",
        true
      );
      return;
    }

    setAuthBusy(true, "tzSignupForm");
    setAuthMessage("جارٍ إنشاء الحساب...");

    try {
      var result = await client.auth.signUp({
        email: email,
        password: password,
        options: {
          data: {
            full_name: name,
            phone: phone
          }
        }
      });

      if (result.error) throw result.error;

      if (result.data && result.data.session) {
        currentSession = result.data.session;
        currentUser = result.data.user;

        await loadCustomerAccount();

        $("tzSignupForm").reset();
        renderAuthState();

        setAuthMessage("تم إنشاء حسابك بنجاح.");
        toast("أهلاً بك في الطازج");
      } else {
        setAuthMessage(
          "تم إنشاء الحساب، لكن لم يتم تسجيل الدخول تلقائياً. تحققي من إعداد Confirm email في Supabase.",
          true
        );
      }
    } catch (error) {
      console.error("Signup error:", error);
      setAuthMessage(getAuthError(error), true);
    } finally {
      setAuthBusy(false, "tzSignupForm");
    }
  }

  async function handleLogin(event) {
    event.preventDefault();

    if (!client || isAuthBusy) return;

    var email = $("tzLoginEmail").value.trim().toLowerCase();
    var password = $("tzLoginPassword").value;

    if (!email || !password) {
      setAuthMessage("أدخلي البريد الإلكتروني وكلمة المرور.", true);
      return;
    }

    setAuthBusy(true, "tzLoginForm");
    setAuthMessage("جارٍ تسجيل الدخول...");

    try {
      var result = await client.auth.signInWithPassword({
        email: email,
        password: password
      });

      if (result.error) throw result.error;

      currentSession = result.data.session;
      currentUser = result.data.user;

      await loadCustomerAccount();

      $("tzLoginForm").reset();
      renderAuthState();

      setAuthMessage("تم تسجيل الدخول بنجاح.");
      toast("تم تسجيل الدخول");
    } catch (error) {
      console.error("Login error:", error);
      setAuthMessage(getAuthError(error), true);
    } finally {
      setAuthBusy(false, "tzLoginForm");
    }
  }

  async function handleLogout() {
    if (!client || isAuthBusy) return;

    try {
      var result = await client.auth.signOut();

      if (result.error) throw result.error;

      currentUser = null;
      currentSession = null;
      cacheClearUser();

      renderAuthState();
      drawHistory();

      toast("تم تسجيل الخروج");
    } catch (error) {
      console.error("Logout error:", error);
      setAccountMessage(getAuthError(error), true);
    }
  }

  function getAuthError(error) {
    var message = error && error.message
      ? error.message
      : "حدث خطأ. حاولي مرة أخرى.";

    if (/invalid login credentials/i.test(message)) {
      return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
    }

    if (/user already registered/i.test(message)) {
      return "هذا البريد مسجل مسبقاً. سجّلي الدخول بدلاً من إنشاء حساب جديد.";
    }

    if (/password should be at least/i.test(message)) {
      return "كلمة المرور يجب ألا تقل عن 6 أحرف.";
    }

    if (/email not confirmed/i.test(message)) {
      return "البريد الإلكتروني يحتاج إلى تأكيد. راجعي إعداد Confirm email في Supabase.";
    }

    if (/email rate limit exceeded/i.test(message)) {
      return "تم تجاوز عدد محاولات البريد المسموح بها مؤقتاً. حاولي لاحقاً.";
    }

    return message;
  }

  async function initializeAuth() {
    var result = await client.auth.getSession();

    if (result.error) throw result.error;

    currentSession = result.data.session;
    currentUser = currentSession ? currentSession.user : null;

    renderAuthState();

    var subscriptionResult = client.auth.onAuthStateChange(
      function (event, session) {
        currentSession = session;
        currentUser = session ? session.user : null;

        renderAuthState();

        if (currentUser) {
          Promise.resolve().then(function () {
            loadCustomerAccount().catch(function (error) {
              console.error("Account refresh error:", error);
            });
          });
        } else {
          cacheClearUser();
          drawHistory();
        }
      }
    );

    authSubscription = subscriptionResult.data
      ? subscriptionResult.data.subscription
      : null;

    if (currentUser) {
      await loadCustomerAccount();
    }
  }

  function renderAuthState() {
    if (!$("tzAuthLoggedOut")) return;

    $("tzAuthLoggedOut").hidden = !!currentUser;
    $("tzAuthLoggedIn").hidden = !currentUser;

    if (!currentUser) {
      setAuthMode("login");
    }
  }

  /* =====================================================
     5) ملف الزبون ورقم العضوية والنقاط
  ===================================================== */

  async function loadCustomerAccount() {
    if (!client || !currentUser) return;

    renderAuthState();
    setAccountMessage("جارٍ تحميل بيانات حسابك...");

    var profileResult = await client
      .from("customer_profiles")
      .select("id, member_number, full_name, email, phone")
      .eq("id", currentUser.id)
      .maybeSingle();

    if (profileResult.error) throw profileResult.error;

    var customer = profileResult.data || {};

    if ($("tzAccountName")) {
      $("tzAccountName").textContent =
        customer.full_name ||
        getUserMetadata("full_name") ||
        "مرحباً بك";
    }

    if ($("tzAccountEmail")) {
      $("tzAccountEmail").textContent = currentUser.email || "";
    }

    if ($("tzMemberNumber")) {
      $("tzMemberNumber").textContent =
        customer.member_number || "قيد الإنشاء";
    }

    profile = {
      name: customer.full_name || getUserMetadata("full_name") || "",
      phone: customer.phone || getUserMetadata("phone") || "",
      addr: profile.addr || "",
      map: profile.map || "",
      branch: BRANCH.whatsapp
    };

    storeLocal(PK, profile);
    fillProfileForms();

    var results = await Promise.allSettled([
      loadLoyaltyBalance(),
      loadCustomerOrders(),
      loadLoyaltyRewards(),
      loadCustomerRedemptions()
    ]);

    var failed = results.some(function (item) {
      return item.status === "rejected";
    });

    if (failed) {
      console.error("One or more account sections failed to load:", results);

      setAccountMessage(
        "تم تحميل بيانات الحساب، لكن تعذر تحميل بعض معلومات الطلبات أو النقاط أو المكافآت.",
        true
      );
    } else {
      setAccountMessage("");
    }
  }

  async function loadLoyaltyBalance() {
    if (!currentUser) return;

    var balanceKey = "u_balance_" + currentUser.id;
    var balance = cacheGet(balanceKey);

    if (balance === undefined) {
      var result = await client
        .from("loyalty_transactions")
        .select("points_change")
        .eq("user_id", currentUser.id);

      if (result.error) throw result.error;

      balance = (result.data || []).reduce(function (sum, row) {
        return sum + Number(row.points_change || 0);
      }, 0);

      cacheSet(balanceKey, balance);
    }

    if ($("tzPointsBalance")) {
      $("tzPointsBalance").textContent = fmt(balance);
    }

    return balance;
  }

  /* =====================================================
     5.1) تحميل المكافآت المتاحة
  ===================================================== */

  async function loadLoyaltyRewards() {
    if (!currentUser) return;

    var rewards = cacheGet("rewards");

    if (rewards === undefined) {
      var result = await client
        .from("loyalty_reward_options")
        .select("id, name, points_cost, discount_amount, min_order_subtotal")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (result.error) throw result.error;

      rewards = result.data || [];
      cacheSet("rewards", rewards);
    }

    renderLoyaltyRewards(rewards);
  }

  function renderLoyaltyRewards(rewards) {
    var container = $("tzRewardsList");
    if (!container) return;

    if (!rewards.length) {
      container.innerHTML =
        '<p class="tz-rewards-muted">لا توجد مكافآت متاحة حالياً.</p>';
      return;
    }

    container.innerHTML = rewards.map(function (reward) {
      return '<div class="tz-reward-card">' +
        '<h5>' + esc(reward.name) + '</h5>' +
        '<p>النقاط المطلوبة: <b>' +
          fmt(reward.points_cost) + '</b></p>' +
        '<p>قيمة الخصم: <b>' +
          fmt(reward.discount_amount) + ' د.ع</b></p>' +
        (Number(reward.min_order_subtotal || 0) > 0
          ? '<p>الحد الأدنى للطلب: ' +
            fmt(reward.min_order_subtotal) + ' د.ع</p>'
          : '') +
        '<button type="button" class="tz-reward-action" data-redeem-reward="' +
          esc(reward.id) + '">استبدال النقاط</button>' +
      '</div>';
    }).join("");
  }

  /* =====================================================
     5.2) تحميل كوبونات الزبون
  ===================================================== */

  async function loadCustomerRedemptions() {
    if (!currentUser) return;

    var couponsKey = "u_coupons_" + currentUser.id;
    var coupons = cacheGet(couponsKey);

    if (coupons === undefined) {
      var result = await client
        .from("loyalty_redemptions")
        .select(
          "id, reward_id, coupon_code, points_spent, discount_amount, min_order_subtotal, status, created_at, used_at"
        )
        .eq("user_id", currentUser.id)
        .order("created_at", { ascending: false })
        .limit(50);

      if (result.error) throw result.error;

      coupons = result.data || [];
      cacheSet(couponsKey, coupons);
    }

    renderCustomerRedemptions(coupons);
  }

  function redemptionStatusLabel(status) {
    var labels = {
      available: "متاح للاستخدام",
      used: "تم استخدامه",
      cancelled: "ملغي",
      refunded: "مسترجع"
    };

    return labels[status] || "غير محدد";
  }

  function renderCustomerRedemptions(redemptions) {
    var container = $("tzRedemptionsList");
    if (!container) return;

    if (!redemptions.length) {
      container.innerHTML =
        '<p class="tz-rewards-muted">لا توجد كوبونات في حسابك حالياً.</p>';
      return;
    }

    container.innerHTML = redemptions.map(function (item) {
      return '<div class="tz-coupon-card">' +
        '<h5>كوبون خصم</h5>' +
        '<span class="tz-coupon-code">' +
          esc(item.coupon_code) +
        '</span>' +
        '<p>قيمة الخصم: <b>' +
          fmt(item.discount_amount) + ' د.ع</b></p>' +
        '<p>النقاط المستبدلة: ' +
          fmt(item.points_spent) + '</p>' +
        (Number(item.min_order_subtotal || 0) > 0
          ? '<p>الحد الأدنى للطلب: ' +
            fmt(item.min_order_subtotal) + ' د.ع</p>'
          : '') +
        '<span class="tz-coupon-status">' +
          esc(redemptionStatusLabel(item.status)) +
        '</span>' +
        (item.status === "available"
          ? '<button type="button" class="tz-reward-action" data-copy-coupon="' +
            esc(item.coupon_code) + '">نسخ الكوبون</button>'
          : '') +
      '</div>';
    }).join("");
  }

  /* =====================================================
     5.3) استبدال النقاط
  ===================================================== */

  function createLoyaltyRequestKey() {
    if (
      window.crypto &&
      typeof window.crypto.randomUUID === "function"
    ) {
      return window.crypto.randomUUID();
    }

    if (
      window.crypto &&
      typeof window.crypto.getRandomValues === "function"
    ) {
      var bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);

      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;

      var hex = Array.prototype.map.call(bytes, function (byte) {
        return byte.toString(16).padStart(2, "0");
      }).join("");

      return (
        hex.slice(0, 8) + "-" +
        hex.slice(8, 12) + "-" +
        hex.slice(12, 16) + "-" +
        hex.slice(16, 20) + "-" +
        hex.slice(20)
      );
    }

    throw new Error("المتصفح لا يدعم إنشاء مفتاح آمن لعملية الاستبدال.");
  }

  async function redeemLoyaltyReward(rewardId, button) {
    if (!client || !currentUser || isRedeemingReward) return;

    if (!currentSession) {
      toast("سجّلي الدخول أولاً.");
      return;
    }

    var confirmed = window.confirm(
      "هل تريدين استبدال نقاطك بهذه المكافأة؟ لا يمكن التراجع عن الاستبدال تلقائياً."
    );

    if (!confirmed) return;

    isRedeemingReward = true;

    if (button) {
      button.disabled = true;
      button.textContent = "جارٍ الاستبدال...";
    }

    setAccountMessage("جارٍ استبدال النقاط...");

    try {
      var requestKey = createLoyaltyRequestKey();

      var result = await client.rpc("tazij_redeem_loyalty_reward", {
        p_reward_id: rewardId,
        p_request_key: requestKey
      });

      if (result.error) throw result.error;

      var response = result.data;

      if (!response || response.success !== true) {
        throw new Error(
          response && response.error
            ? response.error
            : "لم تتم عملية استبدال النقاط."
        );
      }

      cacheClearUser();

      await Promise.all([
        loadLoyaltyBalance(),
        loadCustomerRedemptions(),
        loadLoyaltyRewards()
      ]);

      setAccountMessage(
        "تم الاستبدال بنجاح. كود الكوبون: " +
        response.coupon_code
      );

      toast("تم إنشاء كوبون المكافأة بنجاح");
    } catch (error) {
      console.error("Loyalty redemption error:", error);

      setAccountMessage(
        error.message || "تعذر استبدال النقاط. حاولي مرة أخرى.",
        true
      );
    } finally {
      isRedeemingReward = false;

      if (button) {
        button.disabled = false;
        button.textContent = "استبدال النقاط";
      }
    }
  }

  /* =====================================================
     5.4) نسخ الكوبون
  ===================================================== */

  function copyCoupon(couponCode) {
    if (!couponCode) return;

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(couponCode)
        .then(function () {
          toast("تم نسخ الكوبون");
        })
        .catch(function () {
          toast("تعذر النسخ. انسخي الكود يدوياً.");
        });
    } else {
      toast("انسخي الكود يدوياً.");
    }
  }

  /* =====================================================
     5.5) طلبات الزبون
  ===================================================== */

  async function loadCustomerOrders() {
    if (!currentUser) return;

    var result = await client
      .from("orders")
      .select(
        "id, order_number, branch_name, subtotal, delivery_fee, total, status, created_at, order_items(product_name, unit_price, quantity, line_total)"
      )
      .eq("user_id", currentUser.id)
      .order("created_at", { ascending: false })
      .limit(30);

    if (result.error) throw result.error;

    renderCustomerOrders(result.data || []);
  }

  function statusLabel(status) {
    var labels = {
      new: "طلب جديد",
      accepted: "تم قبول الطلب",
      preparing: "قيد التحضير",
      ready: "جاهز",
      out_for_delivery: "خرج للتوصيل",
      delivered: "تم التسليم",
      rejected: "مرفوض",
      cancelled: "ملغي"
    };

    return labels[status] || status || "غير محدد";
  }

  function renderCustomerOrders(orders) {
    var container = $("hl");
    if (!container) return;

    if (!orders.length) {
      container.innerHTML =
        '<p class="empty">لا توجد طلبات مرتبطة بحسابك حتى الآن.</p>';
      return;
    }

    container.innerHTML = orders.map(function (order) {
      var items = order.order_items || [];

      var itemText = items.map(function (item) {
        return esc(item.product_name) +
          " × " + Number(item.quantity || 0);
      }).join("، ");

      return '<div class="it">' +
        '<div class="in">' +
          '<b>' +
            esc(new Date(order.created_at).toLocaleDateString("ar-IQ")) +
            " - " + esc(order.branch_name || BRANCH.name) +
          '</b>' +
          '<span>رقم الطلب: ' + esc(order.order_number) + '</span>' +
          '<span>الحالة: ' + esc(statusLabel(order.status)) + '</span>' +
          '<span>' + (itemText || "تفاصيل الطلب غير متاحة") + '</span>' +
          '<span>المجموع: ' + fmt(order.subtotal) + ' د.ع</span>' +
          '<span>رسوم التوصيل: ' + fmt(order.delivery_fee) + ' د.ع</span>' +
          '<span>الإجمالي: ' + fmt(order.total) + ' د.ع</span>' +
        '</div>' +
      '</div>';
    }).join("");
  }

  /* =====================================================
     6) القائمة والأقسام والمنتجات
  ===================================================== */

  function thumbnail(product, category) {
    var image = getProductImage(product);

    if (image) {
      return '<img class="th" src="' + esc(image) +
        '" alt="" loading="lazy" decoding="async" data-c="' + esc(category.name) + '">';
    }

    return '<i class="th">' +
      esc(category.emoji || EM[category.name] || "🍽️") +
      "</i>";
  }

  function renderProductRow(product, category, index, showCategory) {
    var startingPrice = product.sizes && product.sizes.length
      ? "يبدأ من " + fmt(Math.min.apply(null, product.sizes.map(function (size) {
          return size.price;
        })))
      : fmt(product.price);

    return '<div class="row" style="animation-delay:' +
      (Math.min(index, 20) * 18) + 'ms">' +
      '<span class="nmw">' +
      thumbnail(product, category) +
      '<span>' + esc(product.name) +
      (showCategory
        ? ' <small class="ct">' + esc(category.name) + "</small>"
        : "") +
      "</span></span>" +
      '<span class="pr"><b>' + startingPrice +
      ' <small>د.ع</small></b>' +
      '<button class="add" type="button" data-id="' + esc(product.id) +
      '" aria-label="أضف ' + esc(product.name) + ' إلى السلة">+</button>' +
      "</span></div>";
  }

  function renderCategoryTabs() {
    var tabs = $("tabs");
    if (!tabs) return;

    tabs.innerHTML = "";

    categories.forEach(function (category) {
      var button = document.createElement("button");

      button.type = "button";
      button.textContent = category.name;

      button.addEventListener("click", function () {
        showCategory(category.id);
      });

      tabs.appendChild(button);
    });
  }

  function showCategory(categoryId) {
    var category = categories.find(function (item) {
      return item.id === categoryId;
    });

    if (!category) return;

    currentCategory = categoryId;

    if ($("q")) $("q").value = "";

    if ($("tabs")) {
      Array.prototype.forEach.call($("tabs").children, function (button, index) {
        button.classList.toggle(
          "on",
          categories[index] && categories[index].id === categoryId
        );
      });
    }

    var list = productsByCategory[categoryId] || [];

    if ($("list")) {
      $("list").innerHTML = list.length
        ? list.map(function (product, index) {
            return renderProductRow(product, category, index, false);
          }).join("")
        : '<p class="empty">لا توجد منتجات متاحة في هذا القسم حالياً.</p>';
    }
  }

  function searchProducts(value) {
    var query = normalizeSearch(value);

    if (!query) {
      if (currentCategory) showCategory(currentCategory);
      return;
    }

    if ($("tabs")) {
      Array.prototype.forEach.call($("tabs").children, function (button) {
        button.classList.remove("on");
      });
    }

    var results = [];

    products.forEach(function (product) {
      var category = categories.find(function (item) {
        return item.id === product.category_id;
      });

      if (!category) return;

      if (
        normalizeSearch(product.name).indexOf(query) !== -1 ||
        normalizeSearch(category.name).indexOf(query) !== -1
      ) {
        results.push(
          renderProductRow(product, category, results.length, true)
        );
      }
    });

    if ($("list")) {
      $("list").innerHTML = results.length
        ? results.join("")
        : '<p class="empty">لا توجد أصناف مطابقة.</p>';
    }
  }

  // كاش لقائمة الطعام لمدة دقيقتين لتقليل قراءات Supabase.
  try { localStorage.removeItem("tz_menu_cache_v1"); } catch (error) {}

  async function loadMenuFromSupabase() {
    var cachedMenu = cacheGet("menu");
    var rawCategories = null;
    var rawProducts = null;
    var rawSizes = null;

    if (
      cachedMenu &&
      Array.isArray(cachedMenu.categories) &&
      Array.isArray(cachedMenu.products) &&
      Array.isArray(cachedMenu.sizes)
    ) {
      rawCategories = cachedMenu.categories;
      rawProducts = cachedMenu.products;
      rawSizes = cachedMenu.sizes;
    } else {
      var categoryResult = await client
        .from("product_categories")
        .select("id, name, emoji, sort_order, is_active")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (categoryResult.error) throw categoryResult.error;

      var productResult = await client
        .from("products")
        .select("id, category_id, name, size, description, price, image_url, is_available, sort_order")
        .eq("is_available", true)
        .order("sort_order", { ascending: true });

      if (productResult.error) throw productResult.error;

      var sizeResult = await client
        .from("product_sizes")
        .select("id, product_id, name, price, is_available, sort_order")
        .eq("is_available", true)
        .order("sort_order", { ascending: true });

      if (sizeResult.error) throw sizeResult.error;

      rawCategories = categoryResult.data || [];
      rawProducts = productResult.data || [];
      rawSizes = sizeResult.data || [];

      cacheSet("menu", {
        categories: rawCategories,
        products: rawProducts,
        sizes: rawSizes
      });
    }

    categories = rawCategories;
    products = rawProducts;

    var sizesByProduct = {};

    (rawSizes || []).forEach(function (size) {
      size.price = Number(size.price);

      if (!sizesByProduct[size.product_id]) {
        sizesByProduct[size.product_id] = [];
      }

      sizesByProduct[size.product_id].push(size);
    });

    productsByCategory = {};
    productById = {};

    categories.forEach(function (category) {
      productsByCategory[category.id] = [];

      if (!category.emoji) {
        category.emoji = EM[category.name] || "🍽️";
      }
    });

    products.forEach(function (product) {
      product.price = Number(product.price);
      product.sizes = sizesByProduct[product.id] || [];

      productById[product.id] = product;

      if (productsByCategory[product.category_id]) {
        productsByCategory[product.category_id].push(product);
      }
    });

    categories.sort(function (a, b) {
      return Number(a.sort_order || 0) - Number(b.sort_order || 0);
    });

    Object.keys(productsByCategory).forEach(function (categoryId) {
      productsByCategory[categoryId].sort(function (a, b) {
        return Number(a.sort_order || 0) - Number(b.sort_order || 0);
      });
    });

    if (!categories.length) {
      throw new Error("لم يتم العثور على أقسام نشطة.");
    }

    renderCategoryTabs();
    restoreCart();
    showCategory(categories[0].id);
    updateFacts();
    drawCart();
  }

  /* =====================================================
     7) مناطق التوصيل
  ===================================================== */

  async function loadDeliveryAreas() {
    var cachedAreas = cacheGet("areas");
    var areaRows;
    var otherFeeRow;

    if (cachedAreas) {
      areaRows = cachedAreas.areas;
      otherFeeRow = cachedAreas.settings;
    } else {
      var areaResult = await client
        .from("delivery_areas")
        .select("id, name, delivery_fee, is_active, sort_order")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (areaResult.error) throw areaResult.error;

      var settingsResult = await client
        .from("delivery_settings")
        .select("other_area_fee")
        .eq("id", "default")
        .maybeSingle();

      if (settingsResult.error) throw settingsResult.error;

      areaRows = areaResult.data || [];
      otherFeeRow = settingsResult.data || null;

      cacheSet("areas", { areas: areaRows, settings: otherFeeRow });
    }

    deliveryAreas = areaRows.map(function (area) {
      return {
        id: area.id,
        name: area.name,
        delivery_fee: Number(area.delivery_fee || 0),
        sort_order: Number(area.sort_order || 0)
      };
    });

    if (otherFeeRow) {
      otherAreaFee = Number(otherFeeRow.other_area_fee || 0);
    }

    deliveryAreasLoaded = true;

    renderDeliveryAreas();
    updateDeliveryAreaUI();
  }

  function renderDeliveryAreas() {
    var select = $("deliveryAreaSelect");
    if (!select) return;

    select.innerHTML = '<option value="">اختاري منطقة التوصيل</option>';

    deliveryAreas.forEach(function (area) {
      var option = document.createElement("option");

      option.value = area.id;
      option.textContent = area.name + " - " + fmt(area.delivery_fee) + " د.ع";

      select.appendChild(option);
    });

    var otherOption = document.createElement("option");
    otherOption.value = "__other__";
    otherOption.textContent = "منطقة أخرى - " + fmt(otherAreaFee) + " د.ع";

    select.appendChild(otherOption);
  }

  function isDeliverySelected() {
    return !!$("rc") && $("rc").value === "d";
  }

  function getSelectedDeliveryArea() {
    var select = $("deliveryAreaSelect");
    if (!select || !select.value) return null;

    if (select.value === "__other__") {
      return {
        id: null,
        name: $("otherAreaName") ? $("otherAreaName").value.trim() : "",
        delivery_fee: otherAreaFee,
        is_other: true
      };
    }

    return deliveryAreas.find(function (area) {
      return area.id === select.value;
    }) || null;
  }

  function getCurrentDeliveryFee() {
    if (!isDeliverySelected()) return 0;

    var area = getSelectedDeliveryArea();
    return area ? Number(area.delivery_fee || 0) : 0;
  }

  function showDeliveryAreaError(message) {
    var element = $("deliveryAreaError");
    if (!element) return;

    element.textContent = message || "";
    element.hidden = !message;
  }

  function updateDeliveryAreaUI() {
    var box = $("deliveryAreaBox");
    var select = $("deliveryAreaSelect");
    var otherWrap = $("otherAreaWrap");
    var feeElement = $("deliveryAreaFee");
    var hint = $("deliveryAreaHint");

    var isDelivery = isDeliverySelected();

    if (box) box.hidden = !isDelivery;

    if (!isDelivery) {
      if (otherWrap) otherWrap.hidden = true;
      showDeliveryAreaError("");

      if (feeElement) feeElement.textContent = "0 د.ع";

      drawCart();
      return;
    }

    var isOther = select && select.value === "__other__";

    if (otherWrap) otherWrap.hidden = !isOther;

    var area = getSelectedDeliveryArea();
    var fee = area ? Number(area.delivery_fee || 0) : 0;

    if (feeElement) {
      feeElement.textContent = area ? fmt(fee) + " د.ع" : "اختاري المنطقة";
    }

    if (hint) {
      if (!deliveryAreasLoaded) {
        hint.textContent = "جارٍ تحميل مناطق التوصيل...";
      } else if (isOther) {
        hint.textContent = "أدخلي اسم المنطقة. أجرة التوصيل: " +
          fmt(otherAreaFee) + " د.ع";
      } else if (area) {
        hint.textContent = "أجرة التوصيل إلى " + area.name + ": " +
          fmt(fee) + " د.ع";
      } else {
        hint.textContent = "اختاري المنطقة لمعرفة أجرة التوصيل.";
      }
    }

    showDeliveryAreaError("");
    drawCart();
  }

  /* =====================================================
     8) السلة والأحجام
  ===================================================== */

  function cartKey(productId, sizeId) {
    return productId + "::" + (sizeId || "base");
  }

  function restoreCart() {
    var saved = loadLocal(CART_KEY, {});
    var restored = {};

    Object.keys(saved || {}).forEach(function (oldKey) {
      var item = saved[oldKey];

      if (!item || !(Number(item.q) > 0)) return;

      var product = item.id ? productById[item.id] : null;

      if (!product && item.n) {
        product = products.find(function (candidate) {
          return candidate.name === item.n &&
            Number(candidate.price) === Number(item.p);
        });
      }

      if (!product) return;

      var selectedSize = null;

      if (item.size_id && product.sizes.length) {
        selectedSize = product.sizes.find(function (size) {
          return size.id === item.size_id;
        }) || null;
      }

      var key = cartKey(product.id, selectedSize ? selectedSize.id : null);

      restored[key] = {
        id: product.id,
        n: product.name,
        p: selectedSize ? Number(selectedSize.price) : Number(product.price),
        q: Math.min(99, Math.max(1, Number(item.q))),
        size_id: selectedSize ? selectedSize.id : null,
        size_name: selectedSize ? selectedSize.name : ""
      };
    });

    cart = restored;
    saveCart();
  }

  function saveCart() {
    storeLocal(CART_KEY, cart);
  }

  function addProduct(productId) {
    var product = productById[productId];

    if (!product) {
      toast("هذا المنتج غير متاح حالياً.");
      return;
    }

    if (product.sizes && product.sizes.length) {
      openSizePicker(product);
      return;
    }

    addProductToCart(product, null);
  }

  function addProductToCart(product, size) {
    var sizeId = size ? size.id : null;
    var key = cartKey(product.id, sizeId);

    if (!cart[key]) {
      cart[key] = {
        id: product.id,
        n: product.name,
        p: size ? Number(size.price) : Number(product.price),
        q: 0,
        size_id: sizeId,
        size_name: size ? size.name : ""
      };
    }

    if (cart[key].q < 99) cart[key].q++;

    drawCart();

    toast("تمت إضافة " + product.name + (size ? " - " + size.name : ""));
  }

  function openSizePicker(product) {
    var modal = $("tzSizePicker");

    if (!modal) {
      modal = document.createElement("div");
      modal.id = "tzSizePicker";

      modal.innerHTML =
        '<div class="tz-size-backdrop" data-size-close="1"></div>' +
        '<section class="tz-size-panel" role="dialog" aria-modal="true">' +
        '<button type="button" class="tz-size-close" data-size-close="1">×</button>' +
        '<h3 id="tzSizeTitle"></h3><p>اختاري الحجم المطلوب</p>' +
        '<div class="tz-size-options"></div></section>';

      var style = document.createElement("style");
      style.textContent =
        '#tzSizePicker{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:18px}' +
        '#tzSizePicker[hidden]{display:none!important}' +
        '.tz-size-backdrop{position:absolute;inset:0;background:rgba(0,0,0,.62)}' +
        '.tz-size-panel{position:relative;width:min(100%,390px);max-height:85vh;overflow:auto;background:#fff;color:#24130f;border-radius:18px;padding:24px 18px 18px;text-align:right}' +
        '.tz-size-close{position:absolute;top:10px;right:12px;border:0;border-radius:50%;width:34px;height:34px;font-size:24px;cursor:pointer}' +
        '.tz-size-options{display:grid;gap:9px}' +
        '.tz-size-option{display:flex;justify-content:space-between;align-items:center;width:100%;border:1px solid #e7d9d3;background:#fff8f4;color:#32140f;border-radius:12px;padding:13px;font:inherit;font-weight:700;cursor:pointer}';

      document.head.appendChild(style);
      document.body.appendChild(modal);

      modal.addEventListener("click", function (event) {
        if (event.target.closest("[data-size-close]")) {
          modal.hidden = true;
          return;
        }

        var option = event.target.closest("[data-size-id]");
        if (!option) return;

        var chosen = (modal._sizes || []).find(function (size) {
          return size.id === option.dataset.sizeId;
        });

        if (chosen && modal._product) {
          addProductToCart(modal._product, chosen);
        }

        modal.hidden = true;
      });
    }

    modal._product = product;
    modal._sizes = product.sizes || [];

    modal.querySelector("#tzSizeTitle").textContent = product.name;

    modal.querySelector(".tz-size-options").innerHTML =
      modal._sizes.map(function (size) {
        return '<button type="button" class="tz-size-option" data-size-id="' +
          esc(size.id) + '">' +
          "<span>" + esc(size.name) + "</span>" +
          "<small>" + fmt(size.price) + " د.ع</small></button>";
      }).join("");

    modal.hidden = false;
  }

  function suggestedProducts() {
    var suggestedIds = ["grills-42", "grills-43", "grills-44", "grills-26"];

    return suggestedIds.map(function (id) {
      return productById[id];
    }).filter(function (product) {
      if (!product) return false;

      return !Object.keys(cart).some(function (key) {
        return cart[key].id === product.id;
      });
    });
  }

  function drawCart() {
    if (!$("items")) return;

    var keys = Object.keys(cart);
    var subtotal = 0;
    var quantity = 0;

    $("items").innerHTML = keys.length
      ? keys.map(function (key) {
          var item = cart[key];
          var lineTotal = item.p * item.q;

          subtotal += lineTotal;
          quantity += item.q;

          return '<div class="it"><div class="in"><b>' +
            esc(item.n) +
            (item.size_name ? ' <small>— ' + esc(item.size_name) + "</small>" : "") +
            "</b><span>" + fmt(item.p) + " د.ع × " + item.q + "</span>" +
            "<span>الإجمالي: " + fmt(lineTotal) + " د.ع</span></div>" +
            '<div class="qc">' +
            '<button type="button" data-a="m" data-k="' + esc(key) + '">−</button>' +
            "<i>" + item.q + "</i>" +
            '<button type="button" data-a="p" data-k="' + esc(key) + '">+</button>' +
            '<button type="button" class="rm" data-a="x" data-k="' + esc(key) + '">×</button>' +
            "</div></div>";
        }).join("")
      : '<p class="empty">السلة فارغة. أضف أصنافاً من القائمة.</p>';

    var suggestions = suggestedProducts();

    if ($("sugBox")) $("sugBox").hidden = !suggestions.length;

    if ($("sug")) {
      $("sug").innerHTML = suggestions.map(function (product) {
        return "<div><span>" + esc(product.name) + "</span><b>" +
          fmt(product.price) + ' د.ع</b><button type="button" data-id="' +
          esc(product.id) + '">أضف للسلة</button></div>';
      }).join("");
    }

    var isDelivery = isDeliverySelected();
    var fee = isDelivery && subtotal > 0 ? getCurrentDeliveryFee() : 0;

    var belowMinimum =
      isDelivery && MIN_ORDER > 0 && subtotal > 0 && subtotal < MIN_ORDER;

    $("sum").innerHTML = subtotal
      ? '<div><span>المجموع</span><b>' + fmt(subtotal) + " د.ع</b></div>" +
        (isDelivery
          ? '<div><span>رسوم التوصيل</span><b>' + fmt(fee) + " د.ع</b></div>"
          : "") +
        (belowMinimum
          ? '<p class="warn">الحد الأدنى لطلب التوصيل ' +
            fmt(MIN_ORDER) + " د.ع، ينقصك " +
            fmt(MIN_ORDER - subtotal) + " د.ع.</p>"
          : "")
      : "";

    $("tot").textContent = fmt(subtotal + fee) + " د.ع";
    $("cnt").textContent = quantity;

    saveCart();
  }

  function openCart() {
    if ($("ov")) $("ov").hidden = false;
    document.body.classList.add("lock");
    if ($("cx")) $("cx").focus();
  }

  function closeCart() {
    if ($("ov")) $("ov").hidden = true;
    document.body.classList.remove("lock");
    if ($("cartBtn")) $("cartBtn").focus();
  }

  /* =====================================================
     9) بيانات الزبون المحلية والنموذج
  ===================================================== */

  function fillProfileForms() {
    var fields = [
      ["nm", "an", "name"],
      ["ph", "ap", "phone"],
      ["ad", "aa", "addr"],
      ["mp", "am", "map"]
    ];

    fields.forEach(function (field) {
      var value = profile[field[2]] || "";

      if (value && $(field[0])) $(field[0]).value = value;
      if ($(field[1])) $(field[1]).value = value;
    });

    if ($("br")) $("br").value = BRANCH.whatsapp;
    if ($("ab")) $("ab").value = BRANCH.whatsapp;
  }

  function drawHistory() {
    if (!$("hl")) return;

    $("hl").innerHTML = history.length
      ? history.map(function (entry, index) {
          var itemText = (entry.items || []).map(function (item) {
            return esc(item.n) +
              (item.size_name ? " (" + esc(item.size_name) + ")" : "") +
              " × " + Number(item.q || 0);
          }).join("، ");

          return '<div class="it"><div class="in"><b>' +
            esc(new Date(entry.t).toLocaleDateString("ar-IQ")) +
            " - " + esc(entry.br) + "</b>" +
            (entry.order_number
              ? "<span>رقم الطلب: " + esc(entry.order_number) + "</span>"
              : "") +
            "<span>" + itemText + "</span>" +
            "<span>الإجمالي: " + fmt(entry.total) + " د.ع</span></div>" +
            '<button class="btn" type="button" data-h="' + index +
            '">أعد الطلب</button></div>';
        }).join("")
      : '<p class="empty">ما عندك طلبات سابقة محفوظة على هذا الجهاز.</p>';
  }

  function openAccount() {
    fillProfileForms();
    drawHistory();
    renderAuthState();

    if ($("ov2")) $("ov2").hidden = false;

    document.body.classList.add("lock");
    if ($("ax")) $("ax").focus();

    if (currentUser) {
      loadCustomerAccount().catch(function (error) {
        console.error("Account load error:", error);
        setAccountMessage("تعذر تحميل بيانات الحساب. حاولي تحديث الصفحة.", true);
      });
    }
  }

  function closeAccount() {
    if ($("ov2")) $("ov2").hidden = true;
    document.body.classList.remove("lock");
    if ($("accBtn")) $("accBtn").focus();
  }

  /* =====================================================
     10) الفرع والعروض ومعلومات الصفحة
  ===================================================== */

  function updateFacts() {
    var facts = [
      "فرع واحد",
      categories.length + " أقسام",
      products.length + " صنفاً",
      "8 صباحاً – 11 مساءً"
    ];

    if ($("fct")) {
      $("fct").innerHTML = facts.map(function (item) {
        return "<span>" + esc(item) + "</span>";
      }).join("");
    }
  }

  function renderBranch() {
    if (!$("cards")) return;

    $("cards").innerHTML =
      '<div class="card fade"><h3>' + esc(BRANCH.name) + "</h3>" +
      '<a href="tel:' + BRANCH.phone.replace(/\s/g, "") + '">' +
      esc(BRANCH.phone) + "</a><div class=\"acts\">" +
      '<a class="ab" href="tel:' + BRANCH.phone.replace(/\s/g, "") + '">اتصال</a>' +
      '<a class="ab" href="https://wa.me/' + BRANCH.whatsapp +
      '" target="_blank" rel="noopener">واتساب</a>' +
      '<a class="ab" href="' + BRANCH.map +
      '" target="_blank" rel="noopener">الخريطة</a></div></div>';
  }

  function renderOffersAndReviews() {
    if (OFFERS.length && $("offers") && $("nof") && $("ofc")) {
      $("offers").hidden = false;
      $("nof").hidden = false;

      $("ofc").innerHTML = OFFERS.map(function (offer) {
        return '<div class="card fade"><h3>' + esc(offer.t) +
          "</h3><p>" + esc(offer.d || "") + "</p>" +
          (offer.p ? '<b class="pb">' + esc(offer.p) + "</b>" : "") +
          "</div>";
      }).join("");
    }

    if (REV.length && $("reviews") && $("rvc")) {
      $("reviews").hidden = false;

      $("rvc").innerHTML = REV.map(function (review) {
        return '<div class="card fade"><p>' + esc(review.t) +
          "</p><b>" + esc(review.n) + "</b></div>";
      }).join("");
    }
  }

  /* =====================================================
     11) الفيديو والحركات
  ===================================================== */

  function initializeVideo() {
    var video = document.querySelector(".bgv");
    var button = $("pz");

    if (!video || !button) return;

    function updateButton() {
      button.textContent = video.paused ? "▶" : "❚❚";
      button.setAttribute(
        "aria-label",
        video.paused ? "تشغيل الفيديو" : "إيقاف الفيديو"
      );
    }

    button.addEventListener("click", function () {
      if (video.paused) {
        var playPromise = video.play();

        if (playPromise && playPromise.catch) {
          playPromise.catch(function () {});
        }
      } else {
        video.pause();
      }

      updateButton();
    });

    if (
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      video.pause();
    }

    video.addEventListener("pause", updateButton);
    video.addEventListener("play", updateButton);

    updateButton();
  }

  function initializeFadeEffects() {
    if (!("IntersectionObserver" in window)) {
      document.querySelectorAll(".fade").forEach(function (element) {
        element.classList.add("show");
      });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("show");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });

    document.querySelectorAll(".fade").forEach(function (element) {
      observer.observe(element);
    });
  }

  /* =====================================================
     12) حفظ الطلب في Supabase
  ===================================================== */

  async function getFunctionErrorMessage(error) {
    var message = error && error.message
      ? error.message
      : "تعذر الاتصال بخدمة حفظ الطلب.";

    if (error && error.context && typeof error.context.json === "function") {
      try {
        var body = await error.context.json();
        return body && body.error ? body.error : message;
      } catch (parseError) {
        return message;
      }
    }

    return message;
  }

  function buildWhatsAppItems(payload, savedOrder) {
    if (Array.isArray(savedOrder.items) && savedOrder.items.length) {
      return savedOrder.items;
    }

    return payload.items.map(function (item) {
      var product = productById[item.product_id];

      if (!product) {
        throw new Error("تعذر العثور على أحد المنتجات في القائمة.");
      }

      var size = item.size_id && product.sizes
        ? product.sizes.find(function (entry) {
            return entry.id === item.size_id;
          })
        : null;

      var unitPrice = size ? Number(size.price) : Number(product.price);
      var quantity = Number(item.quantity);

      return {
        product_name: product.name + (size ? " - " + size.name : ""),
        unit_price: unitPrice,
        quantity: quantity,
        line_total: unitPrice * quantity
      };
    });
  }

  async function saveOrderToSupabase(payload) {
    var result = await client.functions.invoke("create-order", {
      body: payload
    });

    if (result.error) {
      throw new Error(await getFunctionErrorMessage(result.error));
    }

    var response = result.data;

    if (!response || response.success !== true) {
      throw new Error(
        response && response.error
          ? response.error
          : "لم يصل تأكيد حفظ الطلب من قاعدة البيانات."
      );
    }

    var savedOrder = response.order || response;

    if (!savedOrder.order_number) {
      throw new Error(
        "تم الاتصال بالخادم لكن رقم الطلب غير موجود في الاستجابة."
      );
    }

    savedOrder.items = buildWhatsAppItems(payload, savedOrder);

    cacheClearUser();

    return savedOrder;
  }

  function buildWhatsAppMessage(payload, savedOrder) {
    var fee = Number(savedOrder.delivery_fee || 0);
    var savedSubtotal = Number(savedOrder.subtotal || 0);
    var savedTotal = Number(savedOrder.total || 0);

    var lines = [
      "*طلب جديد - الطازج*",
      "رقم الطلب: " + savedOrder.order_number,
      "الفرع: " + BRANCH.name,
      "طريقة الاستلام: " +
        (payload.fulfillment_type === "delivery" ? "توصيل" : "استلام من الفرع"),
      "الاسم: " + payload.customer_name,
      "الهاتف: " + payload.customer_phone
    ];

    if (payload.fulfillment_type === "delivery") {
      if (savedOrder.delivery_area || payload.delivery_area) {
        lines.push(
          "منطقة التوصيل: " +
          (savedOrder.delivery_area || payload.delivery_area)
        );
      }

      lines.push("العنوان: " + payload.address);

      if (payload.map_url) {
        lines.push("الموقع: " + payload.map_url);
      }
    }

    lines.push("", "*الطلب:");

    savedOrder.items.forEach(function (item) {
      lines.push(
        "- " + item.product_name +
        " × " + item.quantity +
        " = " + fmt(item.line_total) + " د.ع"
      );
    });

    lines.push("", "المجموع: " + fmt(savedSubtotal) + " د.ع");

    if (payload.fulfillment_type === "delivery") {
      lines.push("رسوم التوصيل: " + fmt(fee) + " د.ع");
    }

    lines.push("الإجمالي: " + fmt(savedTotal) + " د.ع");

    if (payload.notes) {
      lines.push("ملاحظات: " + payload.notes);
    }

    return lines.join("\n");
  }

  function saveSuccessfulOrderLocally(payload, savedOrder) {
    history.unshift({
      t: Date.now(),
      br: BRANCH.name,
      order_number: savedOrder.order_number,
      items: savedOrder.items.map(function (item, index) {
        var originalItem = payload.items[index] || {};

        return {
          id: originalItem.product_id || null,
          size_id: originalItem.size_id || null,
          n: item.product_name,
          p: Number(item.unit_price),
          q: Number(item.quantity),
          size_name: ""
        };
      }),
      total: Number(savedOrder.total || 0)
    });

    history = history.slice(0, 10);
    storeLocal(HK, history);

    if ($("sv") && $("sv").checked) {
      profile = {
        name: payload.customer_name,
        phone: payload.customer_phone,
        addr: payload.address,
        map: payload.map_url,
        branch: BRANCH.whatsapp
      };

      storeLocal(PK, profile);
      fillProfileForms();
    }
  }

  /* =====================================================
     13) التحقق من مناطق التوصيل
  ===================================================== */

  function validateDeliveryArea() {
    if (!isDeliverySelected()) return true;

    if (!deliveryAreasLoaded) {
      showDeliveryAreaError(
        "تعذر تحميل مناطق التوصيل. أعيدي تحميل الصفحة."
      );
      return false;
    }

    var select = $("deliveryAreaSelect");

    if (!select || !select.value) {
      showDeliveryAreaError("اختاري منطقة التوصيل أولاً.");
      if (select) select.focus();
      return false;
    }

    if (select.value === "__other__") {
      var otherName = $("otherAreaName");

      if (!otherName || !otherName.value.trim()) {
        showDeliveryAreaError("اكتبي اسم منطقة التوصيل.");
        if (otherName) otherName.focus();
        return false;
      }
    } else if (!getSelectedDeliveryArea()) {
      showDeliveryAreaError("المنطقة المختارة غير متاحة.");
      select.focus();
      return false;
    }

    showDeliveryAreaError("");
    return true;
  }

  /* =====================================================
     14) إكمال الطلب
  ===================================================== */

  async function handleCheckoutSubmit(event) {
    event.preventDefault();

    if (isSubmittingOrder) return;

    var error = $("err");
    var form = $("f");
    var submitButton =
      event.submitter || (form && form.querySelector('[type="submit"]'));

    if (!error || !$("nm") || !$("ph")) return;

    error.textContent = "";

    var keys = Object.keys(cart);
    var isDelivery = isDeliverySelected();
    var subtotal = 0;

    keys.forEach(function (key) {
      subtotal += cart[key].p * cart[key].q;
    });

    if (!keys.length) {
      error.textContent = "السلة فارغة، أضف أصنافاً أولاً.";
      return;
    }

    if (!$("nm").value.trim()) {
      error.textContent = "اكتب اسمك.";
      $("nm").focus();
      return;
    }

    if ($("ph").value.replace(/\D/g, "").length < 10) {
      error.textContent = "اكتب رقم هاتف صحيح.";
      $("ph").focus();
      return;
    }

    if (isDelivery && (!$("ad") || !$("ad").value.trim())) {
      error.textContent = "اكتب عنوانك للتوصيل.";
      $("ad").focus();
      return;
    }

    if (isDelivery && !validateDeliveryArea()) return;

    if (isDelivery && MIN_ORDER > 0 && subtotal < MIN_ORDER) {
      error.textContent =
        "الحد الأدنى لطلب التوصيل " + fmt(MIN_ORDER) + " د.ع.";
      return;
    }

    if (!client) {
      error.textContent = "الاتصال بقاعدة البيانات غير متاح حالياً.";
      return;
    }

    var selectedArea = isDelivery ? getSelectedDeliveryArea() : null;

    var payload = {
      customer_name: $("nm").value.trim(),
      customer_phone: $("ph").value.trim(),
      branch_name: BRANCH.name,
      branch_whatsapp: BRANCH.whatsapp,
      fulfillment_type: isDelivery ? "delivery" : "pickup",
      address: isDelivery ? $("ad").value.trim() : "",
      map_url: isDelivery && $("mp") ? $("mp").value.trim() : "",
      notes: $("nt") ? $("nt").value.trim() : "",

      delivery_area_id:
        isDelivery && selectedArea && !selectedArea.is_other
          ? selectedArea.id
          : null,

      delivery_area:
        isDelivery && selectedArea ? selectedArea.name : null,

      items: keys.map(function (key) {
        var item = cart[key];

        return {
          product_id: item.id,
          size_id: item.size_id || null,
          quantity: item.q
        };
      })
    };

    isSubmittingOrder = true;

    if (submitButton) submitButton.disabled = true;

    error.textContent = "جارٍ حفظ الطلب...";

    var whatsappWindow = window.open("about:blank", "_blank");

    try {
      var savedOrder = await saveOrderToSupabase(payload);
      var message = buildWhatsAppMessage(payload, savedOrder);

      saveSuccessfulOrderLocally(payload, savedOrder);

      var whatsappUrl =
        "https://wa.me/" + BRANCH.whatsapp +
        "?text=" + encodeURIComponent(message);

      if (whatsappWindow && !whatsappWindow.closed) {
        whatsappWindow.location.href = whatsappUrl;
        error.textContent = "";
        toast("تم حفظ الطلب " + savedOrder.order_number + " وفتح واتساب");
      } else {
        error.innerHTML =
          "تم حفظ الطلب " + esc(savedOrder.order_number) +
          '. المتصفح منع فتح واتساب. <a href="' +
          esc(whatsappUrl) +
          '" target="_blank" rel="noopener">اضغطي هنا لإرسال الطلب</a>';

        toast("تم حفظ الطلب " + savedOrder.order_number);
      }

      cart = {};
      saveCart();
      drawCart();

      if (currentUser) {
        loadCustomerOrders().catch(function (loadError) {
          console.error("Refresh orders error:", loadError);
        });
      }
    } catch (saveError) {
      if (whatsappWindow && !whatsappWindow.closed) {
        whatsappWindow.close();
      }

      console.error("Order save error:", saveError);

      error.textContent =
        "لم يتم حفظ الطلب: " +
        (saveError.message || "خطأ غير معروف") +
        ". لم يتم فتح واتساب.";
    } finally {
      isSubmittingOrder = false;

      if (submitButton) submitButton.disabled = false;
    }
  }

  /* =====================================================
     15) حفظ بيانات الحساب
  ===================================================== */

  async function handleProfileSave(event) {
    event.preventDefault();

    if (isProfileSaving) return;

    var updatedProfile = {
      name: $("an") ? $("an").value.trim() : "",
      phone: $("ap") ? $("ap").value.trim() : "",
      addr: $("aa") ? $("aa").value.trim() : "",
      map: $("am") ? $("am").value.trim() : "",
      branch: BRANCH.whatsapp
    };

    if (currentUser && !updatedProfile.name) {
      toast("اكتبي الاسم الكامل أولاً.");
      $("an").focus();
      return;
    }

    isProfileSaving = true;

    try {
      if (currentUser) {
        var updateResult = await client
          .from("customer_profiles")
          .update({
            full_name: updatedProfile.name,
            phone: updatedProfile.phone,
            updated_at: new Date().toISOString()
          })
          .eq("id", currentUser.id);

        if (updateResult.error) throw updateResult.error;

        if ($("tzAccountName")) {
          $("tzAccountName").textContent =
            updatedProfile.name || "مرحباً بك";
        }
      }

      profile = updatedProfile;
      storeLocal(PK, profile);

      fillProfileForms();
      toast("تم حفظ بياناتك");
    } catch (error) {
      console.error("Profile update error:", error);
      toast("تعذر تحديث بيانات الحساب. حاولي مرة أخرى.");
    } finally {
      isProfileSaving = false;
    }
  }

  /* =====================================================
     16) ربط أحداث الصفحة
  ===================================================== */

  function bindEvents() {
    if ($("q")) {
      $("q").addEventListener("input", function () {
        searchProducts(this.value);
      });
    }

    if ($("list")) {
      $("list").addEventListener("error", function (event) {
        var target = event.target;

        if (target && target.tagName === "IMG") {
          var fallback = document.createElement("i");
          fallback.className = "th";
          fallback.textContent = EM[target.dataset.c] || "🍽️";
          target.replaceWith(fallback);
        }
      }, true);
    }

    document.addEventListener("click", function (event) {
      var button = event.target.closest("button");
      if (!button) return;

      if (button.dataset.id) {
        addProduct(button.dataset.id);
        return;
      }

      var key = button.dataset.k;
      var action = button.dataset.a;

      if (!key || !cart[key]) return;

      if (action === "p" && cart[key].q < 99) {
        cart[key].q++;
      }

      if (action === "m") {
        cart[key].q--;

        if (cart[key].q < 1) {
          delete cart[key];
        }
      }

      if (action === "x") {
        delete cart[key];
      }

      drawCart();
    });

    if ($("cartBtn")) {
      $("cartBtn").addEventListener("click", openCart);
    }

    if ($("cx")) {
      $("cx").addEventListener("click", closeCart);
    }

    if ($("cont")) {
      $("cont").addEventListener("click", closeCart);
    }

    if ($("ov")) {
      $("ov").addEventListener("click", function (event) {
        if (event.target === this) closeCart();
      });
    }

    if ($("accBtn")) {
      $("accBtn").addEventListener("click", openAccount);
    }

    if ($("ax")) {
      $("ax").addEventListener("click", closeAccount);
    }

    if ($("ov2")) {
      $("ov2").addEventListener("click", function (event) {
        if (event.target === this) closeAccount();
      });
    }

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        if ($("ov") && !$("ov").hidden) closeCart();
        if ($("ov2") && !$("ov2").hidden) closeAccount();

        var sizeModal = $("tzSizePicker");

        if (sizeModal && !sizeModal.hidden) {
          sizeModal.hidden = true;
        }
      }
    });

    if ($("rc")) {
      $("rc").addEventListener("change", updateDeliveryAreaUI);
    }

    if ($("deliveryAreaSelect")) {
      $("deliveryAreaSelect").addEventListener(
        "change",
        updateDeliveryAreaUI
      );
    }

    if ($("otherAreaName")) {
      $("otherAreaName").addEventListener(
        "input",
        updateDeliveryAreaUI
      );
    }

    if ($("f")) {
      $("f").addEventListener("submit", handleCheckoutSubmit);
    }

    if ($("af")) {
      $("af").addEventListener("submit", handleProfileSave);
    }

    if ($("hl")) {
      $("hl").addEventListener("click", function (event) {
        var button = event.target.closest("button");

        if (!button || button.dataset.h === undefined) return;

        var entry = history[Number(button.dataset.h)];

        if (!entry || !Array.isArray(entry.items)) return;

        entry.items.forEach(function (oldItem) {
          var product = oldItem.id
            ? productById[oldItem.id]
            : null;

          if (!product) {
            product = products.find(function (candidate) {
              return candidate.name === oldItem.n ||
                candidate.name === String(oldItem.n || "").split(" — ")[0];
            });
          }

          if (!product || !(Number(oldItem.q) > 0)) return;

          var oldSize = oldItem.size_id && product.sizes
            ? product.sizes.find(function (size) {
                return size.id === oldItem.size_id;
              })
            : null;

          var key = cartKey(
            product.id,
            oldSize ? oldSize.id : null
          );

          if (!cart[key]) {
            cart[key] = {
              id: product.id,
              n: product.name,
              p: oldSize
                ? Number(oldSize.price)
                : Number(product.price),
              q: 0,
              size_id: oldSize ? oldSize.id : null,
              size_name: oldSize ? oldSize.name : ""
            };
          }

          cart[key].q = Math.min(
            99,
            cart[key].q + Number(oldItem.q)
          );
        });

        drawCart();
        closeAccount();
        openCart();
      });
    }
  }

  /* =====================================================
     17) بدء الموقع
  ===================================================== */

  async function start() {
    renderBranch();
    renderOffersAndReviews();
    initializeVideo();
    initializeFadeEffects();
    bindEvents();
    fillProfileForms();
    updateDeliveryAreaUI();

    if (DELIVERY_FEE > 0 || MIN_ORDER > 0) {
      if ($("mnote")) {
        $("mnote").hidden = false;

        $("mnote").textContent =
          (DELIVERY_FEE > 0
            ? "رسوم التوصيل: " + fmt(DELIVERY_FEE) + " د.ع"
            : "") +
          (DELIVERY_FEE > 0 && MIN_ORDER > 0 ? " · " : "") +
          (MIN_ORDER > 0
            ? "الحد الأدنى لطلب التوصيل: " + fmt(MIN_ORDER) + " د.ع"
            : "");
      }
    }

    try {
      initializeSupabase();

      injectAccountAuthUI();

      await initializeAuth();

      await loadDeliveryAreas();
      await loadMenuFromSupabase();

      updateDeliveryAreaUI();

      if (!currentUser) {
        drawHistory();
      }

    } catch (error) {
      console.error("Tazij initialization error:", error);

      if (!deliveryAreasLoaded) {
        showDeliveryAreaError(
          "تعذر تحميل مناطق التوصيل. تحققي من اتصال قاعدة البيانات."
        );

        if ($("deliveryAreaHint")) {
          $("deliveryAreaHint").textContent =
            "تعذر تحميل مناطق التوصيل. أعيدي تحميل الصفحة.";
        }
      }

      showMenuMessage(
        "تعذر تحميل القائمة من قاعدة البيانات. تحققي من الاتصال وإعدادات Supabase ثم أعيدي تحميل الصفحة."
      );

      toast("تعذر تحميل بيانات الموقع");
    }
  }

  start();

})();
