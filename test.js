// Tests for MMM-EARTH, without MagicMirror, windows or internet. Run them with: npm test

const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const { beforeEach, mock, test } = require("node:test");
const vm = require("node:vm");

const NATURAL = "https://epic.gsfc.nasa.gov/api/natural";
const ENHANCED = "https://epic.gsfc.nasa.gov/api/enhanced";
const LUNAR = "https://epic.gsfc.nasa.gov/api/natural/date/2016-07-05";

const picture = (number = 1, more = {}) => ({
    image: "epic_1b_2026123001301" + number,
    date: "2026-12-30 01:30:1" + number,
    dscovr_j2000_position: { x: -900000, y: 960000, z: 720000 }, // 1,500,000 km away
    ...more
});

/* ---------- The part on the page, with a small imitation of MagicMirror and the browser ---------- */

class FakeElement {
    constructor() {
        this.className = "";
        this.innerHTML = "";
        this.children = [];
        this.img = { style: {} };
        this.classList = { add: (name) => { this.className += name; } };
    }

    appendChild(child) {
        this.children.push(child);
    }

    querySelector() {
        return this.innerHTML.includes("<img") ? this.img : null;
    }
}

function startModule(config = {}) {
    const seen = { sent: [], redraws: 0, errors: [], intervals: [] };
    let definition;
    const context = vm.createContext({
        Module: { register: (name, module) => { definition = module; } },
        Log: { info() {}, error: (text) => seen.errors.push(text) },
        console: { log() {} },
        document: { createElement: () => new FakeElement() },
        setInterval: (run, time) => seen.intervals.push({ run, time })
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, "MMM-EARTH.js"), "utf8"), context);
    const module = {
        ...definition,
        name: "MMM-EARTH",
        config: { ...definition.defaults, ...config },
        sendSocketNotification: (name, payload) => seen.sent.push([name, payload]),
        updateDom: () => { seen.redraws++; }
    };
    module.start();
    return { module, seen };
}

const receive = (module, pictures, url = module.url) => module.socketNotificationReceived("EARTH_RESULTS", { url, pictures });
const photo = (module) => module.getDom().children.at(-1);

for (const [mode, api, address] of [
    ["Natural", NATURAL, "natural/2026/12/30/jpg/"],
    ["Enhanced", ENHANCED, "enhanced/2026/12/30/jpg/"],
    ["Lunar", LUNAR, "natural/2016/07/05/jpg/"],
    ["naturalThumb", NATURAL, "natural/2026/12/30/thumbs/"],
    ["enhancedThumb", ENHANCED, "enhanced/2026/12/30/thumbs/"]
]) {
    test(`mode ${mode} asks for the right list and shows the right picture`, () => {
        const { module, seen } = startModule({ mode });
        assert.deepEqual(seen.sent, [["GET_EARTH", api]]);
        receive(module, [picture()]);
        assert.ok(photo(module).innerHTML.includes(`https://epic.gsfc.nasa.gov/archive/${address}${picture().image}.jpg`));
    });
}

test("an unknown mode becomes Natural, with an error in the log", () => {
    const { module, seen } = startModule({ mode: "natural" });
    assert.equal(module.url, NATURAL);
    assert.equal(module.config.mode, "Natural");
    assert.equal(seen.errors.length, 1);
});

test("the loading message shows until pictures arrive", () => {
    const { module } = startModule();
    assert.match(module.getDom().innerHTML, /Hello, Mother Earth/);
    receive(module, [picture()]);
    assert.doesNotMatch(module.getDom().innerHTML, /Hello, Mother Earth/);
});

test("the defaults stay under NASA's 50 requests per day", () => {
    const { seen } = startModule();
    assert.equal(seen.intervals.length, 1);
    assert.ok(24 * 60 * 60 * 1000 / seen.intervals[0].time <= 50);
});

test("one update gives one redraw, and only one timer for the pictures", () => {
    const { module, seen } = startModule();
    receive(module, [picture()]);
    assert.equal(seen.redraws, 1);
    receive(module, [picture()]);
    assert.equal(seen.redraws, 2);
    assert.equal(seen.intervals.length, 2); // the update, and the rotation
});

