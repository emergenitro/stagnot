// ===== Stagnot node config. These three are all you need to set. =====
#pragma once

#define WIFI_SSID     "your-wifi"       // 2.4 GHz only (the ESP32 can't see 5 GHz networks)
#define WIFI_PASSWORD "your-password"
#define DEVICE_ID     "tray-01"         // unique per board: letters, numbers, - or _

// ----- Defaults below are already set for the ESP32-S3-DevKitC-1 tray build -----

#define HUB_URL     "https://stagnot.karthik.lol"
#define DEVICE_TYPE "tray"              // "tray" drains itself, "vase" only alerts

// Plate probe: two copper tape strips on the tray plate. One wire to GND, the other to PROBE_PIN.
// Water bridges the strips and pulls the pin LOW (read as digital wet/dry with the internal pull-up).
#define PROBE_PIN        18

// Reservoir probe: copper tape inside the reservoir, wired the same way (GND + this pin).
// The pump won't run when it reads dry, and stops early if it goes dry mid-pump. -1 = no reservoir probe.
#define RESERVOIR_PIN    13

// Servo signal (servo power on 5V and GND)
#define SERVO_PIN        2
#define SERVO_CLOSED_DEG 0
#define SERVO_OPEN_DEG   30             // how far the rotary valve turns to line up the holes
#define DRAIN_OPEN_MS    8000           // how long the valve stays open

// Pump (reservoir back to the plant), switched by the relay module. -1 = no pump.
// Relay: S/IN -> PUMP_PIN, + -> 5V, - -> GND. Pump power goes through the relay's COM/NO from its OWN supply.
#define PUMP_PIN         4 
#define PUMP_ACTIVE_HIGH true           // HIGH on the pin = relay on = pump runs
#define PUMP_MAX_MS      15000          // hard safety cap per watering, whatever the hub asks

// Onboard RGB LED: GPIO 38 on DevKitC-1 v1.1, GPIO 48 on v1.0
#define RGB_PIN          38

// Optional active buzzer module; -1 = none
#define BUZZER_PIN       -1
