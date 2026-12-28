// The motor's judgement: what a hand on the crank would do. No Arduino in here, so firmware/test.cpp can run it on a computer.
// It is the rule of the physics test (simulation/sorter_sim.py): too much force, a second back, on again.
#pragma once
#include <stdint.h>

struct Limits {
  float amps = 0.8;          // more than this is a jam: a little under half of the 1.8 A that Pololu's medium-power 12 V motors draw held still.
                             // For another motor take half of its stall current; up to 1 A can be measured
  uint16_t feel = 100;       // ms the current is averaged over: a knock is no jam
  uint16_t start = 300;      // ms after a start in which the motor may draw more: it has to get going
  uint16_t back = 1000;      // ms it turns back
  uint16_t rest = 60;        // ms it stands before it changes direction
  uint8_t tries = 4;         // so many jams, each within `soon` of the last: it stops and blinks
  uint16_t soon = 4000;
  uint32_t most = 180000;    // it switches itself off after three minutes: a pour takes about 25 seconds
};

struct Drive {
  enum State : uint8_t { OFF, FORWARD, PAUSE, BACK, STUCK };
  Limits limits;
  State state = OFF, next = OFF;
  uint32_t since = 0, began = 0, jammed = 0;
  float felt = 0;
  uint8_t jams = 0;
  bool was = false;

  void go(State s, uint32_t now) { state = s; since = now; felt = 0; }
  void turn(State s, uint32_t now) { next = s; go(PAUSE, now); }

  // Once a millisecond or so: the time (ms), the motor's current (A), whether the button is down. Returns the direction: 1, 0 or -1.
  int step(uint32_t now, float amps, bool button, uint32_t passed = 1) {
    const bool pressed = button && !was; was = button;
    if (pressed) {
      if (state == OFF || state == STUCK) { jams = 0; began = now; go(FORWARD, now); }
      else go(OFF, now);
      return way();
    }
    const float k = float(passed) / limits.feel;
    felt += (amps - felt) * (k < 1 ? k : 1);
    const bool heavy = felt > limits.amps && now - since > limits.start;
    switch (state) {
      case FORWARD:
        if (heavy) {
          jams = jams && now - jammed < limits.soon ? jams + 1 : 1; jammed = now;
          if (jams >= limits.tries) go(STUCK, now); else turn(BACK, now);
        } else if (now - began > limits.most) go(OFF, now);
        break;
      case BACK:                                    // stuck that way too: forward again, sooner
        if (heavy || now - since > limits.back) turn(FORWARD, now);
        break;
      case PAUSE:
        if (now - since > limits.rest) go(next, now);
        break;
      default: break;
    }
    return way();
  }
  int way() const { return state == FORWARD ? 1 : state == BACK ? -1 : 0; }
  // The light: on while it turns, blinking when it wants a hand.
  bool light(uint32_t now) const { return state == STUCK ? now / 250 % 2 : state != OFF; }
};
