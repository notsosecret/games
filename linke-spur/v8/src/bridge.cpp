// The engine of the C 63 S for Firing Order by Meenic (MIT, see ../LICENSE): a 4.0 litre V8 with two
// turbochargers between the banks. And the 5.2 litre V10 of the Audi R8, which fires at uneven intervals.
// The simulation itself is the untouched original in engine/src.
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
bool   ten = false;                 // the V10 rather than the V8

// What the garage and the microphone do to it: no rumble below the first firing notes, a boom around
// 160 Hz, and a treble that falls away steadily.
struct Biquad {
    double b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    void high(double f, double q) { const double w = 2 * PI * f / RATE, c = std::cos(w), al = std::sin(w) / (2 * q), a = 1 + al; b0 = b2 = (1 + c) / 2 / a; b1 = -(1 + c) / a; a1 = -2 * c / a; a2 = (1 - al) / a; }
    void peak(double f, double q, double db) { const double A = std::pow(10, db / 40), w = 2 * PI * f / RATE, c = std::cos(w), al = std::sin(w) / (2 * q), a = 1 + al / A; b0 = (1 + al * A) / a; b1 = a1 = -2 * c / a; b2 = (1 - al * A) / a; a2 = (1 - al / A) / a; }
    double operator()(double x) { const double y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = std::abs(y) < 1e-18 ? 0 : y; return y; }
};
struct Tone {
    Biquad sub, sub2, boom; double low = 0, low2 = 0;
    Tone() { sub.high(42, 0.6); sub2.high(42, 1.1); boom.peak(160, 0.75, 5.5); }
    float operator()(double x, bool cabin, double gain) {
        x = boom(sub2(sub(x)));
        low += (x - low) * (1 - std::exp(-2 * PI * (cabin ? 4500.0 : 1900.0) / RATE)); low2 += (low - low2) * (1 - std::exp(-2 * PI * 9000.0 / RATE));
        const double y = low2 * gain, a = std::abs(y); return static_cast<float>(a < 0.7 ? y : std::copysign(0.7 + 0.28 * std::tanh((a - 0.7) / 0.28), y));
    }
} tone[2];

// The idle is right with a strong uneven beat of the two banks. With rising revs the real car's pulses blend into one
// firing note, while the simulated ones keep droning at the half and whole orders below it. These filters follow the
// revs, take the drone away and lift the firing note and its overtone.
struct Follow {
    static constexpr int N = 10; Biquad f[N];
    void tune(double rpm) {
        static constexpr double order[N] = {0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 8}, db[N] = {-16, -17, -14, -16, -13, -12, -8, 3, -5, 3};
        const double u = std::clamp((rpm - 1200) / 1800, 0.0, 1.0), k = u * u * (3 - 2 * u), hz = rpm / 60, high = std::clamp((rpm - 3600) / 1500, 0.0, 1.0);
        for (int i = 0; i < N; i++) f[i].peak(std::min(order[i] * hz, 9000.0), order[i] < 4 ? 1.1 + order[i] * 1.6 : order[i] * 1.6, db[i] * k * (order[i] < 4 ? 1 + 0.45 * high : 1) + (order[i] == 4 ? 14 * high : 0));
    }
    float operator()(double x) { for (auto& b : f) x = b(x); return static_cast<float>(x); }
} follow[2];
double press = 0, lifted = 0, sway = 0, sway2 = 0; std::uint32_t dice = 1;

