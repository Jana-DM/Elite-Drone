// Elite Drone Service - Client Auth State Manager
const Auth = {
  getUser() {
    try {
      const stored = localStorage.getItem('elite_drone_user');
      return stored ? JSON.parse(stored) : null;
    } catch (e) {
      return null;
    }
  },

  setUser(user) {
    if (user) {
      localStorage.setItem('elite_drone_user', JSON.stringify(user));
      try {
        localStorage.setItem('elite_drone_last_user', JSON.stringify({
          full_name: user.full_name || user.username,
          username: user.username,
          email: user.email,
          avatar_url: user.avatar_url,
          role: user.role
        }));
      } catch (e) {}
    } else {
      localStorage.removeItem('elite_drone_user');
    }
    this.updateNavbar();
  },

  isAuthenticated() {
    return !!this.getUser();
  },

  validateStrongPassword(pwd) {
    const s = String(pwd || '');
    const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
    if (!regex.test(s)) {
      return 'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.';
    }
    const commonWeak = new Set([
      'password', 'password123', 'password@123', 'password1!', 'admin@123', 'admin123',
      'qwerty', 'qwerty123', 'qwerty@123', 'welcome', 'welcome@123', 'welcome123',
      '12345678', '123456789', '1234567890', 'abc12345', 'abcd@1234', 'abc@1234',
      'test@123', 'test@1234', 'elitedrone', 'elitedrone@123', 'india@123', 'iloveyou'
    ]);
    if (commonWeak.has(s.toLowerCase())) {
      return 'Weak or common password is not allowed. Please choose a stronger password.';
    }
    return null;
  },

  async logout() {
    try {
      const currentUser = this.getUser();
      if (currentUser) {
        localStorage.setItem('elite_drone_last_user', JSON.stringify({
          full_name: currentUser.full_name || currentUser.username,
          username: currentUser.username,
          email: currentUser.email,
          avatar_url: currentUser.avatar_url,
          role: currentUser.role
        }));
      }
      await API.post('/api/auth/logout').catch(() => null);
    } catch (e) {
      // Ignore network errors on logout
    }
    localStorage.removeItem('elite_drone_user');
    window.location.href = '/index.html';
  },

  updateNavbar() {
    const navActions = document.getElementById('nav-actions');
    if (!navActions) return;

    const user = this.getUser();

    if (user) {
      const initial = user.full_name ? user.full_name.charAt(0).toUpperCase() : 'U';
      const roleBadge = user.role === 'admin' || user.role === 'superadmin' ? ' (Admin)' : '';
      const dashboardLink = user.role === 'admin' || user.role === 'superadmin' ? '/admin.html' : '/dashboard.html';

      navActions.innerHTML = `
        <div class="nav-user-menu">
          <a href="${dashboardLink}" class="nav-user-pill" title="Open Dashboard">
            <span class="nav-user-avatar">${initial}</span>
            <span>${user.full_name || user.username}${roleBadge}</span>
          </a>
          <a href="booking.html" class="btn btn-nav-book"><span>BOOK SHOOT</span> <span>✦</span></a>
          <a href="${dashboardLink}" class="btn btn-nav-dashboard" style="display: inline-flex; align-items: center; gap: 0.45rem;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>
            <span>Dashboard</span>
          </a>
          <button onclick="Auth.logout()" class="btn btn-secondary btn-sm" style="display: inline-flex; align-items: center; gap: 0.4rem; border-color: rgba(239,68,68,0.45); background: rgba(239,68,68,0.08); color: #f87171;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            <span>Logout</span>
          </button>
        </div>
      `;
    } else {
      navActions.innerHTML = `
        <a href="login.html" class="btn btn-nav-login" style="display: inline-flex; align-items: center; gap: 0.4rem;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>
          <span>Login</span>
        </a>
        <a href="register.html" class="btn btn-nav-register" style="display: inline-flex; align-items: center; gap: 0.4rem;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>
          <span>Register</span>
        </a>
        <a href="booking.html" class="btn btn-nav-book"><span>BOOK SHOOT</span> <span>✦</span></a>
        <a href="dashboard.html" class="btn btn-nav-dashboard" onclick="return handleDashboardNavClick(event)" style="display: inline-flex; align-items: center; gap: 0.45rem;">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>
          <span>Dashboard</span>
        </a>
      `;
    }
  }
};

function handleDashboardNavClick(event) {
  const user = (window.Auth && Auth.getUser()) || JSON.parse(localStorage.getItem('elite_drone_user') || 'null');
  if (!user) {
    if (event) event.preventDefault();
    window.location.href = 'register.html?redirect=dashboard.html&msg=register_required';
    return false;
  }
  const dashboardLink = user.role === 'admin' || user.role === 'superadmin' ? 'admin.html' : 'dashboard.html';
  window.location.href = dashboardLink;
  return true;
}
window.handleDashboardNavClick = handleDashboardNavClick;

window.Auth = Auth;
document.addEventListener('DOMContentLoaded', () => {
  Auth.updateNavbar();
});
