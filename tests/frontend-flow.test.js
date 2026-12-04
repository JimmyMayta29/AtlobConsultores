const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function element(attrs = {}) {
  const listeners = {};
  const classes = new Set();
  return {
    attrs, classes,
    addEventListener(name, fn) { (listeners[name] ||= []).push(fn); },
    emit(name, event = {}) { (listeners[name] || []).forEach(fn => fn(event)); },
    getAttribute: name => attrs[name],
    setAttribute: (name, value) => { attrs[name] = value; },
    removeAttribute: name => { delete attrs[name]; },
    get href() { return attrs.href; }, set href(value) { attrs.href = value; },
    focus() { this.focused = true; },
    classList: {
      toggle(name, active) { if (active) classes.add(name); else classes.delete(name); },
      add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name)
    }
  };
}

function checkSavedCookiePreferences() {
  const nodes = {};
  let saved = JSON.stringify({ necessary: true, analytics: false, preferences: true });
  const document = Object.assign(element(), {
    readyState: 'complete', getElementById: id => nodes[id] || null,
    body: {
      style: { overflow: 'auto' },
      insertAdjacentHTML(position, html) {
        for (const match of html.matchAll(/id="([^"]+)"/g)) {
          const node = nodes[match[1]] = element();
          node.isConnected = true;
          node.focus = () => { document.activeElement = node; };
        }
        nodes['atlob-cookie-modal'].querySelectorAll = () => ['btn-cookie-modal-close', 'cookie-opt-analytics', 'cookie-opt-preferences', 'btn-cookie-save-preferences'].map(id => nodes[id]);
      }
    }
  });
  const opener = { isConnected: true, focus() { document.activeElement = this; } };
  document.activeElement = opener;
  const updates = [];
  const window = { dispatchEvent: event => updates.push(event.detail) };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../Front-end/js/cookie-consent.js'), 'utf8'), {
    document, window, console, setTimeout: () => 0,
    localStorage: { getItem: () => saved, setItem: (key, value) => { saved = value; } },
    CustomEvent: function (type, options) { this.detail = options.detail; }
  });
  assert.equal(nodes['atlob-cookie-banner'], undefined);
  assert.equal(nodes['atlob-cookie-modal'], undefined);
  window.atlobCookieConsent.openSettings();
  assert.equal(nodes['atlob-cookie-banner'], undefined);
  assert.equal(nodes['cookie-opt-analytics'].checked, false);
  assert.equal(nodes['cookie-opt-preferences'].checked, true);
  assert.equal(document.activeElement, nodes['btn-cookie-modal-close']);
  document.emit('keydown', { key: 'Tab', shiftKey: true, preventDefault() {} });
  assert.equal(document.activeElement, nodes['btn-cookie-save-preferences']);
  document.emit('keydown', { key: 'Tab', shiftKey: false, preventDefault() {} });
  assert.equal(document.activeElement, nodes['btn-cookie-modal-close']);
  document.emit('keydown', { key: 'Escape', preventDefault() {} });
  assert.equal(document.activeElement, opener);
  assert.equal(nodes['atlob-cookie-modal'].attrs['aria-hidden'], 'true');
  assert.equal(document.body.style.overflow, 'auto');
  window.atlobCookieConsent.openSettings();
  nodes['cookie-opt-analytics'].checked = true;
  nodes['btn-cookie-save-preferences'].emit('click');
  assert.equal(JSON.parse(saved).analytics, true);
  assert.equal(JSON.parse(saved).preferences, true);
  assert.equal(JSON.parse(saved).necessary, true);
  assert.equal(updates.length, 1);
  assert.equal(document.activeElement, opener);
}

function checkServiceModalFocus() {
  const modal = element({ 'aria-hidden': 'true' });
  const title = element();
  const description = element();
  const list = element();
  const button = element();
  const close = element();
  const card = element({ 'data-service': 'outsourcing-contable' });
  const opener = element();
  const nodes = { serviceModal: modal, modalTitle: title, modalDescription: description, modalList: list };
  const document = Object.assign(element(), {
    body: { style: { overflow: 'scroll' } },
    getElementById: id => nodes[id],
    querySelector: selector => ({ '.modal-btn': button, '.close-modal': close })[selector],
    querySelectorAll: () => [card, opener]
  });
  card.closest = () => card;
  opener.closest = () => card;
  card.querySelector = () => opener;
  modal.querySelectorAll = () => [close, button];
  [opener, close, button].forEach(node => { node.focus = () => { document.activeElement = node; }; });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../Front-end/js/servicios.js'), 'utf8'), { document });
  document.emit('DOMContentLoaded');
  opener.focus();
  opener.emit('click', { currentTarget: opener, stopPropagation() {} });
  assert.equal(modal.attrs['aria-hidden'], 'false');
  assert.equal(document.activeElement, close);
  assert.equal(document.body.style.overflow, 'hidden');
  assert.equal(title.textContent, 'Outsourcing Contable y Tributario');
  assert.ok(button.href.startsWith('https://wa.me/51940781298?text='));
  assert.equal(button.rel, 'noopener noreferrer');
  document.emit('keydown', { key: 'Tab', shiftKey: true, preventDefault() {} });
  assert.equal(document.activeElement, button);
  document.emit('keydown', { key: 'Tab', shiftKey: false, preventDefault() {} });
  assert.equal(document.activeElement, close);
  document.emit('keydown', { key: 'Escape', preventDefault() {} });
  assert.equal(modal.attrs['aria-hidden'], 'true');
  assert.equal(document.activeElement, opener);
  assert.equal(document.body.style.overflow, 'scroll');
  card.emit('click', { currentTarget: card, stopPropagation() {} });
  modal.emit('click', { target: modal });
  assert.equal(document.activeElement, opener, 'Clicking a card restores focus to its actionable button');
  assert.equal(modal.attrs['aria-hidden'], 'true');
}

checkSavedCookiePreferences();
checkServiceModalFocus();
console.log('PASS: saved cookie preferences and service modal focus.');
