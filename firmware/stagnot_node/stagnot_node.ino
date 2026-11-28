/*
  Stagnot node: one firmware for vase watchers and self-draining trays.

  Board: ESP32S3 Dev Module (Tools > USB CDC On Boot: Enabled to see Serial over USB).
  Libraries (Library Manager): ArduinoJson (Benoit Blanchon), ESP32Servo (Kevin Harrington).

  Loop: read the probe every second (debounced). Report to the hub when the state changes or when the
  hub's next_check_sec runs out. The hub decides everything; this board only senses, beeps and drains.
*/
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <ESP32Servo.h>
#include "config.h"

Servo valve;
bool isTray = false;

bool wet = false;            // debounced state
int agree = 0;               // consecutive readings that disagree with `wet`
uint32_t lastReport = 0;
uint32_t checkEveryMs = 30000;
String risk = "dry";
bool claimed = true;
String pairingCode = "";
uint32_t lastBeep = 0;
int threshold = WET_THRESHOLD;

// ---------- sensing ----------
int readProbe(int pin) {
#if defined(PROBE_TOUCH)
  uint32_t sum = 0;
  for (int i = 0; i < 4; i++) sum += touchRead(pin);
  return sum / 4;
#else
  digitalWrite(PROBE_DRIVE_PIN, HIGH);
  delay(5);
  int v = analogRead(pin);
  digitalWrite(PROBE_DRIVE_PIN, LOW);   // off between readings so the electrodes do not corrode
  return v;
#endif
}

// ---------- outputs ----------
void beep(int ms) {
  if (BUZZER_PIN < 0) return;
  digitalWrite(BUZZER_PIN, HIGH);
  delay(ms);
  digitalWrite(BUZZER_PIN, LOW);
}

void led(bool on) {
  if (LED_PIN >= 0) digitalWrite(LED_PIN, on ? HIGH : LOW);
}

void drain() {
  Serial.println("Draining: valve open");
  valve.write(SERVO_OPEN_DEG);
  delay(DRAIN_OPEN_MS);
  valve.write(SERVO_CLOSED_DEG);
  Serial.println("Valve closed");
}

// ---------- network ----------
void ensureWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  Serial.printf("Wi-Fi: joining %s", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) {
    delay(250);
    Serial.print(".");
  }
  Serial.println(WiFi.status() == WL_CONNECTED ? " ok" : " failed");
}

bool postJson(const char* path, JsonDocument& body, JsonDocument& reply) {
  ensureWifi();
  if (WiFi.status() != WL_CONNECTED) return false;
  WiFiClientSecure client;
  client.setInsecure();   // hackathon shortcut: skips certificate checks
  HTTPClient http;
  http.setTimeout(10000);
  if (!http.begin(client, String(HUB_URL) + path)) return false;
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-key", DEVICE_KEY);
  String out;
  serializeJson(body, out);
  int code = http.POST(out);
  String res = http.getString();
  http.end();
  if (code <= 0) {
    Serial.printf("POST %s failed: %s\n", path, http.errorToString(code).c_str());
    return false;
  }
  if (deserializeJson(reply, res)) {
    Serial.printf("POST %s -> %d, bad JSON: %s\n", path, code, res.c_str());
    return false;
  }
  if (code >= 300) {
    Serial.printf("POST %s -> %d: %s\n", path, code, reply["error"] | "error");
    return false;
  }
  return true;
}

void ack(long commandId, bool ok) {
  JsonDocument body, reply;
  body["device_id"] = DEVICE_ID;
  body["command_id"] = commandId;
  body["ok"] = ok;
  postJson("/api/device/ack", body, reply);
}

