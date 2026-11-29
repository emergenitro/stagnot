/*
  Stagnot node firmware for the ESP32-S3-DevKitC-1.

  Arduino IDE setup
    Board:    "ESP32S3 Dev Module" (esp32 by Espressif, core 3.x)
    Tools:    USB CDC On Boot -> Enabled   (so Serial shows up over the USB port)
    Libraries (Library Manager): ArduinoJson by Benoit Blanchon (v7), ESP32Servo by Kevin Harrington (v3+)

  Set WIFI_SSID, WIFI_PASSWORD and DEVICE_ID in config.h. The device key is generated on first boot
  and kept in flash, so nothing else needs setting.

  Onboard RGB LED
    blue blink   waiting to be claimed (pairing code is in the Serial Monitor at 115200)
    green        dry
    teal         water present, safe
    amber        change due
    red          breeding risk
    purple       draining
    cyan         pumping water back to the plant
    white blink  no Wi-Fi / hub unreachable

  BOOT button: tap to test the valve, hold 2 s to test the pump (no hub needed).
*/
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <ArduinoJson.h>
#include <ESP32Servo.h>
#include "config.h"

#ifndef RGB_PIN
#define RGB_PIN 38              // onboard RGB LED: GPIO 38 on DevKitC-1 v1.1, 48 on v1.0
#endif

#define BOOT_BUTTON 0

Servo valve;
Preferences prefs;
String deviceKey;
bool isTray = false;
bool analogProbe = false;

bool wet = false;
int flipCount = 0;
int lastRaw = 0;

uint32_t lastReport = 0;
uint32_t checkEveryMs = 30000;
bool hubOk = false;
bool claimed = true;
String risk = "dry";
String pairingCode;
uint32_t lastBeep = 0;

// ---------- LED ----------
void rgb(uint8_t r, uint8_t g, uint8_t b) {
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  rgbLedWrite(RGB_PIN, r, g, b);
#else
  neopixelWrite(RGB_PIN, r, g, b);
#endif
}

void showState() {
  bool blinkOn = (millis() / 500) % 2;
  if (!hubOk)            { blinkOn ? rgb(20, 20, 20) : rgb(0, 0, 0); return; }
  if (!claimed)          { blinkOn ? rgb(0, 0, 40) : rgb(0, 0, 0); return; }
  if (risk == "danger")  { rgb(50, 0, 0); return; }
  if (risk == "due")     { rgb(45, 18, 0); return; }
  if (wet)               { rgb(0, 25, 25); return; }
  rgb(0, 30, 0);
}

void beep(int ms) {
  if (BUZZER_PIN < 0) return;
  digitalWrite(BUZZER_PIN, HIGH);
  delay(ms);
  digitalWrite(BUZZER_PIN, LOW);
}

// ---------- probe ----------
// The pull-up is only on while reading, so the copper isn't under constant current (less corrosion).
bool readWet(int &raw) {
  pinMode(PROBE_PIN, INPUT_PULLUP);
  delay(2);
  bool isWet;
  if (analogProbe) {
    raw = analogRead(PROBE_PIN);
    isWet = raw < WET_BELOW;
  } else {
    raw = digitalRead(PROBE_PIN);          // 1 = dry (pulled up), 0 = water pulling it to GND
    isWet = raw == LOW;
  }
  pinMode(PROBE_PIN, INPUT);
  return isWet;
}

// ---------- valve ----------
void drain() {
  Serial.println("Valve: open");
  rgb(30, 0, 40);
  valve.write(SERVO_OPEN_DEG);
  delay(DRAIN_OPEN_MS);
  valve.write(SERVO_CLOSED_DEG);
  delay(400);
  Serial.println("Valve: closed");
}

