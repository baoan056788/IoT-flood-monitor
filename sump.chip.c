// Wokwi transducer. ENV changes the air gap in mm, never a relay command.
#include "wokwi-api.h"
static uart_dev_t port;
static timer_t timer;
static pin_t low, high, enable;
// Fault injection is exclusive to the simulator ENV port.
static unsigned fault, setting;
static unsigned distance, count, digits;
static uint8_t frame[4];
static void surface(unsigned d) {
  distance = d;
  pin_write(low, d < 1420 ? LOW : HIGH);
  pin_write(high, d <= 920 ? LOW : HIGH);
}
static void receive(void *ctx, uint8_t c) {
  if (c == 'D' || c == 'F') { setting = c; count = 1; digits = 0; }
  else if (count && count <= 4 && c >= '0' && c <= '9') {
    digits = 10 * digits + c - '0';
    ++count;
  } else {
    if (count == 5 && c == '\n' && digits <= 8000) {
      if (setting == 'D') surface(digits);
      else if (digits <= 4) fault = digits;
    }
    count = 0;
  }
}
static void respond(void *ctx) {
  if (fault == 1 || !pin_read(enable)) return;
  unsigned d = (distance + 5) / 10;
  frame[0] = 255;
  frame[1] = d >> 8;
  frame[2] = d;
  frame[3] = frame[0] + frame[1] + frame[2];
  if (fault == 2) frame[3] ^= 1;
  uart_write(port, frame, fault == 3 ? 2 : 4);
}
static void trigger(void *ctx, pin_t pin, uint32_t value) {
  timer_start(timer, fault == 4 ? 2800000 : 950000, false);
}
void chip_init(void) {
  low = pin_init("LOW_OK", OUTPUT_HIGH);
  high = pin_init("HIGH_WET", OUTPUT_HIGH);
  enable = pin_init("ENABLE", INPUT_PULLUP);
  surface(attr_read(attr_init("distanceMm", 1500)));
  pin_t rx=pin_init("RX", INPUT);
  timer = timer_init(&(timer_config_t){ .callback=respond });
  pin_watch(rx, &(pin_watch_config_t){ .edge=FALLING, .pin_change=trigger });
  port = uart_init(&(uart_config_t){ .baud_rate=9600, .rx=rx,
    .tx=pin_init("TX",OUTPUT_HIGH) });
  uart_init(&(uart_config_t){ .baud_rate=115200, .rx=pin_init("ENV",INPUT),
    .tx=NO_PIN, .rx_data=receive });
}
