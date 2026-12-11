"""Read-only RFC2217 capture. Never writes sensor, GPIO or serial commands."""
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
import serial

# Chỉ đọc log Wokwi qua RFC2217 và ghi bằng chứng vào thư mục QA.
root = Path(__file__).resolve().parents[2]  # Lấy thư mục gốc từ đường dẫn chính script.
destination = (root / sys.argv[1]).resolve()  # Đọc đường dẫn đích do người chạy truyền vào.
destination.relative_to(root / 'docs' / 'final-07-08')
duration = min(900, int(sys.argv[2]) if len(sys.argv) > 2 else 300)
started = time.monotonic()
meta = {'startedAt': datetime.now(timezone.utc).isoformat(), 'endpoint': 'rfc2217://127.0.0.1:4000', 'readOnly': True, 'connections': [], 'bytes': 0}
output = None  # Chưa tạo tệp đầu ra trước khi lần nối đầu tiên thành công.
try:
    while time.monotonic() - started < duration:
        try:  # Tách xử lý lỗi mở cổng khỏi lỗi đọc giữa phiên.
            stream = serial.serial_for_url(meta['endpoint'], baudrate=115200, timeout=0.5)
        except (serial.SerialException, OSError):  # Cổng chưa sẵn sàng hoặc mất kết nối phải đợi thử lại.
            time.sleep(1)
            continue
        meta['connections'].append(datetime.now(timezone.utc).isoformat())
        if output is None:  # Lần nối lại tiếp tục dùng cùng tệp đang mở.
            output = destination.open('xb')
        try:
            while time.monotonic() - started < duration:
                available = stream.in_waiting
                chunk = stream.read(min(available, 4096)) if available else b''  # Đọc tối đa 4096 byte mỗi lượt khi có dữ liệu, nếu không dùng bytes rỗng.
                if chunk:
                    output.write(chunk)
                    output.flush()
                    meta['bytes'] += len(chunk)
                    destination.with_suffix('.capture.json').write_text(json.dumps({**meta, 'elapsedSeconds': time.monotonic() - started}, indent=2) + '\n', encoding='utf-8')
                else:
                    time.sleep(0.05)
        except (serial.SerialException, OSError):  # Nếu kết nối đứt, vòng ngoài sẽ thử nối tiếp.
            pass
        finally:
            stream.close()
finally:
    if output:
        output.close()
    meta['endedAt'] = datetime.now(timezone.utc).isoformat()
    meta['elapsedSeconds'] = time.monotonic() - started
    destination.with_suffix('.capture.json').write_text(json.dumps(meta, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'connections': len(meta['connections']), 'bytes': meta['bytes']}))
