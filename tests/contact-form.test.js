const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const validValues = {
  nombre: 'María Prueba', telefono: '940 781 298', email: 'test@example.com',
  documento: '12345678', servicio: 'outsourcing', mensaje: 'Necesito una cotización.'
};

function loadForm(response = async () => ({ ok: true, json: async () => ({ success: true }) })) {
  const nodes = {};
  const document = { activeElement: null, getElementById: id => nodes[id], addEventListener(name, fn) { this[name] = fn; } };
  const create = id => {
    const classes = new Set();
    const attrs = {};
    const listeners = {};
    return nodes[id] = {
      attrs, style: {}, value: '',
      classList: { add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name) },
      setAttribute: (name, value) => { attrs[name] = value; },
      removeAttribute: name => { delete attrs[name]; },
      addEventListener: (name, fn) => { listeners[name] = fn; },
      emit: (name, event = {}) => listeners[name]?.(event),
      focus() { document.activeElement = this; }
    };
  };
  ['contactForm', 'formFeedback', 'btn-enviar', 'consent-check', '_honeypot'].forEach(create);
  for (const [id, value] of Object.entries(validValues)) {
    create(id).value = value;
    create(`group-${id}`);
    create(`err-${id}`);
  }
  nodes['consent-check'].checked = true;
  let resets = 0;
  nodes.contactForm.reset = () => { resets++; Object.keys(validValues).forEach(id => { nodes[id].value = ''; }); };
  nodes.contactForm.querySelector = selector => selector === '[name="_honeypot"]' ? nodes._honeypot :
    Object.keys(validValues).map(id => nodes[id]).find(node => node.classList.contains('input-error'));
  const requests = [];
  const timers = [];
  const analytics = [];
  const window = { location: { href: '/contacto.html' }, atlobAnalytics: { trackEvent: (name, details) => analytics.push({ name, details }) } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../Front-end/js/contact-form.js'), 'utf8'), {
    document, window, console: { error() {} },
    setTimeout: (callback, delay) => { timers.push({ callback, delay }); },
    fetch: (...args) => { requests.push(args); return response(...args); }
  });
  document.DOMContentLoaded();
  return { nodes, document, requests, timers, analytics, window, resets: () => resets,
    submit: () => nodes.contactForm.emit('submit', { preventDefault() {} }) };
}

function assertRetained(state) {
  assert.equal(state.nodes.formFeedback.className, 'form-feedback error');
  for (const [id, value] of Object.entries(validValues)) assert.equal(state.nodes[id].value, value);
  assert.equal(state.resets(), 0);
  assert.equal(state.nodes['btn-enviar'].disabled, false);
  assert.ok(state.nodes['btn-enviar'].innerHTML.includes('Enviar Solicitud'));
  assert.equal(state.window.location.href, '/contacto.html');
  assert.equal(state.timers.length, 0, 'A failed request must never schedule a success redirect');
  assert.equal(state.analytics.length, 0, 'A failed request must never become a generated lead');
}

(async () => {
  const invalid = loadForm();
  Object.assign(invalid.nodes.nombre, { value: 'Al' });
  Object.assign(invalid.nodes.telefono, { value: 'abc' });
  Object.assign(invalid.nodes.email, { value: 'correo' });
  Object.assign(invalid.nodes.documento, { value: '123456789' });
  Object.assign(invalid.nodes.servicio, { value: '' });
  invalid.nodes['consent-check'].checked = false;
  await invalid.submit();
  assert.equal(invalid.requests.length, 0);
  for (const id of ['nombre', 'telefono', 'email', 'documento', 'servicio']) {
    assert.equal(invalid.nodes[id].attrs['aria-invalid'], 'true');
    assert.ok(invalid.nodes[`err-${id}`].textContent);
  }
  assert.equal(invalid.document.activeElement, invalid.nodes.nombre, 'Invalid fields are addressed before consent');
  invalid.nodes.email.value = validValues.email;
  invalid.nodes.email.emit('blur');
  assert.equal(invalid.nodes.email.attrs['aria-invalid'], undefined);
  assert.equal(invalid.nodes['err-email'].textContent, '');

  const consent = loadForm();
  consent.nodes['consent-check'].checked = false;
  await consent.submit();
  assert.equal(consent.requests.length, 0);
  assert.equal(consent.document.activeElement, consent.nodes['consent-check']);
  assert.equal(consent.nodes['consent-check'].attrs['aria-invalid'], 'true');
  consent.nodes['consent-check'].checked = true;
  consent.nodes['consent-check'].emit('change');
  assert.equal(consent.nodes['consent-check'].attrs['aria-invalid'], undefined);
  const spam = loadForm();
  spam.nodes._honeypot.value = 'bot';
  await spam.submit();
  assert.equal(spam.requests.length, 0);

  let rejectRequest;
  const offline = loadForm(() => new Promise((resolve, reject) => { rejectRequest = reject; }));
  const pending = offline.submit();
  assert.equal(offline.nodes['btn-enviar'].disabled, true, 'Submission disables the action until the request settles');
  assert.equal(offline.nodes.formFeedback.className, 'form-feedback info');
  rejectRequest(new Error('Simulated offline'));
  await pending;
  assertRetained(offline);

  for (const response of [
    { ok: true, json: async () => ({ success: false }) },
    { ok: true, json: async () => ({ success: 'false' }) },
    { ok: false, json: async () => ({ message: 'Service unavailable' }) },
    { ok: true, json: async () => { throw new Error('Malformed response'); } }
  ]) {
    const rejected = loadForm(async () => response);
    await rejected.submit();
    assert.equal(rejected.requests.length, 1);
    assertRetained(rejected);
  }

  const success = loadForm();
  await success.submit();
  assert.equal(success.requests.length, 1);
  const payload = JSON.parse(success.requests[0][1].body);
  assert.equal(success.requests[0][1].method, 'POST');
  assert.equal(payload.Correo, validValues.email);
  assert.equal(payload.Documento_RUC_DNI, validValues.documento);
  assert.equal(payload.Mensaje_Empresa, validValues.mensaje);
  assert.equal(success.nodes.formFeedback.className, 'form-feedback success');
  assert.equal(success.resets(), 1);
  assert.equal(success.analytics.length, 1);
  assert.equal(success.analytics[0].name, 'lead_generated');
  assert.equal(success.analytics[0].details.document_type, 'DNI');
  assert.equal(success.nodes['btn-enviar'].disabled, false);
  assert.equal(success.timers.length, 1);
  assert.equal(success.window.location.href, '/contacto.html');
  success.timers[0].callback();
  assert.equal(success.window.location.href, '/gracias.html');
  console.log('PASS: contact validation, consent focus, blocked spam, pending state, preserved inputs on failure, rejected false success, and confirmed success redirect.');
})().catch(error => { console.error(error); process.exitCode = 1; });
