const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function node() {
  const events = {};
  const classes = new Set();
  const attrs = {};
  return {
    classes, attrs, dataset: {}, textContent: '', matches: () => false,
    style: { setProperty(name, value) { this[name] = value; } },
    addEventListener(name, fn) { (events[name] ||= []).push(fn); },
    emit(name, event = {}) { (events[name] || []).forEach(fn => fn(event)); },
    setAttribute(name, value) { attrs[name] = value; },
    classList: {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      contains: name => classes.has(name),
      toggle(name, active) { if (active) classes.add(name); else classes.delete(name); }
    }
  };
}

function loadMain({ reduced = false, observerSupport = true, finePointer = true, hash = '' } = {}) {
  const reveals = Array.from({ length: 4 }, node);
  reveals.forEach(item => { item.matches = () => true; item.parentElement = { children: reveals }; });
  const decorative = Object.assign(node(), { textContent: '01' });
  const counter = Object.assign(node(), { textContent: '6', dataset: { count: '6' } });
  const invalid = Object.assign(node(), { textContent: 'Sin datos', dataset: { count: 'invalid' } });
  const services = Array.from({ length: 3 }, node);
  const serviceLink = node();
  const group = {
    querySelectorAll: () => services.filter(item => item.open),
    contains: item => services.includes(item) || item === serviceLink
  };
  services.forEach((item, index) => {
    Object.assign(item, { id: `service-${index}`, parentElement: group, open: index === 0, matches: selector => selector === '.ed-service' });
  });
  const digits = Array.from({ length: 10 }, (_, index) => Object.assign(node(), {
    dataset: { digit: String(index) }, tabIndex: index === 0 ? 0 : -1
  }));
  const result = { resultDigitBadge: node(), resultOfficialDate: node(), resultAtlobDate: node() };
  const photo = node();
  const document = Object.assign(node(), {
    activeElement: null,
    getElementById: id => result[id] || services.find(item => item.id === id) || null,
    querySelectorAll: selector => ({
      '[data-reveal], .reveal': reveals, '[data-count]': [counter, invalid],
      '.ed-service': services, '.ruc-digit-btn': digits, '[data-parallax]': [photo]
    })[selector] || []
  });
  digits.forEach(item => { item.focus = () => { document.activeElement = item; }; });
  const motion = Object.assign(node(), { matches: reduced });
  const window = Object.assign(node(), {
    location: { hash }, innerWidth: 1280, innerHeight: 800, scrollY: 300,
    matchMedia: query => query.includes('prefers-reduced-motion') ? motion : { matches: finePointer }
  });
  const observers = [];
  class Observer {
    constructor(callback, options) { Object.assign(this, { callback, options, nodes: [], removed: [] }); observers.push(this); }
    observe(item) { this.nodes.push(item); }
    unobserve(item) { this.removed.push(item); }
    disconnect() { this.disconnected = true; }
  }
  if (observerSupport) window.IntersectionObserver = Observer;
  const frames = [];
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../Front-end/js/main.js'), 'utf8'), {
    document, window, IntersectionObserver: Observer, performance: { now: () => 0 },
    requestAnimationFrame: callback => { frames.push(callback); }
  });
  document.emit('DOMContentLoaded');
  const flush = (time = 750) => { frames.splice(0).forEach(callback => callback(time)); };
  return { document, window, motion, reveals, decorative, counter, invalid, services, serviceLink, digits, result, photo, observers, frames, flush };
}

