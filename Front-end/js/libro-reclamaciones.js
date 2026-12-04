document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('claimsForm');
  if (!form) return;

  const dateDisplay = document.getElementById('claim-date-display');
  const formatPeruDate = (date = new Date()) =>
    new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima',
      dateStyle: 'long',
      timeStyle: 'short',
    }).format(date);

  if (dateDisplay) dateDisplay.textContent = formatPeruDate();

  const minorCheck = document.getElementById('claim-menor');
  const guardianGroup = document.getElementById('group-claim-apoderado');
  const guardianInput = document.getElementById('claim-apoderado');
  if (minorCheck && guardianGroup) {
    minorCheck.addEventListener('change', () => {
      guardianGroup.hidden = !minorCheck.checked;
      if (guardianInput) guardianInput.required = minorCheck.checked;
    });
  }

  const printBtn = document.getElementById('btn-print-receipt');
  if (printBtn) {
    printBtn.addEventListener('click', () => window.print());
  }

  const feedback = document.getElementById('claimFeedback');
  const submitBtn = document.getElementById('btn-enviar-reclamo');
  const receipt = document.getElementById('claimReceipt');

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phoneRegex = /^[0-9\s+()-]{7,15}$/;

  const setErr = (id, msg) => {
    const field = document.getElementById(id);
    const err = document.getElementById(`err-${id}`);
    if (field) field.setAttribute('aria-invalid', 'true');
    if (err) {
      err.textContent = msg;
      err.style.display = 'block';
    }
  };

  const clearErr = (id) => {
    const field = document.getElementById(id);
    const err = document.getElementById(`err-${id}`);
    if (field) field.removeAttribute('aria-invalid');
    if (err) {
      err.textContent = '';
      err.style.display = 'none';
    }
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const requiredIds = [
      'claim-nombre',
      'claim-documento',
      'claim-domicilio',
      'claim-telefono',
      'claim-email',
      'claim-descripcion-bien',
      'claim-tipo',
      'claim-detalle',
      'claim-pedido',
      'claim-apoderado',
    ];
    requiredIds.forEach(clearErr);

    const honeypot = form.querySelector('[name="_honeypot"]')?.value;
    if (honeypot) return;

    const nombre = document.getElementById('claim-nombre').value.trim();
    const docTipo = document.getElementById('claim-doc-tipo').value;
    const documento = document.getElementById('claim-documento').value.trim();
    const domicilio = document.getElementById('claim-domicilio').value.trim();
    const telefono = document.getElementById('claim-telefono').value.trim();
    const email = document.getElementById('claim-email').value.trim();
    const esMenor = Boolean(minorCheck?.checked);
    const apoderado = guardianInput ? guardianInput.value.trim() : '';
    const objeto = document.getElementById('claim-objeto').value;
    const monto = document.getElementById('claim-monto').value.trim() || '0.00';
    const descripcionBien = document.getElementById('claim-descripcion-bien').value.trim();
    const tipoReclamo = document.getElementById('claim-tipo').value;
    const detalle = document.getElementById('claim-detalle').value.trim();
    const pedido = document.getElementById('claim-pedido').value.trim();
    const consent = document.getElementById('claim-consent').checked;

    let hasErrors = false;
    if (nombre.length < 3) { setErr('claim-nombre', 'Ingrese su nombre completo o razón social.'); hasErrors = true; }
    if (!/^[A-Za-z0-9-]{8,15}$/.test(documento)) { setErr('claim-documento', 'Ingrese un número de documento válido.'); hasErrors = true; }
    if (domicilio.length < 5) { setErr('claim-domicilio', 'Ingrese su domicilio completo.'); hasErrors = true; }
    if (!phoneRegex.test(telefono)) { setErr('claim-telefono', 'Ingrese un teléfono válido.'); hasErrors = true; }
    if (!emailRegex.test(email)) { setErr('claim-email', 'Ingrese un correo electrónico válido.'); hasErrors = true; }
    if (esMenor && apoderado.length < 5) { setErr('claim-apoderado', 'Ingrese los datos del padre, madre o apoderado.'); hasErrors = true; }
    if (descripcionBien.length < 3) { setErr('claim-descripcion-bien', 'Describa el servicio o bien.'); hasErrors = true; }
    if (!tipoReclamo) { setErr('claim-tipo', 'Seleccione si registra un Reclamo o una Queja.'); hasErrors = true; }
    if (detalle.length < 10) { setErr('claim-detalle', 'Detalle los hechos (mínimo 10 caracteres).'); hasErrors = true; }
    if (pedido.length < 5) { setErr('claim-pedido', 'Indique su pedido concreto.'); hasErrors = true; }

    if (hasErrors) {
      feedback.className = 'form-feedback error';
      feedback.textContent = 'Por favor, complete correctamente los campos señalados.';
      form.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    if (!consent) {
      feedback.className = 'form-feedback error';
      feedback.textContent = 'Debe aceptar la Política de Privacidad para registrar su hoja de reclamación.';
      document.getElementById('claim-consent').focus();
      return;
    }

    const now = new Date();
    const dateStamp = now.toISOString().slice(0, 10).replace(/-/g, '');
    const rand = typeof crypto !== 'undefined' && crypto.getRandomValues
      ? Array.from(crypto.getRandomValues(new Uint8Array(3))).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase()
      : String(Math.floor(100000 + Math.random() * 900000));
    const claimCode = `REC-${dateStamp}-${rand}`;
    const fechaRegistro = formatPeruDate(now);

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span>Registrando...</span> <span class="btn-pill-arrow"><i class="fas fa-spinner fa-spin" aria-hidden="true"></i></span>';
    feedback.className = 'form-feedback info';
    feedback.textContent = 'Enviando hoja de reclamación...';

    try {
      const response = await fetch('https://formsubmit.co/ajax/atlobconsultores@gmail.com', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          _subject: `[LIBRO DE RECLAMACIONES] ${claimCode} — ${tipoReclamo} (${nombre})`,
          _captcha: 'false',
          _template: 'table',
          Codigo_Reclamo: claimCode,
          Fecha_Registro_Peru: fechaRegistro,
          Proveedor: 'Atlob Consultores — Joseph Jimmy Mayta Carhuancho (RUC 10722364002)',
          Consumidor: nombre,
          Documento: `${docTipo} ${documento}`,
          Domicilio: domicilio,
          Telefono: telefono,
          Correo: email,
          Menor_de_Edad: esMenor ? `Sí — Apoderado: ${apoderado}` : 'No',
          Objeto_Contratado: `${objeto} (Monto S/ ${monto})`,
          Descripcion_Servicio: descripcionBien,
          Tipo: tipoReclamo,
          Detalle: detalle,
          Pedido_Consumidor: pedido,
        }),
      });

      const result = await response.json();
      if (!response.ok || result.success === false || result.success === 'false') {
        throw new Error('No se pudo registrar el envío');
      }

      document.getElementById('receipt-code').textContent = claimCode;
      document.getElementById('receipt-date').textContent = fechaRegistro;
      document.getElementById('receipt-consumer').textContent = nombre;
      document.getElementById('receipt-doc').textContent = `${docTipo} ${documento}`;
      document.getElementById('receipt-type').textContent = tipoReclamo;
      document.getElementById('receipt-subject').textContent = descripcionBien;
      receipt.hidden = false;

      feedback.className = 'form-feedback success';
      feedback.textContent = `Hoja de reclamación ${claimCode} registrada correctamente. Conserve su constancia.`;
      form.reset();
      if (guardianGroup) guardianGroup.hidden = true;
    } catch (err) {
      feedback.className = 'form-feedback error';
      feedback.innerHTML = 'No se pudo enviar automáticamente en este momento. Puede remitir su reclamo directamente a <a href="mailto:atlobconsultores@gmail.com" style="color:inherit;text-decoration:underline;font-weight:bold;">atlobconsultores@gmail.com</a> con su código y detalle.';
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<span>Registrar Hoja de Reclamación</span> <span class="btn-pill-arrow"><i class="fas fa-file-signature" aria-hidden="true"></i></span>';
    }
  });
});
