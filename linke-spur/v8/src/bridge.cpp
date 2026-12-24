// The engine of the C 63 S for Firing Order by Meenic (MIT, see ../LICENSE): a 4.0 litre V8 with two
// turbochargers between the banks. The simulation itself is the untouched original in engine/src.
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <functional>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>
#include <emscripten/emscripten.h>

#define private public        // the revs are normally private to the simulation
#define main firing_order_main
#include "../../../engine/src/firing-order.cpp"
#undef main
#undef private

namespace {
constexpr int BLOCK_MAX = 512, STEP = 16;
std::unique_ptr<Engine> engine;
std::unique_ptr<Studio> studio;
float  buffer[BLOCK_MAX * 2];
double target = 0, revs = 0, pedal = 0, cut = 0, blip = 0;
int    lastGear = 0;

EngineSpec c63() {
    EngineSpec s; s.name = "C 63 S"; s.blurb = "4.0 L cross-plane V8, twin turbo, valved sports exhaust";
    // Firing order 1-5-4-2-6-3-7-8 with cylinders 1 to 4 on one bank. Each bank fires unevenly: the burble.
    s.cyl = layout(even(8), {0, 1, 0, 0, 1, 0, 1, 1}, {0.34, 0.52, 0.40, 0.58, 0.36, 0.50, 0.44, 0.60});
    s.litres = 4.0; s.boreStroke = 83.0 / 92.0; s.compression = 10.5; s.idle = 700; s.redline = 7000; s.inertia = 0.26;
    s.evo = 114; s.evc = 384; s.ivo = 338; s.ivc = 592; s.burnVar = 0.07; s.breath = 1.1;
    s.headerDia = 0.046;
    // turbine, pipe to the crossover, small muffler with open valves, tailpipe
    s.exhaust = {{0.16, 0.060, 6500, 0.93}, {1.25, 0.076, 9500, 0.985}, {0.55, 0.115, 4600, 0.95}, {0.60, 0.070, 9500, 0.98}};
    s.crossAfter = 1; s.crossMix = 0.14; s.steep = 1.3; s.exNoise = 0.9; s.crackle = 0.75;
    s.blown = Blown::Turbo; s.boostBar = 1.1; s.spool = 0.7; s.whistle = 0.28; s.bov = Valve::BlowOff;
    s.inLevel = 0.20; s.mechLevel = 0.10; s.exLevel = 1.15; s.mass = 1800; s.vmax = 290; s.gears = 7;
    return s;
}
}

extern "C" {
EMSCRIPTEN_KEEPALIVE void fo_create(int) {
    engine = std::make_unique<Engine>(c63());
    studio = std::make_unique<Studio>();
    studio->volume = 0.9;
    engine->warmStart();
    engine->holdRpm = true;                    // the crankshaft follows the game, not the gas
    target = revs = engine->spec.idle; pedal = cut = blip = 0; lastGear = 0;
}
EMSCRIPTEN_KEEPALIVE double fo_idle()    { return engine->spec.idle; }
EMSCRIPTEN_KEEPALIVE double fo_redline() { return engine->spec.redline; }
// 1 = heard from the driver's seat with the roof closed
EMSCRIPTEN_KEEPALIVE void fo_cabin(int on) { studio->mic = on ? 2 : 0; }

// A change up under power cuts the ignition for a moment, and the unburnt mixture bangs in the
// exhaust. A change down gets a blip of the throttle.
EMSCRIPTEN_KEEPALIVE void fo_set(double rpm, double throttle, int, int gear) {
    target = std::clamp(rpm, engine->spec.idle * 0.6, engine->spec.redline * 1.06);
    if (gear != lastGear) {
        if (lastGear > 0 && gear > 0) {
            engine->clunk = 5;
            if (gear > lastGear && pedal > 0.45) cut = 0.055;
            if (gear < lastGear) blip = 0.16;
        }
        lastGear = gear;
    }
    pedal = throttle;
}
// Renders interleaved stereo at 48 kHz. frames must be at most 512.
EMSCRIPTEN_KEEPALIVE float* fo_render(int frames) {
    frames = std::min(frames, BLOCK_MAX);
    for (int i = 0; i < frames; i += STEP) {
        const int n = std::min(STEP, frames - i);
        const double dt = n / static_cast<double>(RATE);
        // Games update 60 times a second; ease between updates, about as fast as a real crank can.
        revs += (target - revs) * (1 - std::exp(-dt / 0.028));
        engine->setThrottle(blip > 0 ? std::max(pedal, 0.6) : pedal);
        engine->limiting = cut > 0; engine->limitHold = 1;
        cut -= dt; blip -= dt;
        engine->omega = revs * 2 * PI / 60;
        studio->render(*engine, buffer + 2 * i, n);
    }
    return buffer;
}
}
