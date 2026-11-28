// ===== Stagnot node config: edit this file per board =====
#pragma once

// Wi-Fi (2.4 GHz only)
#define WIFI_SSID     "your-wifi"
#define WIFI_PASSWORD "your-password"

// Hub. Use the custom domain: the *.vercel.app URL sits behind Vercel login.
#define HUB_URL "https://stagnot.karthik.lol"

// Identity. DEVICE_ID must be unique (3-40 chars: letters, numbers, - or _).
// DEVICE_KEY is this board's secret (8+ chars). The first board to send an ID owns it, so keep the key private.
#define DEVICE_ID   "tray-01"
#define DEVICE_KEY  "change-me-to-something-long"
#define DEVICE_TYPE "tray"   // "tray" (drains itself) or "vase" (alerts only)

// ----- Water sensing -----
// PROBE_TOUCH:     copper tape on the OUTSIDE of the container, wired to a touch pin. Nothing in the water, no corrosion.
// PROBE_RESISTIVE: two bare wires/screws in the water. One goes to PROBE_DRIVE_PIN, the other to PROBE_PIN (ADC)
//                  with a 100k resistor from PROBE_PIN to GND. Only powered for a few ms per reading.
#define PROBE_TOUCH
// #define PROBE_RESISTIVE

#define PROBE_PIN        4     // touch: T4 is GPIO4. resistive: any ADC1 pin.
#define PROBE_DRIVE_PIN  5     // resistive only
#define PROBE_HIGH_PIN  -1     // optional second probe higher up (same type) for a rough level; -1 = none

// Wet threshold. Open Serial at 115200: it prints the raw value every second.
// Touch on the S3: value RISES with water. Set ~halfway between dry and wet.
// Resistive: ADC value rises with water (0-4095).
#define WET_THRESHOLD  30000
#define AUTO_CALIBRATE true    // touch only: on boot (container DRY), threshold = dry baseline * 1.10

// ----- Outputs -----
#define BUZZER_PIN  15         // active buzzer module (HIGH = on); -1 to disable
#define LED_PIN     2          // status LED / RGB module R pin; -1 to disable

// Tray only: the micro servo that turns the rotary drain valve
#define SERVO_PIN          16
#define SERVO_CLOSED_DEG   10
#define SERVO_OPEN_DEG     40
#define DRAIN_OPEN_MS      8000
