export async function mountWebAccount(header, disconnect) {
  const login = () => { disconnect(); location.replace('/login'); };
  let profile;
  const check = async () => {
    try {
      const response = await fetch('/api/auth/me', { cache: 'no-store' });
      if (response.status === 401) { login(); return; }
      if (response.ok) profile = await response.json();
    } catch { /* Keep the last displayed account while temporarily offline. */ }
  };
  await check();
  if (!profile) return;
  const box = document.createElement('div');
  box.className = 'web-account';
  const identity = document.createElement('span');
  identity.textContent = profile.username + ' · ' + (profile.role === 'operator' ? 'Điều hành' : 'Chỉ xem');
  const logout = document.createElement('button');
  logout.type = 'button';
  logout.textContent = 'Đăng xuất';
  const failure = document.createElement('small');
  failure.setAttribute('role', 'status');
  failure.hidden = true;
  box.append(identity, logout, failure);
  header.append(box);
  document.documentElement.dataset.webRole = profile.role;
  document.dispatchEvent(new CustomEvent("iot-web-account", { detail: profile }));
  logout.addEventListener('click', async () => {
    logout.disabled = true;
    failure.hidden = true;
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST', headers: { 'X-Iot-CSRF': profile.csrf },
      });
      if (response.ok || response.status === 401) { login(); return; }
    } catch { /* Show a retryable error instead of claiming logout succeeded. */ }
    failure.textContent = 'Chưa đăng xuất được. Hãy thử lại.';
    failure.hidden = false;
    logout.disabled = false;
  });
  setTimeout(login, Math.max(0, Date.parse(profile.expiresAt) - Date.now()));
  setInterval(check, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void check(); });
}
