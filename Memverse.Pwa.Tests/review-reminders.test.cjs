const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const { runInNewContext } = require("node:vm");

const script = readFileSync(join(__dirname, "..", "Memverse.Pwa", "wwwroot", "review-reminders.js"), "utf8");
const tag = "memverse-review-reminder";
const scope = "https://example.test/Memverse/";

function setup({ permission = "granted", verses = [] } = {}) {
    const settings = new Map();
    const handlers = {};
    const shown = [];
    const opened = [];
    class LocalDate extends Date {
        constructor(...args) { super(...(args.length ? args : [2026, 11, 17, 23, 45])); }
    }

    runInNewContext(script, {
        URL,
        Date: LocalDate,
        navigator: { locks: { request: async (_, action) => action() } },
        memverseDb: {
            get: async (_, key) => settings.get(key),
            getAll: async () => verses,
            put: async (_, record) => settings.set(record.key, record)
        },
        self: {
            addEventListener: (name, action) => { handlers[name] = action; },
            registration: {
                scope,
                async showNotification(title, options) {
                    if (permission !== "granted") throw new TypeError("Notification permission denied");
                    shown.push({ title, ...options });
                }
            },
            clients: {
                openWindow: async url => opened.push(url)
            }
        }
    });

    async function dispatch(name, event) {
        let task;
        handlers[name]({ ...event, waitUntil: promise => { task = promise; } });
        await task;
    }

    return { shown, opened, dispatch };
}

test("only active due verses trigger a reminder, at most once per local day", async () => {
    const verses = [
        { status: "Pending", dueDate: "2026-12-16T00:00:00" },
        { status: "Learning", dueDate: "2026-12-18T00:00:00" }
    ];
    const { shown, dispatch } = setup({ verses });
    await dispatch("periodicsync");
    assert.equal(shown.length, 0);

    verses.push({ status: "Memorized", dueDate: "2026-12-17T23:59:00Z" });
    await dispatch("periodicsync");
    await dispatch("periodicsync");
    assert.equal(shown.length, 1);
    assert.equal(shown[0].tag, tag);
});

test("the browser rejects the reminder after notification permission is revoked", async () => {
    const verses = [{ status: "Learning", dueDate: "2026-12-16T00:00:00" }];
    const { shown, dispatch } = setup({ verses, permission: "denied" });
    await assert.rejects(dispatch("periodicsync"), /Notification permission denied/);
    assert.equal(shown.length, 0);
});

test("settings require an installed window and only register after permission", async () => {
    let installed = false;
    let permissionResponse = "denied";
    let registered = false;
    const Notification = {
        permission: "default",
        requestPermission: async () => permissionResponse
    };
    const window = { Notification };
    runInNewContext(script, {
        window,
        Notification,
        matchMedia: () => ({ matches: installed }),
        navigator: {
            serviceWorker: {
                getRegistration: async () => ({
                    periodicSync: {
                        getTags: async () => registered ? [tag] : [],
                        register: async () => { registered = true; },
                        unregister: async () => { registered = false; }
                    }
                })
            }
        }
    });

    assert.equal(await window.memverseGetReviewReminders(), null);
    installed = true;
    assert.equal(await window.memverseSetReviewReminders(true), false);
    assert.equal(await window.memverseGetReviewReminders(), false);
    permissionResponse = "granted";
    assert.equal(await window.memverseSetReviewReminders(true), true);
    assert.equal(await window.memverseGetReviewReminders(), true);
    installed = false;
    await window.memverseSetReviewReminders(false);
    assert.equal(registered, false);
});

test("a reminder tap opens Review under the app's base path", async () => {
    const { dispatch, opened } = setup();
    let closed = false;
    await dispatch("notificationclick", { notification: { close: () => { closed = true; } } });
    assert.deepEqual(opened, [`${scope}review`]);
    assert.equal(closed, true);
});