void report(int raw, int level) {
  JsonDocument body, reply;
  body["device_id"] = DEVICE_ID;
  body["type"] = DEVICE_TYPE;
  body["water"] = wet;
  body["raw"] = raw;
  if (level >= 0) body["level"] = level;
  body["uptime_s"] = millis() / 1000;

  lastReport = millis();
  if (!postJson("/api/device/readings", body, reply)) {
    checkEveryMs = 15000;   // retry sooner
    return;
  }

  risk = String((const char*)(reply["risk"] | "dry"));
  claimed = reply["claimed"] | true;
  pairingCode = String((const char*)(reply["pairing_code"] | ""));
  checkEveryMs = (uint32_t)(reply["next_check_sec"] | 300) * 1000UL;
  Serial.printf("Hub: risk=%s hours=%.2f next=%lus\n", risk.c_str(), (float)(reply["hours"] | 0.0), checkEveryMs / 1000);
  if (!claimed) Serial.printf(">>> Pairing code: %s  (enter it at %s/pair)\n", pairingCode.c_str(), HUB_URL);

  JsonVariant cmd = reply["command"];
  if (!cmd.isNull()) {
    String kind = cmd["kind"] | "";
    long id = cmd["id"] | 0L;
    if (kind == "drain" && isTray) {
      beep(80);
      drain();
      ack(id, true);
      lastReport = 0;   // report right away so the hub sees the tray is dry
    } else {
      ack(id, false);
    }
  }
}

// ---------- main ----------
void setup() {
  Serial.begin(115200);
  delay(400);
  isTray = String(DEVICE_TYPE) == "tray";
  Serial.printf("\nStagnot node %s (%s)\n", DEVICE_ID, DEVICE_TYPE);

  if (BUZZER_PIN >= 0) pinMode(BUZZER_PIN, OUTPUT);
  if (LED_PIN >= 0) pinMode(LED_PIN, OUTPUT);
#if defined(PROBE_RESISTIVE)
  pinMode(PROBE_DRIVE_PIN, OUTPUT);
  digitalWrite(PROBE_DRIVE_PIN, LOW);
  analogReadResolution(12);
#endif

  if (isTray) {
    valve.setPeriodHertz(50);
    valve.attach(SERVO_PIN, 500, 2400);
    valve.write(SERVO_CLOSED_DEG);
  }

#if defined(PROBE_TOUCH)
  if (AUTO_CALIBRATE) {
    uint32_t sum = 0;
    for (int i = 0; i < 20; i++) { sum += touchRead(PROBE_PIN); delay(20); }
    threshold = (sum / 20) * 110 / 100;
    Serial.printf("Calibrated: dry baseline %lu, wet threshold %d\n", sum / 20, threshold);
  }
#endif

  ensureWifi();
  beep(60);
  int raw = readProbe(PROBE_PIN);
  wet = raw > threshold;
  report(raw, -1);
}

void loop() {
  int raw = readProbe(PROBE_PIN);
  bool now = raw > threshold;

  int level = -1;
  if (PROBE_HIGH_PIN >= 0) {
    bool high = readProbe(PROBE_HIGH_PIN) > threshold;
    level = high ? 100 : (now ? 50 : 0);
  }

  // Debounce: 3 readings in a row before the state flips.
  if (now != wet) {
    if (++agree >= 3) {
      wet = now;
      agree = 0;
      Serial.printf("State: %s (raw %d)\n", wet ? "WET" : "DRY", raw);
      lastReport = 0;   // tell the hub now
    }
  } else {
    agree = 0;
  }

  static uint32_t lastPrint = 0;
  if (millis() - lastPrint > 1000) {
    lastPrint = millis();
    Serial.printf("raw=%d threshold=%d %s\n", raw, threshold, wet ? "WET" : "dry");
  }

  if (lastReport == 0 || millis() - lastReport >= checkEveryMs) report(raw, level);

  // Local nudges: LED on while water sits; beeps on a vase that is due or at risk.
  led(wet);
  if (!claimed && millis() - lastBeep > 1000) { led(true); delay(50); led(wet); lastBeep = millis(); }
  if (!isTray && risk == "due" && millis() - lastBeep > 60000) { beep(120); lastBeep = millis(); }
  if (risk == "danger" && millis() - lastBeep > 15000) { beep(120); delay(120); beep(120); lastBeep = millis(); }

  delay(200);
}
