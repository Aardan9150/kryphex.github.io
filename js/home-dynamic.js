/* Kryphex homepage — dynamic layer.
   Live clock, terminal, DNS exposure check (Cloudflare DoH),
   EPSS exploit-probability feed, risk calculator, field notes,
   service accordions, scroll reveal, auth state. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- ticker: duplicate for a seamless loop ---------- */
  const track = $("tickerTrack");
  if (track) track.innerHTML += track.innerHTML;

  /* ---------- clocks ---------- */
  function tickClock() {
    const now = new Date();
    const ist = now.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour12: false });
    const utc = now.toLocaleTimeString("en-GB", { timeZone: "UTC", hour12: false });
    if ($("clockIst")) $("clockIst").textContent = ist + " IST";
    if ($("clockUtc")) $("clockUtc").textContent = utc;
    if ($("footClock")) $("footClock").textContent = ist.slice(0, 5) + " IST";
  }
  tickClock(); setInterval(tickClock, 1000);
  if ($("year")) $("year").textContent = new Date().getFullYear();

  /* ---------- terminal typing ---------- */
  const term = $("term");
  const lines = [
    ["p", "$ kryphex enumerate --target you"],
    ["", "  subdomains… mail records… cloud edge…"],
    ["w", "  ! 3 findings worth your attention"],
    ["p", "$ kryphex prioritise --by business-risk"],
    ["", "  fix order ready. start with №1."],
  ];
  if (term && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    let li = 0, ci = 0, html = "";
    (function type() {
      if (li >= lines.length) {
        term.innerHTML = html + '<span class="caret"></span>';
        setTimeout(() => { li = 0; ci = 0; html = ""; type(); }, 6000);
        return;
      }
      const [cls, text] = lines[li];
      ci++;
      const shown = esc(text.slice(0, ci));
      term.innerHTML = html + (cls ? `<span class="${cls}">${shown}</span>` : shown) +
        '<span class="caret"></span>';
      if (ci >= text.length) {
        html += (cls ? `<span class="${cls}">${esc(text)}</span>` : esc(text)) + "\n";
        li++; ci = 0;
        setTimeout(type, 420);
      } else setTimeout(type, 26);
    })();
  } else if (term) {
    term.textContent = lines.map((l) => l[1]).join("\n");
  }

  /* ---------- scroll reveal ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  /* ---------- service accordions ---------- */
  document.querySelectorAll(".svc").forEach((svc) => {
    const btn = svc.querySelector(".svc-btn");
    const panel = svc.querySelector(".svc-panel");
    btn.addEventListener("click", () => {
      const open = svc.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(open));
      panel.style.maxHeight = open ? panel.scrollHeight + "px" : "0";
    });
  });

  /* ---------- DNS exposure check (real, via Cloudflare DoH) ---------- */
  async function doh(name, type) {
    const url = "https://cloudflare-dns.com/dns-query?name=" +
      encodeURIComponent(name) + "&type=" + type;
    const res = await fetch(url, { headers: { accept: "application/dns-json" } });
    if (!res.ok) throw new Error("DNS query failed (" + res.status + ")");
    const data = await res.json();
    return (data.Answer || []).map((a) => a.data);
  }

  function normaliseDomain(raw) {
    let d = raw.trim().toLowerCase();
    d = d.replace(/^https?:\/\//, "").split("/")[0].split("?")[0].split(":")[0];
    d = d.replace(/^www\./, "").replace(/\.$/, "");
    return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(d) ? d : null;
  }

  const scanForm = $("scanForm");
  if (scanForm) scanForm.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const out = $("scanOut"), btn = $("scanBtn");
    const domain = normaliseDomain($("domainInput").value);
    if (!domain) {
      out.innerHTML = '<span class="fail">[FAIL]</span> That doesn’t look like a domain.\n' +
        '<span class="dim">Try something like yourcompany.com</span>';
      return;
    }
    btn.disabled = true; btn.textContent = "Inspecting…";
    out.innerHTML = '<span class="dim">$ kryphex inspect --domain ' + esc(domain) +
      "\nQuerying public DNS…</span>";
    $("scoreLine").hidden = true;

    try {
      const [a, aaaa, mx, ns, txt, dmarc, caa] = await Promise.all([
        doh(domain, "A"), doh(domain, "AAAA"), doh(domain, "MX"),
        doh(domain, "NS"), doh(domain, "TXT"),
        doh("_dmarc." + domain, "TXT"), doh(domain, "CAA"),
      ]);
      let score = 100;
      const rows = [];
      const row = (level, label, detail) =>
        rows.push(`<span class="${level}">[${level.toUpperCase()}]</span> ${label}` +
          (detail ? `\n       <span class="dim">${esc(detail)}</span>` : ""));

      if (a.length || aaaa.length)
        row("ok", "Domain resolves", [...a, ...aaaa].slice(0, 4).join(", "));
      else { row("fail", "Domain does not resolve", "No A/AAAA records found."); score -= 30; }

      if (ns.length >= 2) row("ok", ns.length + " nameservers", ns.slice(0, 3).join(", "));
      else if (ns.length === 1) { row("warn", "Single nameserver", "One point of failure for DNS."); score -= 5; }
      else { row("warn", "No nameservers returned", ""); score -= 10; }

      if (mx.length) row("ok", "Mail routing (MX) present", mx[0]);
      else { row("warn", "No MX records", "Fine if this domain never sends mail — risky if it does."); score -= 5; }

      const spf = txt.find((t) => t.replace(/"/g, "").startsWith("v=spf1"));
      if (!spf) { row("fail", "No SPF record", "Anyone can spoof mail from this domain more easily."); score -= 20; }
      else if (spf.includes("+all")) { row("fail", "SPF allows anyone (+all)", spf); score -= 25; }
      else if (spf.includes("-all")) row("ok", "SPF enforced (-all)", spf);
      else { row("warn", "SPF present but soft (~all)", spf); score -= 5; }

      const dm = dmarc.find((t) => t.replace(/"/g, "").startsWith("v=DMARC1"));
      if (!dm) { row("fail", "No DMARC record", "Spoofed mail has no policy to stop it."); score -= 25; }
      else if (/p=reject/.test(dm)) row("ok", "DMARC enforced (p=reject)", dm);
      else if (/p=quarantine/.test(dm)) { row("warn", "DMARC quarantine only", dm); score -= 5; }
      else { row("warn", "DMARC monitoring only (p=none)", dm); score -= 15; }

      if (caa.length) row("ok", "CAA record restricts certificate issuers", caa[0]);
      else { row("warn", "No CAA record", "Any CA can issue certificates for this domain."); score -= 10; }

      score = Math.max(5, Math.min(100, score));
      out.innerHTML = '<span class="dim">$ kryphex inspect --domain ' + esc(domain) +
        "</span>\n\n" + rows.join("\n") +
        '\n\n<span class="dim">Surface check complete. Applications, cloud accounts and\n' +
        "internal systems were not tested — that needs an engagement.</span>";

      $("scoreLine").hidden = false;
      $("scoreNum").textContent = score;
      $("scoreFill").style.width = score + "%";
      $("scoreFill").style.background = score >= 80 ? "var(--acid)" : score >= 55 ? "#ffcf5c" : "var(--signal)";
      $("scoreVerdict").textContent =
        score >= 80 ? "Solid surface hygiene" :
        score >= 55 ? "Gaps an attacker would note" : "Exposed — fix the red lines first";
    } catch (err) {
      out.innerHTML = '<span class="fail">[FAIL]</span> Could not query DNS for ' + esc(domain) +
        '.\n<span class="dim">' + esc(err.message) + " — check the domain and try again.</span>";
    } finally {
      btn.disabled = false; btn.textContent = "Inspect →";
    }
  });

  /* ---------- live EPSS feed (FIRST.org) ---------- */
  async function loadFeed() {
    const table = $("feedTable");
    if (!table) return;
    const head = '<div class="feed-row head"><span>Vulnerability</span>' +
      '<span>Exploit probability</span><span class="hide-m">Percentile</span><span>Score date</span></div>';
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 9000);
      const res = await fetch("https://api.first.org/data/v1/epss?epss-gt=0.85&limit=40",
        { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error("feed returned " + res.status);
      const json = await res.json();
      const rows = (json.data || [])
        .sort((x, y) => parseFloat(y.epss) - parseFloat(x.epss)).slice(0, 6);
      if (!rows.length) throw new Error("no rows in feed");
      table.innerHTML = head + rows.map((r) => {
        const pct = Math.round(parseFloat(r.epss) * 100);
        return '<div class="feed-row"><span class="cve">' +
          '<a href="https://nvd.nist.gov/vuln/detail/' + esc(r.cve) + '" target="_blank" rel="noopener">' +
          esc(r.cve) + "</a></span>" +
          '<span><span class="epss-bar"><i style="width:' + pct + '%"></i></span> ' +
          '<span class="mono">' + pct + "%</span></span>" +
          '<span class="hide-m mono">' + (parseFloat(r.percentile) * 100).toFixed(1) + "</span>" +
          '<span class="mono">' + esc(r.date) + "</span></div>";
      }).join("");
    } catch (err) {
      table.innerHTML = head + '<div class="feed-row"><span class="mono">' +
        "Live feed unavailable right now (" + esc(err.message) + "). " +
        '<a href="https://www.first.org/epss/" target="_blank" rel="noopener">View EPSS at FIRST.org →</a>' +
        "</span><span></span><span class=\"hide-m\"></span><span></span></div>";
    }
  }
  loadFeed();
  if ($("feedRefresh")) $("feedRefresh").addEventListener("click", loadFeed);

  /* ---------- risk calculator ---------- */
  const sliders = ["likelihood", "impact", "exploitability"];
  function calcRisk() {
    const [l, i, e] = sliders.map((id) => parseInt($(id).value, 10));
    sliders.forEach((id) => { $(id + "Out").textContent = $(id).value; });
    const score = l * i * e;
    $("riskScore").textContent = score;
    let band, bg, advice;
    if (score >= 75) { band = "Fix now"; bg = "var(--signal)";
      advice = "Drop the queue. This is the kind of finding that becomes an incident report — patch, mitigate or take it offline this week, and verify the fix."; }
    else if (score >= 40) { band = "This sprint"; bg = "#ffcf5c";
      advice = "Real risk, manageable window. Put it in the current sprint with an owner and a date, and add a compensating control until it ships."; }
    else if (score >= 15) { band = "Schedule it"; bg = "var(--acid)";
      advice = "Worth fixing, not worth panicking over. Schedule it in the next cycle and track it so it doesn’t quietly age into a bigger problem."; }
    else { band = "Accept & monitor"; bg = "#fff";
      advice = "Low priority. Document the decision, keep an eye on exploit activity, and revisit if likelihood or impact changes."; }
    const bandEl = $("riskBand");
    bandEl.textContent = band; bandEl.style.background = bg;
    bandEl.style.color = bg === "var(--signal)" ? "#fff" : "var(--ink)";
    $("riskAdvice").textContent = advice;
  }
  if ($("likelihood")) {
    sliders.forEach((id) => $(id).addEventListener("input", calcRisk));
    calcRisk();
  }

  /* ---------- field notes (dynamic content from data/insights.json) ---------- */
  let notes = [];
  function renderNotes(filter) {
    const grid = $("notesGrid");
    const shown = notes.filter((n) => filter === "All" || n.category === filter);
    grid.innerHTML = shown.length ? shown.map((n) =>
      '<article class="note"><div class="meta"><b>' + esc(n.category) + "</b><span>" +
      esc(n.date) + " · " + esc(n.readTime) + "</span></div><h3>" + esc(n.title) +
      "</h3><p>" + esc(n.excerpt) + "</p></article>").join("")
      : '<article class="note"><p class="mono">No notes in this category yet.</p></article>';
  }
  async function loadNotes() {
    try {
      if (Array.isArray(window.__KRYPHEX_NOTES__)) {
        notes = window.__KRYPHEX_NOTES__;
      } else {
        const res = await fetch("data/insights.json");
        if (!res.ok) throw new Error("insights " + res.status);
        notes = await res.json();
      }
      renderNotes("All");
    } catch (err) {
      $("notesGrid").innerHTML =
        '<article class="note"><p class="mono">Field notes could not be loaded (' +
        esc(err.message) + ").</p></article>";
    }
  }
  if ($("notesGrid")) loadNotes();
  document.querySelectorAll("#noteChips .chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll("#noteChips .chip")
        .forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
      renderNotes(chip.dataset.filter);
    });
  });

  /* ---------- auth state (existing Supabase project) ---------- */
  async function syncAuth() {
    if (!window.supabase) return;
    try {
      const client = window.supabase.createClient(
        "https://xvtnnszvfbirixppbdtl.supabase.co",
        "sb_publishable_pQJ3E0t7j34sImItSqxn6Q_jLBGuasq"
      );
      const { data } = await client.auth.getUser();
      const user = data && data.user;
      const consult = $("requestConsultationBtn");
      if (user) {
        const name = ((user.user_metadata && user.user_metadata.name) ||
          user.email || "Account").split(" ")[0];
        $("authActions").innerHTML =
          '<a href="profile.html">' + esc(name) + '</a>' +
          '<a class="btn small" href="#" id="logoutBtn">Log out</a>';
        $("logoutBtn").addEventListener("click", async (ev) => {
          ev.preventDefault();
          await client.auth.signOut();
          location.reload();
        });
        if (consult) consult.href = "consultation.html";
      } else if (consult) {
        consult.href = "auth/login.html?redirect=consultation.html";
      }
    } catch (_) { /* static login/signup links remain as fallback */ }
  }
  syncAuth();
})();