void pump(uint32_t ms) {
  if (PUMP_PIN < 0) return;
  ms = min(ms, (uint32_t)PUMP_MAX_MS);
  Serial.printf("Pump: on for %lu ms\n", ms);
  rgb(0, 30, 40);
  digitalWrite(PUMP_PIN, PUMP_ACTIVE_HIGH ? HIGH : LOW);
  delay(ms);
  digitalWrite(PUMP_PIN, PUMP_ACTIVE_HIGH ? LOW : HIGH);
  Serial.println("Pump: off");
}

// ---------- network ----------
void ensureWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  Serial.printf("Wi-Fi: joining \"%s\"", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) {
    delay(250);
    Serial.print(".");
  }
  if (WiFi.status() == WL_CONNECTED) Serial.printf(" ok, IP %s\n", WiFi.localIP().toString().c_str());
  else Serial.println(" failed (check the name/password, and that it's 2.4 GHz)");
}

int postJson(const char *path, JsonDocument &body, JsonDocument &reply) {
  ensureWifi();
  if (WiFi.status() != WL_CONNECTED) return -1;

  WiFiClientSecure client;
  client.setInsecure();                    // hackathon shortcut: skip certificate checks
  HTTPClient http;
  http.setTimeout(12000);
  if (!http.begin(client, String(HUB_URL) + path)) return -1;
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-key", deviceKey);

  String out;
  serializeJson(body, out);
  int code = http.POST(out);
  String res = code > 0 ? http.getString() : "";
  http.end();

  if (code <= 0) {
    Serial.printf("POST %s failed: %s\n", path, HTTPClient::errorToString(code).c_str());
    return -1;
  }
  if (deserializeJson(reply, res)) {
    Serial.printf("POST %s -> %d, not JSON: %s\n", path, code, res.substring(0, 120).c_str());
    return code;
  }
  if (code >= 300) {
    Serial.printf("POST %s -> %d: %s\n", path, code, (const char *)(reply["error"] | "error"));
    if (code == 401) {
      Serial.println("  The hub already knows this DEVICE_ID with a different key.");
      Serial.println("  Pick a new DEVICE_ID in config.h, or ask for the old device to be deleted.");
    }
  }
  return code;
}

void ack(long commandId, bool ok) {
  JsonDocument body, reply;
  body["device_id"] = DEVICE_ID;
  body["command_id"] = commandId;
  body["ok"] = ok;
  postJson("/api/device/ack", body, reply);
}

void report() {
  JsonDocument body, reply;
  body["device_id"] = DEVICE_ID;
  body["type"] = DEVICE_TYPE;
  body["water"] = wet;
  body["raw"] = lastRaw;
  body["pump"] = PUMP_PIN >= 0;

  lastReport = millis();
  int code = postJson("/api/device/readings", body, reply);
  hubOk = code >= 200 && code < 300;
  if (!hubOk) {
    checkEveryMs = 15000;                  // try again sooner
    return;
  }

  risk = (const char *)(reply["risk"] | "dry");
  claimed = reply["claimed"] | true;
  pairingCode = (const char *)(reply["pairing_code"] | "");
  checkEveryMs = (uint32_t)(reply["next_check_sec"] | 300) * 1000UL;

  Serial.printf("Hub: %s, risk=%s, water for %.2f h, next check in %lus\n",
                wet ? "WET" : "dry", risk.c_str(), (float)(reply["hours"] | 0.0), checkEveryMs / 1000);
  if (!claimed) {
    Serial.println("==================================================");
    Serial.printf("  Pairing code: %s\n", pairingCode.c_str());
    Serial.printf("  Enter it at %s/pair\n", HUB_URL);
    Serial.println("==================================================");
  }

  JsonVariant cmd = reply["command"];
  if (!cmd.isNull()) {
    String kind = (const char *)(cmd["kind"] | "");
    long id = cmd["id"] | 0L;
    Serial.printf("Command from hub: %s (#%ld)\n", kind.c_str(), id);
    if (kind == "drain" && isTray) {
      beep(80);
      drain();
      ack(id, true);
      lastReport = 0;                      // report straight away so the hub sees the tray go dry
    } else if (kind == "water" && PUMP_PIN >= 0) {
      float secs = cmd["arg"] | 3.0;
      pump((uint32_t)(secs * 1000));
      ack(id, true);
      lastReport = 0;
    } else {
      ack(id, false);
    }
  }
}