test("the pictures take turns and start again", () => {
    const { module, seen } = startModule({ rotateInterval: 1234 });
    receive(module, [picture(1), picture(2)]);
    const rotation = seen.intervals.at(-1);
    assert.equal(rotation.time, 1234);
    const shown = [];
    for (let i = 0; i < 3; i++) {
        shown.push(photo(module).innerHTML.match(/(\d)\.jpg/)[1]);
        rotation.run();
    }
    assert.deepEqual(shown, ["1", "2", "1"]);
});

test("a shorter new list doesn't leave an empty place", () => {
    const { module, seen } = startModule();
    receive(module, [picture(1), picture(2), picture(3)]);
    seen.intervals.at(-1).run();
    seen.intervals.at(-1).run();
    receive(module, [picture(1)]);
    assert.ok(photo(module).innerHTML.includes(picture(1).image));
});

test("a reply for another copy of the module is ignored", () => {
    const { module, seen } = startModule({ mode: "Natural" });
    receive(module, [picture()], ENHANCED);
    module.socketNotificationReceived("EARTH_EMPTY", { url: LUNAR });
    assert.equal(seen.redraws, 0);
    assert.match(module.getDom().innerHTML, /Hello, Mother Earth/);
});

test("pictures without a name or date are skipped", () => {
    const { module } = startModule();
    receive(module, [null, picture(1, { image: undefined }), picture(2, { date: undefined }), picture(3)]);
    assert.deepEqual(module.earth.map((item) => item.image), [picture(3).image]);
});

test("a list with only bad pictures keeps the old ones", () => {
    const { module, seen } = startModule();
    receive(module, [picture()]);
    receive(module, [null]);
    assert.equal(seen.errors.length, 1);
    assert.ok(photo(module).innerHTML.includes(picture().image));
});

test("the module says that NASA has no pictures, until there are some", () => {
    const { module, seen } = startModule({ mode: "Lunar" });
    const empty = () => module.socketNotificationReceived("EARTH_EMPTY", { url: LUNAR });
    empty();
    empty();
    assert.equal(seen.redraws, 1);
    assert.match(module.getDom().innerHTML, /no pictures of 5 July 2016/);
    receive(module, [picture()]);
    assert.ok(photo(module).innerHTML.includes("<img"));
    empty();
    assert.ok(photo(module).innerHTML.includes("<img"), "old pictures stay when a later list is empty");
});

test("the round crop is off by default, and also off for Lunar or without a distance", () => {
    for (const [config, item] of [
        [{}, picture()],
        [{ roundCrop: true, mode: "Lunar" }, picture()],
        [{ roundCrop: true }, picture(1, { dscovr_j2000_position: undefined })],
        [{ roundCrop: true }, picture(1, { dscovr_j2000_position: { x: 0, y: 0, z: 0 } })],
        [{ roundCrop: true }, picture(1, { dscovr_j2000_position: {} })]
    ]) {
        const { module } = startModule(config);
        receive(module, [item]);
        assert.equal(photo(module).img.style.clipPath, undefined);
    }
});

test("the round crop follows the distance, and is smaller for enhanced pictures", () => {
    const crop = (mode, factor = 1) => {
        const { module } = startModule({ roundCrop: true, mode });
        const { x, y, z } = picture().dscovr_j2000_position;
        receive(module, [picture(1, { dscovr_j2000_position: { x: x * factor, y: y * factor, z: z * factor } })]);
        return photo(module).img.style.clipPath;
    };
    assert.equal(crop("Natural"), "circle(calc(39.30% + 1px))");
    assert.equal(crop("naturalThumb"), "circle(calc(39.30% + 1px))");
    assert.equal(crop("Natural", 1.1), "circle(calc(35.73% + 1px))");
    assert.equal(crop("Enhanced"), "circle(calc(38.07% + 1px))");
    assert.equal(crop("enhancedThumb"), "circle(calc(38.07% + 1px))");
});

// The moon at a distance from the Earth, towards the satellite (or away from it, when negative), and km to the side
const moon = (towards, aside) => {
    const { x, y, z } = picture().dscovr_j2000_position;
    const far = Math.hypot(x, y, z);
    const flat = Math.hypot(x, y); // (-y, x, 0) is at a right angle to the satellite
    return { x: x / far * towards - y / flat * aside, y: y / far * towards + x / flat * aside, z: z / far * towards };
};
const moonCrop = (position, mode = "Natural") => {
    const { module } = startModule({ roundCrop: true, mode });
    receive(module, [picture(1, { lunar_j2000_position: position })]);
    return photo(module).img.style.clipPath;
};

