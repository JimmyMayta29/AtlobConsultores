const layoutBaseUrl = new URL("../", document.currentScript.src);

document.addEventListener("DOMContentLoaded", () => {

  /* ================================================
     LOAD COMPONENTS (Header + Footer)
     ================================================ */
  const loadComponent = async (id, file) => {
    const element = document.getElementById(id);
    if (!element) return;

    try {
      const response = await fetch(file);
      if (!response.ok) {
        console.warn(`Component ${file} returned ${response.status}`);
        return;
      }
      const data = await response.text();
      element.innerHTML = data;

      // Component links are relative to the site, regardless of article depth.
      element.querySelectorAll("a[href]").forEach(link => {
        const href = link.getAttribute("href");
        if (!href || /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(href)) return;
        link.href = new URL(href.replace(/^\/+/, ""), layoutBaseUrl).href;
      });
    } catch (error) {
      console.error(`Failed to load ${file}:`, error);
    }
  };

  // Load header and footer, then inject WhatsApp button
  Promise.all([
    loadComponent("header-container", new URL("Components/header.html", layoutBaseUrl)),
    loadComponent("footer-container", new URL("Components/footer.html", layoutBaseUrl))
  ]).then(() => {
    // Inject global WhatsApp floating button if not already present
    if (!document.querySelector(".whatsapp-float")) {
      const wa = document.createElement("a");
      wa.href = "https://wa.me/51940781298";
      wa.className = "whatsapp-float";
      wa.target = "_blank";
      wa.rel = "noopener noreferrer";
      wa.setAttribute("aria-label", "Contactar por WhatsApp");
      wa.innerHTML = '<i class="fab fa-whatsapp"></i>';
      document.body.appendChild(wa);
    }



    initSiteNavigation();

    // Auto-initialize article reading progress if on an article page
    if (document.querySelector('.article-view') && typeof window.initArticleReadingProgress === 'function') {
      window.initArticleReadingProgress();
    }

    // Initialize Newsletter subscription form
    initNewsletterForm();

    // Bind cookie preferences trigger (CSP-safe without inline onclick)
    document.querySelectorAll("[data-open-cookie-settings]").forEach(trigger => {
      trigger.addEventListener("click", (event) => {
        event.preventDefault();
        if (window.atlobCookieConsent) window.atlobCookieConsent.openSettings();
      });
    });
  });

  function initSiteNavigation() {
    const header = document.querySelector(".site-header");
    if (!header) return;
    const nav = header.querySelector(".site-nav");
    const toggle = header.querySelector(".site-nav-toggle");
    const triggers = Array.from(header.querySelectorAll("[data-nav-key]"));
    const disclosures = triggers.filter(el => el.hasAttribute("aria-controls"));
    const mobileMedia = window.matchMedia("(max-width: 1080px)");
    const normalizePath = path => path.replace(/index\.html$/, "").replace(/\/$/, "");
    const isHome = normalizePath(window.location.pathname) === normalizePath(new URL("index.html", layoutBaseUrl).pathname);
    const sections = Array.from(document.querySelectorAll("main [id]")).filter(el => keyForSection(el.id));
    let mobileOpen = false;
    let previousOverflow = "";
    let activeKey = "";
    let lastScroll = window.scrollY;
    let framePending = false;

    function keyForSection(id) {
      if (/^(servicios|outsourcing-contable|declaraciones-sunat|gestion-laboral|auditoria|reportes|reporte-.+|sectores|sector-.+)$/.test(id)) return "servicios";
      if (["nosotros", "metodologia", "por-que-elegirnos"].includes(id)) return "nosotros";
      if (id === "revista-recursos") return "recursos";
      if (id === "contacto") return "contacto";
      return "";
    }

    function panelFor(trigger) {
      return document.getElementById(trigger.getAttribute("aria-controls"));
    }

    function positionIndicator() {
      if (mobileMedia.matches) return;
      const target = disclosures.find(el => el.getAttribute("aria-expanded") === "true") || triggers.find(el => el.dataset.navKey === activeKey);
      header.style.setProperty("--indicator-opacity", target ? "1" : "0");
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const box = header.getBoundingClientRect();
      header.style.setProperty("--indicator-left", `${rect.left - box.left}px`);
      header.style.setProperty("--indicator-width", `${rect.width}px`);
      header.style.setProperty("--indicator-top", `${rect.bottom - box.top + 4}px`);
      const about = header.querySelector(".site-nav-panel--about");
      const aboutTrigger = triggers.find(el => el.dataset.navKey === "nosotros");
      if (about && aboutTrigger) {
        const left = aboutTrigger.getBoundingClientRect().left - box.left - 24;
        about.style.left = `${Math.max(0, Math.min(left, box.width - 370))}px`;
      }
    }

    function setCurrent(key) {
      if (activeKey === key) return;
      activeKey = key;
      triggers.forEach(el => {
        const current = el.dataset.navKey === key;
        el.classList.toggle("is-current", current);
        if (current) el.setAttribute("aria-current", isHome ? "location" : "page");
        else el.removeAttribute("aria-current");
      });
      positionIndicator();
    }

    function updateRoute() {
      if (isHome) setCurrent(keyForSection(window.location.hash.slice(1)));
      else if (/\/servicios(?:\.html)?$/.test(window.location.pathname)) setCurrent("servicios");
      else if (/\/nosotros(?:\.html)?$/.test(window.location.pathname)) setCurrent("nosotros");
      else if (/\/contacto(?:\.html)?$/.test(window.location.pathname)) setCurrent("contacto");
      else if (window.location.pathname.includes("/revista/") || document.querySelector(".article-view")) setCurrent("recursos");
    }

    function updateMenuClass() {
      header.classList.toggle("is-menu-open", mobileOpen || disclosures.some(el => el.getAttribute("aria-expanded") === "true"));
      header.classList.remove("is-hidden");
      positionIndicator();
    }

    function closePanels() {
      disclosures.forEach(el => {
        el.setAttribute("aria-expanded", "false");
        panelFor(el).hidden = true;
      });
      updateMenuClass();
    }

    function setPanel(trigger, open) {
      disclosures.forEach(el => {
        const expanded = open && el === trigger;
        el.setAttribute("aria-expanded", String(expanded));
        panelFor(el).hidden = !expanded;
      });
      updateMenuClass();
    }

    function setMobile(open, restoreFocus = false) {
      if (open === mobileOpen) return;
      if (open) {
        previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
      } else document.body.style.overflow = previousOverflow;
      mobileOpen = open;
      header.classList.toggle("is-mobile-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Cerrar menú de navegación" : "Abrir menú de navegación");
      nav.inert = mobileMedia.matches && !open;
      nav.setAttribute("aria-hidden", String(mobileMedia.matches && !open));
      closePanels();
      if (open) triggers[0].focus();
      else if (restoreFocus) toggle.focus();
    }

    toggle.addEventListener("click", () => setMobile(!mobileOpen, mobileOpen));
    disclosures.forEach(trigger => {
      trigger.addEventListener("click", () => setPanel(trigger, trigger.getAttribute("aria-expanded") !== "true"));
    });

    header.addEventListener("keydown", event => {
      const expanded = disclosures.find(el => el.getAttribute("aria-expanded") === "true");
      if (event.key === "Escape") {
        if (mobileOpen) { event.preventDefault(); setMobile(false, true); }
        else if (expanded) { event.preventDefault(); closePanels(); expanded.focus(); }
        return;
      }
      if (event.key === "Tab" && mobileOpen) {
        const controls = Array.from(header.querySelectorAll('a[href], button:not([disabled])')).filter(el => el.getClientRects().length && !el.closest("[hidden]"));
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        return;
      }
      const trigger = event.target.closest("[data-nav-key]");
      if (!trigger) return;
      if (disclosures.includes(trigger) && ["ArrowDown", "ArrowUp"].includes(event.key)) {
        event.preventDefault();
        setPanel(trigger, true);
        const links = panelFor(trigger).querySelectorAll("a[href]");
        (event.key === "ArrowDown" ? links[0] : links[links.length - 1]).focus();
      } else if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        const index = triggers.indexOf(trigger);
        const next = { ArrowRight: (index + 1) % triggers.length, ArrowLeft: (index + triggers.length - 1) % triggers.length, Home: 0, End: triggers.length - 1 }[event.key];
        closePanels();
        triggers[next].focus();
      }
    });

    header.addEventListener("click", event => {
      const link = event.target.closest("a[href]");
      if (!link) return;
      const destination = new URL(link.href);
      const target = normalizePath(destination.pathname) === normalizePath(window.location.pathname) && destination.hash ? document.getElementById(decodeURIComponent(destination.hash.slice(1))) : null;
      if (mobileOpen) setMobile(false);
      else closePanels();
      if (target) requestAnimationFrame(() => { target.setAttribute("tabindex", "-1"); target.focus({ preventScroll: true }); });
    });
    document.addEventListener("click", event => { if (!header.contains(event.target)) closePanels(); });
    header.addEventListener("focusout", () => requestAnimationFrame(() => { if (!mobileOpen && !header.contains(document.activeElement)) closePanels(); }));
    header.addEventListener("focusin", () => header.classList.remove("is-hidden"));
    mobileMedia.addEventListener("change", () => {
      const toggleFocused = document.activeElement === toggle;
      if (mobileOpen) setMobile(false);
      closePanels();
      nav.inert = mobileMedia.matches;
      nav.setAttribute("aria-hidden", String(mobileMedia.matches));
      if (!mobileMedia.matches && toggleFocused) triggers[0].focus();
      positionIndicator();
    });
    window.addEventListener("hashchange", updateRoute);
    window.addEventListener("resize", positionIndicator, { passive: true });
    if ("ResizeObserver" in window) new window.ResizeObserver(positionIndicator).observe(header);
    window.addEventListener("scroll", () => {
      if (framePending) return;
      framePending = true;
      requestAnimationFrame(() => {
        const current = window.scrollY;
        const focused = header.contains(document.activeElement);
        const menuOpen = header.classList.contains("is-menu-open");
        header.classList.toggle("is-scrolled", current > 32);
        if (current < 120 || focused || menuOpen) header.classList.remove("is-hidden");
        else if (Math.abs(current - lastScroll) > 6) header.classList.toggle("is-hidden", current > lastScroll && current > 260);
        if (isHome && sections.length) {
          const visible = sections.filter(el => !el.closest("[hidden]") && el.getBoundingClientRect().top <= Math.min(180, window.innerHeight * 0.25));
          setCurrent(visible.length ? keyForSection(visible[visible.length - 1].id) : "");
        }
        lastScroll = current;
        framePending = false;
      });
    }, { passive: true });

    nav.inert = mobileMedia.matches;
    nav.setAttribute("aria-hidden", String(mobileMedia.matches));
    header.classList.toggle("is-scrolled", window.scrollY > 32);
    updateRoute();
    positionIndicator();
  }

  function initNewsletterForm() {
    const form = document.getElementById("newsletter-form");
    if (!form) return;
    if (form.dataset.initialized === "true") return;
    form.dataset.initialized = "true";

    const emailInput = document.getElementById("newsletter-email");
    const feedbackEl = document.getElementById("newsletter-feedback");
    const submitBtn = document.getElementById("newsletter-submit-btn");

    const showFeedback = (type, message) => {
      if (!feedbackEl) return;
      feedbackEl.className = `newsletter-feedback ${type}`;
      feedbackEl.textContent = message;
    };

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = emailInput ? emailInput.value.trim() : "";
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!email) {
        showFeedback("error", "Por favor ingresa tu correo electrónico.");
        if (emailInput) emailInput.focus();
        return;
      }

      if (!emailRegex.test(email)) {
        showFeedback("error", "Por favor ingresa un correo electrónico válido.");
        if (emailInput) emailInput.focus();
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = `<span>Enviando...</span> <i class="fas fa-spinner fa-spin"></i>`;
      }
      showFeedback("info", "Procesando suscripción...");

      try {
        let ok = false;
        let message = "¡Gracias por suscribirte! Te enviaremos novedades tributarias y contables.";
        const response = await fetch("/api/newsletter/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, source: "footer_form" })
        });

        if (response.status === 404 || response.status === 405) {
          const fallbackRes = await fetch("https://formsubmit.co/ajax/atlobconsultores@gmail.com", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: JSON.stringify({
              _subject: `Nueva suscripción Boletín ATLOB: ${email}`,
              _captcha: "false",
              Correo_Suscriptor: email,
              Origen: "footer_form",
              Consentimiento_Privacidad: "Aceptado desde https://atlobconsultores.com"
            })
          });
          const fallbackData = await fallbackRes.json();
          ok = fallbackRes.ok && fallbackData.success !== false && fallbackData.success !== "false";
        } else {
          const data = await response.json();
          ok = response.ok && data.success;
          if (data.message) message = data.message;
        }

        if (ok) {
          showFeedback("success", message);
          if (emailInput) emailInput.value = "";
        } else {
          showFeedback("error", "No se pudo procesar la suscripción.");
        }
      } catch (err) {
        console.error("Error en suscripción:", err);
        showFeedback("error", "Error de conexión. Por favor intente más tarde.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = `<span>Suscribirme</span> <i class="fas fa-paper-plane"></i>`;
        }
      }
    });
  }

});
