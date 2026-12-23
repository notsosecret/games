// Browser bridge for Firing Order: the game sets the revs and the throttle, the
// simulation makes the sound. firing-order.cpp is the untouched original.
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
#include "firing-order.cpp"
#undef main
#undef private

namespace {
constexpr int BLOCK_MAX = 512, STEP = 16;
std::unique_ptr<Engine> engine;
std::unique_ptr<Studio> studio;
float  buffer[BLOCK_MAX * 2];
double target = 0, revs = 0, limiterT = 0;
int    lastGear = 0;
}

extern "C" {
// Returns the number of engines.
EMSCRIPTEN_KEEPALIVE int fo_count() { return static_cast<int>(makeEngines().size()); }

EMSCRIPTEN_KEEPALIVE void fo_create(int index) {
    const auto specs = makeEngines();
    engine = std::make_unique<Engine>(specs[std::clamp(index, 0, static_cast<int>(specs.size()) - 1)]);
    studio = std::make_unique<Studio>();
    studio->volume = 0.9;
    engine->warmStart();
    engine->holdRpm = true;                    // the crankshaft follows the game, not the gas
    target = revs = engine->spec.idle;
    limiterT = 0; lastGear = 0;
}
EMSCRIPTEN_KEEPALIVE double fo_idle()    { return engine->spec.idle; }
EMSCRIPTEN_KEEPALIVE double fo_redline() { return engine->spec.redline; }

// limiter: 1 = bounce on the rev limiter. gear: a change makes the gearbox clunk.
EMSCRIPTEN_KEEPALIVE void fo_set(double rpm, double throttle, int limiter, int gear) {
    target = std::clamp(rpm, engine->spec.idle * 0.6, engine->spec.redline * 1.06);
    engine->setThrottle(throttle);
    if (gear != lastGear) { if (lastGear > 0 && gear > 0) engine->clunk = 9; lastGear = gear; }
    if (!limiter) { limiterT = 0; engine->limiting = false; }
    else if (limiterT <= 0) limiterT = 1e-6;
}
// Renders interleaved stereo at 48 kHz. frames must be at most 512.
EMSCRIPTEN_KEEPALIVE float* fo_render(int frames) {
    frames = std::min(frames, BLOCK_MAX);
    for (int i = 0; i < frames; i += STEP) {
        const int n = std::min(STEP, frames - i);
        const double dt = n / static_cast<double>(RATE);
        // Games update 60 times a second; ease between updates, about as fast as a real crank can.
        revs += (target - revs) * (1 - std::exp(-dt / 0.028));
        double shown = revs;
        if (limiterT > 0) {                    // spark cut for 34 ms, back for 24 ms
            limiterT += dt;
            const double p = std::fmod(limiterT, 0.058);
            engine->limiting = p < 0.034; engine->limitHold = 1;
            shown *= 1 - 0.018 * (p < 0.034 ? p / 0.034 : (0.058 - p) / 0.024);
        }
        engine->omega = shown * 2 * PI / 60;
        studio->render(*engine, buffer + 2 * i, n);
    }
    return buffer;
}
}