test("the round crop is off while the moon is in the picture", () => {
    for (const mode of ["Natural", "Enhanced", "naturalThumb", "enhancedThumb"]) {
        for (const [where, position] of [
            ["in front of the middle", moon(385000, 0)],
            ["on the edge of the Earth", moon(385000, 4700)],
            ["on the other edge", moon(385000, -4700)],
            ["next to the Earth", moon(385000, 6500)],
            ["behind the Earth, half visible", moon(-385000, 8000)]
        ]) {
            assert.equal(moonCrop(position, mode), undefined, `${mode}, ${where}`);
        }
    }
});

test("the round crop stays when the moon can't be seen, or its position is missing", () => {
    for (const [where, position] of [
        ["just outside the picture", moon(385000, 8500)],
        ["just outside, on the other side", moon(385000, -8500)],
        ["far to the side", moon(0, 385000)],
        ["completely behind the Earth", moon(-385000, 0)],
        ["no position", undefined],
        ["null", null],
        ["an empty position", {}],
        ["text instead of numbers", { x: "a", y: "b", z: "c" }]
    ]) {
        assert.equal(moonCrop(position), "circle(calc(39.30% + 1px))", where);
    }
});

test("with NASA's real numbers of 31 December 2026, the moon is far outside the picture", () => {
    const { module } = startModule({ roundCrop: true });
    receive(module, [picture(1, {
        dscovr_j2000_position: { x: 392202.614316, y: -1166601.834046, z: -681280 },
        lunar_j2000_position: { x: -377539.421666, y: -59708.672965, z: -55155.237931 }
    })]);
    assert.equal(photo(module).img.style.clipPath, "circle(calc(41.91% + 1px))");
});

test("the crop comes back for the next picture without the moon", () => {
    const { module, seen } = startModule({ roundCrop: true });
    receive(module, [picture(1, { lunar_j2000_position: moon(385000, 0) }), picture(2, { lunar_j2000_position: moon(0, 385000) })]);
    assert.equal(photo(module).img.style.clipPath, undefined);
    seen.intervals.at(-1).run();
    assert.equal(photo(module).img.style.clipPath, "circle(calc(39.30% + 1px))");
});

test("HIDE_EARTH and SHOW_EARTH hide and show the module", () => {
    const { module } = startModule();
    const calls = [];
    module.hide = () => calls.push("hide");
    module.show = () => calls.push("show");
    for (const name of ["HIDE_EARTH", "SHOW_EARTH", "SOMETHING_ELSE"]) module.notificationReceived(name);
    assert.deepEqual(calls, ["hide", "show"]);
});

/* ---------- The node_helper, with a pretend NASA ---------- */

// MagicMirror gives a helper the module "node_helper". Here it only passes the code on
const load = Module._load;
Module._load = (request, ...rest) => request === "node_helper" ? { create: (helper) => helper } : load(request, ...rest);
const helperCode = require("./node_helper.js");
Module._load = load;

const answer = (body, status = 200) => ({ ok: status === 200, status, json: async () => body });
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

function startHelper(...answers) {
    const seen = { sent: [], asked: [], errors: [] };
    mock.method(console, "log", () => {});
    mock.method(console, "error", (text) => seen.errors.push(text));
    mock.method(globalThis, "fetch", async (url, options) => {
        seen.asked.push(url);
        assert.ok(options.signal instanceof AbortSignal, "a request must have a time limit");
        const next = answers.length > 1 ? answers.shift() : answers[0];
        if (next instanceof Error) throw next;
        return next;
    });
    const helper = { ...helperCode, name: "MMM-EARTH", sendSocketNotification: (name, payload) => seen.sent.push([name, payload]) };
    helper.start();
    const ask = async (url = NATURAL) => { helper.socketNotificationReceived("GET_EARTH", url); await settle(); };
    const wait = async (seconds) => { mock.timers.tick(seconds * 1000); await settle(); };
    return { helper, seen, ask, wait };
}

beforeEach(() => {
    mock.restoreAll();
    mock.timers.reset();
    mock.timers.enable({ apis: ["setTimeout"] });
});

