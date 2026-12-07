// --- Authentication & Session Management Script ---

document.addEventListener('DOMContentLoaded', () => {
  const ui = window.UniverseUI || {};
  const loginForm = document.getElementById('login-form');
  const usernameInput = document.getElementById('input-username');
  const passwordInput = document.getElementById('input-password');
  const errorBox = document.getElementById('login-error');
  const errorText = document.getElementById('login-error-text');

  const hideEl = (el) => {
    if (!el) return;
    if (ui.setHidden) ui.setHidden(el, true);
    else el.classList.add('hidden');
  };

  const showEl = (el) => {
    if (!el) return;
    if (ui.setHidden) ui.setHidden(el, false);
    else el.classList.remove('hidden');
  };

  const demoAdminBtn = document.getElementById('demo-admin-btn');
  if (demoAdminBtn && usernameInput && passwordInput) {
    demoAdminBtn.addEventListener('click', () => {
      usernameInput.value = 'admin';
      passwordInput.value = 'admin123';
    });
  }

  const demoUserBtn = document.getElementById('demo-user-btn');
  if (demoUserBtn && usernameInput && passwordInput) {
    demoUserBtn.addEventListener('click', () => {
      usernameInput.value = 'user1';
      passwordInput.value = 'user123';
    });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideEl(errorBox);

      try {
        const res = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: (usernameInput?.value || '').trim(),
            password: (passwordInput?.value || '').trim()
          })
        });

        const data = await res.json();

        if (data.success) {
          localStorage.setItem('currentUser', JSON.stringify(data.user));

          if (data.user.role === 'teacher') {
            window.location.href = '/teacher-dashboard';
            return;
          }

          hideEl(document.getElementById('view-login'));
          showEl(document.getElementById('main-header'));

          const nameEl = document.getElementById('header-user-name');
          const roleEl = document.getElementById('header-user-role');
          if (nameEl) nameEl.textContent = data.user.username;
          if (roleEl) roleEl.textContent = data.user.role;

          if (data.user.role === 'admin') {
            showEl(document.getElementById('view-admin'));
            if (typeof loadAdminUsers === 'function') loadAdminUsers();
            if (typeof loadTopicsMaster === 'function') loadTopicsMaster();
          } else {
            showEl(document.getElementById('view-participant'));
            const topics = data.user.assignedTopics || ['default'];
            if (typeof loadParticipantQuiz === 'function') loadParticipantQuiz(topics[0]);
          }

          if (ui.renderIcons) ui.renderIcons(document);
        } else {
          if (errorText) errorText.textContent = data.message || 'Invalid login details';
          showEl(errorBox);
        }
      } catch (err) {
        if (errorText) errorText.textContent = 'Server connection error';
        showEl(errorBox);
      }
    });
  }

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      if (ui.clearSessionAndRedirect) {
        ui.clearSessionAndRedirect(window.location.pathname || '/');
      } else {
        localStorage.removeItem('currentUser');
        window.location.reload();
      }
    });
  }
});
