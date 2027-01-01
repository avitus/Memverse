(() => {
    const tag = "memverse-review-reminder", lastDay = "lastReviewReminderDay";
    if (typeof window !== "undefined") {
        window.memverseGetReviewReminders = async () => {
            if (!matchMedia("(display-mode: standalone)").matches) return null;
            const registration = await navigator.serviceWorker?.getRegistration();
            return registration?.periodicSync ? (await registration.periodicSync.getTags()).includes(tag) : null;
        };
        window.memverseSetReviewReminders = async enabled => {
            if (enabled && await Notification.requestPermission() !== "granted") return false;
            const registration = await navigator.serviceWorker?.getRegistration();
            if (enabled) {
                await registration.periodicSync.register(tag, { minInterval: 86_400_000 });
            } else if (registration?.periodicSync) {
                await registration.periodicSync.unregister(tag);
            }
            return true;
        };
        return;
    }

    // A transparent 1x1 PNG replaces Chrome's fallback site initial on Android.
    const androidIcon = /Android/.test(navigator.userAgent) ? {
        icon: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAALSURBVBhXY2AAAgAABQABqtXIUQAAAABJRU5ErkJggg=="
    } : {};

    self.addEventListener("periodicsync", event => {
        event.waitUntil(navigator.locks.request(tag, async () => {
            const now = new Date();
            const today = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
            if ((await memverseDb.get("settings", lastDay))?.value === today) return;
            const verses = await memverseDb.getAll("memverses");
            if (!verses.some(verse => verse.status !== "Pending" && verse.dueDate?.slice(0, 10) <= today)) return;
            await self.registration.showNotification("Time to review", { body: "You have verses due for review.", tag, ...androidIcon });
            await memverseDb.put("settings", { key: lastDay, value: today });
        }));
    });

    self.addEventListener("notificationclick", event => {
        event.notification.close();
        event.waitUntil(self.clients.openWindow(new URL("review", self.registration.scope).href));
    });
})();
