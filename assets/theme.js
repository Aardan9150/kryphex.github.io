/* Kryphex dynamic layer — runs on every page.
   Command palette (Ctrl/⌘ K), scroll progress, live clock,
   scroll reveal, active-nav marking, page transitions. */
(function () {
  "use strict";
  try {
    var script = document.currentScript;
    var base = script && script.src
      ? new URL("../", script.src).href
      : new URL("./", location.href).href;
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ---------- scroll progress ---------- */
    var bar = document.createElement("div");
    bar.id = "kx-progress";
    document.body.appendChild(bar);
    function onScroll() {
      var h = document.documentElement;
      var max = h.scrollHeight - h.clientHeight;
      bar.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + "%";
    }
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    /* ---------- live clock in header ---------- */
    var header = document.querySelector("header");
    if (header && !document.getElementById("kx-clock")) {
      var clock = document.createElement("span");
      clock.id = "kx-clock";
      clock.title = "India time";
      header.appendChild(clock);
      var tick = function () {
        clock.textContent = new Date().toLocaleTimeString("en-IN", {
          timeZone: "Asia/Kolkata", hour12: false
        }) + " IST";
      };
      tick(); setInterval(tick, 1000);
    }

    /* ---------- black / white mode toggle ---------- */
    function currentTheme() {
      return document.documentElement.getAttribute("data-kx-theme") === "light"
        ? "light" : "dark";
    }
    function applyTheme(mode, save) {
      document.documentElement.setAttribute("data-kx-theme", mode);
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", mode === "light" ? "#ffffff" : "#000000");
      if (save) { try { localStorage.setItem("kryphex-theme", mode); } catch (_) {} }
      var btn = document.getElementById("kx-theme-btn");
      if (btn) {
        btn.querySelector(".kx-theme-label").textContent =
          mode === "light" ? "Black mode" : "White mode";
        btn.setAttribute("aria-pressed", String(mode === "light"));
        btn.setAttribute("aria-label",
          mode === "light" ? "Switch to black mode" : "Switch to white mode");
      }
    }
    var themeBtn = document.createElement("button");
    themeBtn.id = "kx-theme-btn";
    themeBtn.type = "button";
    themeBtn.innerHTML = '<span class="kx-swatch" aria-hidden="true"></span>' +
      '<span class="kx-theme-label">White mode</span>';
    if (header) header.appendChild(themeBtn);
    else { themeBtn.classList.add("kx-floating"); document.body.appendChild(themeBtn); }
    themeBtn.addEventListener("click", function () {
      applyTheme(currentTheme() === "light" ? "dark" : "light", true);
    });
    applyTheme(currentTheme(), false);

    /* ---------- active nav ---------- */
    var here = location.pathname.replace(/\/$/, "/index.html");
    document.querySelectorAll("nav a, #nav-links a").forEach(function (a) {
      try {
        if (new URL(a.href).pathname === here) a.classList.add("active");
      } catch (_) {}
    });

    /* ---------- scroll reveal ---------- */
    if (!reduced && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add("kx-in"); io.unobserve(e.target); }
        });
      }, { threshold: 0.1 });
      document.querySelectorAll(
        "section, .card, .elite-card, .panel, .note, .svc, article"
      ).forEach(function (el) {
        if (!el.classList.contains("reveal")) el.classList.add("kx-reveal");
        io.observe(el);
      });
    }

    /* ---------- dynamic year ---------- */
    document.querySelectorAll(".footer-bottom, .index-footer-bottom").forEach(function (el) {
      el.innerHTML = el.innerHTML.replace(/©\s*\d{4}/, "© " + new Date().getFullYear());
    });

    /* ---------- command palette ---------- */
    var PAGES = [
      ["Home", "index.html", "Core"], ["Platform home", "home.html", "Core"],
      ["Services", "services.html", "Services"],
      ["Penetration testing", "penetration-testing.html", "Services"],
      ["Cloud security", "cloud-security.html", "Services"],
      ["Threat intelligence", "threat-intelligence.html", "Services"],
      ["AI & LLM security", "ai-security.html", "Services"],
      ["Platform", "platform.html", "Core"], ["Security", "security.html", "Core"],
      ["Resources", "resources.html", "Core"], ["Insights", "insights.html", "Core"],
      ["Case studies", "case-studies.html", "Core"], ["About", "about.html", "Core"],
      ["Pricing", "pricing.html", "Engage"], ["Consultation", "consultation.html", "Engage"],
      ["Booking", "booking.html", "Engage"], ["Early access", "earlyaccess.html", "Engage"],
      ["Payment", "payment.html", "Engage"],
      ["Tools index", "tools/index.html", "Tools"], ["Tools dashboard", "tools/dashboard.html", "Tools"],
      ["Password checker", "tools/password-checker.html", "Tools"],
      ["Password generator", "tools/password-generator.html", "Tools"],
      ["Hash generator", "tools/hash-generator.html", "Tools"],
      ["Base64 tool", "tools/base64-tool.html", "Tools"],
      ["JWT decoder", "tools/jwt-decoder.html", "Tools"],
      ["IP viewer", "tools/ip-viewer.html", "Tools"],
      ["Vulnerability simulator", "tools/vulnerability-sim.html", "Tools"],
      ["Pro tools", "tools/pro-tools.html", "Tools"],
      ["My consultations", "tools/my-consultations.html", "Account"],
      ["Login", "auth/login.html", "Account"], ["Sign up", "auth/signup.html", "Account"],
      ["Profile", "profile.html", "Account"], ["Settings", "settings/index.html", "Account"],
      ["Account settings", "settings/account.html", "Account"],
      ["Security settings", "settings/security.html", "Account"],
      ["Privacy settings", "settings/privacy.html", "Account"],
      ["Notifications", "settings/notifications.html", "Account"],
      ["Appearance", "settings/appearance.html", "Account"],
      ["Accessibility", "settings/accessibility.html", "Account"],
      ["Sessions", "settings/sessions.html", "Account"],
      ["Privacy policy", "privacy-policy.html", "Legal"], ["Terms", "terms.html", "Legal"],
      ["Refund policy", "refund-policy.html", "Legal"], ["Disclaimer", "disclaimer.html", "Legal"]
    ];

    var btn = document.createElement("button");
    btn.id = "kx-palette-btn";
    btn.type = "button";
    btn.innerHTML = "Navigate <kbd>Ctrl K</kbd>";
    btn.setAttribute("aria-label", "Open site navigation search");
    document.body.appendChild(btn);

    var overlay = document.createElement("div");
    overlay.id = "kx-overlay";
    overlay.innerHTML =
      '<div id="kx-box" role="dialog" aria-label="Site navigation">' +
      '<input id="kx-search" type="text" placeholder="Go to a page, service or tool…" autocomplete="off">' +
      '<div id="kx-results"></div></div>';
    document.body.appendChild(overlay);

    var search = overlay.querySelector("#kx-search");
    var results = overlay.querySelector("#kx-results");
    var sel = 0, current = [];

    function render(q) {
      q = (q || "").trim().toLowerCase();
      current = PAGES.filter(function (p) {
        return !q || (p[0] + " " + p[2]).toLowerCase().indexOf(q) !== -1;
      }).slice(0, 9);
      sel = 0;
      results.innerHTML = current.length
        ? current.map(function (p, i) {
            return '<a href="' + base + p[1] + '" data-i="' + i + '"' +
              (i === 0 ? ' class="sel"' : "") + "><span>" + p[0] +
              "</span><small>" + p[2] + "</small></a>";
          }).join("")
        : '<a href="#"><span>No match — try “tools” or “pricing”</span><small></small></a>';
    }
    function openPalette() {
      overlay.classList.add("open");
      search.value = ""; render("");
      setTimeout(function () { search.focus(); }, 30);
    }
    function closePalette() { overlay.classList.remove("open"); }
    btn.addEventListener("click", openPalette);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) closePalette(); });
    search.addEventListener("input", function () { render(search.value); });
    search.addEventListener("keydown", function (e) {
      var links = results.querySelectorAll("a");
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        sel = Math.max(0, Math.min(links.length - 1,
          sel + (e.key === "ArrowDown" ? 1 : -1)));
        links.forEach(function (l, i) { l.classList.toggle("sel", i === sel); });
      } else if (e.key === "Enter" && current[sel]) {
        location.href = base + current[sel][1];
      }
    });
    addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        overlay.classList.contains("open") ? closePalette() : openPalette();
      }
      if (e.key === "Escape") closePalette();
    });

    /* ---------- gentle page transition ---------- */
    if (!reduced) {
      document.addEventListener("click", function (e) {
        var a = e.target.closest && e.target.closest("a[href]");
        if (!a || a.target === "_blank" || e.metaKey || e.ctrlKey) return;
        var url;
        try { url = new URL(a.href); } catch (_) { return; }
        if (url.origin !== location.origin || url.pathname === location.pathname) return;
        document.body.classList.add("kx-leaving");
      });
    }
  } catch (_) { /* dynamic layer must never break a page */ }
})();
