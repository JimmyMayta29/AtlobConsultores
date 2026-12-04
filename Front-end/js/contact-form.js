document.addEventListener('DOMContentLoaded', () => {
        const form = document.getElementById('contactForm');
        if (!form) return;
        const feedback = document.getElementById('formFeedback');
        const btn = document.getElementById('btn-enviar');

        // Field inputs
        const nombreInput = document.getElementById('nombre');
        const telefonoInput = document.getElementById('telefono');
        const emailInput = document.getElementById('email');
        const documentoInput = document.getElementById('documento');
        const servicioSelect = document.getElementById('servicio');
        const consentCheck = document.getElementById('consent-check');
        consentCheck.addEventListener('change', () => consentCheck.removeAttribute('aria-invalid'));

        // Validation helpers
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const phoneRegex = /^[0-9\s+()-]{7,15}$/;
        const docRegex = /^[0-9]{8,11}$/;

        function setFieldError(field, groupId, errorId, message) {
            const group = document.getElementById(groupId);
            const errEl = document.getElementById(errorId);
            if (group) group.classList.add('has-error');
            if (field) {
                field.setAttribute('aria-invalid', 'true');
                field.classList.add('input-error');
            }
            if (errEl) {
                errEl.textContent = message;
                errEl.style.display = 'block';
            }
        }

        function clearFieldError(field, groupId, errorId) {
            const group = document.getElementById(groupId);
            const errEl = document.getElementById(errorId);
            if (group) group.classList.remove('has-error');
            if (field) {
                field.removeAttribute('aria-invalid');
                field.classList.remove('input-error');
            }
            if (errEl) {
                errEl.textContent = '';
                errEl.style.display = 'none';
            }
        }

        // Live blur events
        nombreInput.addEventListener('blur', () => {
            const val = nombreInput.value.trim();
            if (!val) {
                setFieldError(nombreInput, 'group-nombre', 'err-nombre', 'Ingrese su nombre y apellidos.');
            } else if (val.length < 3) {
                setFieldError(nombreInput, 'group-nombre', 'err-nombre', 'El nombre debe tener al menos 3 caracteres.');
            } else {
                clearFieldError(nombreInput, 'group-nombre', 'err-nombre');
            }
        });

        telefonoInput.addEventListener('blur', () => {
            const val = telefonoInput.value.trim();
            if (!val) {
                setFieldError(telefonoInput, 'group-telefono', 'err-telefono', 'Ingrese su número de teléfono.');
            } else if (!phoneRegex.test(val)) {
                setFieldError(telefonoInput, 'group-telefono', 'err-telefono', 'Ingrese un teléfono válido (ej. 940 781 298).');
            } else {
                clearFieldError(telefonoInput, 'group-telefono', 'err-telefono');
            }
        });

        emailInput.addEventListener('blur', () => {
            const val = emailInput.value.trim();
            if (!val) {
                setFieldError(emailInput, 'group-email', 'err-email', 'Ingrese su correo electrónico.');
            } else if (!emailRegex.test(val)) {
                setFieldError(emailInput, 'group-email', 'err-email', 'Ingrese un correo electrónico válido (ej. juan@empresa.com).');
            } else {
                clearFieldError(emailInput, 'group-email', 'err-email');
            }
        });

        documentoInput.addEventListener('blur', () => {
            const val = documentoInput.value.trim();
            if (!val) {
                setFieldError(documentoInput, 'group-documento', 'err-documento', 'Ingrese su RUC (11 dígitos) o DNI (8 dígitos).');
            } else if (!docRegex.test(val) || (val.length !== 8 && val.length !== 11)) {
                setFieldError(documentoInput, 'group-documento', 'err-documento', 'El documento debe tener 8 dígitos (DNI) u 11 dígitos (RUC).');
            } else {
                clearFieldError(documentoInput, 'group-documento', 'err-documento');
            }
        });

        servicioSelect.addEventListener('change', () => {
            if (!servicioSelect.value) {
                setFieldError(servicioSelect, 'group-servicio', 'err-servicio', 'Seleccione un área de servicio requerida.');
            } else {
                clearFieldError(servicioSelect, 'group-servicio', 'err-servicio');
            }
        });

        // Form submit
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            // Clear previous errors
            clearFieldError(nombreInput, 'group-nombre', 'err-nombre');
            clearFieldError(telefonoInput, 'group-telefono', 'err-telefono');
            clearFieldError(emailInput, 'group-email', 'err-email');
            clearFieldError(documentoInput, 'group-documento', 'err-documento');
            clearFieldError(servicioSelect, 'group-servicio', 'err-servicio');

            let hasErrors = false;

            const nombre = nombreInput.value.trim();
            const telefono = telefonoInput.value.trim();
            const email = emailInput.value.trim();
            const documento = documentoInput.value.trim();
            const servicio = servicioSelect.value;
            const mensaje = document.getElementById('mensaje').value.trim();
            const honeypot = form.querySelector('[name="_honeypot"]').value;

            if (honeypot) return; // Anti-bot

            if (!nombre || nombre.length < 3) {
                setFieldError(nombreInput, 'group-nombre', 'err-nombre', 'Por favor, ingrese un nombre válido (mínimo 3 caracteres).');
                hasErrors = true;
            }

            if (!telefono || !phoneRegex.test(telefono)) {
                setFieldError(telefonoInput, 'group-telefono', 'err-telefono', 'Por favor, ingrese un número de teléfono o WhatsApp válido.');
                hasErrors = true;
            }

            if (!email || !emailRegex.test(email)) {
                setFieldError(emailInput, 'group-email', 'err-email', 'Por favor, ingrese un correo electrónico con formato correcto.');
                hasErrors = true;
            }

            if (!documento || (documento.length !== 8 && documento.length !== 11) || !docRegex.test(documento)) {
                setFieldError(documentoInput, 'group-documento', 'err-documento', 'El documento debe ser un DNI (8 dígitos) o RUC (11 dígitos).');
                hasErrors = true;
            }

            if (!servicio) {
                setFieldError(servicioSelect, 'group-servicio', 'err-servicio', 'Por favor, seleccione el área de servicio requerido.');
                hasErrors = true;
            }

            if (hasErrors) {
                feedback.className = 'form-feedback error';
                feedback.textContent = 'Por favor, corrija los campos destacados en rojo antes de enviar.';
                
                // Shake form slightly
                form.classList.add('shake-form');
                setTimeout(() => form.classList.remove('shake-form'), 500);

                // Focus first error
                const firstInvalid = form.querySelector('.input-error');
                if (firstInvalid) firstInvalid.focus();
                return;
            }

            if (!consentCheck.checked) {
                consentCheck.setAttribute('aria-invalid', 'true');
                feedback.className = 'form-feedback error';
                feedback.textContent = 'Debe aceptar la Política de Privacidad para enviar su solicitud.';
                consentCheck.focus();
                return;
            }

            // Set loading state
            btn.disabled = true;
            btn.innerHTML = '<span>Procesando solicitud...</span> <span class="btn-pill-arrow"><i class="fas fa-spinner fa-spin" aria-hidden="true"></i></span>';
            feedback.className = 'form-feedback info';
            feedback.textContent = 'Enviando información al equipo de consultoría...';

            try {
                // Post to FormSubmit or backend contact handler
                const response = await fetch("https://formsubmit.co/ajax/atlobconsultores@gmail.com", {
                    method: "POST",
                    headers: { 
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify({
                        _subject: `Nueva Consulta ATLOB Web: ${nombre} (${documento})`,
                        _captcha: "false",
                        _template: "table",
                        Nombre_Completo: nombre,
                        Correo: email,
                        Telefono_WhatsApp: telefono,
                        Documento_RUC_DNI: documento,
                        Servicio_Solicitado: servicio,
                        Mensaje_Empresa: mensaje || "Sin mensaje adicional."
                    })
                });

                const result = await response.json();
                if (response.ok && result.success !== false && result.success !== 'false') {
                    feedback.className = 'form-feedback success';
                    feedback.textContent = '¡Solicitud enviada exitosamente! Redirigiendo a la confirmación...';
                    form.reset();

                    // Track analytics event
                    if (window.atlobAnalytics) {
                        window.atlobAnalytics.trackEvent('lead_generated', {
                            service: servicio,
                            document_type: documento.length === 11 ? 'RUC' : 'DNI',
                        });
                    }

                    // Redirect to Item 11: Página de Gracias
                    setTimeout(() => {
                        window.location.href = '/gracias.html';
                    }, 1200);
                } else {
                    throw new Error("Respuesta no satisfactoria del servidor");
                }
            } catch (error) {
                console.error("Form error:", error);
                feedback.className = 'form-feedback error';
                feedback.innerHTML = 'No se pudo enviar su solicitud. Sus datos se conservan para que pueda reintentar. También puede <a href="https://wa.me/51940781298?text=Hola,%20deseo%20solicitar%20asesor%C3%ADa" target="_blank" rel="noopener noreferrer" style="color: inherit; text-decoration: underline; font-weight: bold;">contactarnos por WhatsApp</a>.';
            } finally {
                btn.disabled = false;
                btn.innerHTML = '<span>Enviar Solicitud</span> <span class="btn-pill-arrow"><i class="fas fa-paper-plane" aria-hidden="true"></i></span>';
            }
        });
    });
