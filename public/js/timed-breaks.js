(() => {
  "use strict";

  const api = async (url, options = {}) => {
    const response = await fetch(url, {
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "Request failed.");
    return data;
  };

  const state = {
    authenticated: false,
    role: null,
    isOpen: false,
    notifications: [],
    unreadCount: 0,
    breaks: [],
    knownNotificationIds: null,
    intervalId: null,
    countdownId: null,
    observer: null,
  };

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);

  const localDateTimeValue = (date) => {
    const value = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return value.toISOString().slice(0, 16);
  };

  const formatRemaining = (milliseconds) => {
    const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
    const minutes = Math.floor(seconds / 60);
    return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  };

  const formatDateTime = (value) => value
    ? new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "—";

  function installStyles() {
    if (document.getElementById("timed-break-styles")) return;
    const style = document.createElement("style");
    style.id = "timed-break-styles";
    style.textContent = `
      #timed-break-root{position:fixed;right:22px;bottom:22px;z-index:1200;font:inherit;color:#f5f5f7}
      #timed-break-launcher{width:54px;height:54px;border:1px solid #403a78;border-radius:17px;background:#786bff;color:#fff;box-shadow:0 12px 35px #0008;cursor:pointer;font-size:21px;position:relative}
      #timed-break-count{position:absolute;right:-5px;top:-5px;min-width:20px;height:20px;padding:0 5px;border-radius:20px;background:#ef6d73;color:#fff;font-size:11px;line-height:20px;font-weight:700}
      #timed-break-panel{display:none;position:absolute;right:0;bottom:66px;width:min(410px,calc(100vw - 28px));max-height:min(680px,calc(100vh - 120px));overflow:auto;border:1px solid #303748;border-radius:18px;background:#11151e;box-shadow:0 22px 70px #000a}
      #timed-break-panel.open{display:block}
      .tb-head{display:flex;align-items:center;justify-content:space-between;padding:17px 18px;border-bottom:1px solid #2a3040;position:sticky;top:0;background:#11151e;z-index:2}
      .tb-head strong{font-size:15px}.tb-actions{display:flex;gap:7px}
      .tb-action{border:1px solid #343b4b;background:#1d2330;color:#d9dbea;border-radius:8px;padding:7px 9px;font-size:11px;cursor:pointer}
      .tb-content{padding:14px;display:grid;gap:12px}
      .tb-card{border:1px solid #2a3040;background:#171c27;border-radius:13px;padding:14px}
      .tb-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
      .tb-title{font-size:13px;font-weight:700}.tb-meta{font-size:11px;color:#9a9eae;margin-top:4px;line-height:1.45}
      .tb-badge{font-size:10px;letter-spacing:.03em;font-weight:700;border-radius:20px;padding:5px 8px;background:#2a2656;color:#b8b1ff;white-space:nowrap}
      .tb-badge.warn{background:#43351e;color:#f2b85b}.tb-badge.danger{background:#422329;color:#f18b90}.tb-badge.ok{background:#153b30;color:#48d8a0}
      .tb-timer{font-size:32px;line-height:1.2;font-weight:750;letter-spacing:.03em;margin:12px 0 3px}
      .tb-timer.warn{color:#f2b85b}.tb-timer.danger{color:#f18b90}
      .tb-notice{border:1px solid #3b356f;background:#211d43;border-radius:11px;padding:11px 12px;font-size:12px;line-height:1.5;color:#d1ccff}
      .tb-notification{padding:12px 0;border-bottom:1px solid #2a3040}.tb-notification:last-child{border-bottom:0}
      .tb-notification.unread:before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:#8b7dff;margin-right:7px;vertical-align:middle}
      .tb-empty{padding:18px;text-align:center;color:#9a9eae;font-size:12px}
      .tb-confirm-form{display:grid;gap:9px;margin-top:12px}
      .tb-confirm-form label{font-size:11px;color:#aeb2c2}
      .tb-confirm-form input,.tb-confirm-form textarea{box-sizing:border-box;width:100%;margin-top:5px;background:#0d1119;border:1px solid #343b4b;border-radius:8px;padding:9px;color:#f5f5f7;font:inherit;font-size:12px}
      .tb-confirm-form textarea{min-height:72px;resize:vertical}
      .tb-primary{background:#786bff;border:0;color:#fff;border-radius:8px;padding:10px 12px;font-size:12px;font-weight:700;cursor:pointer}
      .tb-secondary{background:#222938;border:1px solid #343b4b;color:#e6e7ee;border-radius:8px;padding:9px 12px;font-size:11px;cursor:pointer}
      .tb-error{color:#ff9da1;font-size:11px}
      .tb-policy-fields{margin:16px 0;padding:13px;border:1px solid #343047;background:#17152a;border-radius:12px}
      .tb-policy-title{font-size:12px;font-weight:700;margin-bottom:9px;color:#d4d0ff}
      .tb-policy-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
      .tb-policy-grid label{font-size:10px;color:#aeb2c2;display:block}
      .tb-policy-grid input{box-sizing:border-box;width:100%;margin-top:6px;padding:9px 7px;background:#0d1119;color:#f5f5f7;border:1px solid #343b4b;border-radius:8px;font:inherit;font-size:12px}
      .tb-policy-help{font-size:10px;color:#9297a9;line-height:1.45;margin:9px 0 0}
      @media(max-width:560px){#timed-break-root{right:14px;bottom:14px}.tb-policy-grid{grid-template-columns:1fr}.tb-policy-grid input{padding:11px}}
    `;
    document.head.append(style);
  }

  function ensurePanel() {
    if (document.getElementById("timed-break-root")) return;
    const root = document.createElement("div");
    root.id = "timed-break-root";
    root.innerHTML = `
      <section id="timed-break-panel" aria-label="Notifications and break status">
        <header class="tb-head">
          <strong>Notifications & breaks</strong>
          <div class="tb-actions">
            <button class="tb-action" type="button" data-tb-action="enable-alerts">Desktop alerts</button>
            <button class="tb-action" type="button" data-tb-action="close">Close</button>
          </div>
        </header>
        <div class="tb-content" id="timed-break-content"><div class="tb-empty">Loading…</div></div>
      </section>
      <button id="timed-break-launcher" type="button" aria-label="Open notifications" aria-expanded="false">🔔<span id="timed-break-count" hidden>0</span></button>
    `;
    document.body.append(root);
    root.addEventListener("click", handlePanelClick);
  }

  function renderStudentBreak(activeBreak) {
    if (!activeBreak) return "";
    if (activeBreak.status === "Return unconfirmed") {
      return `<section class="tb-card">
        <div class="tb-row"><span class="tb-title">Return needs confirmation</span><span class="tb-badge warn">UNCONFIRMED</span></div>
        <p class="tb-meta">${escapeHtml(activeBreak.sessionTitle)} · Expected return ${formatDateTime(activeBreak.expectedReturnAt)}</p>
        <div class="tb-notice">A return QR scan was not recorded. Contact the Academy Admin to confirm your return so the actual time can be confirmed.</div>
      </section>`;
    }
    const remaining = new Date(activeBreak.expectedReturnAt).getTime() - Date.now();
    const graceRemaining = remaining + Number(activeBreak.breakGraceMinutes || 0) * 60000;
    const due = remaining <= 0;
    const graceExpired = activeBreak.status === "Overdue" || graceRemaining <= 0;
    const title = graceExpired ? "Return is overdue" : due ? "Your break time has ended" : "Break in progress";
    const timerClass = graceExpired ? "danger" : due ? "warn" : "";
    const badge = graceExpired
      ? '<span class="tb-badge danger">GRACE ENDED</span>'
      : due ? '<span class="tb-badge warn">RETURN DUE</span>' : '<span class="tb-badge">ON BREAK</span>';
    const timeText = graceExpired
      ? `${formatRemaining(Math.max(0, graceRemaining))} grace elapsed`
      : due ? `${formatRemaining(Math.abs(remaining))} past deadline` : formatRemaining(remaining);
    return `<section class="tb-card">
      <div class="tb-row"><span class="tb-title">${title}</span>${badge}</div>
      <p class="tb-meta">${escapeHtml(activeBreak.sessionTitle)} · ${escapeHtml(activeBreak.groupCode)}</p>
      <div class="tb-timer ${timerClass}" data-tb-deadline="${escapeHtml(activeBreak.expectedReturnAt)}" data-tb-grace="${Number(activeBreak.breakGraceMinutes || 0)}">${timeText}</div>
      <p class="tb-meta">Started ${formatDateTime(activeBreak.startedAt)} · Return by ${formatDateTime(activeBreak.expectedReturnAt)}</p>
      <div class="tb-notice">${graceExpired ? "The grace period has ended. Return to class and scan the live QR, or contact the Academy Admin." : due ? "Please return to your group and scan the live QR now. The grace period is still active." : "A reminder is sent before the deadline. Scan the classroom QR when you return."}</div>
    </section>`;
  }

  function renderAdminBreakMonitor() {
    if (!state.breaks.length) return '<section class="tb-card"><div class="tb-title">Live break monitor</div><p class="tb-meta">No active or unconfirmed breaks for your groups.</p></section>';
    return `<section class="tb-card">
      <div class="tb-row"><span class="tb-title">Live break monitor</span><span class="tb-badge">${state.breaks.length} RECORDS</span></div>
      ${state.breaks.map((item) => {
        const unconfirmed = item.status === "Return unconfirmed";
        const due = item.status === "Return due" || item.status === "Overdue";
        const statusClass = unconfirmed ? "warn" : due ? "danger" : "";
        return `<div class="tb-notification">
          <div class="tb-row"><strong class="tb-title">${escapeHtml(item.studentName)}</strong><span class="tb-badge ${statusClass}">${escapeHtml(item.status)}</span></div>
          <p class="tb-meta">${escapeHtml(item.groupCode)} · ${escapeHtml(item.sessionTitle)}<br>Started ${formatDateTime(item.startedAt)} · Return by ${formatDateTime(item.expectedReturnAt)}</p>
          ${unconfirmed ? `<button class="tb-secondary" type="button" data-tb-action="confirm" data-break-id="${item.breakId}">Confirm actual return</button>` : `<p class="tb-meta">${Number(item.overdueSeconds) > 0 ? `Beyond grace: ${Math.floor(item.overdueSeconds / 60)}m ${item.overdueSeconds % 60}s` : "Within break allowance or grace period"}</p>`}
        </div>`;
      }).join("")}
    </section>`;
  }

  function renderNotifications() {
    const items = state.notifications;
    return `<section class="tb-card">
      <div class="tb-row"><span class="tb-title">Recent notifications</span>
        ${state.unreadCount ? '<button class="tb-action" type="button" data-tb-action="read-all">Mark all read</button>' : ""}
      </div>
      ${items.length ? items.map((item) => `<article class="tb-notification ${item.readAt ? "" : "unread"}">
        <div class="tb-title">${escapeHtml(item.title)}</div>
        <p class="tb-meta">${escapeHtml(item.body)}</p>
        <p class="tb-meta">${new Date(item.createdAt).toLocaleString()}</p>
        ${item.readAt ? "" : `<button class="tb-action" type="button" data-tb-action="read" data-notification-id="${item.id}">Mark as read</button>`}
      </article>`).join("") : '<div class="tb-empty">No notifications yet.</div>'}
    </section>`;
  }

  function renderPanel() {
    const content = document.getElementById("timed-break-content");
    if (!content) return;
    const studentBreak = state.role === "student"
      ? state.breaks.find((item) => item.status === "On break" || item.status === "Return due" || item.status === "Return unconfirmed")
      : null;
    content.innerHTML = [
      studentBreak ? renderStudentBreak(studentBreak) : "",
      state.role !== "student" ? renderAdminBreakMonitor() : "",
      renderNotifications(),
    ].filter(Boolean).join("");
    const count = document.getElementById("timed-break-count");
    if (count) {
      count.textContent = String(state.unreadCount);
      count.hidden = state.unreadCount <= 0;
    }
    updateCountdown();
  }

  function updateCountdown() {
    const timer = document.querySelector("[data-tb-deadline]");
    if (!timer) return;
    const deadline = new Date(timer.dataset.tbDeadline).getTime();
    const remaining = deadline - Date.now();
    const graceRemaining = remaining + Number(timer.dataset.tbGrace || 0) * 60000;
    if (graceRemaining <= 0) {
      timer.className = "tb-timer danger";
      timer.textContent = `${formatRemaining(Math.abs(graceRemaining))} past grace`;
    } else if (remaining <= 0) {
      timer.className = "tb-timer warn";
      timer.textContent = `${formatRemaining(Math.abs(remaining))} past deadline`;
    } else {
      timer.className = "tb-timer";
      timer.textContent = formatRemaining(remaining);
    }
  }

  async function refresh() {
    try {
      const [notificationData, breakData] = await Promise.all([
        api("/api/notifications"),
        api("/api/attendance/breaks/active"),
      ]);
      state.authenticated = true;
      state.notifications = notificationData.notifications || [];
      state.unreadCount = Number(notificationData.unreadCount) || 0;
      state.breaks = breakData.breaks || [];

      if (state.knownNotificationIds === null) {
        state.knownNotificationIds = new Set(state.notifications.map((item) => item.id));
      } else {
        for (const item of state.notifications) {
          if (!state.knownNotificationIds.has(item.id)) {
            state.knownNotificationIds.add(item.id);
            if ("Notification" in window && Notification.permission === "granted") {
              new Notification(item.title, { body: item.body, tag: `smart-checkin-${item.id}` });
            }
          }
        }
      }
      ensurePanel();
      renderPanel();
    } catch (error) {
      if (/401|authentication|required|session/i.test(error.message)) {
        state.authenticated = false;
        document.getElementById("timed-break-root")?.remove();
      }
    }
  }

  async function handlePanelClick(event) {
    const button = event.target.closest("[data-tb-action]");
    if (!button) return;
    const action = button.dataset.tbAction;
    if (action === "close") {
      state.isOpen = false;
      document.getElementById("timed-break-panel")?.classList.remove("open");
      document.getElementById("timed-break-launcher")?.setAttribute("aria-expanded", "false");
    }
    if (action === "enable-alerts") {
      if (!("Notification" in window)) return;
      const permission = await Notification.requestPermission();
      button.textContent = permission === "granted" ? "Alerts enabled" : "Alerts blocked";
    }
    if (action === "read") {
      await api(`/api/notifications/${button.dataset.notificationId}/read`, { method: "PATCH" });
      await refresh();
    }
    if (action === "read-all") {
      await api("/api/notifications/read-all", { method: "POST" });
      await refresh();
    }
    if (action === "confirm") showReturnConfirmation(button.dataset.breakId);
  }

  function showReturnConfirmation(breakId) {
    const item = state.breaks.find((entry) => Number(entry.breakId) === Number(breakId));
    if (!item) return;
    const content = document.getElementById("timed-break-content");
    const form = document.createElement("form");
    form.className = "tb-card tb-confirm-form";
    form.innerHTML = `
      <div class="tb-title">Confirm actual return · ${escapeHtml(item.studentName)}</div>
      <label>Actual return time<input name="returnedAt" type="datetime-local" value="${localDateTimeValue(new Date())}" required></label>
      <label>Reason (5–500 characters)<textarea name="reason" minlength="5" maxlength="500" required placeholder="Describe how the actual return time was confirmed."></textarea></label>
      <div class="tb-error" role="alert"></div>
      <div class="tb-row"><button class="tb-primary" type="submit">Save confirmation</button><button class="tb-secondary" type="button" data-tb-action="cancel-confirm">Cancel</button></div>`;
    content.prepend(form);
    form.addEventListener("submit", async (submitEvent) => {
      submitEvent.preventDefault();
      const data = new FormData(form);
      const reason = String(data.get("reason") || "").trim();
      if (reason.length < 5) return;
      try {
        const local = new Date(String(data.get("returnedAt")));
        await api(`/api/attendance/breaks/${breakId}/return`, {
          method: "PATCH",
          body: JSON.stringify({ returnedAt: local.toISOString(), reason }),
        });
        await refresh();
      } catch (error) {
        form.querySelector(".tb-error").textContent = error.message;
      }
    });
    form.querySelector('[data-tb-action="cancel-confirm"]').addEventListener("click", () => form.remove());
  }

  function enhanceSessionForm() {
    const form = document.querySelector('#modal form[data-form="session"]');
    if (!form || form.querySelector(".tb-policy-fields")) return;
    const actions = form.querySelector(".modal-actions");
    if (!actions) return;
    const fields = document.createElement("section");
    fields.className = "tb-policy-fields";
    fields.innerHTML = `
      <div class="tb-policy-title">BREAK TIMER POLICY</div>
      <div class="tb-policy-grid">
        <label>Break minutes<input name="breakDurationMinutes" type="number" min="1" max="60" value="10" required></label>
        <label>Reminder before (min)<input name="breakReminderMinutes" type="number" min="0" max="15" value="2" required></label>
        <label>Grace period (min)<input name="breakGraceMinutes" type="number" min="0" max="15" value="2" required></label>
      </div>
      <p class="tb-policy-help">The group member receives a reminder before the deadline. Time beyond the break allowance plus grace period affects the session score. Approved break time is not penalized.</p>`;
    form.insertBefore(fields, actions);
    const duration = fields.querySelector('[name="breakDurationMinutes"]');
    const reminder = fields.querySelector('[name="breakReminderMinutes"]');
    duration.addEventListener("change", () => {
      reminder.max = String(Math.min(15, Number(duration.value) || 10));
      if (Number(reminder.value) > Number(duration.value)) reminder.value = reminder.max;
    });
  }

  function start() {
    installStyles();
    const modal = document.getElementById("modal");
    if (modal) {
      state.observer = new MutationObserver(enhanceSessionForm);
      state.observer.observe(modal, { childList: true, subtree: true });
      enhanceSessionForm();
    }
    document.addEventListener("click", (event) => {
      if (event.target.closest("#timed-break-launcher")) {
        state.isOpen = !state.isOpen;
        document.getElementById("timed-break-panel")?.classList.toggle("open", state.isOpen);
        document.getElementById("timed-break-launcher")?.setAttribute("aria-expanded", String(state.isOpen));
        if (state.isOpen) refresh();
      }
    });
    refresh();
    state.intervalId = window.setInterval(refresh, 15000);
    state.countdownId = window.setInterval(updateCountdown, 1000);
    window.addEventListener("beforeunload", () => {
      clearInterval(state.intervalId);
      clearInterval(state.countdownId);
      state.observer?.disconnect();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
