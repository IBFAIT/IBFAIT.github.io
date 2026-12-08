
  // ================================================================
  // Mobile-Menü
  // ================================================================
  (function() {
    const primaryNav = document.getElementById('primaryNav');
    const mobileToggle = document.getElementById('mobileToggle');
    if (mobileToggle && primaryNav) {
      mobileToggle.addEventListener('click', function() {
        const open = primaryNav.classList.toggle('is-open');
        mobileToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        mobileToggle.setAttribute('aria-label', open ? 'Menü schliessen' : 'Menü öffnen');
      });
      document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && primaryNav.classList.contains('is-open')) {
          primaryNav.classList.remove('is-open');
          mobileToggle.setAttribute('aria-expanded', 'false');
          mobileToggle.setAttribute('aria-label', 'Menü öffnen');
          mobileToggle.focus();
        }
      });
    }
    // Untermenüs (Diagnostik, Über uns): Pfeil-Knopf öffnet und schliesst, Escape schliesst
    const groups = document.querySelectorAll('.nav-group');
    function closeSubs(except) {
      groups.forEach(function(g) {
        if (g === except) return;
        g.classList.remove('is-open');
        const t = g.querySelector('.nav-sub-toggle'); if (t) t.setAttribute('aria-expanded', 'false');
      });
    }
    groups.forEach(function(g) {
      const t = g.querySelector('.nav-sub-toggle'); if (!t) return;
      t.addEventListener('click', function() {
        const open = g.classList.toggle('is-open');
        t.setAttribute('aria-expanded', open ? 'true' : 'false');
        closeSubs(g);
      });
    });
    document.addEventListener('click', function(e) { if (!e.target.closest('.nav-group')) closeSubs(null); });
    document.addEventListener('keydown', function(e) {
      if (e.key !== 'Escape') return;
      const g = document.querySelector('.nav-group.is-open');
      if (g) { closeSubs(null); g.querySelector('.nav-sub-toggle').focus(); }
    });
  })();

  // ================================================================
  // WIZARD logic
  // ================================================================
  (function() {
    const overlay = document.getElementById('wizardOverlay');
    const closeBtn = document.getElementById('wizardClose');
    const steps = overlay.querySelectorAll('.wizard-step');
    const progressBar = document.getElementById('wizardProgressBar');
    const backBtn = document.getElementById('wizBackBtn');
    const nextBtn = document.getElementById('wizNextBtn');
    const stepCount = document.getElementById('wizStepCount');
    const footer = document.getElementById('wizardFooter');

    let state = {
      step: 1,
      indication: null,    // adhs, ass, hirnschaedigung, demenz, unklar
      hasReferral: null,   // ja, nein
      payment: null,       // selbstzahler, ueber-arzt
      history: [1]         // for back navigation
    };

    let wizOpener = null;
    function syncOptions() {
      overlay.querySelectorAll('.wiz-option').forEach(o => o.setAttribute('aria-checked', o.classList.contains('is-selected') ? 'true' : 'false'));
    }
    overlay.addEventListener('click', function() { setTimeout(syncOptions, 0); });
    overlay.addEventListener('keydown', function(e) {
      if (e.key !== 'Tab') return;
      const f = [...overlay.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), textarea, select, [tabindex="0"]')].filter(el => el.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (!overlay.contains(document.activeElement) || document.activeElement === overlay) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    function openWizard(prefill) {
      wizOpener = document.activeElement;
      overlay.classList.add('is-open');
      overlay.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';

      // Reset state
      state = { step: 1, indication: null, hasReferral: null, payment: null, history: [1] };

      // Reset visual selection
      overlay.querySelectorAll('.wiz-option.is-selected').forEach(el => el.classList.remove('is-selected'));
      const form = document.getElementById('wizForm');
      if (form) form.reset();
      const uploadLabel = document.getElementById('fileUploadLabel');
      if (uploadLabel) uploadLabel.textContent = 'PDF, JPG oder PNG hier ablegen oder klicken zum Auswählen';
      document.getElementById('fileUploadBox').classList.remove('has-file');

      // Optional prefill from CTA button
      if (prefill && ['adhs','ass','hirnschaedigung','demenz','unklar'].includes(prefill)) {
        state.indication = prefill;
        const optBtn = overlay.querySelector('[data-step1="' + prefill + '"]');
        if (optBtn) optBtn.classList.add('is-selected');
        nextBtn.disabled = false;
      }

      goToStep(1);
    }

    function closeWizard() {
      overlay.classList.remove('is-open');
      overlay.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      if (wizOpener && wizOpener.focus) wizOpener.focus();
    }

    function goToStep(stepId) {
      steps.forEach(s => s.classList.remove('is-active'));
      const target = overlay.querySelector('[data-step="' + stepId + '"]');
      if (target) target.classList.add('is-active');
      syncOptions();
      const errBox = document.getElementById('wizErrors');
      if (errBox) { errBox.hidden = true; errBox.innerHTML = ''; }
      const head = target && target.querySelector('h2, h3');
      if (head) { head.setAttribute('tabindex', '-1'); setTimeout(function() { head.focus(); }, 30); }

      state.step = stepId;

      // Update progress
      const stepMap = { 1: 33, 2: 66, 4: 100, 5: 100 };
      progressBar.style.width = (stepMap[stepId] || 0) + '%';

      // Update step count text
      const labels = { 1: 'Schritt 1 von 3', 2: 'Schritt 2 von 3', 4: 'Schritt 3 von 3', 5: 'Anfrage gesendet' };
      stepCount.textContent = labels[stepId] || '';

      // Back button visibility
      backBtn.style.display = (stepId === 1 || stepId === 5) ? 'none' : 'inline-flex';

      // Next button label & state
      if (stepId === 5) {
        footer.style.display = 'none';
      } else {
        footer.style.display = 'flex';
      }

      if (stepId === '3b') {
        nextBtn.textContent = 'Schliessen';
        nextBtn.disabled = false;
      } else if (stepId === 4) {
        nextBtn.textContent = 'Anfrage senden';
        // Will be enabled by form validation
        checkStep4Validity();
      } else {
        nextBtn.textContent = 'Weiter';
        // disabled until selection made
        const required = stepId === 1 ? state.indication
                       : stepId === 2 ? state.hasReferral
                       : stepId === 3 ? state.payment
                       : true;
        nextBtn.disabled = !required;
      }

      // Schritt 3: Hochladen nur, wenn eine Zuweisung vorliegt
      if (stepId === 4) {
        document.getElementById('uploadField').style.display = state.hasReferral === 'ja' ? 'block' : 'none';
      }
    }

    function pushStep(stepId) {
      state.history.push(stepId);
      goToStep(stepId);
    }

    function popStep() {
      if (state.history.length > 1) {
        state.history.pop();
        const prev = state.history[state.history.length - 1];
        goToStep(prev);
      }
    }

    // --- STEP 1: Indikation
    overlay.querySelectorAll('[data-step1]').forEach(btn => {
      btn.addEventListener('click', function() {
        overlay.querySelectorAll('[data-step1]').forEach(b => b.classList.remove('is-selected'));
        this.classList.add('is-selected');
        state.indication = this.dataset.step1;
        nextBtn.disabled = false;
      });
    });

    // --- STEP 2: Referral
    overlay.querySelectorAll('[data-step2]').forEach(btn => {
      btn.addEventListener('click', function() {
        overlay.querySelectorAll('[data-step2]').forEach(b => b.classList.remove('is-selected'));
        this.classList.add('is-selected');
        state.hasReferral = this.dataset.step2;
        nextBtn.disabled = false;
      });
    });

    // --- STEP 3: Payment
    overlay.querySelectorAll('[data-step3]').forEach(btn => {
      btn.addEventListener('click', function() {
        overlay.querySelectorAll('[data-step3]').forEach(b => b.classList.remove('is-selected'));
        this.classList.add('is-selected');
        state.payment = this.dataset.step3;
        nextBtn.disabled = false;
      });
    });

    // --- File upload feedback
    const fileInput = document.getElementById('fileUploadInput');
    const fileBox = document.getElementById('fileUploadBox');
    if (fileInput) {
      fileInput.addEventListener('change', function() {
        if (this.files && this.files[0]) {
          document.getElementById('fileUploadLabel').textContent = '✓ ' + this.files[0].name;
          fileBox.classList.add('has-file');
        }
      });
    }

    // --- Form validity check on step 4
    function checkStep4Validity() {
      const form = document.getElementById('wizForm');
      const required = form.querySelectorAll('[required]');
      let valid = true;
      required.forEach(el => {
        if (el.type === 'checkbox') {
          if (!el.checked) valid = false;
        } else if (!el.value.trim()) {
          valid = false;
        }
      });
      // v7: Knopf bleibt aktiv; was fehlt, wird beim Absenden gemeldet
      nextBtn.disabled = false;
      return valid;
    }
    function validateStep4() {
      const form = document.getElementById('wizForm');
      const box = document.getElementById('wizErrors');
      const names = { firstname: 'Vorname', lastname: 'Nachname', phone: 'Mobiltelefon', email: 'E-Mail', agbConsent: 'Zustimmung zu AGB und Datenschutzerklärung' };
      const missing = [];
      form.querySelectorAll('[required]').forEach(el => {
        let ok = el.type === 'checkbox' ? el.checked : !!el.value.trim();
        if (ok && el.type === 'email') ok = el.validity.valid;
        el.setAttribute('aria-invalid', ok ? 'false' : 'true');
        if (!ok) missing.push(el);
      });
      if (!missing.length) { box.hidden = true; box.innerHTML = ''; return true; }
      box.innerHTML = '<strong>Bitte ergänzen Sie diese Angaben:</strong><ul>' + missing.map(el => '<li>' + (el.type === 'email' && el.value.trim() ? 'E-Mail: Bitte prüfen Sie die Adresse' : names[el.name] || el.name) + '</li>').join('') + '</ul>';
      box.hidden = false;
      missing[0].focus();
      return false;
    }
    document.getElementById('wizForm').addEventListener('input', checkStep4Validity);
    document.getElementById('wizForm').addEventListener('change', checkStep4Validity);

    // --- Next button logic
    nextBtn.addEventListener('click', function() {
      if (state.step === 1) {
        // ADHS/ASS/Hirnschädigung/Demenz → Step 2; "Unklar" → direct to Step 4
        if (state.indication === 'unklar') {
          pushStep(4);
        } else {
          pushStep(2);
        }
      } else if (state.step === 2) {
        pushStep(4);
      } else if (state.step === 3) {
        if (state.payment === 'selbstzahler') {
          pushStep(4);
        } else {
          pushStep('3b'); // dead end with doctor referral
        }
      } else if (state.step === '3b') {
        closeWizard();
      } else if (state.step === 4) {
        if (!validateStep4()) return;
        // Submit (faked)
        goToStep(5);
        state.history = [5];
      }
    });

    backBtn.addEventListener('click', popStep);
    closeBtn.addEventListener('click', closeWizard);
    overlay.addEventListener('click', function(e) {
      if (e.target === overlay) closeWizard();
    });

    // Escape key to close
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && overlay.classList.contains('is-open')) {
        closeWizard();
      }
    });

    // Links im Formular, die auf die Seite führen, schliessen das Formular
    overlay.querySelectorAll('[data-wiz-close]').forEach(function(a) { a.addEventListener('click', closeWizard); });

    // --- Open wizard buttons
    document.querySelectorAll('[data-wizard-open]').forEach(btn => {
      btn.addEventListener('click', function() {
        const prefill = this.dataset.prefill;
        openWizard(prefill);
      });
    });

    // --- AGB modal
    const agbModal = document.getElementById('agbModal');
    const agbClose = document.getElementById('agbModalClose');
    document.getElementById('openAgb').addEventListener('click', function(e) {
      e.preventDefault();
      agbModal.classList.add('is-open');
    });
    document.getElementById('openDsg').addEventListener('click', function(e) {
      e.preventDefault();
      agbModal.classList.add('is-open');
    });
    agbClose.addEventListener('click', function() {
      agbModal.classList.remove('is-open');
    });
    agbModal.addEventListener('click', function(e) {
      if (e.target === agbModal) agbModal.classList.remove('is-open');
    });
  })();

  // Häufige Fragen: Antwort per Klick auf- und zuklappen
  document.querySelectorAll('.faq-question').forEach(function(btn, i) {
    var ans = btn.parentElement.querySelector('.faq-answer');
    if (ans) { ans.id = ans.id || 'faq-antwort-' + (i + 1); btn.setAttribute('aria-controls', ans.id); }
    btn.addEventListener('click', function() {
      var item = btn.closest('.faq-item');
      var open = item.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });

  // Kopfzeile: nach den ersten Pixeln etwas niedriger (eine Schwelle mit Hysterese)
  (function() {
    var header = document.querySelector('.site-header');
    if (!header) return;
    var condensed = false, ticking = false;
    function update() {
      ticking = false;
      var y = window.scrollY;
      if (!condensed && y > 24) { condensed = true; header.classList.add('is-condensed'); }
      else if (condensed && y < 8) { condensed = false; header.classList.remove('is-condensed'); }
    }
    window.addEventListener('scroll', function() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  })();
