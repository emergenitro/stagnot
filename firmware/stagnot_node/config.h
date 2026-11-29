// ===== Stagnot node config. These three are all you need to set. =====
#pragma once

#define WIFI_SSID     "your-wifi"       // 2.4 GHz only (the ESP32 can't see 5 GHz networks)
#define WIFI_PASSWORD "your-password"
#define DEVICE_ID     "tray-01"         // unique per board: letters, numbers, - or _

// ----- Defaults below are already set for the ESP32-S3-DevKitC-1 tray build -----

#define HUB_URL     "https://stagnot.karthik.lol"
#define DEVICE_TYPE "tray"              // "tray" drains itself, "vase" only alerts

// Water probe: two copper tape strips. One wire to GND, the other to PROBE_PIN.
// Water bridges the strips and pulls the pin low.
// GPIO 21 works: read as digital, wet/dry only. If you move to an ADC pin (GPIO 1-10, e.g. 4) you get a
// tunable reading, but add a 100k resistor from that pin to 3V3, since the internal pull-up drops out in analog mode.
#define PROBE_PIN        21
#define WET_BELOW        2800           // ADC pins only: raw below this = wet (dry reads ~4095). Tune from Serial.

// Servo signal on GPIO 18 (servo power on 5V and GND)
#define SERVO_PIN        18
#define SERVO_CLOSED_DEG 0
#define SERVO_OPEN_DEG   30             // how far the rotary valve turns to line up the holes
#define DRAIN_OPEN_MS    8000           // how long the valve stays open

// Pump (reservoir back to the plant), switched by the relay module. -1 = no pump.
// Relay: S/IN -> PUMP_PIN, + -> 5V, - -> GND. Pump power goes through the relay's COM/NO from its OWN supply.
#define PUMP_PIN         17
#define PUMP_ACTIVE_HIGH true           // most kit relays click on HIGH; flip to false if it runs backwards
#define PUMP_MAX_MS      15000          // hard safety cap per watering, whatever the hub asks

// Onboard RGB LED: GPIO 38 on DevKitC-1 v1.1, GPIO 48 on v1.0
#define RGB_PIN          38

// Optional active buzzer module; -1 = none
#define BUZZER_PIN       -1