EngineSpec c63() {
    EngineSpec s; s.name = "C 63 S"; s.blurb = "4.0 L cross-plane V8, twin turbo, valved sports exhaust";
    // Tuned by measurement to a real C 63 S heard right behind its tailpipes, idling and being revved.
    // Firing order 1-5-4-2-6-3-7-8 with cylinders 1 to 4 on one bank. Each bank fires unevenly: the burble.
    s.cyl = layout(even(8), {0, 1, 0, 0, 1, 0, 1, 1}, {0.194, 0.416, 0.268, 0.490, 0.219, 0.391, 0.317, 0.515});
    s.litres = 4.0; s.boreStroke = 83.0 / 92.0; s.compression = 10.5; s.idle = 700; s.redline = 7000; s.inertia = 0.26;
    s.evo = 122; s.evc = 384; s.ivo = 338; s.ivc = 592; s.burnVar = 0.125; s.breath = 0.98;
    s.headerDia = 0.046;
    // turbine, pipe to the crossover, small muffler with open valves, tailpipe
    s.exhaust = {{0.24, 0.060, 6500, 0.93}, {1.92, 0.076, 9500, 0.985}, {0.65, 0.104, 4600, 0.95}, {0.33, 0.070, 9500, 0.98}};
    s.crossAfter = 0; s.crossMix = 0.006; s.steep = 2.4; s.exNoise = 0.05; s.crackle = 0.6;
    s.blown = Blown::Turbo; s.boostBar = 1.1; s.spool = 0.7; s.whistle = 0.28; s.bov = Valve::BlowOff;
    s.inLevel = 0.17; s.mechLevel = 0.047; s.exLevel = 1.15; s.mass = 1800; s.vmax = 290; s.gears = 7;
    return s;
}

EngineSpec r8() {
    EngineSpec s; s.name = "R8 V10"; s.blurb = "5.2 L 90 degree V10, sports exhaust with flaps";
    // Firing order 1-6-5-10-2-7-3-8-4-9. Two opposite pistons share a crank pin and the banks stand at 90 degrees, so
    // the cylinders fire 90 and 54 degrees apart in turn, each bank evenly every 144. That uneven step is its voice.
    s.cyl = layout({0, 90, 144, 234, 288, 378, 432, 522, 576, 666}, {0, 1}, {0.520, 0.545, 0.560, 0.505, 0.535, 0.570, 0.515, 0.550, 0.540, 0.525});
    s.litres = 5.2; s.boreStroke = 84.5 / 92.8; s.compression = 12.7; s.idle = 850; s.redline = 8700; s.inertia = 0.19;
    s.breath = 1.2; s.evo = 120; s.evc = 382; s.ivo = 340; s.ivc = 602; s.burnVar = 0.05; s.headerDia = 0.042;
    // header, short pipe, small muffler with open flaps, oval tailpipe
    s.exhaust = {{0.70, 0.066, 11000, 0.985}, {0.30, 0.120, 5500, 0.95}, {0.38, 0.064, 11000, 0.985}};
    s.crossAfter = 0; s.crossMix = 0.22; s.steep = 1.35; s.exNoise = 0.35; s.crackle = 0.6;
    s.runnerLen = 0.26; s.inLevel = 0.50; s.mechLevel = 0.05; s.exLevel = 1.0; s.mass = 1595; s.vmax = 331; s.gears = 7;
    return s;
}

// The V10's own finish: flaps in the exhaust open with load and revs and let the treble out; the filters that follow the
// revs carry the five firings per turn and their overtones, and keep the uneven step of the two banks in the background.
struct Scream {
    static constexpr int N = 7; Biquad f[N], sub, body, air; double low = 0, low2 = 0, flap = 0;
    void reset() { *this = Scream(); sub.high(70, 0.8); body.peak(330, 0.8, 3); air.peak(3200, 0.45, 6); }
    void tune(double rpm, double open) {
        static constexpr double order[N] = {0.5, 1, 1.5, 2.5, 5, 7.5, 10}, db[N] = {-8, -8, -7, 1, 5, 3, 3}, idle[N] = {0, 0, 0, -16, 2, 8, 8};
        const double u = std::clamp((rpm - 1200) / 3000, 0.0, 1.0), hz = rpm / 60; flap = open;
        for (int i = 0; i < N; i++) f[i].peak(std::min(order[i] * hz, 9000.0), order[i] < 2 ? 1 + order[i] : order[i] * 1.1, idle[i] + (db[i] - idle[i]) * u);
        air.peak(3200, 0.45, 6 + 5 * open);
    }
    float operator()(double x, bool cabin, double gain) {
        for (auto& b : f) x = b(x); x = air(body(sub(x)));
        const double cut = (cabin ? 2200 : 2600) + (cabin ? 3200 : 8000) * flap;
        low += (x - low) * (1 - std::exp(-2 * PI * cut / RATE)); low2 += (low - low2) * (1 - std::exp(-2 * PI * std::min(12000.0, cut * 1.6) / RATE));
        const double y = low2 * gain, a = std::abs(y); return static_cast<float>(a < 0.7 ? y : std::copysign(0.7 + 0.28 * std::tanh((a - 0.7) / 0.28), y));
    }
} scream[2];
}

