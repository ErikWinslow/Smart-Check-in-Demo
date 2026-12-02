(() => {
  "use strict";

  const app = document.getElementById("app");
  const modal = document.getElementById("modal");
  const toastElement = document.getElementById("toast");

  function readSavedTheme() {
    try {
      return window.localStorage.getItem("smart-checkin-theme") === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  }

  const state = {
    user: null,
    theme: readSavedTheme(),
    page: "overview",
    loading: false,
    cache: {},
    currentSession: null,
    currentReport: null,
    currentGroupId: null,
    defaultGroupCode: null,
    currentQr: null,
    qrPollTimer: null,
    qrRosterTimer: null,
    qrEventsSource: null,
    qrCountdownTimer: null,
    scannerStream: null,
    scanFrameId: null,
    scanLastAt: 0,
    scannerRunning: false,
    scannerBusy: false,
    barcodeDetector: null,
    checkinResult: null,
    cameraMessage: "",
    toastTimer: null,
  };

  document.documentElement.dataset.theme = state.theme;
  document.documentElement.style.colorScheme = state.theme;

  function applyTheme(theme) {
    const nextTheme = theme === "light" ? "light" : "dark";
    state.theme = nextTheme;
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.style.colorScheme = nextTheme;
    try {
      window.localStorage.setItem("smart-checkin-theme", nextTheme);
    } catch {
      // PostgreSQL profile preference remains the source of truth.
    }
  }

  const iconPaths = {
    dashboard: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="11" width="7" height="10" rx="1.5"/><rect x="3" y="14" width="8" height="7" rx="1.5"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>',
    graduation: '<path d="m2 10 10-5 10 5-10 5zM6 12v5c4 3 8 3 12 0v-5M22 10v6"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22zM4 5.5V22M8 7h8M8 11h8"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M8 10h8M8 14h8M8 18h5"/>',
    chart: '<path d="M3 3v18h18M8 15l4-4 3 3 6-7"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.8 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.8-1l-1.7.7-1.4-2.4 1.4-1.1a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.8-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.8 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1 0 2Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v2M17 20h4M20 18v3"/>',
    scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a2 2 0 0 1 2 2v2M20 16v3a2 2 0 0 1-2 2h-2M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>',
    shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    arrow: '<path d="M5 12h14m-7-7 7 7-7 7"/>',
    logout: '<path d="M10 17l5-5-5-5m5 5H3M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    close: '<path d="m18 6-12 12M6 6l12 12"/>',
    alert: '<path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 4h.01"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8m-8 4h8"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  };

  function icon(name, size = 17) {
    return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || iconPaths.file}</svg>`;
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[char]);
  }

  function initials(name = "Academy User") {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  }

  async function api(url, options = {}) {
    const headers = new Headers(options.headers || {});
    if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const response = await fetch(url, {
      credentials: "same-origin",
      ...options,
      headers,
    });

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      if (response.status === 401 && state.user) {
        state.user = null;
        renderLogin("Your session has expired. Sign in again.");
      }
      throw new Error(data?.message || data || "The request could not be completed.");
    }

    return data;
  }

  function toast(message, isError = false) {
    toastElement.textContent = message;
    toastElement.classList.toggle("toast-error", isError);
    toastElement.classList.add("show");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => toastElement.classList.remove("show"), 2800);
  }

  const labels = {
    overview: ["Overview", "Your Academy workspace at a glance."],
    management: ["Academy management", "Manage students, lecturers, groups, courses and accounts from one place."],
    students: ["Students", "Manage student records, group assignments and account status."],
    lecturers: ["Lecturers", "Manage lecturer profiles and group assignments."],
    courses: ["Courses", "Maintain the Academy course catalog."],
    groups: ["Groups", "Manage cohorts, lecturers and enrolled students."],
    sessions: ["Sessions", "Create class sessions and review attendance progress."],
    attendance: ["Attendance", "Review session rosters and correct attendance records."],
    reports: ["Group reports", "Review attendance summaries and export group information."],
    analytics: ["Analytics", "Academy-wide attendance and activity trends."],
    users: ["User accounts", "Provision access and manage account status."],
    audit: ["Audit log", "Review recorded changes across the Academy."],
    profile: ["My profile", "Your Academy identity and account privileges."],
    session: ["Session attendance", "Review the roster and record justified corrections."],
    "qr-session": ["Active QR session", "Display the rotating check-in code and monitor attendance live."],
    checkin: ["Mobile QR Check-In", "Scan the current classroom QR code."],
    "group-detail": ["Group details", "Group activity and internal attendance roster."],
    report: ["Group report", "Attendance summary and student-level history."],
  };

  function roleName(role = state.user?.role) {
    return ({ super_admin: "Super Admin", staff: "Super Admin", admin: "Admin", operator: "Operator", student: "Check-In Only" })[role] || "Account";
  }
  function navigation() {
    if (state.user.role === "student") return [{ label: "MOBILE", items: [["checkin", "Scan QR", "scan"]] }];
    const sections = [
      { label: "COMMAND CENTER", items: [["overview", "Overview", "dashboard"], ["groups", "Groups", "users"], ["courses", "Courses", "book"]] },
      { label: "ATTENDANCE", items: [["sessions", "QR & Sessions", "qr"], ["attendance", "Attendance", "clipboard"], ["reports", "Group reports", "file"]] },
    ];
    if (["super_admin", "admin", "staff"].includes(state.user.role)) {
      sections.push(
        { label: "ADMINISTRATION", items: [["analytics", "Analytics", "chart"], ["users", "Access & RBAC", "shield"], ["audit", "Audit log", "clock"]] },
        { label: "ACCOUNT", items: [["profile", "Account settings", "user"]] },
      );
    }
    return sections;
  }

  function avatar(user, size = "normal") {
    const src = user?.avatarUrl
      ? `<img src="${escapeHtml(user.avatarUrl)}" alt="" />`
      : escapeHtml(initials(user?.fullName));
    return `<span class="avatar ${size === "large" ? "avatar-large" : ""}">${src}</span>`;
  }

  function renderLogin(message = "") {
    app.innerHTML = `
      <main class="login-screen">
        <section class="login-aside">
          <div class="brand login-brand">
            <div class="brand-mark">${icon("clipboard", 21)}</div>
            <div><div class="brand-name">SMART CHECK-IN</div><div class="brand-sub">PICSART ACADEMY</div></div>
          </div>
          <div class="login-story">
            <div class="eyebrow">ACADEMY OPERATIONS</div>
            <h1>Attendance,<br /><span>made clear.</span></h1>
            <p>A focused workspace for students, lecturers and the Academy team.</p>
            <div class="login-feature"><span class="feature-number">01</span><span><strong>One Academy workspace</strong><small>Classes, groups and people in one place.</small></span></div>
            <div class="login-feature"><span class="feature-number">02</span><span><strong>Reliable attendance records</strong><small>Session history and accountable corrections.</small></span></div>
            <div class="login-feature"><span class="feature-number">03</span><span><strong>Access by role</strong><small>Each account sees only its permitted workspace.</small></span></div>
          </div>
          <div class="login-foot">PICSART ACADEMY <span>·</span> SMART CHECK-IN</div>
        </section>
        <section class="login-panel">
          <form class="login-card" data-form="login">
            <div class="eyebrow">WELCOME BACK</div>
            <h2>Sign in</h2>
            <p class="muted">Use the Academy account provided to you.</p>
            <label class="field-label" for="login-email">Email address</label>
            <input class="field" id="login-email" name="email" type="email" autocomplete="username" placeholder="you@academy.edu" required />
            <label class="field-label" for="login-password">Password</label>
            <input class="field" id="login-password" name="password" type="password" autocomplete="current-password" placeholder="Enter your password" required />
            ${message ? `<p class="form-error" role="alert">${escapeHtml(message)}</p>` : ""}
            <button class="btn btn-primary login-submit" type="submit">Continue ${icon("arrow", 15)}</button>
            <p class="login-help">Account access is managed by Academy staff.</p>
          </form>
        </section>
      </main>`;
  }

  function renderShell(content) {
    const user = state.user;
    const sections = navigation();
    const pageLabel = labels[state.page]?.[0] || "Workspace";
    const checkinOnly = user.role === "student";
    app.innerHTML = `
      <div class="app-shell ${checkinOnly ? "checkin-only-shell" : ""}">
        <aside class="sidebar" id="sidebar">
          <div class="brand"><div class="brand-mark">${icon("clipboard", 21)}</div>
            <div><div class="brand-name">SMART CHECK-IN</div><div class="brand-sub">ADMIN COMMAND CENTER</div></div>
          </div>
          <div class="sidebar-role"><span class="role-indicator"></span>${checkinOnly ? "Mobile QR scanner" : roleName() + " workspace"}</div>
          ${sections.map((section) => `<div class="nav-group"><div class="nav-label">${section.label}</div>
            ${section.items.map(([key, title, iconName]) => `
              <button class="nav-item ${state.page === key || (key === "attendance" && state.page === "session") || (key === "reports" && state.page === "report") ? "active" : ""}" data-page="${key}">
                ${icon(iconName, 17)}<span>${title}</span>
              </button>`).join("")}
          </div>`).join("")}
          <div class="sidebar-bottom"><div class="sidebar-profile">${avatar(user)}
            <span class="sidebar-profile-copy"><strong>${escapeHtml(user.fullName)}</strong><small>${roleName()}</small></span>
          </div></div>
        </aside>
        <main class="main"><header class="topbar">
          <div class="topbar-left"><button class="icon-btn mobile-menu" data-action="toggle-menu" aria-label="Open navigation">${icon("menu")}</button>
            <div><div class="crumb">SMART CHECK-IN <span>/</span> ${escapeHtml(pageLabel.toUpperCase())}</div>
              <div class="topbar-caption">${checkinOnly ? "Secure QR check-in" : "Academy operations · PostgreSQL connected"}</div></div>
          </div>
          <div class="top-actions"><span class="topbar-account">${escapeHtml(user.fullName)} <small>${roleName()}</small></span>
            <button class="icon-btn" data-action="logout" aria-label="Sign out" title="Sign out">${icon("logout")}</button>
          </div>
        </header><section class="page-content">${content}</section></main>
      </div>`;
  }

  function heading(title, subtitle, action = "") {
    return `<div class="page-heading"><div><div class="eyebrow">${roleName().toUpperCase()} WORKSPACE</div><h1 class="h1">${title}</h1><p class="subtitle">${subtitle}</p></div>${action ? `<div class="heading-actions">${action}</div>` : ""}</div>`;
  }

  function statCard(label, value, iconName, note, tone = "") {
    return `<article class="stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon ${tone}">${icon(iconName, 18)}</span></div><div class="stat-value">${value}</div><div class="stat-note">${note}</div></article>`;
  }

  function statusBadge(status) {
    const styles = {
      Active: "success", Present: "success", Closed: "neutral", Finalized: "success", Scheduled: "warning",
      Live: "success", Late: "warning", Absent: "danger", Excused: "info",
      "In class": "success", "On break": "warning",
      Inactive: "danger", "Not checked-in": "neutral",
    };
    return `<span class="badge ${styles[status] || "purple"}">${escapeHtml(status || "—")}</span>`;
  }

  function emptyState(title, message, action = "") {
    return `<div class="empty-state"><div class="empty-icon">${icon("file", 23)}</div><strong>${title}</strong><p>${message}</p>${action}</div>`;
  }

  function table(headers, rows, emptyMessage = "No records found.") {
    return `<div class="table-wrap"><table><thead><tr>${headers.map((header) => `<th>${header}</th>`).join("")}</tr></thead><tbody>${rows.length ? rows.join("") : `<tr><td colspan="${headers.length}"><div class="empty">${emptyMessage}</div></td></tr>`}</tbody></table></div>`;
  }


  function managementToolbar(records = [], placeholder = "Search records...") {
    const activeCount = records.filter((record) => record.status === "Active").length;
    const inactiveCount = records.filter((record) => record.status === "Inactive").length;
    return `<div class="management-toolbar">
      <div class="search-wrap">${icon("search", 16)}<input class="field" id="table-search" type="search" placeholder="${escapeHtml(placeholder)}" autocomplete="off" /></div>
      <select class="select" id="table-status-filter" aria-label="Filter by status">
        <option value="all">All statuses</option><option value="Active">Active</option><option value="Inactive">Inactive</option>
      </select>
      <div class="management-count"><span><strong>${records.length}</strong> total</span><span class="success-text">${activeCount} active</span><span class="muted">${inactiveCount} inactive</span><span class="muted" data-visible-count>${records.length} shown</span></div>
    </div>`;
  }

  function filterManagementTable() {
    const toolbar = document.querySelector(".management-toolbar");
    const body = toolbar?.nextElementSibling?.querySelector("tbody");
    if (!toolbar || !body) return;
    const query = (toolbar.querySelector("#table-search")?.value || "").trim().toLowerCase();
    const status = toolbar.querySelector("#table-status-filter")?.value || "all";
    let visible = 0;
    [...body.rows].forEach((row) => {
      const matchesText = row.textContent.toLowerCase().includes(query);
      const matchesStatus = status === "all" || row.dataset.status === status;
      row.hidden = !(matchesText && matchesStatus);
      if (!row.hidden) visible += 1;
    });
    const counter = toolbar.querySelector("[data-visible-count]");
    if (counter) counter.textContent = `${visible} shown`;
  }

  function entityActions(type, item) {
    return `<div class="actions">
      <button class="icon-btn table-action" data-action="edit" data-kind="${type}" data-id="${item.id}" title="Edit">${icon("edit", 15)}</button>
      <button class="icon-btn table-action danger-action" data-action="delete" data-kind="${type}" data-id="${item.id}" title="Delete">${icon("trash", 15)}</button>
    </div>`;
  }

  function personCell(name, email, code = "") {
    return `<div class="person"><span class="person-avatar">${escapeHtml(initials(name))}</span><span><strong>${escapeHtml(name)}</strong><small>${escapeHtml(email || code || "")}</small></span></div>`;
  }

  function renderStudents() {
    const rows = (state.cache.students || []).map((student) => `<tr data-status="${escapeHtml(student.status)}">
      <td>${personCell(student.name, student.email, student.studentId)}</td>
      <td><span class="code-pill">${escapeHtml(student.studentId)}</span></td>
      <td>${escapeHtml(student.group || "Unassigned")}</td>
      <td>${escapeHtml(student.email)}</td>
      <td>${statusBadge(student.status)}</td>
      <td>${entityActions("students", student)}</td>
    </tr>`);
    return `${heading("Students", "Manage student records, group assignments and account status.", `<button class="btn btn-primary" data-action="create" data-kind="students">${icon("plus", 15)} Add student</button>`)}
      ${managementToolbar(state.cache.students || [], "Search students...")}
      ${table(["STUDENT", "STUDENT ID", "GROUP", "EMAIL", "STATUS", "ACTIONS"], rows, "No student records yet.")}`;
  }

  function renderLecturers() {
    const rows = (state.cache.lecturers || []).map((lecturer) => `<tr data-status="${escapeHtml(lecturer.status)}">
      <td>${personCell(lecturer.name, lecturer.email)}</td>
      <td>${escapeHtml(lecturer.groups || "Unassigned")}</td>
      <td>${escapeHtml(lecturer.classes ?? "—")}</td>
      <td>${statusBadge(lecturer.status)}</td>
      <td>${entityActions("lecturers", lecturer)}</td>
    </tr>`);
    return `${heading("Lecturers", "Manage lecturer profiles and teaching assignments.", `<button class="btn btn-primary" data-action="create" data-kind="lecturers">${icon("plus", 15)} Add lecturer</button>`)}
      ${managementToolbar(state.cache.lecturers || [], "Search lecturers...")}
      ${table(["LECTURER", "ASSIGNED GROUPS", "CLASSES", "STATUS", "ACTIONS"], rows, "No lecturer records yet.")}`;
  }

  function renderCourses() {
    const rows = (state.cache.courses || []).map((course) => `<tr data-status="${escapeHtml(course.status)}">
      <td><span class="code-pill">${escapeHtml(course.courseCode)}</span></td>
      <td><strong>${escapeHtml(course.name)}</strong><small class="cell-subtitle">${escapeHtml(course.description || "No course description")}</small></td>
      <td>${escapeHtml(course.groupCount ?? 0)}</td>
      <td>${statusBadge(course.status)}</td>
      <td>${entityActions("courses", course)}</td>
    </tr>`);
    return `${heading("Courses", "Maintain the Academy course catalog used by groups and sessions.", `<button class="btn btn-primary" data-action="create" data-kind="courses">${icon("plus", 15)} Add course</button>`)}
      ${managementToolbar(state.cache.courses || [], "Search courses...")}
      ${table(["COURSE CODE", "COURSE", "GROUPS", "STATUS", "ACTIONS"], rows, "No courses in the catalog yet.")}`;
  }

  function renderGroups() {
    const canManage = ["super_admin", "admin", "staff"].includes(state.user.role);
    const sessions = state.cache.sessions || [];
    const rows = (state.cache.groups || []).map((group) => {
      const related = sessions.filter((session) => Number(session.groupId) === Number(group.id)).sort((a,b) => new Date(b.startsAt) - new Date(a.startsAt));
      const live = related.find((session) => session.status === "Live");
      const latest = related[0];
      const activity = live ? "Live" : latest?.status === "Scheduled" ? "Scheduled" : group.status;
      const rate = latest && Number(latest.studentCount) > 0 ? Math.round(((Number(latest.present || 0)+Number(latest.late || 0))/Number(latest.studentCount))*100) : null;
      return `<tr data-status="${escapeHtml(group.status)}"><td><span class="code-pill">${escapeHtml(group.groupId)}</span></td>
        <td><strong>${escapeHtml(group.program)}</strong><small class="cell-subtitle">${escapeHtml(group.studentCount ?? 0)} roster members</small></td>
        <td>${statusBadge(activity)}</td><td>${rate === null ? "—" : `${rate}%`}</td>
        <td>${latest ? escapeHtml(formatDate(latest.startsAt)) : "No sessions yet"}</td>
        <td><div class="actions"><button class="btn btn-secondary btn-sm" data-action="open-group" data-id="${group.id}">View group</button>${canManage ? entityActions("groups", group) : ""}</div></td></tr>`;
    });
    const action = canManage ? `<button class="btn btn-primary" data-action="create" data-kind="groups">${icon("plus", 15)} Create group</button>` : "";
    return `${heading("Groups", "Monitor each cohort, its roster and latest attendance activity.", action)}
      ${managementToolbar(state.cache.groups || [], "Search groups...")}
      ${table(["GROUP", "COURSE / ROSTER", "CURRENT STATE", "LATEST ATTENDANCE", "LAST SESSION", "ACTIONS"], rows, "No groups yet. Create a group to start organizing check-in sessions.")}`;
  }
  function renderGroupDetail() {
    const group = (state.cache.groups || []).find((item) => Number(item.id) === Number(state.currentGroupId));
    if (!group) return emptyState("Group not found", "Return to Groups and select a cohort.");
    const canManage = ["super_admin", "admin", "staff"].includes(state.user.role);
    const members = (state.cache.students || []).filter((student) => student.group === group.groupId);
    const sessions = (state.cache.sessions || []).filter((session) => Number(session.groupId) === Number(group.id)).sort((a,b) => new Date(b.startsAt)-new Date(a.startsAt));
    const live = sessions.find((session) => session.status === "Live");
    const latest = sessions[0];
    const rate = latest && Number(latest.studentCount)>0 ? Math.round(((Number(latest.present||0)+Number(latest.late||0))/Number(latest.studentCount))*100) : null;
    const rosterRows = members.map((student) => `<tr data-status="${escapeHtml(student.status)}"><td><strong>${escapeHtml(student.name)}</strong><small class="cell-subtitle">${escapeHtml(student.studentId)}</small></td><td>${escapeHtml(student.email)}</td><td>${statusBadge(student.status)}</td>${canManage ? `<td>${entityActions("students",student)}</td>` : ""}</tr>`);
    const actions = `<button class="btn btn-secondary" data-page="groups">Back to groups</button>${live ? `<button class="btn btn-primary" data-action="open-qr" data-id="${live.id}">${icon("qr",15)} Open live QR</button>` : ""}${canManage ? `<button class="btn btn-primary" data-action="create" data-kind="students" data-group="${escapeHtml(group.groupId)}">${icon("plus",15)} Add roster member</button>` : ""}`;
    return `${heading(escapeHtml(group.groupId)+" · "+escapeHtml(group.program),"Group status, attendance sessions and internal QR roster.",actions)}
      <div class="grid stats-grid">${statCard("Roster members",members.length,"users","Internal check-in identities")}${statCard("Sessions",sessions.length,"calendar","Recorded for this group")}${statCard("Current state",live?"Live":group.status,"activity","Group operations",live?"success":"")}${statCard("Latest attendance",rate===null?"—":`${rate}%`,"chart",latest?latest.title:"No sessions yet")}</div>
      <section class="section card"><div class="card-title-row"><div><h2 class="h2">Group roster</h2><p class="muted tiny">Internal membership records used to identify QR check-ins. No separate student portal.</p></div><span class="badge purple">${members.length} MEMBERS</span></div>
        ${table(["MEMBER","EMAIL","STATUS",...(canManage?["ACTIONS"]:[])],rosterRows,"The group roster is empty. Add the first member to enable QR attendance.")}</section>
      <section class="section card"><div class="card-title-row"><div><h2 class="h2">Recent sessions</h2><p class="muted tiny">QR events and attendance history for this group.</p></div>${canManage?`<button class="btn btn-secondary btn-sm" data-action="create-session-for-group" data-id="${group.id}">Create session</button>`:""}</div>
        ${table(["SESSION","START","STATUS","CHECKED IN","ACTION"],sessions.map((session)=>`<tr><td><strong>${escapeHtml(session.title)}</strong></td><td>${escapeHtml(formatDate(session.startsAt))}</td><td>${statusBadge(session.status)}</td><td>${Number(session.present||0)+Number(session.late||0)} / ${Number(session.studentCount||0)}</td><td><button class="btn btn-secondary btn-sm" data-action="open-session" data-id="${session.id}">Open roster</button></td></tr>`),"No sessions for this group yet.")}</section>`;
  }

  

  function renderUsers() {
    const superAdmin = ["super_admin","staff"].includes(state.user.role);
    const rows = (state.cache.users || []).map((user) => {
      const opts = ["super_admin","admin","operator"].map((role)=>`<option value="${role}" ${user.role===role?"selected":""}>${roleName(role)}</option>`).join("");
      const roleCell = superAdmin && user.role!=="student" ? `<select class="select table-role-select" data-user-role-select data-id="${user.id}">${opts}</select>` : `<span class="badge purple">${roleName(user.role)}</span>`;
      const canChangeStatus = !["super_admin","admin"].includes(user.role) || superAdmin;
      return `<tr data-status="${escapeHtml(user.status)}"><td>${personCell(user.fullName,user.email,user.role==="student"?user.studentCode:"")}</td>
        <td>${roleCell}</td><td>${user.role==="student"?escapeHtml(user.groupCode||"—"):"Academy-wide"}</td><td>${statusBadge(user.status)}</td><td><div class="actions">
        ${canChangeStatus&&user.id!==state.user.id?`<button class="btn btn-ghost btn-sm" data-action="toggle-user" data-id="${user.id}" data-status="${user.status==="Active"?"Inactive":"Active"}">${user.status==="Active"?"Disable":"Enable"}</button>`:""}
        ${superAdmin&&user.id!==state.user.id?`<button class="icon-btn table-action danger-action" data-action="delete-user" data-id="${user.id}" title="Delete account">${icon("trash",14)}</button>`:""}</div></td></tr>`;
    });
    const canManage = ["super_admin","admin","staff"].includes(state.user.role);
    const roles = [
      ["Super Admin","Full system access, account administration and role assignment.","SUPER ADMIN"],
      ["Admin","Manage groups, roster, courses, QR sessions, attendance, reports and audit.","ADMIN"],
      ["Operator","Monitor groups, run QR sessions and handle attendance operations.","OPERATIONS"],
      ["Student Check-In","Scanner-only account. No dashboard, roster or attendance-history access.","SCANNER ONLY"],
    ].map(([name,description,tag])=>`<article class="rbac-role-card"><span class="badge purple">${tag}</span><h3>${name}</h3><p class="muted small">${description}</p></article>`).join("");
    return `${heading("Access & RBAC","Manage access levels. Permissions are validated by the server on every API request.",canManage?`<button class="btn btn-primary" data-action="create-account">${icon("plus",15)} Add account</button>`:"")}
      <div class="rbac-role-grid">${roles}</div>
      <section class="section card"><div class="card-title-row"><div><h2 class="h2">Accounts</h2><p class="muted tiny">Student accounts are linked to an internal group roster entry.</p></div><span class="badge purple">${(state.cache.users||[]).length} ACCOUNTS</span></div>
        ${managementToolbar(state.cache.users||[],"Search accounts...")}
        ${table(["ACCOUNT","ROLE","SCOPE","STATUS","ACTIONS"],rows,"No accounts have been created yet.")}</section>
      <p class="muted tiny rbac-footnote">Only Super Admin can change Admin-level roles. Admin can provision Operator and Student Check-In accounts. The final active Super Admin cannot be disabled, demoted or deleted.</p>`;
  }

  

  function renderSessions() {
    const sessions = state.cache.sessions || [];
    const rows = sessions.map((session) => {
      let sessionAction = "";
      if (state.user.role !== "student" && session.status === "Scheduled") {
        sessionAction = `<button class="btn btn-primary btn-sm" data-action="start-session" data-id="${session.id}">Start session</button>`;
      } else if (state.user.role !== "student" && session.status === "Live") {
        sessionAction = `<button class="btn btn-primary btn-sm" data-action="open-qr" data-id="${session.id}">${icon("qr", 14)} Show QR</button>`;
      }
      const rosterAction = state.user.role === "student" ? "" : `<button class="btn btn-secondary btn-sm" data-action="open-session" data-id="${session.id}">View roster</button>`;
      const closeAction = state.user.role !== "student" && session.status === "Live"
        ? `<button class="btn btn-ghost btn-sm" data-action="close-session" data-id="${session.id}">Close</button>`
        : session.status === "Closed" && !session.finalizedAt && state.user.role !== "student"
          ? `<button class="btn btn-ghost btn-sm" data-action="finalize-session" data-id="${session.id}">Finalize</button>`
          : session.finalizedAt ? statusBadge("Finalized") : "";
      return `<tr>
        <td><strong>${escapeHtml(session.title)}</strong><small class="cell-subtitle">${escapeHtml(session.program || "")}</small></td>
        <td><span class="code-pill">${escapeHtml(session.groupCode)}</span></td>
        <td>${escapeHtml(formatDate(session.startsAt))}</td>
        <td>${statusBadge(session.status)}</td>
        <td>${escapeHtml(Number(session.present || 0) + Number(session.late || 0))} / ${escapeHtml(session.studentCount)}</td>
        <td><div class="actions">${sessionAction}${rosterAction}${closeAction}</div></td>
      </tr>`;
    });
    const action = state.user.role === "student" ? "" : `<button class="btn btn-primary" data-action="create-session">${icon("plus", 15)} Create session</button>`;
    return `${heading(state.user.role === "lecturer" ? "QR Check-in" : "Sessions", "Create a class session for an assigned group, start it, then display the rotating QR code.", action)}\n      ${table(["SESSION", "GROUP", "STARTS", "STATUS", "CHECKED IN", "ACTIONS"], rows, "No sessions scheduled yet. Select Create session, choose your assigned group, and save the class to make its QR code available.")}`;
  }


  function renderAttendance() {
    const sessions = state.cache.sessions || [];
    const rows = sessions.map((session) => `<tr>
      <td><strong>${escapeHtml(session.title)}</strong></td>
      <td><span class="code-pill">${escapeHtml(session.groupCode)}</span></td>
      <td>${escapeHtml(formatDate(session.startsAt))}</td>
      <td>${statusBadge(session.status)}</td>
      <td>${statusBadge("Present")} ${escapeHtml(session.present)} <span class="muted">·</span> ${statusBadge("Late")} ${escapeHtml(session.late)} <span class="muted">·</span> ${statusBadge("Absent")} ${escapeHtml(session.absent)}</td>
      <td><button class="btn btn-secondary btn-sm" data-action="open-session" data-id="${session.id}">Manage roster</button></td>
    </tr>`);
    return `${heading(state.user.role === "student" ? "My attendance" : "Attendance", state.user.role === "student" ? "Your attendance history from recorded class sessions." : "Review session rosters and make accountable attendance corrections.")}
      ${state.user.role === "student" ? renderStudentAttendance() : table(["SESSION", "GROUP", "DATE", "STATUS", "SUMMARY", "ACTIONS"], rows, "No attendance sessions found.")}`;
  }

  function renderStudentAttendance() {
    const records = state.cache.myAttendance || [];
    const rows = records.map((record) => `<tr>
      <td><strong>${escapeHtml(record.title)}</strong><small class="cell-subtitle">${escapeHtml(record.groupCode)}</small></td>
      <td>${escapeHtml(formatDate(record.startsAt))}</td>
      <td>${statusBadge(record.status)}</td>
      <td>${statusBadge(record.presenceState || (record.checkedInAt ? "In class" : "Not checked-in"))}</td>
      <td>${escapeHtml(formatDuration(record.presentSeconds))}</td>
      <td>${escapeHtml(formatDuration(record.totalBreakSeconds))}<small class="cell-subtitle">${Number(record.breakCount) || 0} break(s)</small></td>
      <td>${record.attendancePercent == null ? "—" : `${Number(record.attendancePercent).toFixed(1)}%`}</td>
    </tr>`);
    return table(["CLASS SESSION", "DATE", "ATTENDANCE", "PRESENCE", "TIME IN CLASS", "BREAK TIME", "SESSION SCORE"], rows, "Your attendance history will appear here after your first session.");
  }

  function renderSession() {
    const session = state.currentSession?.session;
    const records = state.currentSession?.records || [];
    if (!session) return emptyState("No session selected", "Choose a session from the attendance list.");
    const rows = records.map((record) => `<tr>
      <td>${personCell(record.studentName, record.email, record.studentCode)}</td>
      <td>${statusBadge(record.status)}<small class="cell-subtitle">${escapeHtml(record.checkedInAt ? formatDate(record.checkedInAt) : "Not checked in")}</small></td>
      <td>${statusBadge(record.presenceState || (record.checkedInAt ? "In class" : "Not checked-in"))}</td>
      <td>${escapeHtml(formatDuration(record.presentSeconds))}</td>
      <td>${escapeHtml(formatDuration(record.totalBreakSeconds))}<small class="cell-subtitle">${Number(record.breakCount) || 0} break(s)</small></td>
      <td>${record.attendancePercent == null ? "—" : `${Number(record.attendancePercent).toFixed(1)}%`}</td>
      <td><button class="btn btn-ghost btn-sm" data-action="correct-attendance" data-id="${record.id}">Correct</button></td>
    </tr>`);
    const actions = state.user.role === "student" ? "" : `<button class="btn btn-ghost" data-page="attendance">Back to attendance</button>${session.status === "Live" ? `<button class="btn btn-primary" data-action="open-qr" data-id="${session.id}">${icon("qr", 15)} Show live QR</button>` : ""}${session.status === "Closed" && !session.finalizedAt ? `<button class="btn btn-primary" data-action="finalize-session" data-id="${session.id}">Finalize attendance</button>` : ""}`;
    return `${heading(escapeHtml(session.groupCode) + " · " + escapeHtml(session.title), "Attendance roster. Every manual change requires a reason.", actions)}
      <div class="grid stats-grid session-summary">
        ${statCard("Students", records.length, "users", "Active group roster")}
        ${statCard("Present", records.filter((x) => x.status === "Present").length, "check", "Checked in")}
        ${statCard("Late", records.filter((x) => x.status === "Late").length, "clock", "Late arrivals", "warning")}
        ${statCard("Not checked in", records.filter((x) => x.status === "Not checked-in").length, "alert", "Awaiting check-in")}
      </div>
      <div class="section-head"><div><h2 class="h2">Student roster</h2><p class="muted small">Last refreshed from PostgreSQL.</p></div>${statusBadge(session.status)}</div>
      ${table(["STUDENT", "ATTENDANCE", "PRESENCE", "TIME IN CLASS", "BREAK TIME", "SESSION SCORE", "ACTIONS"], rows, "This group has no active students.")}`;
  }



  function renderQrSession() {
    const session = state.currentSession?.session || state.currentQr?.session;
    const records = state.currentSession?.records || [];
    if (!session) return emptyState("No active session", "Start a scheduled session to generate its rotating QR code.");
    const checked = records.filter((item) => ["Present", "Late"].includes(item.status)).length;
    const waiting = records.filter((item) => item.status === "Not checked-in").length;
    const rows = records.map((record) => `<div class="qr-attendee-row">
      <div class="qr-attendee-person"><span class="avatar">${escapeHtml(initials(record.studentName))}</span><div><strong>${escapeHtml(record.studentName)}</strong><small>${escapeHtml(record.studentCode || "")}</small></div></div>
      <div class="qr-attendee-status">${statusBadge(record.presenceState || (record.checkedInAt ? "In class" : "Not checked-in"))}<small>${escapeHtml(formatDuration(record.presentSeconds))} in class · ${escapeHtml(formatDuration(record.totalBreakSeconds))} break</small></div>
    </div>`).join("");
    const actions = `<button class="btn btn-secondary" data-page="sessions">Back to sessions</button><button class="btn btn-ghost" data-action="toggle-fullscreen">Fullscreen</button><button class="btn btn-danger" data-action="close-session" data-id="${session.id}">Close session</button>`;
    return `${heading(escapeHtml(session.groupCode) + " · " + escapeHtml(session.title), "Live check-in. QR rotates automatically and the roster updates as attendance changes.", actions)}
      <div class="qr-session-grid">
        <section class="card qr-stage-card">
          <div class="qr-stage-top"><div><span class="live-pill"><i></i> SESSION LIVE</span><p class="muted tiny">STUDENT CHECK-IN CODE</p></div><span class="qr-rotation-label" id="qr-countdown">Preparing code…</span></div>
          <div class="qr-code-surface"><div id="session-qr-code" aria-label="Rotating attendance QR code"></div></div>
          <div class="qr-stage-copy"><h2 class="h2">Scan for attendance and break events</h2><p class="muted small">Students scan once to check in, again when leaving for a break, and again when returning to resume counted class time.</p></div>
          <div class="qr-security-line">${icon("shield", 16)} Signed token · Check-in and break events · Expires automatically</div>
        </section>
        <section class="qr-roster-column">
          <div class="grid qr-metrics">
            ${statCard("Checked in", checked, "check", "Present + late", "success")}
            ${statCard("On break", records.filter((item) => item.presenceState === "On break").length, "clock", "Currently outside", "warning")}
            ${statCard("Awaiting", waiting, "clock", "Not checked in", "warning")}
          </div>
          <section class="card qr-roster-card"><div class="card-title-row"><div><h2 class="h2">Live attendance</h2><p class="muted tiny">Roster refreshes automatically</p></div><span class="badge success">LIVE</span></div>
            <div class="qr-attendee-list">${rows || emptyState("No students in this group", "Add active students to the group to take attendance.")}</div>
          </section>
        </section>
      </div>`;
  }

  function renderCheckin() {
    const result=state.checkinResult, attendance=result?.attendance;
    const actionTitle=result?.action==="break_start"?"Break started":result?.action==="break_end"?"Welcome back":"Check-in recorded";
    return `${heading("Mobile QR Check-In","Scan the live classroom code to register attendance or a break event.")}
      ${result?`<section class="card checkin-success-card"><div class="checkin-success-icon">${icon("check",26)}</div><div class="checkin-result-copy"><div class="eyebrow">QR EVENT CONFIRMED</div><h2 class="h2">${escapeHtml(actionTitle)}</h2><p class="muted small">${escapeHtml(attendance?.sessionTitle||"Attendance event")}${attendance?.groupCode?" · "+escapeHtml(attendance.groupCode):""}</p><p class="muted tiny">${escapeHtml(result.message)}</p>${statusBadge(attendance?.presenceState||"Present")}</div></section>`:""}
      <div class="checkin-page-grid checkin-scanner-only"><section class="card checkin-camera-card">
        <div class="card-title-row"><div><div class="eyebrow">CAMERA SCANNER</div><h2 class="h2">${result?"Scan for the next event":"Point your camera at the classroom QR"}</h2></div><span class="badge purple">SECURE CHECK-IN</span></div>
        <div class="scan-camera-frame"><video id="checkin-video" autoplay playsinline muted hidden></video><div class="scan-camera-placeholder" id="scan-camera-placeholder">${icon("scan",34)}<strong>Camera ready</strong><span>Allow camera access and hold the QR code inside the frame.</span></div><div class="scan-camera-corners" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div>
        <canvas id="checkin-canvas" hidden></canvas><p class="scan-camera-status" id="camera-status" role="status">${escapeHtml(state.cameraMessage||"Camera is off. Tap Enable camera to begin.")}</p>
        <div class="checkin-camera-actions"><button class="btn btn-primary" data-action="start-camera">${icon("scan",15)} ${result?"Scan again":"Enable camera"}</button><button class="btn btn-secondary" data-action="stop-camera" disabled>Stop camera</button></div>
        <p class="muted tiny checkin-camera-help">This account is used only to identify your attendance record. No student dashboard or history is available here.</p>
      </section></div>`;
  }

  

  function drawQrCode() {
    const target = document.getElementById("session-qr-code");
    if (!target || !state.currentQr?.token) return;
    target.replaceChildren();
    if (typeof window.QRCode !== "function") {
      target.innerHTML = '<p class="qr-library-error">QR renderer did not load. Check your internet connection and reload.</p>';
      return;
    }
    new window.QRCode(target, {
      text: state.currentQr.token, width: 260, height: 260,
      colorDark: "#09090d", colorLight: "#ffffff",
      correctLevel: window.QRCode.CorrectLevel.H,
    });
  }

  function updateQrCountdown() {
    const label = document.getElementById("qr-countdown");
    if (!label || !state.currentQr?.expiresAt) return;
    const remaining = Math.max(0, Math.ceil((new Date(state.currentQr.expiresAt).getTime() - Date.now()) / 1000));
    label.textContent = remaining > 0 ? `New code in ${remaining}s` : "Refreshing code…";
  }

  function stopQrMonitoring() {
    clearInterval(state.qrPollTimer);
    clearInterval(state.qrRosterTimer);
    clearInterval(state.qrCountdownTimer);
    if (state.qrEventsSource) {
      state.qrEventsSource.close();
      state.qrEventsSource = null;
    }
    state.qrPollTimer = state.qrRosterTimer = state.qrCountdownTimer = null;
  }

  async function refreshQrToken() {
    const session = state.currentSession?.session;
    if (!session || state.page !== "qr-session") return;
    try {
      const next = await api(`/api/attendance/sessions/${session.id}/qr`);
      if (next.token !== state.currentQr?.token) {
        state.currentQr = next;
        drawQrCode();
      }
      updateQrCountdown();
    } catch (error) {
      stopQrMonitoring();
      toast(error.message, true);
      await navigate("sessions");
    }
  }

  async function refreshQrRoster() {
    const session = state.currentSession?.session;
    if (!session || state.page !== "qr-session") return;
    try {
      state.currentSession = await api(`/api/attendance/sessions/${session.id}/records`);
      if (state.page === "qr-session") {
        renderShell(renderQrSession());
        drawQrCode();
        updateQrCountdown();
      }
    } catch (error) {
      toast(error.message, true);
    }
  }

  function startQrRosterFallback() {
    if (!state.qrRosterTimer) {
      state.qrRosterTimer = setInterval(refreshQrRoster, 6000);
    }
  }

  function connectQrEvents(sessionId) {
    startQrRosterFallback();
    if (typeof EventSource === "undefined") return;

    const eventSource = new EventSource(`/api/attendance/sessions/${sessionId}/events`);
    state.qrEventsSource = eventSource;

    eventSource.onopen = () => {
      if (state.qrEventsSource !== eventSource) return;
      clearInterval(state.qrRosterTimer);
      state.qrRosterTimer = null;
    };

    eventSource.onerror = () => {
      if (state.qrEventsSource === eventSource && state.page === "qr-session") {
        startQrRosterFallback();
      }
    };

    eventSource.addEventListener("attendance", async (event) => {
      if (state.qrEventsSource !== eventSource || state.page !== "qr-session") return;
      let payload;
      try {
        payload = JSON.parse(event.data);
      } catch {
        return;
      }

      if (payload.type === "session_closed" || payload.type === "session_finalized") {
        stopQrMonitoring();
        toast(payload.type === "session_closed"
          ? "This session was closed."
          : "Attendance for this session was finalized.");
        await navigate("sessions");
        return;
      }

      await refreshQrRoster();
    });
  }

  async function openQrSession(id) {
    stopQrMonitoring();
    stopCamera();
    try {
      const [qr, roster] = await Promise.all([
        api(`/api/attendance/sessions/${id}/qr`),
        api(`/api/attendance/sessions/${id}/records`),
      ]);
      state.currentQr = qr;
      state.currentSession = roster;
      state.page = "qr-session";
      renderShell(renderQrSession());
      drawQrCode();
      updateQrCountdown();
      state.qrPollTimer = setInterval(refreshQrToken, 2000);
      connectQrEvents(id);
      state.qrCountdownTimer = setInterval(updateQrCountdown, 1000);
    } catch (error) {
      toast(error.message, true);
    }
  }

  async function startSession(id) {
    try {
      await api(`/api/attendance/sessions/${id}/start`, { method: "POST" });
      toast("Session is live. Rotating QR check-in is enabled.");
      await openQrSession(id);
    } catch (error) {
      toast(error.message, true);
    }
  }

  function stopCamera() {
    state.scannerRunning = false;
    if (state.scanFrameId) cancelAnimationFrame(state.scanFrameId);
    state.scanFrameId = null;
    if (state.scannerStream) state.scannerStream.getTracks().forEach((track) => track.stop());
    state.scannerStream = null;
    const video = document.getElementById("checkin-video");
    if (video) { video.pause(); video.srcObject = null; video.hidden = true; }
    document.getElementById("scan-camera-placeholder")?.classList.remove("is-hidden");
    const stopButton = document.querySelector('[data-action="stop-camera"]');
    if (stopButton) stopButton.disabled = true;
  }

  async function submitQrCheckin(token) {
    if (state.scannerBusy) return;
    state.scannerBusy = true;
    stopCamera();
    try {
      const result = await api("/api/attendance/check-in", { method: "POST", body: JSON.stringify({ token }) });
      state.checkinResult = result;
      state.cameraMessage = "";
      renderShell(renderCheckin());
      toast(result.message || "Your attendance event has been recorded.");
    } catch (error) {
      state.cameraMessage = error.message;
      renderShell(renderCheckin());
      toast(error.message, true);
    } finally {
      state.scannerBusy = false;
    }
  }

  async function scanCameraFrame() {
    if (!state.scannerRunning) return;
    const video = document.getElementById("checkin-video");
    const canvas = document.getElementById("checkin-canvas");
    if (!video || !canvas || video.readyState < 2) {
      state.scanFrameId = requestAnimationFrame(scanCameraFrame);
      return;
    }
    const now = performance.now();
    if (now - state.scanLastAt < 120) {
      state.scanFrameId = requestAnimationFrame(scanCameraFrame);
      return;
    }
    state.scanLastAt = now;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    let decoded = null;
    if (typeof window.jsQR === "function") {
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      decoded = window.jsQR(pixels.data, pixels.width, pixels.height, { inversionAttempts: "dontInvert" });
    } else if ("BarcodeDetector" in window) {
      try {
        if (!state.barcodeDetector) state.barcodeDetector = new window.BarcodeDetector({ formats: ["qr_code"] });
        const codes = await state.barcodeDetector.detect(video);
        decoded = codes[0] || null;
      } catch { decoded = null; }
    } else {
      state.cameraMessage = "QR scanner is unavailable. Reload after checking your internet connection.";
      stopCamera();
      renderShell(renderCheckin());
      return;
    }
    if (decoded?.data) { await submitQrCheckin(decoded.data); return; }
    state.scanFrameId = requestAnimationFrame(scanCameraFrame);
  }

  async function startCamera() {
    state.cameraMessage = "";
    if (!window.isSecureContext) {
      state.cameraMessage = "Camera access needs HTTPS on mobile. Open the HTTPS app address, or use localhost for desktop testing.";
      renderShell(renderCheckin());
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      state.cameraMessage = "This browser does not support camera access.";
      renderShell(renderCheckin());
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      state.scannerStream = stream;
      state.scannerRunning = true;
      const video = document.getElementById("checkin-video");
      if (!video) { stopCamera(); return; }
      video.srcObject = stream;
      video.hidden = false;
      document.getElementById("scan-camera-placeholder")?.classList.add("is-hidden");
      const status = document.getElementById("camera-status");
      if (status) status.textContent = "Camera is active. Hold the QR code in the frame.";
      const stopButton = document.querySelector('[data-action="stop-camera"]');
      if (stopButton) stopButton.disabled = false;
      await video.play();
      state.scanFrameId = requestAnimationFrame(scanCameraFrame);
    } catch (error) {
      stopCamera();
      state.cameraMessage = error.name === "NotAllowedError"
        ? "Camera permission was denied. Allow camera access in browser settings and try again."
        : error.name === "NotFoundError"
          ? "No camera was found on this device."
          : "Could not start the camera. Check camera permission and try again.";
      renderShell(renderCheckin());
    }
  }


  function renderReports() {
    const groups = state.cache.groups || [];
    const rows = groups.map((group) => `<tr>
      <td><span class="code-pill">${escapeHtml(group.groupId)}</span></td>
      <td><strong>${escapeHtml(group.program)}</strong></td>
      <td>${escapeHtml(group.studentCount)}</td>
      <td>${escapeHtml(group.lecturer || "Unassigned")}</td>
      <td><button class="btn btn-secondary btn-sm" data-action="open-report" data-id="${group.id}">View report ${icon("arrow", 13)}</button></td>
    </tr>`);
    return `${heading("Group reports", "Generate a group-level attendance summary and export student information.")}
      ${table(["GROUP", "COURSE", "STUDENTS", "LECTURER", "REPORT"], rows, "No groups are available for reporting.")}`;
  }

  function renderReport() {
    const report = state.currentReport;
    if (!report) return emptyState("No report selected", "Choose a group from Group reports.");
    const group = report.group;
    const total = report.totals;
    const students = report.students.map((student) => `<tr>
      <td>${personCell(student.studentName, student.email, student.studentCode)}</td>
      <td>${escapeHtml(student.sessionsRecorded)}</td>
      <td>${escapeHtml(student.present)}</td>
      <td>${escapeHtml(student.late)}</td>
      <td>${escapeHtml(student.absent)}</td>
      <td>${escapeHtml(student.excused)}</td>
    </tr>`);
    return `${heading(escapeHtml(group.groupCode) + " report", escapeHtml(group.program) + " · " + escapeHtml(group.lecturerName || "Unassigned lecturer"), `<button class="btn btn-ghost" data-page="reports">Back</button><a class="btn btn-primary" href="/api/reports/groups/${group.id}.csv">${icon("download", 15)} Export CSV</a><button class="btn btn-secondary" data-action="print-report">Print report</button>`)}
      <div class="grid stats-grid">
        ${statCard("Present", total.present, "check", "Recorded sessions", "success")}
        ${statCard("Late", total.late, "clock", "Late arrivals", "warning")}
        ${statCard("Absent", total.absent, "alert", "Recorded absences", "danger")}
        ${statCard("Excused", total.excused, "shield", "Approved exemptions")}
      </div>
      <div class="section-head"><div><h2 class="h2">Student attendance</h2><p class="muted small">Generated ${escapeHtml(formatDate(report.generatedAt))}</p></div></div>
      ${table(["STUDENT", "SESSIONS", "PRESENT", "LATE", "ABSENT", "EXCUSED"], students, "No student attendance records in this group yet.")}`;
  }

  function renderAnalytics() {
    const data = state.cache.analytics || { summary: {}, weeklyAttendance: [] };
    const summary = data.summary || {};
    const weeks = data.weeklyAttendance || [];
    const followUps = data.followUps || [];
    const followUpRows = followUps.map((item) => `<tr>
      <td><strong>${escapeHtml(item.studentName)}</strong><small class="cell-subtitle">${escapeHtml(item.studentCode)} · ${escapeHtml(item.email)}</small></td>
      <td><span class="code-pill">${escapeHtml(item.groupCode)}</span></td>
      <td>${escapeHtml(item.consecutiveAbsences)} consecutive absences</td>
      <td>${escapeHtml(item.summary)}</td>
      <td><button class="btn btn-secondary btn-sm" data-action="resolve-followup" data-id="${item.id}">Resolve</button></td>
    </tr>`).join("");
    const max = Math.max(1, ...weeks.map((week) => Number(week.present) + Number(week.late) + Number(week.absent) + Number(week.excused)));
    const bars = weeks.map((week) => {
      const total = Number(week.present) + Number(week.late) + Number(week.absent) + Number(week.excused);
      const height = Math.max(5, Math.round((total / max) * 100));
      const attended = Number(week.present) + Number(week.late);
      const attendedHeight = total ? Math.round((attended / total) * height) : 0;
      return `<div class="analytics-week"><div class="analytics-bar-track" title="${total} attendance records"><span class="analytics-bar-present" style="height:${attendedHeight}%"></span><span class="analytics-bar-other" style="height:${Math.max(0,height-attendedHeight)}%"></span></div><small>${escapeHtml(week.week.slice(5))}</small></div>`;
    }).join("");
    return `${heading("Academy analytics", "Attendance activity and Academy participation based on persisted records.")}
      <div class="grid stats-grid">
        ${statCard("Active students", summary.students ?? 0, "users", "Current student records")}
        ${statCard("Active lecturers", summary.lecturers ?? 0, "graduation", "Current teaching staff")}
        ${statCard("Active groups", summary.groups ?? 0, "book", "Current cohorts")}
        ${statCard("Attendance rate", `${summary.attendanceRate ?? 0}%`, "chart", "Present and late / all records", "success")}
      </div>
      <div class="section two-col analytics-layout">
        <section class="card"><div class="card-title-row"><div><h2 class="h2">Weekly attendance</h2><p class="muted tiny">Previous eight weeks · Present and Late compared with remaining statuses</p></div><span class="badge purple">PostgreSQL</span></div>
          <div class="analytics-chart">${bars || '<div class="empty">Attendance data will appear after the first sessions.</div>'}</div>
          <div class="analytics-legend"><span><i class="legend-present"></i>Present / Late</span><span><i class="legend-other"></i>Absent / Excused</span></div>
        </section>
        <section class="card"><div class="card-title-row"><h2 class="h2">Attendance breakdown</h2></div>
          <div class="analytics-total"><strong>${(summary.present ?? 0) + (summary.late ?? 0) + (summary.absent ?? 0) + (summary.excused ?? 0) + (summary.pending ?? 0)}</strong><span>attendance records</span></div>
          <div class="analytics-stat"><span>Present</span><strong>${summary.present ?? 0}</strong></div>
          <div class="analytics-stat"><span>Late</span><strong>${summary.late ?? 0}</strong></div>
          <div class="analytics-stat"><span>Absent</span><strong>${summary.absent ?? 0}</strong></div>
          <div class="analytics-stat"><span>Excused</span><strong>${summary.excused ?? 0}</strong></div>
          <div class="analytics-stat"><span>Not checked-in</span><strong>${summary.pending ?? 0}</strong></div>
        </section>
      </div>
      <section class="section card followup-section">
        <div class="card-title-row"><div><h2 class="h2">Retention follow-ups</h2><p class="muted tiny">Students with three consecutive finalized absences · ${followUps.length} open</p></div><span class="badge warning">ATTENTION</span></div>
        ${table(["STUDENT", "GROUP", "TRIGGER", "FOLLOW-UP NOTE", "ACTION"], followUpRows, "No open retention follow-ups. Students are added here after three consecutive finalized absences.")}
      </section>
      <p class="muted tiny analytics-footnote">Generated ${escapeHtml(formatDate(data.generatedAt))}. Analytics are calculated from stored session attendance, not sample browser data.</p>`;
  }
  function renderAudit() {
    const events = state.cache.audit || [];
    const rows = events.map((event) => `<tr>
      <td>${escapeHtml(formatDate(event.createdAt))}</td>
      <td>${personCell(event.actorName || "Former account", event.actorEmail || event.actorRole || "System")}</td>
      <td><span class="code-pill">${escapeHtml(event.entityType)}</span></td>
      <td>${escapeHtml(event.action)}</td>
      <td>${escapeHtml(event.reason || "—")}</td>
    </tr>`);
    return `${heading("Audit log", "Append-only history of attendance corrections and Academy administration.")}
      ${table(["WHEN", "ACTOR", "RECORD", "ACTION", "REASON"], rows, "No audit events have been recorded yet.")}`;
  }

  function renderProfile() {
    const user = state.cache.profile?.profile || state.user;
    const privilegeNames = {
      staff: ["Manage Academy users", "Create and update students, lecturers, courses and groups", "Manage academy-wide attendance", "Export group reports", "Review audit history"],
      lecturer: ["View assigned groups and students", "Create sessions for assigned groups", "Manage attendance for assigned groups", "Correct attendance with a reason"],
      student: ["View personal timetable", "View personal attendance history", "Use eligible check-in sessions", "Update permitted profile details"],
    };
    const affiliation = user.role === "student"
      ? `<div class="profile-field"><span>Student ID</span><strong>${escapeHtml(user.studentCode || "Not linked")}</strong></div><div class="profile-field"><span>Group</span><strong>${escapeHtml(user.groupCode || "Unassigned")}</strong></div>`
      : user.role === "lecturer"
        ? `<div class="profile-field"><span>Assigned groups</span><strong>${escapeHtml(user.assignedGroups || "Unassigned")}</strong></div>`
        : `<div class="profile-field"><span>Workspace</span><strong>Academy-wide administration</strong></div>`;

    return `${heading("My profile", "Your Academy identity, affiliation and access privileges.", `<button class="btn btn-primary" data-action="edit-profile">${icon("edit", 15)} Edit profile</button>`)}
      <section class="profile-hero">
        <div class="profile-avatar">${user.avatarUrl ? `<img src="${escapeHtml(user.avatarUrl)}" alt="Profile photo" />` : escapeHtml(initials(user.fullName))}</div>
        <div><div class="eyebrow">${roleName(user.role).toUpperCase()} ACCOUNT</div><h2 class="profile-name">${escapeHtml(user.fullName)}</h2><p class="muted">${escapeHtml(user.email)}</p><div class="row">${statusBadge(user.status || "Active")}<span class="badge purple">${roleName(user.role)}</span></div></div>
        <label class="btn btn-secondary avatar-upload">${icon("edit", 14)} Change photo<input type="file" id="avatar-input" accept="image/png,image/jpeg,image/webp" hidden /></label>
      </section>
      <div class="profile-grid section">
        <section class="card"><div class="card-title-row"><h2 class="h2">Personal information</h2></div>
          <div class="profile-field"><span>Full name</span><strong>${escapeHtml(user.fullName)}</strong></div>
          <div class="profile-field"><span>Email</span><strong>${escapeHtml(user.email)}</strong></div>
          ${affiliation}
          <div class="profile-field"><span>About me</span><p>${escapeHtml(user.bio || "No bio added yet.")}</p></div>
        </section>
        <section class="card"><div class="card-title-row"><h2 class="h2">Your privileges</h2>${icon("shield", 18)}</div>
          <div class="permission-list">${privilegeNames[user.role].map((item) => `<div class="permission-item">${icon("check", 15)}<span>${item}</span></div>`).join("")}</div>
          <p class="muted tiny profile-note">Permissions are enforced by the server. Profile editing does not change your role or access level.</p>
        </section>
      </div>
      <section class="card appearance-card section" aria-labelledby="appearance-heading">
        <div class="card-title-row">
          <div><div class="eyebrow">PREFERENCES</div><h2 class="h2" id="appearance-heading">Appearance</h2></div>
          <span class="badge purple">Saved to your account</span>
        </div>
        <p class="muted small appearance-description">Choose the workspace appearance that feels most comfortable. Your preference is saved to your account and follows you across devices.</p>
        <div class="theme-options" role="group" aria-label="Choose appearance theme">
          <button type="button" class="theme-option ${state.theme === "dark" ? "selected" : ""}" data-action="set-theme" data-theme="dark" aria-pressed="${state.theme === "dark"}">
            <span class="theme-preview theme-preview-dark" aria-hidden="true"><i></i><b></b><em></em></span>
            <span class="theme-option-copy"><strong>Dark</strong><small>Dark surfaces and violet accents</small></span>
            <span class="theme-option-check">${icon("check", 14)}</span>
          </button>
          <button type="button" class="theme-option ${state.theme === "light" ? "selected" : ""}" data-action="set-theme" data-theme="light" aria-pressed="${state.theme === "light"}">
            <span class="theme-preview theme-preview-light" aria-hidden="true"><i></i><b></b><em></em></span>
            <span class="theme-option-copy"><strong>White</strong><small>Light surfaces and violet accents</small></span>
            <span class="theme-option-check">${icon("check", 14)}</span>
          </button>
        </div>
      </section>`;
  }


  function renderManagement() {
    const resources = [
      { key: "students", title: "Students", icon: "users", description: "Create student profiles, update group assignments and manage status.", records: state.cache.students || [], createAction: "create", createKind: "students", addLabel: "Add student" },
      { key: "lecturers", title: "Lecturers", icon: "graduation", description: "Maintain lecturer details and assign teaching groups.", records: state.cache.lecturers || [], createAction: "create", createKind: "lecturers", addLabel: "Add lecturer" },
      { key: "groups", title: "Groups", icon: "book", description: "Organize cohorts, connect courses and assign lecturers.", records: state.cache.groups || [], createAction: "create", createKind: "groups", addLabel: "Add group" },
      { key: "courses", title: "Courses", icon: "file", description: "Maintain the course catalog used by Academy groups.", records: state.cache.courses || [], createAction: "create", createKind: "courses", addLabel: "Add course" },
      { key: "users", title: "User accounts", icon: "shield", description: "Create learner and lecturer logins and enable or disable access.", records: state.cache.users || [], createAction: "create-account", addLabel: "Create account" },
    ];
    const totalRecords = resources.reduce((sum, item) => sum + item.records.length, 0);
    const activeRecords = resources.reduce((sum, item) => sum + item.records.filter((record) => record.status === "Active").length, 0);
    const cards = resources.map((item) => {
      const active = item.records.filter((record) => record.status === "Active").length;
      const inactive = item.records.filter((record) => record.status === "Inactive").length;
      return `<article class="management-card">
        <div class="management-card-top"><span class="management-icon">${icon(item.icon, 20)}</span><span class="badge purple">${item.records.length} records</span></div>
        <h2 class="h2">${item.title}</h2>
        <p class="muted small">${item.description}</p>
        <div class="management-card-stats"><span><strong>${active}</strong> active</span><span><strong>${inactive}</strong> inactive</span></div>
        <div class="management-card-actions">
          <button class="btn btn-secondary" data-page="${item.key}">Open manager</button>
          <button class="btn btn-primary" data-action="${item.createAction}" ${item.createKind ? `data-kind="${item.createKind}"` : ""} aria-label="${item.addLabel}">${icon("plus", 14)} Add</button>
        </div>
      </article>`;
    }).join("");
    return `${heading("Academy management", "Manage core Academy records and account access from one workspace.")}
      <section class="management-summary">
        <div><span class="eyebrow">RECORDS IN WORKSPACE</span><strong>${totalRecords}</strong><small>Across five management areas</small></div>
        <div><span class="eyebrow">ACTIVE RECORDS</span><strong>${activeRecords}</strong><small>Active Academy records and accounts</small></div>
        <div><span class="eyebrow">MANAGEMENT TOOLS</span><strong>CRUD + RBAC</strong><small>Core record management and account access</small></div>
      </section>
      <div class="section-head management-section-heading"><div><h2 class="h2">Management areas</h2><p class="muted small">Choose an area to search and perform the actions available for that record type.</p></div></div>
      <div class="management-grid">${cards}</div>
      <section class="card management-help"><div class="management-help-icon">${icon("shield", 18)}</div><div><strong>Access control stays active</strong><p class="muted small">These controls are available to Staff. API permissions are still checked by the server for every action.</p></div></section>`;
  }

  function renderOverview() {
    if (state.user.role === "student") return renderCheckin();
    const groups=state.cache.groups||[], sessions=state.cache.sessions||[];
    const memberCount=groups.reduce((sum,g)=>sum+Number(g.studentCount||0),0);
    const liveSessions=sessions.filter(s=>s.status==="Live");
    const activeGroups=groups.filter(g=>g.status==="Active");
    const groupRows=groups.map(group=>{
      const related=sessions.filter(s=>Number(s.groupId)===Number(group.id)).sort((a,b)=>new Date(b.startsAt)-new Date(a.startsAt));
      const live=related.find(s=>s.status==="Live"), latest=related[0];
      const activity=live?"Live":latest?.status==="Scheduled"?"Scheduled":group.status;
      const attended=latest?Number(latest.present||0)+Number(latest.late||0):0, total=latest?Number(latest.studentCount||0):0;
      const rate=total?Math.round(attended/total*100):null;
      return `<tr><td><span class="code-pill">${escapeHtml(group.groupId)}</span></td><td><strong>${escapeHtml(group.program)}</strong></td><td>${Number(group.studentCount||0)}</td><td>${statusBadge(activity)}</td><td>${rate===null?"—":rate+"%"}</td><td><button class="btn btn-secondary btn-sm" data-action="open-group" data-id="${group.id}">View</button></td></tr>`;
    });
    const recent=sessions.slice(0,5).map(session=>`<div class="list-row"><div style="flex:1"><strong class="small">${escapeHtml(session.title)}</strong><div class="muted tiny">${escapeHtml(session.groupCode)} · ${escapeHtml(formatDate(session.startsAt))}</div></div>${statusBadge(session.status)}${session.status==="Live"?`<button class="btn btn-ghost btn-sm" data-action="open-qr" data-id="${session.id}">QR</button>`:""}</div>`).join("");
    return `${heading("Command Center","One operational view of group health, live QR sessions and attendance.",`<button class="btn btn-secondary" data-page="groups">Manage groups</button><button class="btn btn-primary" data-action="create-session">${icon("plus",15)} New session</button>`)}
      <div class="grid stats-grid">${statCard("Total groups",groups.length,"users","Academy cohorts")}${statCard("Active groups",activeGroups.length,"check","Available for sessions","success")}${statCard("Live sessions",liveSessions.length,"qr","QR check-in active",liveSessions.length?"success":"")}${statCard("Roster members",memberCount,"users","Internal check-in identities")}</div>
      <div class="section two-col admin-overview-layout">
        <section class="card"><div class="card-title-row"><div><h2 class="h2">Group status</h2><p class="muted tiny">Latest session and check-in coverage by group.</p></div><button class="btn btn-ghost btn-sm" data-page="groups">All groups</button></div>
          ${table(["GROUP","COURSE","MEMBERS","STATE","ATTENDANCE","DETAIL"],groupRows,"No groups yet. Create a group to begin.")}</section>
        <section class="card"><div class="card-title-row"><div><h2 class="h2">Session activity</h2><p class="muted tiny">Most recent QR sessions.</p></div><button class="btn btn-ghost btn-sm" data-page="sessions">All sessions</button></div>
          ${recent||'<div class="empty">No sessions have been created.</div>'}
          <div class="overview-quick-actions"><button class="quick-card" data-page="groups">${icon("users",20)}<strong>Group management</strong><span>CRUD groups and internal roster.</span></button><button class="quick-card" data-page="users">${icon("shield",20)}<strong>Access & RBAC</strong><span>Manage operator and admin permissions.</span></button></div>
        </section>
      </div>`;
  }

  function renderPage() {
    if (state.loading && !state.cache[state.page]) {
      return `${heading(labels[state.page]?.[0] || "Workspace", "Loading Academy data…")}<div class="loading-line"><span></span></div>`;
    }

    switch (state.page) {
      case "overview": return renderOverview();
      case "management": return renderManagement();
      case "students": return renderStudents();
      case "lecturers": return renderLecturers();
      case "courses": return renderCourses();
      case "groups": return renderGroups();
      case "group-detail": return renderGroupDetail();
      case "sessions": return renderSessions();
      case "attendance": return renderAttendance();
      case "session": return renderSession();
      case "qr-session": return renderQrSession();
      case "checkin": return renderCheckin();
      case "reports": return renderReports();
      case "report": return renderReport();
      case "users": return renderUsers();
      case "analytics": return renderAnalytics();
      case "audit": return renderAudit();
      case "profile": return renderProfile();
      default: return renderOverview();
    }
  }

  function formatDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  }

  function formatDuration(value) {
    const totalSeconds = Math.max(0, Math.floor(Number(value) || 0));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours) return `${hours}h ${String(minutes).padStart(2, "0")}m`;
    if (minutes) return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
    return `${seconds}s`;
  }

  async function loadPageData(page) {
    const user = state.user;
    const load = async (key, endpoint) => { state.cache[key] = await api(endpoint); };
    if (page === "overview") {
      const requests = [load("groups", "/api/groups"), load("sessions", "/api/attendance/sessions")];
      if (user.permissions.includes("students:read")) requests.push(load("students", "/api/students"));
      await Promise.all(requests); return;
    }
    if (page === "groups" || page === "group-detail") {
      const requests = [load("groups", "/api/groups"), load("sessions", "/api/attendance/sessions")];
      if (user.permissions.includes("students:read")) requests.push(load("students", "/api/students"));
      if (user.permissions.includes("courses:read")) requests.push(load("courses", "/api/courses"));
      await Promise.all(requests); return;
    }
    if (page === "courses") return load("courses", "/api/courses");
    if (page === "sessions" || page === "attendance") {
      const requests = [load("sessions", "/api/attendance/sessions")];
      if (page === "sessions") requests.push(load("groups", "/api/groups"));
      await Promise.all(requests); return;
    }
    if (page === "reports") return load("groups", "/api/groups");
    if (page === "users") {
      const requests = [load("users", "/api/users")];
      if (user.permissions.includes("students:read")) requests.push(load("students", "/api/students"));
      await Promise.all(requests); return;
    }
    if (page === "analytics") return load("analytics", "/api/analytics/overview");
    if (page === "audit") return load("audit", "/api/audit");
    if (page === "profile") {
      state.cache.profile = await api("/api/profile");
      state.user = state.cache.profile.profile;
      applyTheme(state.user.theme);
    }
  }

  async function navigate(page) {
    const allowedPages = navigation().flatMap((section) => section.items.map((item) => item[0]));
    if (state.user.role === "student" && page !== "checkin") return;
    if (!allowedPages.includes(page) && !["session", "report", "qr-session", "group-detail"].includes(page)) return;
    if (page !== "qr-session") stopQrMonitoring();
    if (page !== "checkin") stopCamera();
    state.page = page;
    state.loading = true;
    renderShell(renderPage());
    try {
      await loadPageData(page);
    } catch (error) {
      toast(error.message, true);
    } finally {
      state.loading = false;
      renderShell(renderPage());
      if (page === "qr-session") drawQrCode();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }


  function render() {
    if (!state.user) return renderLogin();
    renderShell(renderPage());
  }

  function showModal(content) {
    modal.innerHTML = content;
    modal.classList.add("open");
    const focusTarget = modal.querySelector("input:not([type=hidden]), select, textarea");
    focusTarget?.focus();
  }

  function closeModal() {
    modal.classList.remove("open");
    modal.innerHTML = "";
  }

  const field = (label, name, value = "", type = "text", attrs = "") => `
    <label class="field-label" for="form-${name}">${label}</label>
    <input class="field" id="form-${name}" name="${name}" type="${type}" value="${escapeHtml(value)}" ${attrs} />
  `;

  const selectField = (label, name, options, value) => `
    <label class="field-label" for="form-${name}">${label}</label>
    <select class="select" id="form-${name}" name="${name}" required>
      ${options.map(([optionValue, optionLabel]) => `<option value="${escapeHtml(optionValue)}" ${String(optionValue) === String(value) ? "selected" : ""}>${escapeHtml(optionLabel)}</option>`).join("")}
    </select>
  `;

  function openEntityForm(kind, id = null) {
    const collections = {
      students: state.cache.students || [],
      lecturers: state.cache.lecturers || [],
      groups: state.cache.groups || [],
      courses: state.cache.courses || [],
    };
    const record = id ? collections[kind].find((item) => Number(item.id) === Number(id)) : null;
    const isEdit = Boolean(record);
    const formFields = [];

    if (kind === "students") {
      formFields.push(field("Full name", "name", record?.name || "", "text", 'required maxlength="120"'));
      formFields.push(field("Student ID", "studentId", record?.studentId || "", "text", 'required maxlength="30"'));
      const groupOptions = [["Unassigned", "Unassigned"], ...(state.cache.groups || []).map((g) => [g.groupId, g.groupId])];
      formFields.push(selectField("Group", "group", groupOptions, record?.group || state.defaultGroupCode || "Unassigned"));
      formFields.push(field("Email", "email", record?.email || "", "email", "required"));
      if (isEdit) formFields.push(selectField("Status", "status", [["Active", "Active"], ["Inactive", "Inactive"]], record.status));
    }

    if (kind === "lecturers") {
      formFields.push(field("Full name", "name", record?.name || "", "text", 'required maxlength="120"'));
      formFields.push(field("Email", "email", record?.email || "", "email", "required"));
      formFields.push(field("Assigned groups", "groups", record?.groups || "Unassigned", "text", 'placeholder="WEB-01, AI-01"'));
      if (isEdit) formFields.push(selectField("Status", "status", [["Active", "Active"], ["Inactive", "Inactive"]], record.status));
    }

    if (kind === "groups") {
      formFields.push(field("Group code", "groupId", record?.groupId || "", "text", 'required maxlength="30"'));
      const courseOptions = (state.cache.courses || []).map((course) => [course.name, course.name]);
      formFields.push(selectField("Course", "program", courseOptions, record?.program || courseOptions[0]?.[0]));
      if (isEdit) formFields.push(selectField("Status", "status", [["Active", "Active"], ["Inactive", "Inactive"]], record.status));
    }

    if (kind === "courses") {
      formFields.push(field("Course code", "courseCode", record?.courseCode || "", "text", "required maxlength=\"32\""));
      formFields.push(field("Course name", "name", record?.name || "", "text", 'required maxlength="160"'));
      formFields.push(`<label class="field-label" for="form-description">Description</label><textarea id="form-description" name="description" maxlength="2000">${escapeHtml(record?.description || "")}</textarea>`);
      if (isEdit) formFields.push(selectField("Status", "status", [["Active", "Active"], ["Inactive", "Inactive"]], record.status));
    }

    const title = ({ students: "Student", lecturers: "Lecturer", groups: "Group", courses: "Course" })[kind];
    showModal(`
      <form class="modal" data-form="entity" data-kind="${kind}" data-id="${record?.id || ""}">
        <div class="modal-head"><div><div class="eyebrow">ACADEMY RECORD</div><h2 class="h2">${isEdit ? "Edit" : "Add"} ${title.toLowerCase()}</h2></div><button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">${icon("close")}</button></div>
        <p class="muted small">${isEdit ? "Update the selected record." : "Enter the required information to create a new record."}</p>
        ${formFields.join("")}
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">${isEdit ? "Save changes" : "Create record"}</button></div>
      </form>`);
  }

  function openAccountForm() {
    const studentOptions = (state.cache.students || []).filter((student) => student.status === "Active")
      .map((student) => [student.id, `${student.name} · ${student.studentId} · ${student.group}`]);
    const roles = state.user.role === "super_admin"
      ? [["student", "Student Check-In"], ["operator", "Operator"], ["admin", "Admin"], ["super_admin", "Super Admin"]]
      : [["student", "Student Check-In"], ["operator", "Operator"]];
    showModal(`
      <form class="modal" data-form="account">
        <div class="modal-head"><div><div class="eyebrow">ACCESS MANAGEMENT</div><h2 class="h2">Create account</h2></div><button type="button" class="icon-btn" data-action="close-modal">${icon("close")}</button></div>
        <p class="muted small">Student Check-In accounts are linked to a group roster member. Admin accounts receive only the permissions assigned to their role.</p>
        ${selectField("Account role", "role", roles, roles[0]?.[0])}
        <div id="account-student-field">${selectField("Group roster member", "studentId", studentOptions, studentOptions[0]?.[0])}</div>
        <div id="account-manager-fields" hidden>${field("Full name", "fullName", "", "text", 'maxlength="120"')}${field("Email", "email", "", "email")}</div>
        ${field("Initial password", "password", "", "password", 'required minlength="12" autocomplete="new-password"')}
        <p class="field-help">Minimum 12 characters. Student identity details come from the group roster.</p>
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">Create account</button></div>
      </form>`);
    handleRoleChange(modal.querySelector('form[data-form="account"]'), modal.querySelector('[name="role"]'));
  }

  

  function openSessionForm() {
    const groups = state.cache.groups || [];
    const groupOptions = groups.map((group) => [group.id, `${group.groupId} · ${group.program}`]);
    const preferredGroup = state.defaultSessionGroupId || groupOptions[0]?.[0];
    state.defaultSessionGroupId = null;
    const now = new Date();
    const start = new Date(now.getTime() + 10 * 60000);
    const end = new Date(start.getTime() + 90 * 60000);
    const localValue = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0,16);

    showModal(`
      <form class="modal" data-form="session">
        <div class="modal-head"><div><div class="eyebrow">CLASS OPERATIONS</div><h2 class="h2">Create session</h2></div><button type="button" class="icon-btn" data-action="close-modal">${icon("close")}</button></div>
        ${field("Session title", "title", "", "text", "required maxlength=\"160\"")}
        ${selectField("Group", "groupId", groupOptions, preferredGroup)}
        ${field("Starts at", "startsAt", localValue(start), "datetime-local", "required")}
        ${field("Ends at", "endsAt", localValue(end), "datetime-local", "required")}
        ${selectField("QR rotation", "qrRotationSeconds", [[30,"30 seconds"],[45,"45 seconds"],[60,"60 seconds"]], "30")}
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">Create session</button></div>
      </form>`);
  }

  function openCorrectionForm(record) {
    showModal(`
      <form class="modal" data-form="correction" data-id="${record.id}">
        <div class="modal-head"><div><div class="eyebrow">ATTENDANCE CORRECTION</div><h2 class="h2">${escapeHtml(record.studentName)}</h2></div><button type="button" class="icon-btn" data-action="close-modal">${icon("close")}</button></div>
        <p class="muted small">Current status: ${escapeHtml(record.status)}. Every correction is recorded in the audit log.</p>
        ${selectField("New attendance status", "status", [["Present","Present"],["Late","Late"],["Absent","Absent"],["Excused","Excused"],["Not checked-in","Not checked-in"]], record.status)}
        <label class="field-label" for="form-reason">Reason for correction</label>
        <textarea id="form-reason" name="reason" required minlength="5" maxlength="500" placeholder="Explain why this attendance record needs to change."></textarea>
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">Save correction</button></div>
      </form>`);
  }

  function openProfileForm() {
    const profile = state.cache.profile?.profile || state.user;
    showModal(`
      <form class="modal" data-form="profile">
        <div class="modal-head"><div><div class="eyebrow">PERSONAL PROFILE</div><h2 class="h2">Edit profile</h2></div><button type="button" class="icon-btn" data-action="close-modal">${icon("close")}</button></div>
        ${field("Full name", "fullName", profile.fullName, "text", 'required maxlength="120"')}
        <label class="field-label" for="form-bio">About me</label>
        <textarea id="form-bio" name="bio" maxlength="500" placeholder="Tell the Academy a little about yourself.">${escapeHtml(profile.bio || "")}</textarea>
        <p class="field-help">Email and role are managed by Academy staff to keep account permissions consistent.</p>
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">Save profile</button></div>
      </form>`);
  }

  async function saveEntity(form) {
    const kind = form.dataset.kind;
    const id = form.dataset.id;
    const data = Object.fromEntries(new FormData(form).entries());
    const endpoint = `/api/${kind}`;
    const result = await api(id ? `${endpoint}/${id}` : endpoint, {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(data),
    });
    closeModal();
    await navigate(state.page);
    toast(id ? "Record updated." : "Record created.");
    return result;
  }

  async function removeEntity(kind, id) {
    const record = (state.cache[kind] || []).find((item) => Number(item.id) === Number(id));
    const name = record?.name || record?.program || record?.groupId || record?.courseCode || "this record";
    if (!window.confirm(`Delete ${name}? This action cannot be undone.`)) return;

    try {
      await api(`/api/${kind}/${id}`, { method: "DELETE" });
      await navigate(state.page);
      toast("Record deleted.");
    } catch (error) {
      toast(error.message, true);
    }
  }

  async function openSession(id) {
    try {
      state.currentSession = await api(`/api/attendance/sessions/${id}/records`);
      state.page = "session";
      renderShell(renderPage());
    } catch (error) {
      toast(error.message, true);
    }
  }

  async function openReport(id) {
    try {
      state.currentReport = await api(`/api/reports/groups/${id}`);
      state.page = "report";
      renderShell(renderPage());
    } catch (error) {
      toast(error.message, true);
    }
  }

  function openFinalizeForm(id) {
    showModal(`
      <form class="modal" data-form="finalize" data-id="${id}">
        <div class="modal-head"><div><div class="eyebrow">ATTENDANCE FINALIZATION</div><h2 class="h2">Finalize session</h2></div><button type="button" class="icon-btn" data-action="close-modal">${icon("close")}</button></div>
        <p class="muted small">All remaining “Not checked-in” records will become Absent. This is a separate, audited action and cannot be undone from the interface.</p>
        <label class="field-label" for="form-finalize-reason">Finalization reason</label>
        <textarea id="form-finalize-reason" name="reason" required minlength="5" maxlength="500" placeholder="Confirm why remaining attendance is being finalized."></textarea>
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">Finalize attendance</button></div>
      </form>`);
  }
  async function closeSession(id) {
    if (!window.confirm("Close this session? Students who have not checked in will remain unresolved until you explicitly finalize attendance.")) return;
    try {
      const result = await api(`/api/attendance/sessions/${id}/close`, { method: "POST" });
      toast(`Session closed. ${result.pendingAttendance} attendance records remain pending.`);
      await navigate("sessions");
    } catch (error) {
      toast(error.message, true);
    }
  }

  async function handleFormSubmit(event) {
    const form = event.target.closest("form[data-form]");
    if (!form) return;
    event.preventDefault();

    try {
      if (form.dataset.form === "login") {
        const data = Object.fromEntries(new FormData(form).entries());
        const result = await api("/api/auth/login", { method: "POST", body: JSON.stringify(data) });
        state.user = result.user;
        applyTheme(state.user.theme);
        state.page = state.user.role === "student" ? "checkin" : "overview";
        state.cache = {};
        await navigate(state.page);
        return;
      }

      if (form.dataset.form === "entity") {
        await saveEntity(form);
        return;
      }

      if (form.dataset.form === "account") {
        const data = Object.fromEntries(new FormData(form).entries());
        const payload = {
          role: data.role, password: data.password,
          ...(data.role === "student" ? { studentId: Number(data.studentId) } : { fullName: data.fullName, email: data.email }),
        };
        await api("/api/users", { method: "POST", body: JSON.stringify(payload) });
        closeModal();
        await navigate("users");
        toast("Account created with the selected role.");
        return;
      }

      if (form.dataset.form === "session") {
        const data = Object.fromEntries(new FormData(form).entries());
        data.groupId = Number(data.groupId);
        data.qrRotationSeconds = Number(data.qrRotationSeconds);
        const created = await api("/api/attendance/sessions", { method: "POST", body: JSON.stringify(data) });
        await api(`/api/attendance/sessions/${created.session.id}/break-policy`, {
          method: "PATCH",
          body: JSON.stringify({
            breakDurationMinutes: Number(data.breakDurationMinutes || 10),
            breakReminderMinutes: Number(data.breakReminderMinutes ?? 2),
            breakGraceMinutes: Number(data.breakGraceMinutes ?? 2),
          }),
        });
        closeModal();
        await navigate("sessions");
        toast("Attendance session created.");
        return;
      }

      if (form.dataset.form === "correction") {
        const data = Object.fromEntries(new FormData(form).entries());
        await api(`/api/attendance/records/${form.dataset.id}`, { method: "PATCH", body: JSON.stringify(data) });
        closeModal();
        await openSession(state.currentSession.session.id);
        toast("Attendance corrected and recorded in the audit log.");
        return;
      }

      if (form.dataset.form === "finalize") {
        const data = Object.fromEntries(new FormData(form).entries());
        const result = await api(`/api/attendance/sessions/${form.dataset.id}/finalize`, { method: "POST", body: JSON.stringify(data) });
        closeModal();
        toast(`Attendance finalized. ${result.markedAbsent} students marked absent.`);
        await navigate("sessions");
        return;
      }
      if (form.dataset.form === "profile") {
        const data = Object.fromEntries(new FormData(form).entries());
        const result = await api("/api/profile", { method: "PATCH", body: JSON.stringify(data) });
        state.user = { ...state.user, ...result.profile };
        closeModal();
        await navigate("profile");
        toast("Profile updated.");
      }
    } catch (error) {
      toast(error.message, true);
    }
  }

  function handleRoleChange(form, target) {
    if (!form || form.dataset.form !== "account" || !target.matches('[name="role"]')) return;
    const isStudent = target.value === "student";
    const studentField = form.querySelector("#account-student-field");
    const managerFields = form.querySelector("#account-manager-fields");
    if (studentField) studentField.hidden = !isStudent;
    if (managerFields) managerFields.hidden = isStudent;
    const studentSelect = studentField?.querySelector("select");
    const nameInput = managerFields?.querySelector('[name="fullName"]');
    const emailInput = managerFields?.querySelector('[name="email"]');
    if (studentSelect) studentSelect.required = isStudent;
    if (nameInput) nameInput.required = !isStudent;
    if (emailInput) emailInput.required = !isStudent;
  }

  

  async function uploadAvatar(input) {
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      toast("Profile photo must be 3 MB or smaller.", true);
      input.value = "";
      return;
    }

    const formData = new FormData();
    formData.append("avatar", file);

    try {
      const result = await api("/api/profile/avatar", { method: "POST", body: formData });
      state.user.avatarUrl = result.avatarUrl;
      state.cache.profile = null;
      await navigate("profile");
      toast("Profile photo updated.");
    } catch (error) {
      toast(error.message, true);
    }
  }

  async function saveThemePreference(theme) {
    if (!["dark", "light"].includes(theme)) return;
    if (theme === state.theme) {
      toast(theme === "dark" ? "Dark theme is already active." : "White theme is already active.");
      return;
    }

    const previousTheme = state.theme;
    applyTheme(theme);

    try {
      const result = await api("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ theme }),
      });
      state.user = { ...state.user, ...result.profile };
      if (state.cache.profile?.profile) {
        state.cache.profile.profile = { ...state.cache.profile.profile, ...result.profile };
      }
      applyTheme(result.profile.theme);
      renderShell(renderPage());
      toast(theme === "dark" ? "Dark theme saved to your account." : "White theme saved to your account.");
    } catch (error) {
      applyTheme(previousTheme);
      renderShell(renderPage());
      toast(error.message, true);
    }
  }

  async function resolveFollowup(id) {
    try {
      await api(`/api/analytics/follow-ups/${id}/resolve`, { method: "POST" });
      await navigate("analytics");
      toast("Retention follow-up resolved and added to the audit history.");
    } catch (error) {
      toast(error.message, true);
    }
  }

  async function logout() {
    try { await api("/api/auth/logout", { method: "POST" }); } catch { /* local sign-out still follows */ }
    stopQrMonitoring();
    stopCamera();
    state.user = null;
    state.cache = {};
    state.currentQr = null;
    state.checkinResult = null;
    state.page = "overview";
    renderLogin("You have signed out.");
  }

  app.addEventListener("click", async (event) => {
    const pageButton = event.target.closest("[data-page]");
    if (pageButton) {
      await navigate(pageButton.dataset.page);
      document.getElementById("sidebar")?.classList.remove("open");
      return;
    }

    const actionButton = event.target.closest("[data-action]");
    if (!actionButton) return;
    const { action, kind, id } = actionButton.dataset;

    if (action === "close-modal") closeModal();
    if (action === "toggle-menu") document.getElementById("sidebar")?.classList.toggle("open");
    if (action === "logout") await logout();
    if (action === "set-theme") await saveThemePreference(actionButton.dataset.theme);
    if (action === "create") {
      state.defaultGroupCode = actionButton.dataset.group || null;
      openEntityForm(kind);
      state.defaultGroupCode = null;
    }
    if (action === "open-group") { state.currentGroupId = Number(id); await navigate("group-detail"); }
    if (action === "create-session-for-group") { state.defaultSessionGroupId = Number(id); openSessionForm(); }
    if (action === "edit") openEntityForm(kind, id);
    if (action === "delete") await removeEntity(kind, id);
    if (action === "create-account") openAccountForm();
    if (action === "delete-user") {
      if (!window.confirm("Delete this account? Its audit history will be retained.")) return;
      try { await api(`/api/users/${id}`, { method: "DELETE" }); await navigate("users"); toast("Account deleted."); }
      catch (error) { toast(error.message, true); }
    }
    if (action === "create-session") openSessionForm();
    if (action === "start-session") await startSession(id);
    if (action === "open-qr") await openQrSession(id);
    if (action === "start-camera") await startCamera();
    if (action === "stop-camera") stopCamera();
    if (action === "toggle-fullscreen") {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => toast("Fullscreen is unavailable in this browser.", true));
      } else {
        document.exitFullscreen?.();
      }
    }
    if (action === "open-session") await openSession(id);
    if (action === "close-session") await closeSession(id);
    if (action === "finalize-session") openFinalizeForm(id);
    if (action === "correct-attendance") {
      const record = state.currentSession?.records.find((item) => Number(item.id) === Number(id));
      if (record) openCorrectionForm(record);
    }
    if (action === "open-report") await openReport(id);
    if (action === "resolve-followup") await resolveFollowup(id);
    if (action === "edit-profile") openProfileForm();
    if (action === "print-report") window.print();
  });

  document.addEventListener("submit", handleFormSubmit);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.scannerRunning) stopCamera();
  });

  document.addEventListener("input", (event) => {
    if (event.target.matches("#table-search")) filterManagementTable();
  });

  document.addEventListener("change", async (event) => {
    if (event.target.id === "avatar-input") {
      await uploadAvatar(event.target);
      return;
    }

    if (event.target.matches("#table-status-filter")) filterManagementTable();

    const accountForm = event.target.closest('form[data-form="account"]');
    if (accountForm && event.target.name === "role") handleRoleChange(accountForm, event.target);
    if (event.target.matches("[data-user-role-select]")) {
      const select = event.target;
      try {
        await api(`/api/users/${select.dataset.id}/role`, { method: "PATCH", body: JSON.stringify({ role: select.value }) });
        await navigate("users");
        toast("RBAC role updated.");
      } catch (error) { toast(error.message, true); }
    }
  });

  document.addEventListener("click", async (event) => {
    const button = event.target.closest('[data-action="toggle-user"]');
    if (!button) return;
    try {
      await api(`/api/users/${button.dataset.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: button.dataset.status }),
      });
      await navigate("users");
      toast("Account status updated.");
    } catch (error) {
      toast(error.message, true);
    }
  });

  modal.addEventListener("click", (event) => {
    if (event.target === modal || event.target.closest('[data-action="close-modal"]')) {
      closeModal();
    }
  });

  async function boot() {
    try {
      const result = await api("/api/auth/me");
      state.user = result.user;
      applyTheme(state.user.theme);
      await navigate(state.user.role === "student" ? "checkin" : "overview");
    } catch (error) {
      renderLogin();
    }
  }

  boot();
})();
