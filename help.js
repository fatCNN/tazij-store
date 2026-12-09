/* =====================================================
   TAZIJ - HELP SYSTEM
   نظام زر المساعدة لموقع الطازج
===================================================== */

(function () {
  "use strict";

  /* =====================================================
     1. انتظار تحميل الصفحة
  ===================================================== */

  function initHelpSystem() {

    /* =====================================
       إعدادات التواصل
    ===================================== */

    var WHATSAPP = "9647830990044";
    var PHONE = "+9647830990044";

    /* =====================================
       عناصر HTML
    ===================================== */

    var fab = document.getElementById("helpFab");
    var panel = document.getElementById("helpPanel");

    var closeBtn = document.getElementById("helpClose");
    var cartHelpBtn = document.getElementById("helpCart");

    var mainCartBtn = document.getElementById("cartBtn");

    /* =====================================
       التأكد من وجود العناصر
    ===================================== */

    if (!fab || !panel) {
      console.warn(
        "TAZIJ HELP: عناصر المساعدة غير موجودة في HTML"
      );
      return;
    }

    /* =====================================================
       2. منع التهيئة المكررة
    ===================================================== */

    if (fab.dataset.helpInitialized === "true") {
      return;
    }

    fab.dataset.helpInitialized = "true";

    /* =====================================================
       3. فتح نافذة المساعدة
    ===================================================== */

    function openHelp() {
      panel.hidden = false;

      fab.setAttribute(
        "aria-expanded",
        "true"
      );
    }

    /* =====================================================
       4. إغلاق نافذة المساعدة
    ===================================================== */

    function closeHelp() {
      panel.hidden = true;

      fab.setAttribute(
        "aria-expanded",
        "false"
      );
    }

    /* =====================================================
       5. زر فتح وإغلاق المساعدة
    ===================================================== */

    fab.addEventListener("click", function () {

      if (panel.hidden) {
        openHelp();
      } else {
        closeHelp();
      }

    });

    /* =====================================================
       6. زر الإغلاق
    ===================================================== */

    if (closeBtn) {
      closeBtn.addEventListener(
        "click",
        closeHelp
      );
    }

    /* =====================================================
       7. الانتقال إلى سلة المشتريات
    ===================================================== */

    if (cartHelpBtn) {

      cartHelpBtn.addEventListener(
        "click",
        function () {

          closeHelp();

          if (mainCartBtn) {
            mainCartBtn.click();
          } else {
            console.warn(
              "TAZIJ HELP: زر السلة cartBtn غير موجود"
            );
          }

        }
      );

    }

    /* =====================================================
       8. إغلاق النافذة عند الضغط خارجها
    ===================================================== */

    document.addEventListener(
      "click",
      function (event) {

        if (panel.hidden) {
          return;
        }

        var clickedInsidePanel =
          panel.contains(event.target);

        var clickedHelpButton =
          fab.contains(event.target);

        if (
          !clickedInsidePanel &&
          !clickedHelpButton
        ) {
          closeHelp();
        }

      }
    );

    /* =====================================================
       9. الإغلاق باستخدام Escape
    ===================================================== */

    document.addEventListener(
      "keydown",
      function (event) {

        if (
          event.key === "Escape" &&
          !panel.hidden
        ) {
          closeHelp();
          fab.focus();
        }

      }
    );

    /* =====================================================
       10. إعداد رابط واتساب والاتصال
    ===================================================== */

    var whatsappLink = panel.querySelector(
      'a[href*="wa.me"]'
    );

    var phoneLink = panel.querySelector(
      'a[href^="tel:"]'
    );

    if (whatsappLink) {

      whatsappLink.href =
        "https://wa.me/" + WHATSAPP;

      whatsappLink.target = "_blank";

      whatsappLink.rel =
        "noopener noreferrer";

    }

    if (phoneLink) {

      phoneLink.href =
        "tel:" + PHONE;

    }

    /* =====================================================
       11. الحالة الابتدائية
    ===================================================== */

    panel.hidden = true;

    fab.setAttribute(
      "aria-expanded",
      "false"
    );

    /* =====================================================
       12. رسالة نجاح التشغيل
    ===================================================== */

    console.log(
      "TAZIJ HELP: Help system initialized successfully"
    );

  }

  /* =====================================================
     13. تشغيل النظام بعد تحميل الصفحة
  ===================================================== */

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      initHelpSystem,
      { once: true }
    );

  } else {

    initHelpSystem();

  }

})();
