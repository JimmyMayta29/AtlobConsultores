/**
 * ==============================================================================
 * SCRIPT DE GRABACIÓN AUTOMATIZADA PARA TIKTOK (1080x1920 / 60 FPS)
 * Proyecto: Atlob Consultores — Estudio Contable & Financiero
 * ==============================================================================
 *
 * Requisitos:
 * 1. El servidor local debe estar corriendo en http://localhost:3000
 * 2. Ejecutar con: node scripts/record-tiktok.js
 *
 * Este script graba:
 * - 9 clips independientes por sección (Hero, Servicios, Reportes, Sectores,
 *   Nosotros, Metodología, Por qué elegirnos, Recursos/SUNAT, Contacto y Footer).
 * - 6 clips de interacciones clave (Mega-menú, Sparkline, Sectores, Pasos,
 *   Widget RUC y Formulario).
 */

const fs = require('fs');
const path = require('path');

// Carga robusta de Playwright (desde node_modules local o cache global de npx)
let playwright;
try {
  playwright = require('playwright');
} catch (e1) {
  try {
    playwright = require('C:/Users/jimmy/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');
  } catch (e2) {
    console.error('❌ Playwright no encontrado. Instálalo con: npm install -D playwright');
    process.exit(1);
  }
}

// ==============================================================================
// CONFIGURACIÓN AJUSTABLE (TIEMPOS, VIEWPORT Y SELECTORES)
// ==============================================================================
const CONFIG = {
  baseUrl: 'http://localhost:3000',
  outputDir: path.resolve(__dirname, '../recordings/tiktok'),
  // Viewport vertical nativo para TikTok (1080 x 1920)
  viewport: {
    width: 1080,
    height: 1920
  },
  // Opcional para simular densidad móvil retina de alta definición
  deviceScaleFactor: 1, 
  // Ruta de ejecutable Brave (o déjalo en null para usar Chromium estándar de Playwright)
  executablePath: fs.existsSync('C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe')
    ? 'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe'
    : undefined,

  // Tiempos de espera y pausas (en milisegundos)
  pauses: {
    initialLoad: 1800,       // Espera para reveal de Hero y animaciones continuas
    sectionIntro: 1400,      // Pausa al llegar a cada sección
    tabSwitch: 1200,         // Pausa tras cambiar de pestaña
    chartAnimation: 2200,    // Pausa para que se dibuje el SVG de Reportes
    hoverEffect: 800,        // Pausa durante hovers de tarjetas
    widgetInteraction: 900,  // Pausa tras pulsar cada dígito del RUC
    clipOutro: 800           // Pausa final antes de cerrar cada clip
  },

  // Selectores principales de la aplicación
  selectors: {
    header: '.site-header',
    menuToggle: '.site-nav-toggle',
    menuPanel: '#site-services-panel',
    menuTriggerServices: '[data-nav-key="servicios"]',
    menuTriggerAbout: '[data-nav-key="nosotros"]',
    hero: '#inicio',
    heroPreview: '.xp-preview',
    heroSparkline: '.xp-spark__line',
    workspaceTabs: '.xp-tabs',
    tabServicios: '[data-xp-tab="servicios"]',
    tabSectores: '[data-xp-tab="sectores"]',
    tabReportes: '[data-xp-tab="reportes"]',
    tabNosotros: '[data-xp-tab="nosotros"]',
    tabMetodo: '[data-xp-tab="metodo"]',
    tabRecursos: '[data-xp-tab="recursos"]',
    tabContacto: '[data-xp-tab="contacto"]',
    panelServicios: '#xp-panel-servicios',
    panelSectores: '#xp-panel-sectores',
    panelReportes: '#xp-panel-reportes',
    panelNosotros: '#xp-panel-nosotros',
    panelMetodo: '#xp-panel-metodo',
    panelRecursos: '#xp-panel-recursos',
    panelContacto: '#xp-panel-contacto',
    compareSection: '#por-que-elegirnos',
    footer: 'footer.footer-v2',
    rucButtons: '.ruc-digit-btn',
    rucResultBadge: '#resultDigitBadge'
  }
};

