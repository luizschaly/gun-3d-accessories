// Tests the motor's judgement (sorter/drive.h) on a computer:  g++ -std=c++11 -Wall firmware/test.cpp -o /tmp/t && /tmp/t
#include <cstdio>
#include "sorter/drive.h"

static int bad = 0;
static void ok(const char* what, bool yes) { printf("%s %s\n", yes ? "ok  " : "FAIL", what); bad += !yes; }

struct Bench {               // the drive with a motor: 0.12 A when it runs free, more for a moment as it starts
  Drive d; uint32_t t = 1; int way = 0, turns = 0; uint32_t on = 0; long at = 0;
  float (*load)(Bench&) = [](Bench&) { return 0.12f; };
  void run(uint32_t ms, bool button = false) {
    for (; ms--; t++) {
      const float amps = way ? (t - on < 150 ? 0.9f : load(*this)) : 0; const int was = way;
      way = d.step(t, amps, button); at += way; if (way != was) { on = t; turns += way < 0; }
    }
  }
  void press() { run(60, true); run(1); }
};

int main() {
  { Bench b; b.run(500); ok("it stands until the button is pressed", !b.way && !b.d.light(b.t)); b.press(); b.run(2000); ok("it starts, and its first pull is no jam", b.way == 1 && !b.turns && b.d.light(b.t));
    b.press(); ok("pressed again it stops", !b.way); }
  { Bench b; b.press(); b.run(1000); b.load = [](Bench& b) { return b.t % 500 < 40 ? 0.9f : 0.12f; }; b.run(5000); ok("knocks of 40 ms are no jam", !b.turns); }
  { Bench b; b.press(); b.run(1000); static long wall; wall = b.at + 300; b.load = [](Bench& b) { return b.way > 0 && b.at >= wall && !b.turns ? 0.9f : 0.12f; }; b.run(8000);
    ok("a jam that comes free: back once, then on", b.turns == 1 && b.way == 1); }
  { Bench b; b.press(); b.run(1000); static long wall; wall = b.at + 300; b.load = [](Bench& b) { return b.way > 0 && b.at >= wall ? 0.9f : 0.12f; }; b.run(20000);
    ok("one that doesn't: three times back, then it stops and blinks", b.turns == 3 && !b.way && b.d.state == Drive::STUCK && b.d.light(250) != b.d.light(500));
    b.load = [](Bench&) { return 0.12f; }; b.press(); b.run(3000); ok("and goes on at the button", b.way == 1); }
  { Bench b; b.press(); b.run(1000); b.load = [](Bench&) { return 0.9f; }; b.run(20000); ok("stuck both ways: it stops too", !b.way && b.d.state == Drive::STUCK); }
  { Bench b; b.press(); b.run(1000); static uint32_t s; s = b.t; b.load = [](Bench& b) { return b.way > 0 && (b.t - s) % 9000 < 700 ? 0.9f : 0.12f; }; b.run(60000);
    ok("a jam now and then never stops it", b.way != 0 && b.turns >= 5); }
  { Bench b; b.press(); b.run(181000); ok("after three minutes it switches itself off", !b.way && !b.d.light(b.t)); }
  { Bench b; b.t = 0xFFFFFF00u; b.press(); b.run(5000); ok("the clock may run over", b.way == 1); }
  puts(bad ? "FAILED" : "all right"); return bad;
}
