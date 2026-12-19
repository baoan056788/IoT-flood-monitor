import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { copyFile, mkdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const [apk, icon, output] = process.argv.slice(2);
if (!apk || !icon || !output) throw new Error('Usage: node apk-download.mjs <apk> <icon.png> <output>');
const name = 'IoT-Chong-Ngap-1.1.1.apk';
const size = (await stat(apk)).size;
const hash = createHash('sha256');
for await (const block of createReadStream(apk)) hash.update(block);
const sha = hash.digest('hex');
const capacity = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(size / 1_000_000);

await mkdir(output, { recursive: true });
await copyFile(apk, join(output, name));
await copyFile(icon, join(output, 'icon.png'));
await writeFile(join(output, 'index.html'), `<!doctype html>
<html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tải IoT Chống Ngập</title>
<style>
body{margin:0;background:#edf4fd;color:#0c1b48;font:16px/1.5 system-ui,sans-serif}
main{max-width:34rem;margin:8vh auto;padding:1.5rem;background:white;border-radius:1rem;box-shadow:0 4px 18px #0c1b4820}
img{width:64px;height:64px}h1{margin:.5rem 0}p{margin:.6rem 0}
a{display:inline-block;margin:.75rem 0;padding:.6rem 1rem;background:#06477f;color:white;border-radius:.55rem;font-weight:700}
code{overflow-wrap:anywhere} @media(max-width:38rem){main{margin:1rem}}
</style>
<main>
<img src="icon.png" alt="" width="64" height="64">
<h1>IoT Chống Ngập</h1>
<p>Nhóm 03 – HUIT</p>
<p>Phiên bản 1.1.1 · ${capacity} MB (${size.toLocaleString('vi-VN')} byte)</p>
<a href="${name}" download>Tải APK Android</a>
<h2>Cài đặt</h2>
<ol>
<li>Tải APK và mở tệp từ mục Tải xuống.</li>
<li>Nếu Android hỏi, cho phép ứng dụng đang mở tệp cài đặt từ nguồn này.</li>
<li>Mở IoT Chống Ngập rồi đăng nhập bằng tài khoản được cấp.</li>
</ol>
<p>SHA-256 <code>${sha}</code></p>
</main>
</html>\n`);
console.log(sha);