function checkMotionAndCounters() {
  const state = loadMain();
  const revealObserver = state.observers.find(observer => observer.nodes.includes(state.reveals[0]));
  assert.equal(revealObserver.options.threshold, 0, 'Tall sections reveal as soon as they enter the viewport');
  revealObserver.callback([{ target: state.reveals[0], isIntersecting: false }]);
  assert.equal(state.reveals[0].classes.has('is-visible'), false);
  revealObserver.callback([{ target: state.reveals[0], isIntersecting: true }]);
  assert.ok(state.reveals[0].classes.has('is-visible'));
  assert.equal(state.reveals[0].classes.has('ed-pending'), false);
  assert.ok(revealObserver.removed.includes(state.reveals[0]), 'A revealed section stops being observed');
  const counterObserver = state.observers.find(observer => observer.nodes.includes(state.counter));
  assert.equal(counterObserver.nodes.includes(state.decorative), false, 'Decorative labels never become zero counters');
  counterObserver.callback(counterObserver.nodes.map(target => ({ target, isIntersecting: true })));
  state.flush();
  assert.equal(state.counter.textContent, '6');
  assert.equal(state.invalid.textContent, 'Sin datos');
  assert.equal(state.decorative.textContent, '01');
  assert.ok(state.photo.style['--parallax-y'] !== '0px');
  state.motion.matches = true;
  state.motion.emit('change', { matches: true });
  state.flush();
  assert.ok(revealObserver.disconnected);
  assert.ok(state.reveals.every(item => item.classes.has('is-visible') && !item.classes.has('ed-pending')));
  assert.equal(state.photo.style['--parallax-y'], '0px', 'Changing reduced motion removes parallax');
  for (const options of [{ reduced: true }, { observerSupport: false }]) {
    const fallback = loadMain(options);
    assert.equal(fallback.observers.length, 0);
    assert.ok(fallback.reveals.every(item => item.classes.has('is-visible') && !item.classes.has('ed-pending')));
    assert.equal(fallback.counter.textContent, '6', 'Counter content stays readable without animation');
  }
}

function checkServiceDetails() {
  const state = loadMain();
  state.services[1].open = true;
  state.services[1].emit('toggle');
  assert.deepEqual(state.services.map(item => item.open), [false, true, false]);
  state.services[1].open = false;
  state.services[1].emit('toggle');
  assert.ok(state.services.every(item => !item.open), 'Native details may all be closed');
  state.services[2].emit('pointerenter');
  assert.equal(state.services[2].open, true);
  state.document.activeElement = state.serviceLink;
  state.services[0].emit('pointerenter');
  assert.equal(state.services[0].open, false, 'Hover preserves the service containing keyboard focus');
  const touch = loadMain({ finePointer: false });
  touch.services[1].emit('pointerenter');
  assert.equal(touch.services[1].open, false, 'Touch input preserves native details activation');
  const linked = loadMain({ hash: '#service-2' });
  assert.equal(linked.services[2].open, true, 'A direct service link opens its content');
  state.window.location.hash = '#service-0';
  state.window.emit('hashchange');
  assert.equal(state.services[0].open, true);
  state.window.location.hash = '#missing-section';
  assert.doesNotThrow(() => state.window.emit('hashchange'));
}

function checkCalendarRadios() {
  const state = loadMain({ reduced: true });
  const assertSelected = index => {
    assert.deepEqual(state.digits.map(item => item.attrs['aria-checked']), state.digits.map((_, i) => String(i === index)));
    assert.deepEqual(state.digits.map(item => item.tabIndex), state.digits.map((_, i) => i === index ? 0 : -1));
    assert.equal(state.result.resultDigitBadge.textContent, String(index));
    assert.ok(state.result.resultOfficialDate.textContent.includes(`RUC terminado en ${index}:`));
  };
  state.digits[4].emit('click');
  assertSelected(4);
  for (const [from, key, next] of [[4, 'ArrowRight', 5], [5, 'ArrowDown', 6], [6, 'ArrowUp', 5], [5, 'ArrowLeft', 4], [4, 'Home', 0], [0, 'ArrowLeft', 9], [9, 'ArrowRight', 0], [0, 'End', 9]]) {
    let prevented = false;
    state.digits[from].emit('keydown', { key, preventDefault() { prevented = true; } });
    assert.ok(prevented);
    assertSelected(next);
    assert.equal(state.document.activeElement, state.digits[next]);
  }
  let prevented = false;
  state.digits[9].emit('keydown', { key: 'Tab', preventDefault() { prevented = true; } });
  assert.equal(prevented, false, 'Tab retains its normal exit from the radio group');
  assertSelected(9);
}

checkMotionAndCounters();
checkServiceDetails();
checkCalendarRadios();
console.log('PASS: reveal fallbacks, reduced motion, counters, native service details, deep links, and calendar radio keyboard flow.');
