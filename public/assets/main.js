(function () {
  "use strict";
  var meta = function (n) { var m = document.querySelector('meta[name="' + n + '"]'); return m ? m.content.trim() : ""; };
  var GA_ID = meta("dv-ga");
  var TS_KEY = meta("dv-turnstile");
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* Mobile menu */
  var btn = document.querySelector(".menu-btn"), nav = document.getElementById("nav");
  if (btn && nav) {
    btn.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) { nav.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); }
    });
  }

  /* A basics check result handed over in the address (#check-2-4): read it, then clean the address before analytics can load */
  var handed = /^#check((?:-[1-5]){0,5})$/.exec(location.hash);
  if (handed) history.replaceState(null, "", location.pathname);

  /* Consent + Google Analytics 4 (basic Consent Mode: GA loads only after "Allow") */
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied" });
  var gaLoaded = false;
  function loadGA() {
    if (gaLoaded || !/^G-[A-Z0-9]+$/.test(GA_ID)) return;
    gaLoaded = true;
    gtag("consent", "update", { analytics_storage: "granted" });
    var s = document.createElement("script");
    s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA_ID);
    document.head.appendChild(s);
    gtag("js", new Date());
    gtag("config", GA_ID, { anonymize_ip: true });
  }
  /* Tells GA4 that the contact form was sent. Only with consent; never sends what was written. */
  function trackLead() {
    if (gaLoaded && store.get("dv-consent") === "granted") gtag("event", "generate_lead", { form_page: location.pathname });
  }
  var banner = document.getElementById("consent");
  var choice = store.get("dv-consent");
  if (choice === "granted") loadGA();
  else if (!choice && banner) banner.classList.add("show");
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-consent]");
    if (b) {
      var v = b.getAttribute("data-consent");
      store.set("dv-consent", v);
      banner.classList.remove("show");
      if (v === "granted") loadGA();
      else if (gaLoaded) { gtag("consent", "update", { analytics_storage: "denied" }); }
    }
    if (e.target.closest("[data-consent-open]") && banner) { banner.classList.add("show"); }
  });


  document.documentElement.classList.add("js");
  var $ = function (id) { return document.getElementById(id); };

  /* Fills the message box only while the visitor hasn't typed in it */
  var msgBox = $("f-message"), autoText = "";
  function prefill(text) {
    if (msgBox && msgBox.value === autoText) { msgBox.value = text; autoText = text; }
  }

  /* Homepage terminal (runs in the browser only; nothing is stored or sent) */
  var term = $("term");
  if (term) {
    var kinds = {
      ai: ["an AI product", "What the EU AI Act asks of products like yours."],
      saas: ["a SaaS tool", "VAT, and which country your first customers sit in."],
      web3: ["a web3 product", "Where your users are, because it decides licensing and banking."],
      token: ["a token", "Whether you need a MiCA white paper before you list in the EU."]
    };
    var stages = {
      building: ["it isn't finished yet", "One sentence a stranger understands: why this, why now.", "One segment, one channel, and the first ten conversations."],
      launched: ["it just launched", "A basics check: message, storefront, community, outreach, tracking.", "Fix the weakest one, then start direct outreach to one segment."],
      raising: ["you're raising a round now", "The story, the deck, and a round size you can defend.", "A shortlist of investors who back your stage, with warm intros first."]
    };
    var showPlan = function (byUser) {
      var k = kinds[term.elements.kind.value] || kinds.ai, g = stages[term.elements.stage.value] || stages.building;
      $("t-sum").textContent = "You're building " + k[0] + " and " + g[0] + ". Here's where we'd start.";
      $("t-first").textContent = g[1];
      $("t-then").textContent = g[2];
      $("t-watch").textContent = k[1];
      if (byUser) prefill("We're building " + k[0] + " and " + g[0].replace("you're", "we're") + ". ");
    };
    term.addEventListener("change", function () { showPlan(true); });
    term.addEventListener("submit", function (e) { e.preventDefault(); });
    showPlan(false);
  }

  /* Basics check (runs in the browser only; nothing is stored) */
  var cf = $("check-form");
  var gaps = ["why now", "storefront", "community home", "direct outreach", "tracking"];
  if (cf) {
    var fixes = [
      "Start with your one-sentence \u201cwhy now\u201d. Every post, deck and DM gets easier once a stranger understands it in one read.",
      "Fix your storefront. Your X profile and website are where people decide in seconds whether to keep reading.",
      "Pick one home for your community and point everything there before adding more channels.",
      "Start direct outreach. Posting alone rarely brings the first users; conversations do.",
      "Set up basic tracking, so you know which channel brings users and what they do first."
    ];
    cf.addEventListener("submit", function (e) { e.preventDefault(); });
    cf.addEventListener("change", function () {
      var score = 0, missing = [], left = 0;
      for (var i = 1; i <= 5; i++) {
        var v = cf.elements["q" + i].value;
        if (!v) left++; else if (v === "1") score++; else missing.push(i);
      }
      $("c-cta").hidden = !!left;
      $("c-head").textContent = left ? left + " left" : score + " of 5";
      $("c-text").textContent = left ? "Answer all five to see what to do first."
        : missing.length ? "Do this first. " + fixes[missing[0] - 1]
        : "Your basics are in place. The next step is a go-to-market sprint on one segment and one channel.";
      /* The result travels in the part of the address after #, which browsers never send to a server */
      $("c-cta").href = "/contact#check" + missing.map(function (n) { return "-" + n; }).join("");
    });
  }

  /* "Do I need a MiCA white paper?" (runs in the browser only; nothing is stored). The first rule that fits decides. */
  var mf = $("mica-form");
  if (mf) {
    var rules = [
      [2, "1", "Stricter rules apply", "Tokens that track a currency or another asset count as stablecoins. The issuer usually needs a licence first. Speak to a lawyer before anything else."],
      [3, "1", "Other rules may apply", "A token that works like a share or bond may be a financial instrument. Then securities rules apply instead of MiCA. Get the classification checked first."],
      [1, "0", "Probably not", "MiCA covers offers to people in the EU and listings on EU platforms. If either changes, check again before you launch."],
      [4, "1", "Probably not", "Tokens that are truly one of a kind are outside MiCA. A large series of similar tokens may still be covered, so have that checked."],
      [5, "1", "Likely yes", "A listing on an EU trading platform needs a white paper, and the exemptions don't apply once you plan one. Notify the regulator at least 20 working days before you publish."],
      [6, "1", "Possibly exempt", "Your offer may not need a white paper. Get it confirmed in writing, and check again if the offer grows or you decide to list."],
      [6, "0", "Likely yes", "An offer to people in the EU without an exemption needs a white paper. Notify the regulator at least 20 working days before you publish."]
    ];
    mf.addEventListener("submit", function (e) { e.preventDefault(); });
    mf.addEventListener("change", function () {
      var left = 0;
      for (var i = 1; i <= 6; i++) if (!mf.elements["m" + i].value) left++;
      var hit = rules.filter(function (r) { return mf.elements["m" + r[0]].value === r[1]; })[0];
      $("m-cta").hidden = !!left;
      $("m-head").textContent = left ? left + " left" : hit[2];
      $("m-text").textContent = left ? "Answer all six to see what likely applies." : hit[3] + " This is a first pointer, not legal advice.";
    });
  }

  /* Contact form */
  var form = document.getElementById("contact-form");
  if (!form) return;
  if (handed) {
    var open = handed[1].split("-").filter(Boolean).map(function (n) { return gaps[n - 1]; });
    prefill("Basics check: " + (5 - open.length) + " of 5" + (open.length ? " (missing: " + open.join(", ") + ")" : "") + ". We'd like you to run the full check. ");
  }
  var status = document.getElementById("form-status");
  var tField = document.getElementById("f-t");
  tField.value = String(Date.now());

  if (TS_KEY) {
    window.onTurnstileLoad = function () {
      window.turnstile.render("#turnstile", { sitekey: TS_KEY, theme: "dark", appearance: "interaction-only" });
    };
    var ts = document.createElement("script");
    ts.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileLoad&render=explicit";
    ts.async = true; ts.defer = true;
    document.head.appendChild(ts);
  }

  function say(msg, kind) { status.textContent = msg; status.className = "form-status " + (kind || ""); }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var fd = new FormData(form);
    var name = (fd.get("name") || "").trim(), email = (fd.get("email") || "").trim(), message = (fd.get("message") || "").trim();
    if (!name) return say("Please add your name.", "err"), form.elements.name.focus();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return say("Please add a valid email address so we can reply.", "err"), form.elements.email.focus();
    if (message.length < 10) return say("Please tell us a little more about what you need (at least 10 characters).", "err"), form.elements.message.focus();
    var submit = form.querySelector('button[type="submit"]');
    submit.disabled = true; say("Sending…");
    var body = {};
    fd.forEach(function (v, k) { body[k] = v; });
    fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); })
      .then(function (res) {
        if (res.ok) { trackLead(); form.reset(); autoText = ""; tField.value = String(Date.now()); say("Message sent. We'll reply to " + email + ".", "ok"); if (window.turnstile) window.turnstile.reset(); return; }
        var code = res.j && res.j.error;
        if (code === "not_configured") say("The form isn't connected yet. Please email info@dotvision.io.", "err");
        else if (code === "rate_limited") say("Too many messages in a short time. Please try again in a few minutes or email info@dotvision.io.", "err");
        else if (code === "captcha") say("The spam check didn't pass. Please try again.", "err");
        else if (code === "too_fast") say("That was quick. Please check the message and send it again.", "err");
        else say("The message couldn't be sent. Please try again or email info@dotvision.io.", "err");
        if (window.turnstile) window.turnstile.reset();
      })
      .catch(function () { say("No connection. Please try again or email info@dotvision.io.", "err"); })
      .then(function () { submit.disabled = false; });
  });
})();
