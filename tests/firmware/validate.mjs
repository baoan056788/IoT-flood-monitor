// Đối chiếu GPIO, ngưỡng, MQTT và profile QA bằng mã nguồn và sơ đồ mạch.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const config=read('include/config.h'), firmware=read('src/main.cpp'), controller=read('include/pump-control.h');
let checks=0;const check=(fn)=>{fn();checks++;};
for(const [pin,n] of [['WATER_PIN',34],['RAIN_PIN',27],['PUMP_PIN',26],['MODE_PIN',25]])check(()=>assert.match(config,new RegExp(`\\b${pin} = ${n};`)));  // Duyệt các GPIO cần khớp thiết kế mạch.
check(()=>assert.match(controller,/DEFAULT_THRESHOLDS\{70, 40\}/));  // Đối chiếu cặp Hysteresis mặc định.
check(()=>assert.match(controller,/FLOOD_THRESHOLD = 70\.0f;/));  // Giữ mốc phân loại ngập riêng.
check(()=>assert.match(controller,/SAFE_THRESHOLD = 40\.0f;/));  // Giữ mốc phân loại an toàn riêng.
check(()=>assert.match(controller,/if \(manual\) return manualCommand;/));  // Kiểm tra nhánh Manual sử dụng giá trị lệnh.
check(()=>assert.match(controller,/strategy == AutoStrategy::DRAIN\) return raw > 0;/));  // Kiểm tra Auto Drain sử dụng ADC thô.
check(()=>assert.match(firmware,/pumpOutput\(raw, water, previous, manual, next.manualPumpCommand, next.autoStrategy, next.thresholds\)/));  // Kiểm tra nơi firmware gọi luật bơm với đầy đủ dữ liệu.
check(()=>assert.match(firmware,/digitalWrite\(PUMP_PIN, next.pumpOn \? HIGH : LOW\)/));  // Kiểm tra cách ánh xạ bool sang HIGH/LOW trên chân bơm.
check(()=>assert.match(firmware,/AutoStrategy::HYSTERESIS/));
check(()=>assert.match(config,/TOPIC_PREFIX = "iot-flood-monitor\/group03"/));  // Kiểm tra namespace MQTT phải khớp bên ứng dụng.
check(()=>assert.match(read('platformio.ini'),/IOT_MQTT_SERVER=\\"host\.wokwi\.internal\\"/));  // Kiểm tra hostname broker của profile QA.
check(()=>assert.match(read('platformio.ini'),/IOT_MQTT_PORT=28870/));  // Kiểm tra cổng TCP của broker QA.
check(()=>assert.match(read('wokwi.toml'),/esp32dev_qa\/firmware\.bin/));  // Wokwi dùng BIN được build từ QA.
check(()=>assert.match(read('wokwi.toml'),/esp32dev_qa\/firmware\.elf/));
const diagram=JSON.parse(read('diagram.json'));  // Đọc JSON chuẩn để kiểm tra mạch.
for(const [gpio,part] of [[34,'pot1:SIG'],[27,'rain1:2'],[25,'mode1:2'],[26,'led1:A']])check(()=>assert.ok(diagram.connections.some(c=>c.includes(`esp:${gpio}`)&&c.includes(part))));
console.log(JSON.stringify({result:'PASS',staticChecks:checks,limitation:'Static configuration checks do not execute ESP32 firmware or verify hardware.'},null,2));
