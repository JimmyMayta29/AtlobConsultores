const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function node(attrs = {}) {
  const listeners = {};
  const classes = new Set();
  return {
    attrs, dataset: { navKey: attrs['data-nav-key'] }, hidden: false,
    style: { setProperty(name, value) { this[name] = value; } },
    addEventListener(type, listener) { (listeners[type] ||= []).push(listener); },
    emit(type, event = {}) { (listeners[type] || []).forEach(listener => listener(event)); },
    getAttribute: name => attrs[name],
    setAttribute(name, value) { attrs[name] = value; },
    removeAttribute(name) { delete attrs[name]; },
    hasAttribute: name => name in attrs,
    get href() { return attrs.href; },
    set href(value) { attrs.href = value; },
    classList: {
      contains: name => classes.has(name), add: name => classes.add(name), remove: name => classes.delete(name),
      toggle(name, state) { if (state) classes.add(name); else classes.delete(name); }
    },
    getBoundingClientRect: () => ({ left: 100, top: 20, bottom: 64, width: 1000 }),
    getClientRects() { return this.closest('[hidden]') ? [] : [{}]; },
    contains(target) { for (let current = target; current; current = current.parentElement) if (current === this) return true; return false; },
    closest(selector) {
      for (let current = this; current; current = current.parentElement) {
        if (selector === '[hidden]' && current.hidden) return current;
        if (selector === '[data-nav-key]' && current.hasAttribute('data-nav-key')) return current;
        if (selector === 'a[href]' && current.hasAttribute('href')) return current;
      }
      return null;
    }
  };
}

async function loadNavigation(base, page, mobile = false) {
  const header = node();
  const nav = node();
  const toggle = node({ 'aria-expanded': 'false' });
  const brand = node({ href: '/index.html' });
  const quote = node({ href: '/index.html#contacto' });
  const services = node({ 'data-nav-key': 'servicios', 'aria-controls': 'site-services-panel', 'aria-expanded': 'false' });
  const about = node({ 'data-nav-key': 'nosotros', 'aria-controls': 'site-about-panel', 'aria-expanded': 'false' });
  const resources = node({ 'data-nav-key': 'recursos', href: '/index.html#revista-recursos' });
  const contact = node({ 'data-nav-key': 'contacto', href: '/index.html#contacto' });
  const triggers = [services, about, resources, contact];
  const servicePanel = node();
  const aboutPanel = node();
  servicePanel.hidden = aboutPanel.hidden = true;
  const serviceLinks = ['/index.html#servicios', '/index.html#outsourcing-contable', '/index.html#reportes', '/index.html#sector-personas'].map(href => node({ href }));
  const aboutLinks = ['/index.html#nosotros', '/index.html#metodologia', '/index.html#por-que-elegirnos'].map(href => node({ href }));
  const links = [brand, ...serviceLinks, ...aboutLinks, resources, contact, quote];
  const controls = [brand, toggle, services, ...serviceLinks, about, ...aboutLinks, resources, contact, quote];
  [nav, toggle, brand, quote].forEach(el => { el.parentElement = header; });
  triggers.forEach(el => { el.parentElement = nav; });
  servicePanel.parentElement = aboutPanel.parentElement = nav;
  serviceLinks.forEach(el => { el.parentElement = servicePanel; });
  aboutLinks.forEach(el => { el.parentElement = aboutPanel; });
  servicePanel.querySelectorAll = () => serviceLinks;
  aboutPanel.querySelectorAll = () => aboutLinks;
  header.querySelector = selector => ({ '.site-nav': nav, '.site-nav-toggle': toggle, '.site-nav-panel--about': aboutPanel })[selector] || null;
  header.querySelectorAll = selector => selector === '[data-nav-key]' ? triggers : controls;
  const footerLinks = [node({ href: '/rss.xml' }), node({ href: 'mailto:contacto@atlob.pe' })];
  const containers = {
    'header-container': { querySelectorAll: () => links },
    'footer-container': { querySelectorAll: () => footerLinks }
  };
  const section = node(); section.id = 'metodologia';
  section.getBoundingClientRect = () => ({ top: 140, bottom: 500 });
  const document = Object.assign(node(), {
    currentScript: { src: new URL('js/layout-loader.js', base).href },
    body: { style: { overflow: 'auto' } }, activeElement: null,
    querySelector: selector => selector === '.site-header' ? header : selector === '.whatsapp-float' ? node() : null,
    querySelectorAll: () => [section],
    getElementById: id => ({ ...containers, 'site-services-panel': servicePanel, 'site-about-panel': aboutPanel, metodologia: section })[id] || null
  });
  [...controls, section].forEach(el => { el.focus = () => { document.activeElement = el; }; });
  const media = Object.assign(node(), { matches: mobile });
  const window = Object.assign(node(), { location: new URL(page), scrollY: 0, innerHeight: 900, matchMedia: () => media });
  const requests = [];
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../Front-end/js/layout-loader.js'), 'utf8'), {
    document, window, URL, console, requestAnimationFrame: callback => callback(),
    fetch: async url => { requests.push(String(url)); return { ok: true, text: async () => '' }; }
  });
  document.emit('DOMContentLoaded');
  await new Promise(setImmediate);
  const key = (target, value, shiftKey = false) => {
    let prevented = false;
    header.emit('keydown', { target, key: value, shiftKey, preventDefault() { prevented = true; } });
    return prevented;
  };
  return { header, nav, toggle, triggers, services, about, servicePanel, aboutPanel, serviceLinks, aboutLinks, controls, brand, quote, resources, contact, document, window, media, requests, links, footerLinks, key };
}

