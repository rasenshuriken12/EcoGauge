/* EcoGauge — feedback form (POST /api/feedback) */
(function () {
  'use strict';
  var $ = EG.$;

  EG.ready(function () {
    EG.initNav();
    EG.initUser();

    var form = $('feedbackForm');
    var err = $('error-message');
    var ok = $('success-message');
    var btn = form.querySelector('button[type="submit"]');

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      err.classList.remove('show');
      ok.classList.remove('show');

      var payload = {
        name: $('name').value.trim(),
        email: $('email').value.trim(),
        region: $('region').value,
        location: $('location').value.trim(),
        message: $('message').value.trim()
      };
      if (!payload.name || !payload.email || !payload.location || !payload.message) {
        err.textContent = 'Please fill in every field.';
        err.classList.add('show');
        return;
      }

      btn.disabled = true;
      var label = btn.textContent;
      btn.textContent = 'Sending\u2026';
      try {
        await EG.api('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(payload)
        });
        ok.textContent = 'Thanks, ' + payload.name.split(' ')[0] + ' \u2014 your feedback has been sent to the team.';
        ok.classList.add('show');
        form.reset();
      } catch (error) {
        if (error.status === 401 || error.status === 403 || error.status === 302) {
          err.textContent = 'Your session has expired. Sign in again to send feedback.';
        } else {
          err.textContent = 'Could not send feedback: ' + error.message;
        }
        err.classList.add('show');
      } finally {
        btn.disabled = false;
        btn.textContent = label;
      }
    });
  });
})();
