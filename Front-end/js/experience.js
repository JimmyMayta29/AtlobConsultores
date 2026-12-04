/* ATLOB · Navegación por pestañas del home */
document.addEventListener("DOMContentLoaded", () => {
  const workspace = document.querySelector(".xp-workspace");
  if (!workspace) return;

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tabs = Array.from(workspace.querySelectorAll("[data-xp-tab]"));
  const panels = Array.from(workspace.querySelectorAll("[data-xp-panel]"));
  const sectorTabs = Array.from(workspace.querySelectorAll("[data-xp-sector]"));
  const sectorPanels = Array.from(workspace.querySelectorAll("[data-xp-sector-panel]"));
  const stepTabs = Array.from(workspace.querySelectorAll("[data-xp-step]"));
  const stepPanels = Array.from(workspace.querySelectorAll("[data-xp-step-panel]"));
  let activeTab = "";

  const tabByName = name => tabs.find(tab => tab.dataset.xpTab === name);
  const panelByName = name => panels.find(panel => panel.dataset.xpPanel === name);
  const sectorPanelByName = name => sectorPanels.find(panel => panel.dataset.xpSectorPanel === name);

  const hashToTab = {
    inicio: "",
    servicios: "servicios",
    "outsourcing-contable": "servicios",
    "declaraciones-sunat": "servicios",
    "gestion-laboral": "servicios",
    auditoria: "servicios",
    constitucion: "servicios",
    "analisis-financiero": "servicios",
    "planeamiento-financiero": "servicios",
    sectores: "sectores",
    "sector-construccion": "sectores",
    "sector-comercio": "sectores",
    "sector-transporte": "sectores",
    "sector-comunidades": "sectores",
    "sector-servicios": "sectores",
    "sector-personas": "sectores",
    reportes: "reportes",
    "dashboard-demo": "reportes",
    "reporte-rentabilidad": "reportes",
    "reporte-costos": "reportes",
    "reporte-flujo": "reportes",
    nosotros: "nosotros",
    mision: "nosotros",
    vision: "nosotros",
    "enfoque-tecnologico": "nosotros",
    valores: "nosotros",
    "direccion-profesional": "nosotros",
    testimonios: "nosotros",
    metodologia: "metodo",
    "por-que-elegirnos": "metodo",
    "revista-recursos": "recursos",
    recursos: "recursos",
    contacto: "contacto",
    formulario: "contacto",
    location: "contacto"
  };

  const sectorByHash = {
    "sector-construccion": "construccion",
    "sector-comercio": "comercio",
    "sector-transporte": "transporte",
    "sector-comunidades": "comunidades",
    "sector-servicios": "servicios",
    "sector-personas": "personas"
  };

  const reveal = panel => {
    panel.querySelectorAll("[data-reveal]").forEach(element => {
      element.classList.remove("ed-pending", "motion-pending");
      element.classList.add("is-visible", "active");
    });
  };

  const scrollToElement = (element, offset = 120) => {
    if (!element) return;
    const top = element.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: motion.matches ? "auto" : "smooth" });
  };

  const revealTab = tab => {
    const bar = tab?.parentElement;
    if (!bar) return;
    const tabBox = tab.getBoundingClientRect();
    const barBox = bar.getBoundingClientRect();
    if (tabBox.left >= barBox.left && tabBox.right <= barBox.right) return;
    bar.scrollTo({
      left: bar.scrollLeft + (tabBox.left - barBox.left) - (barBox.width - tabBox.width) / 2,
      behavior: motion.matches ? "auto" : "smooth"
    });
  };

  function setTab(name, options = {}) {
    const tab = tabByName(name);
    const panel = panelByName(name);
    if (!tab || !panel) return false;

    const changed = activeTab !== name;
    if (changed) {
      activeTab = name;
      tabs.forEach(item => {
        const active = item === tab;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-selected", String(active));
        item.tabIndex = active ? 0 : -1;
      });
      panels.forEach(item => {
        const active = item === panel;
        item.hidden = !active;
        item.classList.toggle("is-active", active);
      });
      reveal(panel);
      revealTab(tab);
    }

    if (options.focus) tab.focus();
    if (options.hash) {
      try { history.replaceState(null, "", `#${name}`); } catch (error) { /* file:// */ }
    }
    if (options.scroll) scrollToElement(panel, 128);
    return true;
  }

  function setSector(name, options = {}) {
    const trigger = sectorTabs.find(tab => tab.dataset.xpSector === name);
    const panel = sectorPanelByName(name);
    if (!trigger || !panel) return;
    sectorTabs.forEach(item => {
      const active = item === trigger;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-selected", String(active));
      item.tabIndex = active ? 0 : -1;
    });
    sectorPanels.forEach(item => {
      const active = item === panel;
      item.hidden = !active;
      item.classList.toggle("is-active", active);
    });
    revealTab(trigger);
    if (options.focus) trigger.focus();
  }

  function setStep(name, options = {}) {
    const trigger = stepTabs.find(tab => tab.dataset.xpStep === name);
    const panel = stepPanels.find(item => item.dataset.xpStepPanel === name);
    if (!trigger || !panel) return;
    stepTabs.forEach(item => {
      const active = item === trigger;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-selected", String(active));
      item.tabIndex = active ? 0 : -1;
    });
    stepPanels.forEach(item => {
      const active = item === panel;
      item.hidden = !active;
      item.classList.toggle("is-active", active);
    });
    if (options.focus) trigger.focus();
  }

  function arrowNavigation(event, items, activate) {
    const index = items.indexOf(event.target);
    if (index < 0) return;
    const keys = ["ArrowRight", "ArrowLeft", "Home", "End"];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % items.length;
    if (event.key === "ArrowLeft") next = (index + items.length - 1) % items.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = items.length - 1;
    activate(items[next], true);
  }

  tabs.forEach(tab => {
    tab.addEventListener("click", () => setTab(tab.dataset.xpTab, { hash: true }));
  });
  sectorTabs.forEach(tab => {
    tab.addEventListener("click", () => setSector(tab.dataset.xpSector));
  });
  stepTabs.forEach(tab => {
    tab.addEventListener("click", () => setStep(tab.dataset.xpStep));
  });

  workspace.querySelector(".xp-tabs")?.addEventListener("keydown", event => {
    arrowNavigation(event, tabs, (tab, focus) => setTab(tab.dataset.xpTab, { hash: true, focus }));
  });
  workspace.querySelector(".xp-sector-tabs")?.addEventListener("keydown", event => {
    arrowNavigation(event, sectorTabs, (tab, focus) => setSector(tab.dataset.xpSector, { focus }));
  });
  workspace.querySelector(".xp-steps")?.addEventListener("keydown", event => {
    arrowNavigation(event, stepTabs, (tab, focus) => setStep(tab.dataset.xpStep, { focus }));
  });

  document.querySelectorAll("[data-xp-go]").forEach(button => {
    button.addEventListener("click", event => {
      event.preventDefault();
      const target = button.dataset.xpGo;
      if (!setTab(target, { hash: true })) return;
      if (target === "contacto") {
        const form = document.getElementById("formulario");
        scrollToElement(form || panelByName(target), 110);
      } else {
        scrollToElement(panelByName(target), 128);
      }
    });
  });

  function applyHash(hash, initial = false) {
    const id = decodeURIComponent(hash.replace(/^#/, ""));
    if (!id) {
      if (initial) setTab("servicios");
      return;
    }
    const sector = sectorByHash[id];
    const tabName = sector ? "sectores" : hashToTab[id];
    if (!tabName) return;
    setTab(tabName);
    if (sector) setSector(sector);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const target = document.getElementById(id);
      const isAnchor = !target || target.classList.contains("xp-anchor");
      scrollToElement(isAnchor ? panelByName(tabName) : target, 120);
    }));
  }

  window.addEventListener("hashchange", () => applyHash(window.location.hash));
  applyHash(window.location.hash, true);
});
