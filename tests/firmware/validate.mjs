// Đối chiếu GPIO, ngưỡng, MQTT và profile QA bằng mã nguồn và sơ đồ mạch.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const config=read('include/config.h'), firmware=read('src/main.cpp'), controller=read('include/pump-control.h');
let checks=0;const check=(fn)=>{fn();checks++;};
for(const [pin,n] of [['FLOOR_WET',14],['SONAR_RX',16],['SONAR_TRIGGER',17],['LOW_FLOAT',32],['HIGH_FLOAT',33],['RAIN_PIN',27],['PUMP_PIN',26],['MODE_PIN',25]])check(()=>assert.match(config,new RegExp(`\\b${pin} = ${n};`)));  // Duyệt các GPIO cần khớp thiết kế mạch.
check(()=>assert.match(controller,/DEFAULT_THRESHOLDS\{70, 40\}/));  // Đối chiếu cặp Hysteresis mặc định.
check(()=>assert.match(controller,/m.height <= 12/));
check(()=>assert.match(controller,/FLOAT_CONFLICT/));
check(()=>assert.match(controller,/FLOAT_BACKUP/));
check(()=>assert.match(firmware,/Serial2.begin\(9600, SERIAL_8N1/));
check(()=>assert.match(firmware,/sonar.feed\(Serial2.read/));
check(()=>assert.doesNotMatch(firmware,/analogRead\(/));
check(()=>assert.match(firmware,/doc\["schemaVersion"\] = 2/));
check(()=>assert.match(firmware,/digitalWrite\(PUMP_PIN, next.pumpOn \? HIGH : LOW\)/));  // Kiểm tra cách ánh xạ bool sang HIGH/LOW trên chân bơm.
check(()=>assert.match(firmware,/AutoStrategy::HYSTERESIS/));
check(()=>assert.match(config,/TOPIC_PREFIX = "iot-flood-monitor\/group03"/));  // Kiểm tra namespace MQTT phải khớp bên ứng dụng.
check(()=>assert.match(read('platformio.ini'),/IOT_MQTT_SERVER=\\"host\.wokwi\.internal\\"/));  // Kiểm tra hostname broker của profile QA.
check(()=>assert.match(read('platformio.ini'),/IOT_MQTT_PORT=28870/));  // Kiểm tra cổng TCP của broker QA.
check(()=>assert.match(read('wokwi.toml'),/esp32dev_qa\/firmware\.bin/));  // Wokwi dùng BIN được build từ QA.
check(()=>assert.match(read('wokwi.toml'),/esp32dev_qa\/firmware\.elf/));
const diagram=JSON.parse(read('diagram.json'));  // Đọc JSON chuẩn để kiểm tra mạch.
for(const [gpio,part] of [[14,'floor1:2'],[16,'sonar:TX'],[17,'sonar:RX'],[32,'sonar:LOW_OK'],[33,'sonar:HIGH_WET'],[26,'relay:IN'],[27,'rain1:2'],[25,'mode1:2'],[26,'led1:A']])check(()=>assert.ok(diagram.connections.some(c=>c.includes(`esp:${gpio}`)&&c.includes(part))));
check(()=>assert.ok(diagram.parts.some(p=>p.id==='relayBias' && p.type==='wokwi-resistor' && p.attrs.value==='10000')));
for (const [pin,net] of [['relayBias:1','esp:GND.1'],['relayBias:2','esp:26'],['floor1:3','esp:GND.3']])
  check(()=>assert.ok(diagram.connections.some(c=>c.includes(pin)&&c.includes(net))));
console.log(JSON.stringify({result:'PASS',staticChecks:checks,limitation:'Static configuration checks do not execute ESP32 firmware or verify hardware.'},null,2));
