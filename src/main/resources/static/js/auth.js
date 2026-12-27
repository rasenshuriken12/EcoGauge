/* EcoGauge — auth page behaviour (sign in, sign up, password reset) */
(function () {
  'use strict';
  var $ = EG.$;

  EG.ready(function () {
    EG.initNav();

    /* show / hide password buttons */
    EG.$$('.peek').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var input = $(btn.getAttribute('data-peek'));
        if (!input) return;
        var show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      });
    });

    function showError(el, msg) {
      if (!el) return;
      el.textContent = msg;
      el.classList.add('show');
    }
    function clearError(el) { if (el) { el.textContent = ''; el.classList.remove('show'); } }
    function showSuccess(el, msg) {
      if (!el) return;
      el.textContent = msg;
      el.classList.add('show');
    }

    /* ---------------- sign in (native form POST to /api/auth/login) ---------------- */
    var loginForm = $('login-form');
    if (loginForm) {
      var errBox = $('error-message');
      var params = new URLSearchParams(window.location.search);
      if (params.has('error')) showError(errBox, 'That email and password did not match. Please try again.');
      else if (params.has('logout')) showSuccess(errBox, 'You have been signed out.');
      else if (params.has('registered')) showSuccess(errBox, 'Account created. Sign in to continue.');

      loginForm.addEventListener('submit', function (e) {
        clearError(errBox);
        var email = $('email').value.trim();
        var pass = $('password').value;
        if (!email || !pass) {
          e.preventDefault();
          showError(errBox, 'Enter your email address and password.');
        }
      });
    }

    /* ---------------- sign up ---------------- */
    var registerForm = $('register-form');
    if (registerForm) {
      var regErr = $('error-message');
      var regBtn = registerForm.querySelector('button[type="submit"]');
      registerForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        clearError(regErr);
        var name = $('username').value.trim();
        var email = $('email').value.trim();
        var password = $('password').value;
        var confirm = $('confirm-password').value;

        if (!name || !email || !password) return showError(regErr, 'Please fill in every field.');
        if (password.length < 6) return showError(regErr, 'Password must be at least 6 characters.');
        if (password !== confirm) return showError(regErr, 'Passwords do not match.');

        regBtn.disabled = true;
        var label = regBtn.textContent;
        regBtn.textContent = 'Creating account\u2026';
        try {
          var res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: name, email: email, password: password })
          });
          var result = {};
          try { result = await res.json(); } catch (err) {}
          if (!res.ok) throw new Error(result.error || 'Registration failed.');
          regBtn.textContent = 'Account created \u2014 redirecting\u2026';
          window.location.href = '/sign-in.html?registered';
        } catch (error) {
          showError(regErr, error.message || 'Could not reach the server. Please try again.');
          regBtn.disabled = false;
          regBtn.textContent = label;
        }
      });
    }

    /* ---------------- request reset ---------------- */
    var reqForm = $('reset-request-form');
    if (reqForm) {
      var reqErr = $('error-message');
      var reqOk = $('success-message');
      var reqBtn = reqForm.querySelector('button[type="submit"]');
      reqForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        clearError(reqErr);
        reqOk.classList.remove('show');
        var email = $('email').value.trim();
        if (!email) return showError(reqErr, 'Enter your email address.');
        reqBtn.disabled = true;
        var label = reqBtn.textContent;
        reqBtn.textContent = 'Sending\u2026';
        try {
          var res = await fetch('/api/auth/request-reset', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email })
          });
          var result = {};
          try { result = await res.json(); } catch (err) {}
          if (!res.ok) throw new Error(result.error || 'Could not send the reset link.');
          showSuccess(reqOk, result.message || 'A password reset link has been sent to your email.');
        } catch (error) {
          showError(reqErr, error.message);
        } finally {
          reqBtn.disabled = false;
          reqBtn.textContent = label;
        }
      });
    }

    /* ---------------- perform reset ---------------- */
    var perfForm = $('reset-perform-form');
    if (perfForm) {
      var pErr = $('error-message');
      var pOk = $('success-message');
      var pBtn = perfForm.querySelector('button[type="submit"]');
      var tokenInput = $('token');
      var token = new URLSearchParams(window.location.search).get('token');
      if (token) tokenInput.value = token;
      else showError(pErr, 'This reset link is missing its token. Open the link from your email again.');

      perfForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        clearError(pErr);
        pOk.classList.remove('show');
        var password = $('password').value;
        var confirm = $('confirm-password').value;
        if (!tokenInput.value) return showError(pErr, 'This reset link is missing its token.');
        if (password.length < 6) return showError(pErr, 'Password must be at least 6 characters.');
        if (password !== confirm) return showError(pErr, 'Passwords do not match.');
        pBtn.disabled = true;
        var label = pBtn.textContent;
        pBtn.textContent = 'Updating\u2026';
        try {
          var res = await fetch('/api/auth/perform-reset', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: tokenInput.value, newPassword: password })
          });
          var result = {};
          try { result = await res.json(); } catch (err) {}
          if (!res.ok) throw new Error(result.error || 'Could not reset the password.');
          showSuccess(pOk, 'Password updated. Redirecting to sign in\u2026');
          setTimeout(function () { window.location.href = '/sign-in.html'; }, 1200);
        } catch (error) {
          showError(pErr, error.message);
          pBtn.disabled = false;
          pBtn.textContent = label;
        }
      });
    }
  });
})();