extern "C" {
float* fo_render(int frames);
EMSCRIPTEN_KEEPALIVE void fo_create(int kind) { // 0 = C 63 S, 1 = R8
    ten = kind == 1; engine = std::make_unique<Engine>(ten ? r8() : c63()); for (auto& q : scream) q.reset(); press = 0;
    tone[0] = tone[1] = Tone(); follow[0] = follow[1] = Follow(); lifted = sway = sway2 = 0;
    studio = std::make_unique<Studio>();
    studio->volume = 0.9;
    engine->warmStart();
    engine->holdRpm = true;                    // the crankshaft follows the game, not the gas
    target = revs = engine->spec.idle; pedal = cut = blip = 0; lastGear = 0;
    for (int i = 0; i < 60; i++) fo_render(BLOCK_MAX); // let the thump of the start pass unheard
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
        // no engine holds its revs perfectly: they sway by a few tenths of a percent
        dice = dice * 1664525u + 1013904223u; sway += (dice / 4294967296.0 - 0.5 - sway) * dt * 25; sway2 += (sway - sway2) * dt * 25;
        const double now = revs * (1 + 0.16 * sway2);
        // after lifting off the exhaust bangs for about a second, then it is quiet
        lifted = pedal < 0.08 ? lifted + dt : 0; engine->spec.crackle = (ten ? 1.2 : 0.5) * std::exp(-std::max(0.0, lifted - 0.25) / 0.5);
        engine->omega = now * 2 * PI / 60;
        studio->render(*engine, buffer + 2 * i, n);
        if (ten) continue;
        follow[0].tune(now); follow[1] = [&] { Follow q = follow[1]; for (int j = 0; j < Follow::N; j++) { q.f[j].b0 = follow[0].f[j].b0; q.f[j].b1 = follow[0].f[j].b1; q.f[j].b2 = follow[0].f[j].b2; q.f[j].a1 = follow[0].f[j].a1; q.f[j].a2 = follow[0].f[j].a2; } return q; }();
        for (int j = 2 * i; j < 2 * (i + n); j++) buffer[j] = follow[j & 1](buffer[j]);
    }
    press += (std::clamp(pedal * 1.6, 0.0, 1.0) - press) * (1 - std::exp(-frames / (0.12 * RATE)));
    if (ten) {
        const double hi = std::clamp((revs - 1500) / 5500, 0.0, 1.0), open = std::clamp(press * (0.35 + 0.65 * hi) + 0.25 * hi, 0.0, 1.0), gain = (0.42 + 0.42 * press + 0.22 * hi + 0.4 * press * (1 - hi)) * (1 + 2.6 * std::exp(-std::max(0.0, revs - 850) / 500) * (1 - press));
        for (auto& q : scream) q.tune(revs, open);
        for (int i = 0; i < frames * 2; i++) buffer[i] = scream[i & 1](buffer[i], studio->mic == 2, gain);
        return buffer;
    }
    const double loud = std::clamp((revs - 1200) / 1800, 0.0, 1.0), gain = 1.25 * (1 + 1.1 * loud * loud * (3 - 2 * loud) * (press - 0.25) / 0.75) * (1 + 0.8 * std::exp(-std::max(0.0, revs - 700) / 500) * (1 - std::clamp(pedal, 0.0, 1.0))); // the idle is close to the ear
    for (int i = 0; i < frames * 2; i++) buffer[i] = tone[i & 1](buffer[i], studio->mic == 2, gain);
    return buffer;
}
}
