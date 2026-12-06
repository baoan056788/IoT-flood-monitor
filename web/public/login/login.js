const form = document.querySelector('#login');
const password = document.querySelector('#password');
const reveal = document.querySelector('#reveal');
const message = document.querySelector('#message');
const submit = form.querySelector('[type=submit]');
reveal.addEventListener('click', () => {
  const visible = password.type === 'password';
  password.type = visible ? 'text' : 'password';
  reveal.textContent = visible ? 'Ẩn' : 'Hiện';
  reveal.setAttribute('aria-pressed', String(visible));
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  submit.disabled = true;
  submit.textContent = 'Đang đăng nhập…';
  message.hidden = true;
  try {
    const response = await fetch('/api/auth/login', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: form.username.value.trim(), password: password.value }),
    });
    if (response.ok) { location.replace('/'); return; }
    message.textContent = response.status === 429 ? 'Bạn đã thử quá nhiều lần. Vui lòng đợi rồi thử lại.' :
      response.status === 401 ? 'Tên đăng nhập hoặc mật khẩu không hợp lệ.' : 'Không thể đăng nhập lúc này.';
  } catch {
    message.textContent = 'Không kết nối được máy chủ. Vui lòng thử lại.';
  } finally {
    password.value = '';
    submit.disabled = false;
    submit.textContent = 'Đăng nhập';
    if (message.textContent) message.hidden = false;
  }
});
fetch('/api/auth/me', { cache: 'no-store' }).then(response => {
  if (response.ok) location.replace('/');
}).catch(() => {});
