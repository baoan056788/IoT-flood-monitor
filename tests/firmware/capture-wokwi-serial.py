"""Read-only RFC2217 capture. Never writes sensor, GPIO or serial commands."""
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
import serial

root = Path(__file__).resolve().parents[2]
destination = (root / sys.argv[1]).resolve()
destination.relative_to(root / 'docs' / 'final-07-08')
duration = min(900, int(sys.argv[2]) if len(sys.argv) > 2 else 300)
started = time.monotonic()
meta = {'startedAt': datetime.now(timezone.utc).isoformat(), 'endpoint': 'rfc2217://127.0.0.1:4000', 'readOnly': True, 'connections': [], 'bytes': 0}
output = None
try:
    while time.monotonic() - started < duration:
        try:
            stream = serial.serial_for_url(meta['endpoint'], baudrate=115200, timeout=0.5)
        except (serial.SerialException, OSError):
            time.sleep(1)
            continue
        meta['connections'].append(datetime.now(timezone.utc).isoformat())
        if output is None:
            output = destination.open('xb')
        try:
            while time.monotonic() - started < duration:
                available = stream.in_waiting
                chunk = stream.read(min(available, 4096)) if available else b''
                if chunk:
                    output.write(chunk)
                    output.flush()
                    meta['bytes'] += len(chunk)
                    destination.with_suffix('.capture.json').write_text(json.dumps({**meta, 'elapsedSeconds': time.monotonic() - started}, indent=2) + '\n', encoding='utf-8')
                else:
                    time.sleep(0.05)
        except (serial.SerialException, OSError):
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
