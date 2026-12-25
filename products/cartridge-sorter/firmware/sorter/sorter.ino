// The cartridge sorter's motor, on an Arduino Nano with Pololu's DRV8874 carrier (no. 4035). Not tried on real parts yet: firmware/test.cpp
// tests the judgement in drive.h on a computer, and nothing tests the wiring.
//
//   12 V supply   + to the carrier's VIN and the Nano's VIN, - to GND of both
//   motor         OUT1, OUT2 (if the cup turns the wrong way, swap the two)
//   carrier       EN to D9, PH to D8, SLEEP to D7, CS to A0, PMODE to GND
//   button        D2 and GND          light   D3, a 1 k resistor, the LED, GND
#include "drive.h"

const uint8_t BUTTON = 2, LIGHT = 3, SLEEP = 7, WAY = 8, SPEED = 9, SENSE = A0;
const float VOLTS_PER_AMP = 1.1;                   // the carrier's CS pin
Drive drive;
uint32_t last = 0, bounced = 0;
bool down = false;

void setup() {
  pinMode(BUTTON, INPUT_PULLUP);
  pinMode(LIGHT, OUTPUT); pinMode(WAY, OUTPUT); pinMode(SPEED, OUTPUT); pinMode(SLEEP, OUTPUT);
  digitalWrite(SPEED, LOW);
  digitalWrite(SLEEP, HIGH);                       // wakes the driver; it reads PMODE now: a direction and an on/off
  analogReference(INTERNAL);                       // 1.1 V: up to 1 A, in steps of 1 mA
}

void loop() {
  const uint32_t now = millis();
  if (now == last) return;
  const bool pin = digitalRead(BUTTON) == LOW;
  if (pin == down) bounced = now; else if (now - bounced > 20) down = pin;
  const float amps = analogRead(SENSE) * (1.1 / 1023) / VOLTS_PER_AMP;
  const int way = drive.step(now, amps, down, now - last);
  last = now;
  digitalWrite(WAY, way > 0);
  digitalWrite(SPEED, way != 0);
  digitalWrite(LIGHT, drive.light(now));
}
