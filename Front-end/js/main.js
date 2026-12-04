document.addEventListener("DOMContentLoaded", () => {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const targets = document.querySelectorAll("[data-reveal], .reveal");
  let revealObserver;
  const show = element => {
    element.classList.remove("ed-pending", "motion-pending");
    element.classList.add("is-visible", "active");
  };

  if ("IntersectionObserver" in window && !motion.matches) {
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        show(entry.target);
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: 0, rootMargin: "0px 0px -24px 0px" });
    targets.forEach(element => {
      const siblings = Array.from(element.parentElement?.children || [])
        .filter(sibling => sibling.matches("[data-reveal], .reveal"));
      element.style.setProperty("--ed-delay", `${Math.max(0, Math.min(siblings.indexOf(element) * 70, 210))}ms`);
      element.classList.add("ed-pending");
      revealObserver.observe(element);
    });
  } else targets.forEach(show);

  motion.addEventListener("change", event => {
    if (event.matches) {
      revealObserver?.disconnect();
      targets.forEach(show);
    }
    scheduleScroll();
  });

  const counters = document.querySelectorAll("[data-count]");
  if ("IntersectionObserver" in window && !motion.matches) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        const target = Number(entry.target.dataset.count);
        if (!Number.isFinite(target)) return;
        const start = performance.now();
        const update = now => {
          const progress = motion.matches ? 1 : Math.min((now - start) / 750, 1);
          entry.target.textContent = Math.round(target * (1 - Math.pow(1 - progress, 3))).toLocaleString("es-PE");
          if (progress < 1) requestAnimationFrame(update);
        };
        requestAnimationFrame(update);
      });
    }, { threshold: 0.15 });
    counters.forEach(counter => observer.observe(counter));
  }

  document.querySelectorAll(".ed-service").forEach(row => {
    row.addEventListener("toggle", () => {
      if (!row.open) return;
      row.parentElement.querySelectorAll(".ed-service[open]").forEach(other => {
        if (other !== row) other.open = false;
      });
    });
    row.addEventListener("pointerenter", () => {
      if (window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
          !row.parentElement.contains(document.activeElement)) row.open = true;
    });
  });

  // A link from the menu or another page also opens the selected service.
  function openLinkedService() {
    const id = window.location.hash.slice(1);
    const row = id && document.getElementById(id);
    if (row && row.matches(".ed-service")) row.open = true;
  }
  window.addEventListener("hashchange", openLinkedService);
  openLinkedService();

  document.querySelectorAll(".ed-magnetic").forEach(button => {
    button.addEventListener("pointermove", event => {
      if (motion.matches || !window.matchMedia("(pointer: fine)").matches) return;
      const rect = button.getBoundingClientRect();
      button.style.setProperty("--magnetic-x", `${(event.clientX - rect.left - rect.width / 2) * 0.035}px`);
      button.style.setProperty("--magnetic-y", `${(event.clientY - rect.top - rect.height / 2) * 0.08}px`);
    });
    button.addEventListener("pointerleave", () => {
      button.style.setProperty("--magnetic-x", "0px");
      button.style.setProperty("--magnetic-y", "0px");
    });
  });

  const tracks = document.querySelectorAll("[data-methodology-track]");
  const photos = document.querySelectorAll("[data-parallax]");
  const progress = document.getElementById("scrollProgress");
  let scrollQueued = false;
  function updateScroll() {
    scrollQueued = false;
    tracks.forEach(track => {
      const rect = track.getBoundingClientRect();
      const value = motion.matches ? 1 : Math.max(0, Math.min((window.innerHeight * 0.65 - rect.top) / Math.max(rect.height, 1), 1));
      track.style.setProperty("--method-progress", value.toFixed(3));
      track.querySelectorAll("[data-method-step]").forEach(step => {
        step.classList.toggle("is-past", motion.matches || step.getBoundingClientRect().top < window.innerHeight * 0.65);
      });
    });
    photos.forEach(photo => {
      const y = motion.matches || window.innerWidth < 768 ? 0 : Math.min(window.scrollY * 0.06, 40);
      photo.style.setProperty("--parallax-y", `${y}px`);
    });
    if (progress) {
      const height = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = `${height > 0 ? window.scrollY / height * 100 : 0}%`;
    }
  }
  function scheduleScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(updateScroll);
  }
  window.addEventListener("scroll", scheduleScroll, { passive: true });
  window.addEventListener("resize", scheduleScroll);
  updateScroll();

  const digitButtons = Array.from(document.querySelectorAll(".ruc-digit-btn"));
  function selectDigit(button) {
    const digit = button.dataset.digit;
    digitButtons.forEach(item => {
      const active = item === button;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-checked", String(active));
      item.tabIndex = active ? 0 : -1;
    });
    const badge = document.getElementById("resultDigitBadge");
    const date = document.getElementById("resultOfficialDate");
    const planned = document.getElementById("resultAtlobDate");
    if (badge) badge.textContent = digit;
    if (date) date.textContent = `RUC terminado en ${digit}: consulta la fecha oficial vigente.`;
    if (planned) planned.textContent = "Atención ATLOB: preparado con anticipación al vencimiento oficial.";
  }
  digitButtons.forEach((button, index) => {
    button.addEventListener("click", () => selectDigit(button));
    button.addEventListener("keydown", event => {
      let next;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % digitButtons.length;
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index + digitButtons.length - 1) % digitButtons.length;
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = digitButtons.length - 1;
      if (next === undefined) return;
      event.preventDefault();
      selectDigit(digitButtons[next]);
      digitButtons[next].focus();
    });
  });
});