test("the helper passes the pictures on, with the address they belong to", async () => {
    const { seen, ask } = startHelper(answer([picture()]));
    await ask();
    assert.deepEqual(seen.sent, [["EARTH_RESULTS", { url: NATURAL, pictures: [picture()] }]]);
    assert.deepEqual(seen.errors, []);
});

test("the helper ignores other messages", async () => {
    const { helper, seen } = startHelper(answer([picture()]));
    helper.socketNotificationReceived("SOMETHING_ELSE", NATURAL);
    await settle();
    assert.deepEqual(seen.asked, []);
});

const refused = Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNREFUSED" } });
const broken = { ok: true, status: 200, json: async () => { throw new SyntaxError("Unexpected end of JSON input"); } };
for (const [name, wrong, reason] of [
    ["no connection", refused, /fetch failed \(ECONNREFUSED\)/],
    ["a server error", answer(null, 503), /HTTP 503/],
    ["half an answer", broken, /Unexpected end/],
    ["something that isn't a list", answer({ error: "busy" }), /no pictures/]
]) {
    test(`after ${name}, the helper logs the reason and tries again after 30 seconds`, async () => {
        const { seen, ask, wait } = startHelper(wrong, answer([picture()]));
        await ask();
        assert.match(seen.errors[0], reason);
        assert.deepEqual(seen.sent, []);
        await wait(29);
        assert.equal(seen.asked.length, 1);
        await wait(1);
        assert.equal(seen.sent[0][0], "EARTH_RESULTS");
    });
}

test("the wait doubles, up to one hour", async () => {
    const { seen, ask, wait } = startHelper(refused);
    await ask();
    for (const seconds of [30, 60, 120, 240, 480, 960, 1920, 3600, 3600]) {
        const before = seen.asked.length;
        await wait(seconds - 1);
        assert.equal(seen.asked.length, before, `too early, before ${seconds} s`);
        await wait(1);
        assert.equal(seen.asked.length, before + 1, `no retry after ${seconds} s`);
    }
});

test("a whole day without an answer stays under 50 requests", async () => {
    const { seen, ask, wait } = startHelper(refused);
    await ask();
    for (let half = 1; half <= 48; half++) {
        await wait(30 * 60);
        await ask(); // the page asks every 30 minutes
    }
    assert.ok(seen.asked.length < 50, `${seen.asked.length} requests`);
});

test("a waiting retry for one address doesn't stop another address", async () => {
    const { seen, ask } = startHelper(refused, answer([picture()]));
    await ask(NATURAL);
    await ask(NATURAL);
    await ask(ENHANCED);
    assert.deepEqual(seen.asked, [NATURAL, ENHANCED]);
    assert.equal(seen.sent[0][1].url, ENHANCED);
});

test("an empty list is reported, also to a page that opens later, until there are pictures", async () => {
    const { seen, ask, wait } = startHelper(answer([]), answer([picture()]));
    await ask(LUNAR);
    await ask(LUNAR);
    assert.deepEqual(seen.sent, [["EARTH_EMPTY", { url: LUNAR }], ["EARTH_EMPTY", { url: LUNAR }]]);
    assert.equal(seen.asked.length, 1);
    await wait(30);
    assert.equal(seen.sent.at(-1)[0], "EARTH_RESULTS");
});

/* ---------- The files around it ---------- */

test("the licence of the original is still there", () => {
    const licence = fs.readFileSync(path.join(__dirname, "LICENSE"), "utf8");
    assert.match(licence, /MIT License/);
    assert.match(licence, /Copyright \(c\) 2017/);
});

test("the README has every setting, with the right default", () => {
    const readme = fs.readFileSync(path.join(__dirname, "README.md"), "utf8");
    const { module } = startModule();
    const value = (text) => Number(text.split("*").reduce((product, number) => product * Number(number), 1));
    for (const name of ["mode", "updateInterval", "animationSpeed", "rotateInterval", "useHeader", "header", "MaxWidth", "MaxHeight", "roundCrop"]) {
        const row = readme.match(new RegExp(`^\\| \`${name}\` \\| \`([^\`]+)\``, "m"));
        assert.ok(row, `${name} is missing`);
        const real = module.defaults[name];
        if (typeof real === "number") assert.equal(value(row[1]), real, name);
        else if (name !== "header") assert.equal(row[1].replaceAll("\"", ""), String(real), name);
    }
});