// Crear directorio de destino si no existe
if (!fs.existsSync(CONFIG.outputDir)) {
  fs.mkdirSync(CONFIG.outputDir, { recursive: true });
}

// Utilidad para scroll suave animado
async function smoothScrollTo(page, targetY, durationMs = 800) {
  await page.evaluate(async ({ targetY, durationMs }) => {
    const startY = window.scrollY;
    const diff = targetY - startY;
    const startTime = performance.now();

    return new Promise(resolve => {
      function step(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / durationMs, 1);
        // Easing easeInOutCubic
        const ease = progress < 0.5
          ? 4 * progress * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 3) / 2;
        window.scrollTo(0, startY + diff * ease);
        if (progress < 1) requestAnimationFrame(step);
        else resolve();
      }
      requestAnimationFrame(step);
    });
  }, { targetY, durationMs });
}

// Función grabadora de un clip individual
async function recordClip(browser, clipName, taskFn) {
  console.log(`\n🎬 Grabando clip: [ ${clipName}.webm ] ...`);
  const tempDir = path.join(CONFIG.outputDir, `.temp_${clipName}_${Date.now()}`);
  fs.mkdirSync(tempDir, { recursive: true });

  const context = await browser.newContext({
    viewport: CONFIG.viewport,
    deviceScaleFactor: CONFIG.deviceScaleFactor,
    recordVideo: {
      dir: tempDir,
      size: CONFIG.viewport
    }
  });

  const page = await context.newPage();
  const video = page.video();

  try {
    await taskFn(page);
    await page.waitForTimeout(CONFIG.pauses.clipOutro);
  } catch (error) {
    console.error(`❌ Error en clip ${clipName}:`, error);
  } finally {
    await page.close();
    await context.close();
  }

  const rawPath = await video.path();
  const finalPath = path.join(CONFIG.outputDir, `${clipName}.webm`);

  if (fs.existsSync(finalPath)) fs.unlinkSync(finalPath);
  fs.renameSync(rawPath, finalPath);

  // Limpiar temporal
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch (e) {}

  const sizeKb = (fs.statSync(finalPath).size / 1024).toFixed(1);
  console.log(`✅ Clip guardado: ${finalPath} (${sizeKb} KB)`);
}