// ---------- setup / loop ----------
void loadKey() {
  prefs.begin("stagnot", false);
  deviceKey = prefs.getString("key", "");
  if (deviceKey.length() < 16) {
    char buf[33];
    for (int i = 0; i < 16; i++) sprintf(buf + i * 2, "%02x", (uint8_t)esp_random());
    deviceKey = String(buf);
    prefs.putString("key", deviceKey);
    Serial.println("Generated a new device key (saved in flash).");
  }
  prefs.end();
}

void setup() {
  Serial.begin(115200);
  delay(1500);                             // give USB serial a moment to connect
  Serial.printf("\n\nStagnot node \"%s\" (%s)\n", DEVICE_ID, DEVICE_TYPE);

  isTray = String(DEVICE_TYPE) == "tray";
  analogProbe = digitalPinToAnalogChannel(PROBE_PIN) >= 0;
  Serial.printf("Probe on GPIO %d, read as %s\n", PROBE_PIN, analogProbe ? "analog" : "digital (wet/dry)");

  pinMode(BOOT_BUTTON, INPUT_PULLUP);
  if (BUZZER_PIN >= 0) pinMode(BUZZER_PIN, OUTPUT);
  if (PUMP_PIN >= 0) {
    pinMode(PUMP_PIN, OUTPUT);
    digitalWrite(PUMP_PIN, PUMP_ACTIVE_HIGH ? LOW : HIGH);   // pump off at boot
  }
  analogReadResolution(12);

  // LED self-test: red, green, blue. If you don't see this, RGB_PIN is wrong.
  Serial.printf("LED test on GPIO %d\n", RGB_PIN);
  rgb(60, 0, 0); delay(300);
  rgb(0, 60, 0); delay(300);
  rgb(0, 0, 60); delay(300);
  rgb(0, 0, 0);

  if (isTray) {
    ESP32PWM::allocateTimer(0);
    valve.setPeriodHertz(50);
    valve.attach(SERVO_PIN, 500, 2400);
    valve.write(SERVO_CLOSED_DEG);
  }

  loadKey();
  ensureWifi();
  wet = readWet(lastRaw);
  report();
}

void loop() {
  int raw;
  bool now = readWet(raw);
  lastRaw = raw;

  // Debounce: 3 readings in a row before the state flips.
  if (now != wet) {
    if (++flipCount >= 3) {
      wet = now;
      flipCount = 0;
      Serial.printf("State changed: %s (raw %d)\n", wet ? "WET" : "DRY", raw);
      lastReport = 0;                      // tell the hub now
    }
  } else {
    flipCount = 0;
  }

  static uint32_t lastPrint = 0;
  if (millis() - lastPrint > 2000) {
    lastPrint = millis();
    Serial.printf("probe raw=%d -> %s\n", raw, wet ? "WET" : "dry");
  }

  // BOOT button: tap = valve test, hold 2 s = pump test.
  if (digitalRead(BOOT_BUTTON) == LOW) {
    uint32_t t0 = millis();
    while (digitalRead(BOOT_BUTTON) == LOW) delay(10);
    if (millis() - t0 >= 2000) {
      Serial.println("BOOT held: test pump");
      pump(3000);
    } else if (isTray) {
      Serial.println("BOOT tapped: test drain");
      drain();
    }
  }

  if (lastReport == 0 || millis() - lastReport >= checkEveryMs) report();

  showState();
  if (!isTray && risk == "due" && millis() - lastBeep > 60000) { beep(120); lastBeep = millis(); }
  if (risk == "danger" && millis() - lastBeep > 15000) { beep(120); delay(120); beep(120); lastBeep = millis(); }

  delay(200);
}