(async () => {
  const html = fs.readFileSync(path.join(__dirname, '../Front-end/Components/header.html'), 'utf8');
  assert.equal((html.match(/data-nav-key=/g) || []).length, 4, 'The primary navigation has four entries');
  for (const [base, page, current] of [
    ['https://example.com/', 'https://example.com/index.html#reportes', 'servicios'],
    ['https://example.com/', 'https://example.com/revista/posts/articulo.html', 'recursos'],
    ['https://example.com/AtlobConsultores/', 'https://example.com/AtlobConsultores/contacto.html', 'contacto']
  ]) {
    const state = await loadNavigation(base, page);
    assert.deepEqual(state.requests, ['Components/header.html', 'Components/footer.html'].map(file => new URL(file, base).href));
    assert.equal(state.quote.href, new URL('index.html#contacto', base).href);
    assert.equal(state.serviceLinks[1].href, new URL('index.html#outsourcing-contable', base).href);
    assert.equal(state.footerLinks[1].href, 'mailto:contacto@atlob.pe');
    assert.equal(state.triggers.find(el => el.classList.contains('is-current')).dataset.navKey, current);
  }

  const desktop = await loadNavigation('https://example.com/', 'https://example.com/index.html#servicios');
  desktop.services.emit('click');
  assert.equal(desktop.servicePanel.hidden, false);
  assert.equal(desktop.services.getAttribute('aria-expanded'), 'true');
  assert.ok(desktop.header.classList.contains('is-menu-open'));
  assert.ok(desktop.key(desktop.services, 'ArrowDown'));
  assert.equal(desktop.document.activeElement, desktop.serviceLinks[0]);
  desktop.about.emit('click');
  assert.equal(desktop.servicePanel.hidden, true);
  assert.equal(desktop.aboutPanel.hidden, false);
  desktop.key(desktop.about, 'Escape');
  assert.equal(desktop.aboutPanel.hidden, true);
  assert.equal(desktop.document.activeElement, desktop.about);
  desktop.services.emit('click');
  desktop.document.emit('click', { target: node() });
  assert.equal(desktop.servicePanel.hidden, true);
  desktop.document.activeElement = null;
  desktop.window.scrollY = 700; desktop.window.emit('scroll');
  assert.ok(desktop.header.classList.contains('is-hidden'));
  assert.ok(desktop.about.classList.contains('is-current'), 'Scrollspy selects the section group');
  desktop.window.scrollY = 500; desktop.window.emit('scroll');
  assert.equal(desktop.header.classList.contains('is-hidden'), false);
  desktop.services.focus(); desktop.window.scrollY = 900; desktop.window.emit('scroll');
  assert.equal(desktop.header.classList.contains('is-hidden'), false, 'Keyboard focus keeps the header visible');

  const mobile = await loadNavigation('https://example.com/', 'https://example.com/index.html', true);
  assert.equal(mobile.nav.inert, true);
  mobile.toggle.emit('click');
  assert.equal(mobile.nav.inert, false);
  assert.equal(mobile.document.body.style.overflow, 'hidden');
  assert.equal(mobile.document.activeElement, mobile.services);
  mobile.services.emit('click');
  assert.equal(mobile.servicePanel.hidden, false);
  mobile.brand.focus(); mobile.key(mobile.brand, 'Tab', true);
  assert.equal(mobile.document.activeElement, mobile.quote);
  mobile.key(mobile.quote, 'Tab');
  assert.equal(mobile.document.activeElement, mobile.brand);
  mobile.key(mobile.services, 'Escape');
  assert.equal(mobile.toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(mobile.document.activeElement, mobile.toggle);
  assert.equal(mobile.document.body.style.overflow, 'auto');
  mobile.toggle.emit('click'); mobile.media.matches = false; mobile.media.emit('change');
  assert.equal(mobile.document.body.style.overflow, 'auto');
  assert.equal(mobile.nav.inert, false);
  mobile.media.matches = true; mobile.media.emit('change');
  mobile.toggle.emit('click'); mobile.about.emit('click');
  mobile.header.emit('click', { target: mobile.aboutLinks[1] });
  assert.equal(mobile.toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(mobile.document.activeElement.id, 'metodologia', 'An in-page destination receives focus after mobile navigation');
  assert.equal(mobile.document.body.style.overflow, 'auto');
  console.log('PASS: editorial navigation paths, disclosures, keyboard, scrollspy, focus visibility, mobile focus trap and body lock.');
})().catch(error => { console.error(error); process.exitCode = 1; });