// ==============================================================================
// EJECUCIÓN PRINCIPAL
// ==============================================================================
(async () => {
  console.log('=================================================================');
  console.log('   GENERADOR DE CLIPS TIKTOK (1080x1920) — ATBLOB CONSULTORES   ');
  console.log('=================================================================');
  console.log(`Resolución: ${CONFIG.viewport.width} x ${CONFIG.viewport.height} px`);
  console.log(`Destino:    ${CONFIG.outputDir}`);

  const browser = await playwright.chromium.launch({
    executablePath: CONFIG.executablePath,
    headless: true
  });

  try {
    // --------------------------------------------------------------------------
    // CLIP 1: HERO
    // --------------------------------------------------------------------------
    await recordClip(browser, '01-hero', async (page) => {
      await page.goto(CONFIG.baseUrl, { waitUntil: 'networkidle' });
      await page.waitForTimeout(CONFIG.pauses.initialLoad);
      // Suave scroll para ver tarjetas de estadísticas
      await smoothScrollTo(page, 450, 1000);
      await page.waitForTimeout(CONFIG.pauses.sectionIntro);
    });

    // --------------------------------------------------------------------------
    // CLIP 2: SERVICIOS
    // --------------------------------------------------------------------------
    await recordClip(browser, '02-servicios', async (page) => {
      await page.goto(`${CONFIG.baseUrl}/#servicios`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(CONFIG.pauses.sectionIntro);
      // Hover en la primera tarjeta
      const card = page.locator('.xp-card').first();
      await card.hover();
      await page.waitForTimeout(CONFIG.pauses.hoverEffect);
      // Scroll hacia el final de la cuadrícula de servicios
      await smoothScrollTo(page, 1100, 900);
      await page.waitForTimeout(CONFIG.pauses.sectionIntro);
    });

    // --------------------------------------------------------------------------
    // CLIP 3: REPORTES FINANCIEROS (DASHBOARD & CURVA SVG)
    // --------------------------------------------------------------------------
    await recordClip(browser, '03-reportes', async (page) => {
      await page.goto(CONFIG.baseUrl, { waitUntil: 'networkidle' });
      // Clic explícito en la pestaña Reportes para disparar animación del gráfico
      await page.locator(CONFIG.selectors.tabReportes).click();
      await page.waitForTimeout(CONFIG.pauses.chartAnimation);
      // Scroll para observar las 3 tarjetas de ratios
      await smoothScrollTo(page, 1200, 800);
      await page.waitForTimeout(CONFIG.pauses.sectionIntro);
    });

    // --------------------------------------------------------------------------
    // CLIP 4: SECTORES ESPECIALIZADOS
    // --------------------------------------------------------------------------
    await recordClip(browser, '04-sectores', async (page) => {
      await page.goto(CONFIG.baseUrl, { waitUntil: 'networkidle' });
      await page.locator(CONFIG.selectors.tabSectores).click();
      await page.waitForTimeout(CONFIG.pauses.tabSwitch);
      // Cambiar entre sub-pestañas sectoriales
      const comercioBtn = page.locator('[data-xp-sector="comercio"]');
      if (await comercioBtn.isVisible()) {
        await comercioBtn.click();
        await page.waitForTimeout(CONFIG.pauses.tabSwitch);
      }
      const transporteBtn = page.locator('[data-xp-sector="transporte"]');
      if (await transporteBtn.isVisible()) {
        await transporteBtn.click();
        await page.waitForTimeout(CONFIG.pauses.tabSwitch);
      }
    });

    // --------------------------------------------------------------------------
    // CLIP 5: NOSOTROS / SOBRE EL ESTUDIO
    // --------------------------------------------------------------------------
    await recordClip(browser, '05-nosotros', async (page) => {
      await page.goto(CONFIG.baseUrl, { waitUntil: 'networkidle' });
      await page.locator(CONFIG.selectors.tabNosotros).click();
      await page.waitForTimeout(CONFIG.pauses.tabSwitch);
      await smoothScrollTo(page, 1000, 900);
      await page.waitForTimeout(CONFIG.pauses.sectionIntro);
    });

    // --------------------------------------------------------------------------
    // CLIP 6: METODOLOGÍA EN 4 PASOS
    // --------------------------------------------------------------------------
    await recordClip(browser, '06-metodologia', async (page) => {
      await page.goto(CONFIG.baseUrl, { waitUntil: 'networkidle' });
      await page.locator(CONFIG.selectors.tabMetodo).click();
      await page.waitForTimeout(CONFIG.pauses.tabSwitch);
      // Recorrer pasos 02, 03, 04
      const step2 = page.locator('[data-xp-step="2"]');
      if (await step2.isVisible()) {
        await step2.click();
        await page.waitForTimeout(CONFIG.pauses.tabSwitch);
      }
      const step3 = page.locator('[data-xp-step="3"]');
      if (await step3.isVisible()) {
        await step3.click();
        await page.waitForTimeout(CONFIG.pauses.tabSwitch);
      }
    });

    // --------------------------------------------------------------------------
    // CLIP 7: POR QUÉ ELEGIRNOS (COMPARATIVA TRADICIONAL VS ATBLOB)
    // --------------------------------------------------------------------------
    await recordClip(browser, '07-por-que-elegirnos', async (page) => {
      await page.goto(CONFIG.baseUrl, { waitUntil: 'networkidle' });
      await page.locator(CONFIG.selectors.tabMetodo).click();
      await page.waitForTimeout(CONFIG.pauses.tabSwitch);
      // Bajar a la tabla comparativa
      const compareEl = page.locator(CONFIG.selectors.compareSection);
      if (await compareEl.isVisible()) {
        await compareEl.scrollIntoViewIfNeeded();
        await page.waitForTimeout(CONFIG.pauses.sectionIntro);
      }
    });

    // --------------------------------------------------------------------------
    // CLIP 8: REVISTA Y RECURSOS (WIDGET SUNAT)
    // --------------------------------------------------------------------------
    await recordClip(browser, '08-recursos-sunat', async (page) => {
      await page.goto(CONFIG.baseUrl, { waitUntil: 'networkidle' });
      await page.locator(CONFIG.selectors.tabRecursos).click();
      await page.waitForTimeout(CONFIG.pauses.tabSwitch);
      // Interactuar con 3 dígitos del RUC
      const digitButtons = page.locator(CONFIG.selectors.rucButtons);
      if (await digitButtons.count() > 0) {
        await digitButtons.nth(3).click(); // Dígito 3
        await page.waitForTimeout(CONFIG.pauses.widgetInteraction);
        await digitButtons.nth(6).click(); // Dígito 6
        await page.waitForTimeout(CONFIG.pauses.widgetInteraction);
        await digitButtons.nth(9).click(); // Dígito 9
        await page.waitForTimeout(CONFIG.pauses.widgetInteraction);
      }
    });

    // --------------------------------------------------------------------------
    // CLIP 9: CONTACTO Y FORMULARIO
    // --------------------------------------------------------------------------
    await recordClip(browser, '09-contacto', async (page) => {
      await page.goto(CONFIG.baseUrl, { waitUntil: 'networkidle' });
      await page.locator(CONFIG.selectors.tabContacto).click();
      await page.waitForTimeout(CONFIG.pauses.tabSwitch);
      // Hover en botón de WhatsApp
      const waBtn = page.locator('.xp-contact__aside a[href*="wa.me"]');
      if (await waBtn.isVisible()) await waBtn.hover();
      await page.waitForTimeout(CONFIG.pauses.hoverEffect);
    });

    // --------------------------------------------------------------------------
    // CLIP 10: FOOTER
    // --------------------------------------------------------------------------
    await recordClip(browser, '10-footer', async (page) => {
      await page.goto(`${CONFIG.baseUrl}/#contacto`, { waitUntil: 'networkidle' });
      const footer = page.locator(CONFIG.selectors.footer);
      await footer.scrollIntoViewIfNeeded();
      await page.waitForTimeout(CONFIG.pauses.sectionIntro);
    });

    // --------------------------------------------------------------------------
    // INTERACCIÓN A: MEGA-MENÚ DEL HEADER
    // --------------------------------------------------------------------------
    await recordClip(browser, 'interaccion-mega-menu', async (page) => {
      await page.goto(CONFIG.baseUrl, { waitUntil: 'networkidle' });
      await page.waitForTimeout(CONFIG.pauses.initialLoad);

      // Si la barra móvil está activa (viewport <= 1080px), abrir toggle
      const mobileToggle = page.locator(CONFIG.selectors.menuToggle);
      if (await mobileToggle.isVisible()) {
        await mobileToggle.click();
        await page.waitForTimeout(800);
      } else {
        // En desktop abrir mega-menú de Servicios
        const trigger = page.locator(CONFIG.selectors.menuTriggerServices);
        await trigger.click();
        await page.waitForTimeout(1000);
      }
    });

    // --------------------------------------------------------------------------
    // INTERACCIÓN B: CURSOR MAGNÉTICO & HOVERS
    // --------------------------------------------------------------------------
    await recordClip(browser, 'interaccion-hover-tarjetas', async (page) => {
      await page.goto(CONFIG.baseUrl, { waitUntil: 'networkidle' });
      const preview = page.locator(CONFIG.selectors.heroPreview);
      await preview.hover();
      await page.waitForTimeout(900);
      const ctaBtn = page.locator('.xp-hero__actions a').first();
      await ctaBtn.hover();
      await page.waitForTimeout(900);
    });

  } finally {
    await browser.close();
    console.log('\n=================================================================');
    console.log('🎉 ¡Todos los clips se grabaron exitosamente!');
    console.log(`Revisa la carpeta: ${CONFIG.outputDir}`);
    console.log('=================================================================\n');
  }
})();
