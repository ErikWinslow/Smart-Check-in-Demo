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
    pageError: "",
    cache: {},
    currentSession: null,
    currentReport: null,
    currentQr: null,
    currentRoomQr: null,
    refreshRoomsAfterQrModal: false,
    qrPollTimer: null,
    qrRosterTimer: null,
    qrEventsSource: null,
    qrCountdownTimer: null,
    breakPollTimer: null,
    breakCountdownTimer: null,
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
    refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3"/>',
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
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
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
    overview: ["Overview", "Your Academy attendance workspace."],
    rooms: ["Classrooms", "Manage classroom records and their permanent QR codes."],
    performance: ["Attendance review", "Administration overview of staff and learner punctuality."],
    checkin: ["Scan Academy QR", "Scan a permanent classroom code or an active session QR."],
    "my-attendance": ["My attendance", "Your personal classroom check-in and punctuality history."],
    "attendance-history": ["Attendance History", "Review and correct real classroom attendance records."],
    "team-accounts": ["Team Accounts", "Manage Admin, Administration and Staff accounts."],
    students: ["Students", "Manage Student records, group assignments and status."],
    groups: ["Groups", "Manage Academy groups, courses and lecturer assignments."],
    courses: ["Courses", "Manage the Academy course catalog."],
    lecturers: ["Lecturers", "Manage lecturer profiles and assigned groups."],
    sessions: ["Sessions", "Create and control live attendance sessions."],
    "break-monitor": ["Break monitor", "Review active Student breaks and return deadlines."],
    notifications: ["Notifications", "Your personal break reminders and attendance notices."],
    profile: ["My profile", "Your Academy identity and account privileges."],
  };

  function roleName(role = state.user?.role) {
    return ({
      admin: "Admin",
      administration: "Administration",
      staff: "Staff",
      lecturer: "Lecturer",
      mentor: "Mentor",
      intern: "Intern",
      student: "Student",
    })[role] || "Member";
  }

  function navigation() {
    const account = [["profile", "My profile", "user"]];

    if (state.user.role === "admin") {
      return [
        { label: "ADMIN WORKSPACE", items: [
          ["overview", "Overview", "dashboard"],
          ["rooms", "Classrooms", "qr"],
          ["checkin", "Scan QR", "scan"],
          ["my-attendance", "My attendance", "clipboard"],
          ["students", "Students", "users"],
          ["groups", "Groups", "book"],
          ["courses", "Courses", "file"],
          ["lecturers", "Lecturers", "graduation"],
          ["users", "User accounts", "shield"],
          ["sessions", "Sessions", "calendar"],
          ["break-monitor", "Break monitor", "clock"],
          ["attendance-history", "Attendance History", "clipboard"],
          ["team-accounts", "Team Accounts", "users"],
        ] },
        { label: "ACCOUNT", items: account },
      ];
    }

    if (state.user.role === "administration") {
      return [
        { label: "OVERSIGHT", items: [["overview", "Overview", "dashboard"], ["performance", "Attendance review", "chart"], ["break-monitor", "Break monitor", "clock"]] },
        { label: "MY ATTENDANCE", items: [["checkin", "Scan QR", "scan"], ["my-attendance", "My attendance", "clipboard"]] },
        { label: "ACCOUNT", items: account },
      ];
    }

    const workspaceItems = [["overview", "Overview", "dashboard"], ["checkin", "Scan QR", "scan"], ["my-attendance", "My attendance", "clipboard"]];
    if (state.user.role === "student") workspaceItems.push(["notifications", "Notifications", "alert"]);
    if (state.user.role === "lecturer") workspaceItems.push(["break-monitor", "Break monitor", "clock"]);
    return [
      { label: "MY WORKSPACE", items: workspaceItems },
      { label: "ACCOUNT", items: account },
    ];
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

    app.innerHTML = `
      <div class="app-shell">
        <aside class="sidebar" id="sidebar">
          <div class="brand">
            <div class="brand-mark">${icon("clipboard", 21)}</div>
            <div><div class="brand-name">SMART CHECK-IN</div><div class="brand-sub">PICSART ACADEMY</div></div>
          </div>
          <div class="sidebar-role"><span class="role-indicator"></span>${roleName()} workspace</div>
          ${sections.map((section) => `
            <div class="nav-group">
              <div class="nav-label">${section.label}</div>
              ${section.items.map(([key, title, iconName]) => `
                <button class="nav-item ${state.page === key || (key === "attendance" && state.page === "session") || (key === "reports" && state.page === "report") ? "active" : ""}" data-page="${key}">
                  ${icon(iconName, 17)}<span>${title}</span>
                </button>`).join("")}
            </div>`).join("")}
          <div class="sidebar-bottom">
            <button class="sidebar-profile" data-page="profile">
              ${avatar(user)}
              <span class="sidebar-profile-copy"><strong>${escapeHtml(user.fullName)}</strong><small>${roleName()}</small></span>
              ${icon("arrow", 14)}
            </button>
          </div>
        </aside>
        <main class="main">
          <header class="topbar">
            <div class="topbar-left">
              <button class="icon-btn mobile-menu" data-action="toggle-menu" aria-label="Open navigation">${icon("menu")}</button>
              <div><div class="crumb">PICSART ACADEMY <span>/</span> ${escapeHtml(pageLabel.toUpperCase())}</div><div class="topbar-caption">${roleName()} workspace</div></div>
            </div>
            <div class="top-actions">
              <button class="profile-top-button" data-page="profile">${avatar(user)}<span><strong>${escapeHtml(user.fullName)}</strong><small>${roleName()}</small></span></button>
              <button class="icon-btn" data-action="logout" aria-label="Sign out" title="Sign out">${icon("logout")}</button>
            </div>
          </header>
          <section class="page-content">${content}</section>
        </main>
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
      "In class": "success", "On break": "warning", "Return due": "warning",
      Overdue: "danger", "Return unconfirmed": "danger",
      Inactive: "danger", "Not checked-in": "neutral", "QR active": "success", "Not generated": "neutral",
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
    const canManage = state.user.role === "admin";
    const rows = (state.cache.groups || []).map((group) => `<tr data-status="${escapeHtml(group.status)}">
      <td><span class="code-pill">${escapeHtml(group.groupId)}</span></td>
      <td><strong>${escapeHtml(group.program)}</strong></td>
      <td>${escapeHtml(group.studentCount ?? 0)}</td>
      <td>${escapeHtml(group.lecturer || "Unassigned")}</td>
      <td>${statusBadge(group.status)}</td>
      ${canManage ? `<td>${entityActions("groups", group)}</td>` : ""}
    </tr>`);
    const action = canManage ? `<button class="btn btn-primary" data-action="create" data-kind="groups">${icon("plus", 15)} Add group</button>` : "";
    return `${heading(canManage ? "Groups" : "My groups", "Review course cohorts, assigned lecturers and student totals.", action)}
      ${managementToolbar(state.cache.groups || [], "Search groups...")}
      ${table(["GROUP", "COURSE / PROGRAM", "STUDENTS", "LECTURER", "STATUS", ...(canManage ? ["ACTIONS"] : [])], rows, "No groups are assigned to this account.")}`;
  }

  function renderUsers() {
    const rows = (state.cache.users || []).map((user) => `<tr data-status="${escapeHtml(user.status)}">
      <td>${personCell(user.fullName, user.email)}</td>
      <td><span class="badge purple">${roleName(user.role)}</span></td>
      <td>${escapeHtml(user.role === "student" ? user.groupCode : user.role === "lecturer" ? user.assignedGroups : "Academy-wide")}</td>
      <td>${statusBadge(user.status)}</td>
      <td><button class="btn btn-ghost btn-sm" data-action="toggle-user" data-id="${user.id}" data-status="${user.status === "Active" ? "Inactive" : "Active"}">${user.status === "Active" ? "Deactivate" : "Activate"}</button></td>
    </tr>`);
    return `${heading("User accounts", "Provision login access for existing student and lecturer records.", `<button class="btn btn-primary" data-action="create-account">${icon("plus", 15)} Create account</button>`)}
      ${managementToolbar(state.cache.users || [], "Search accounts...")}
      ${table(["ACCOUNT", "ROLE", "ACADEMY AFFILIATION", "STATUS", "ACCESS"], rows, "No user accounts have been provisioned.")}`;
  }

  function renderSessions() {
    const sessions = state.cache.sessions || [];
    const rows = sessions.map((session) => {
      const isAdmin = state.user.role === "admin";
      let sessionAction = "";
      if (isAdmin && session.status === "Scheduled") {
        sessionAction = `<button class="btn btn-primary btn-sm" data-action="start-session" data-id="${session.id}">Start session</button>`;
      } else if (isAdmin && session.status === "Live") {
        sessionAction = `<button class="btn btn-primary btn-sm" data-action="open-qr" data-id="${session.id}">${icon("qr", 14)} Show QR</button>`;
      }
      const rosterAction = isAdmin ? `<button class="btn btn-secondary btn-sm" data-action="open-session" data-id="${session.id}">View roster</button>` : "";
      const closeAction = isAdmin && session.status === "Live"
        ? `<button class="btn btn-ghost btn-sm" data-action="close-session" data-id="${session.id}">Close</button>`
        : isAdmin && session.status === "Closed" && !session.finalizedAt
          ? `<button class="btn btn-ghost btn-sm" data-action="finalize-session" data-id="${session.id}">Finalize</button>`
          : session.finalizedAt ? statusBadge("Finalized") : "";
      const checkedIn = Number(session.totalCheckedIn ?? (Number(session.present || 0) + Number(session.late || 0)));
      return `<tr>
        <td><strong>${escapeHtml(session.title)}</strong><small class="cell-subtitle">${escapeHtml(session.program || "")}</small></td>
        <td><span class="code-pill">${escapeHtml(session.groupCode)}</span></td>
        <td>${escapeHtml(formatDate(session.startsAt))}</td>
        <td>${statusBadge(session.status)}</td>
        <td>${checkedIn} checked in <small class="cell-subtitle">${Number(session.otherRoleCheckIns || 0)} team check-in(s)</small></td>
        <td><div class="actions">${sessionAction}${rosterAction}${closeAction}</div></td>
      </tr>`;
    });
    const action = state.user.role === "admin" ? `<button class="btn btn-primary" data-action="create-session">${icon("plus", 15)} Create session</button>` : "";
    return `${heading("Sessions", "Admin creates and starts a session, then displays its rotating QR for all Academy roles to scan.", action)}\n      ${table(["SESSION", "GROUP", "STARTS", "STATUS", "CHECKED IN", "ACTIONS"], rows, "No sessions scheduled yet. Create a session for an active group to begin.")}`;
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
    const rows = records.map((record) => {
      const isStudent = !record.role || record.role === "student";
      const participant = `${personCell(record.studentName, record.email, record.studentCode)}${!isStudent ? `<small class="cell-subtitle">${escapeHtml(roleName(record.role))}</small>` : ""}`;
      return `<tr>
        <td>${participant}</td>
        <td>${statusBadge(record.status)}<small class="cell-subtitle">${escapeHtml(record.checkedInAt ? formatDate(record.checkedInAt) : "Not checked in")}</small></td>
        <td>${statusBadge(record.presenceState || (record.checkedInAt ? "In class" : "Not checked-in"))}</td>
        <td>${escapeHtml(formatDuration(record.presentSeconds))}</td>
        <td>${isStudent ? `${escapeHtml(formatDuration(record.totalBreakSeconds))}<small class="cell-subtitle">${Number(record.breakCount) || 0} break(s)</small>` : "—"}</td>
        <td>${isStudent && record.attendancePercent != null ? `${Number(record.attendancePercent).toFixed(1)}%` : "—"}</td>
        <td>${isStudent ? `<button class="btn btn-ghost btn-sm" data-action="correct-attendance" data-id="${record.id}">Correct</button>` : "—"}</td>
      </tr>`;
    });
    const isAdmin = state.user.role === "admin";
    const actions = isAdmin ? `<button class="btn btn-ghost" data-page="sessions">Back to sessions</button>${session.status === "Live" ? `<button class="btn btn-primary" data-action="open-qr" data-id="${session.id}">${icon("qr", 15)} Show live QR</button>` : ""}${session.status === "Closed" && !session.finalizedAt ? `<button class="btn btn-primary" data-action="finalize-session" data-id="${session.id}">Finalize attendance</button>` : ""}` : "";
    return `${heading(escapeHtml(session.groupCode) + " · " + escapeHtml(session.title), "Attendance roster. Every manual change requires a reason.", actions)}
      <div class="grid stats-grid session-summary">
        ${statCard("Participants", records.length, "users", "Student roster + Academy team")}
        ${statCard("Present", records.filter((x) => x.status === "Present").length, "check", "Checked in")}
        ${statCard("Late", records.filter((x) => x.status === "Late").length, "clock", "Late arrivals", "warning")}
        ${statCard("Not checked in", records.filter((x) => (x.role || "student") === "student" && x.status === "Not checked-in").length, "alert", "Students awaiting check-in")}
      </div>
      <div class="section-head"><div><h2 class="h2">Session participants</h2><p class="muted small">Student roster and other Academy role check-ins from PostgreSQL.</p></div>${statusBadge(session.status)}</div>
      ${table(["PARTICIPANT", "ATTENDANCE", "PRESENCE", "TIME IN CLASS", "BREAK TIME", "SESSION SCORE", "ACTIONS"], rows, "No participants or active Students are recorded for this session.")}`;
  }



  function renderQrSession() {
    const session = state.currentSession?.session || state.currentQr?.session;
    const records = state.currentSession?.records || [];
    if (!session) return emptyState("No active session", "Start a scheduled session to generate its rotating QR code.");
    const checked = records.filter((item) => ["Present", "Late"].includes(item.status)).length;
    const waiting = records.filter((item) => item.status === "Not checked-in").length;
    const rows = records.map((record) => {
      const participantRole = record.role && record.role !== "student" ? roleName(record.role) : "Student";
      const breakSummary = record.role && record.role !== "student"
        ? "Academy team check-in"
        : `${escapeHtml(formatDuration(record.totalBreakSeconds))} break`;
      return `<div class="qr-attendee-row">
        <div class="qr-attendee-person"><span class="avatar">${escapeHtml(initials(record.studentName))}</span><div><strong>${escapeHtml(record.studentName)}</strong><small>${escapeHtml(participantRole)} · ${escapeHtml(record.studentCode || record.email || "")}</small></div></div>
        <div class="qr-attendee-status">${statusBadge(record.presenceState || (record.checkedInAt ? "In class" : "Not checked-in"))}<small>${escapeHtml(formatDuration(record.presentSeconds))} in class · ${breakSummary}</small></div>
      </div>`;
    }).join("");
    const actions = state.user.role === "admin"
      ? `<button class="btn btn-secondary" data-page="sessions">Back to sessions</button><button class="btn btn-ghost" data-action="toggle-fullscreen">Fullscreen</button><button class="btn btn-danger" data-action="close-session" data-id="${session.id}">Close session</button>`
      : `<button class="btn btn-ghost" data-action="toggle-fullscreen">Fullscreen</button>`;
    return `${heading(escapeHtml(session.groupCode) + " · " + escapeHtml(session.title), "Live check-in. QR rotates automatically and the roster updates as attendance changes.", actions)}
      <div class="qr-session-grid">
        <section class="card qr-stage-card">
          <div class="qr-stage-top"><div><span class="live-pill"><i></i> SESSION LIVE</span><p class="muted tiny">ROTATING SESSION QR</p></div><span class="qr-rotation-label" id="qr-countdown">Preparing code…</span></div>
          <div class="qr-code-surface"><div id="session-qr-code" aria-label="Rotating attendance QR code"></div></div>
          <div class="qr-stage-copy"><h2 class="h2">Scan to join this live session</h2><p class="muted small">All Academy roles scan once to record attendance. Students can scan again to start a break and scan on return to resume counted class time.</p></div>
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
    const result = state.checkinResult;
    const attendance = result?.attendance;
    const checkInLocation = attendance?.sessionTitle
      ? `${attendance.sessionTitle} · ${attendance.groupCode || "Academy session"}`
      : `${attendance?.roomName || "Classroom"} · ${attendance?.roomCode || ""}`;
    return `${heading("Scan Academy QR", "Use your camera to scan either the permanent classroom QR or the rotating QR displayed for a live attendance session.")}
      ${result ? `<section class="card checkin-success-card">
        <div class="checkin-success-icon">${icon("check", 26)}</div>
        <div class="checkin-result-copy"><div class="eyebrow">CHECK-IN RECORDED</div><h2 class="h2">${escapeHtml(result.message || "Attendance recorded.")}</h2>
          <p class="muted small">${escapeHtml(checkInLocation)}</p>
          <p class="muted tiny">${escapeHtml(formatDate(attendance?.checkedInAt))}</p>
          ${attendance?.status ? statusBadge(attendance.status) : ""}
        </div>
        <button class="btn btn-secondary" data-page="my-attendance">View my attendance</button>
      </section>` : ""}
      <div class="checkin-page-grid">
        <section class="card checkin-camera-card">
          <div class="card-title-row"><div><div class="eyebrow">CAMERA SCANNER</div><h2 class="h2">Point your camera at an Academy QR code</h2></div><span class="badge purple">ACADEMY CHECK-IN</span></div>
          <div class="scan-camera-frame">
            <video id="checkin-video" autoplay playsinline muted hidden></video>
            <div class="scan-camera-placeholder" id="scan-camera-placeholder">${icon("scan", 34)}<strong>Camera is ready</strong><span>Allow camera access, then scan the room poster or live session QR.</span></div>
            <div class="scan-camera-corners" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          </div>
          <canvas id="checkin-canvas" hidden></canvas>
          <p class="scan-camera-status" id="camera-status" role="status">${escapeHtml(state.cameraMessage || "Camera is off. Tap the button to begin.")}</p>
          <div class="checkin-camera-actions"><button class="btn btn-primary" data-action="start-camera">${icon("scan", 15)} Enable camera</button><button class="btn btn-secondary" data-action="stop-camera" disabled>Stop camera</button></div>
          <p class="muted tiny checkin-camera-help">Room QR records one check-in per room each day. A live session QR records attendance in that session; Students can scan again to start or end a break.</p>
        </section>
        <aside class="checkin-side-column">
          <section class="card"><div class="card-title-row"><h2 class="h2">How check-in works</h2>${icon("shield", 19)}</div>
            <div class="checkin-step"><span>01</span><div><strong>Open Scan QR</strong><small>Sign in with your own Academy account.</small></div></div>
            <div class="checkin-step"><span>02</span><div><strong>Scan the room or live-session QR</strong><small>The QR identifies the room or session; your signed-in account identifies you.</small></div></div>
            <div class="checkin-step"><span>03</span><div><strong>Check your result</strong><small>The server verifies the token, session state, account and role before recording attendance.</small></div></div>
          </section>
          <section class="card"><div class="card-title-row"><h2 class="h2">Privacy & security</h2>${icon("lock", 19)}</div><p class="muted small">Your scan is linked to your own account. You can view your attendance history, but you cannot edit another person's record.</p></section>
        </aside>
      </div>`;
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
      const isSessionQr = typeof token === "string" && token.split(".").length === 2;
      const endpoint = isSessionQr ? "/api/attendance/check-in" : "/api/room-attendance/check-in";
      const result = await api(endpoint, { method: "POST", body: JSON.stringify({ token }) });
      state.checkinResult = result;
      state.cameraMessage = "";
      renderShell(renderCheckin());
      toast(result.message || "Your attendance event has been recorded.");
    } catch (error) {
      state.checkinResult = null;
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
      admin: ["Manage classrooms, Students, Groups, Courses and Lecturers", "Manage team accounts and session attendance", "Create and display classroom and live-session QR codes"],
      administration: ["Review attendance for all monitored Academy roles", "Review late arrivals and punctuality summaries", "Scan QR and view your own attendance"],
      staff: ["Scan room and live-session QR codes", "View your own attendance and punctuality"],
      lecturer: ["Scan room and live-session QR codes", "View your own attendance", "Review active breaks in assigned groups"],
      mentor: ["Scan room and live-session QR codes", "View your own attendance and punctuality"],
      intern: ["Scan room and live-session QR codes", "View your own attendance and punctuality"],
      student: ["Scan room and live-session QR codes", "View your own attendance and break history", "Receive personal break reminders"],
    };
    const affiliation = user.role === "student"
      ? `<div class="profile-field"><span>Student ID</span><strong>${escapeHtml(user.studentCode || "Not linked")}</strong></div><div class="profile-field"><span>Group</span><strong>${escapeHtml(user.groupCode || "Unassigned")}</strong></div>`
      : user.role === "lecturer"
        ? `<div class="profile-field"><span>Assigned groups</span><strong>${escapeHtml(user.assignedGroups || "Unassigned")}</strong></div>`
        : `<div class="profile-field"><span>Workspace</span><strong>${escapeHtml(roleName(user.role))}</strong></div>`;

    return `${heading("My profile", "Your Academy identity and account privileges.", `<button class="btn btn-primary" data-action="edit-profile">${icon("edit", 15)} Edit profile</button>`)}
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
          <div class="permission-list">${(privilegeNames[user.role] || []).map((item) => `<div class="permission-item">${icon("check", 15)}<span>${item}</span></div>`).join("")}</div>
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
      <section class="card management-help"><div class="management-help-icon">${icon("shield", 18)}</div><div><strong>Access control stays active</strong><p class="muted small">These management controls are available only to Admin. API permissions are checked by the server for every action.</p></div></section>`;
  }

  function renderOverview() {
    if (state.user.role === "admin") {
      const rooms = state.cache.rooms || [];
      const activeRooms = rooms.filter((room) => room.status === "Active").length;
      const codedRooms = rooms.filter((room) => room.qrActive).length;
      return `${heading("Classroom QR management", "Create a permanent code for each classroom, then print and place it at the room entrance.", `<button class="btn btn-primary" data-action="create-room">${icon("plus", 15)} Add classroom</button><button class="btn btn-secondary" data-page="rooms">Manage QR codes</button>`)}
        <div class="grid stats-grid">
          ${statCard("Classrooms", rooms.length, "book", "Registered rooms")}
          ${statCard("Active rooms", activeRooms, "check", "Available for check-in", "success")}
          ${statCard("QR codes", codedRooms, "qr", "Rooms with an active printed code")}
          ${statCard("To prepare", Math.max(0, activeRooms - codedRooms), "alert", "Active rooms without a QR", "warning")}
        </div>
        <section class="card section">
          <div class="card-title-row"><div><h2 class="h2">Room QR setup</h2><p class="muted small">Admin creates and prints codes. Other Academy roles scan them to record their own attendance.</p></div><span class="badge purple">ADMIN ONLY</span></div>
          ${rooms.length ? table(["ROOM", "LOCATION", "EXPECTED ARRIVAL", "QR STATUS", "ACTION"], rooms.slice(0,6).map((room) => `<tr><td><strong>${escapeHtml(room.name)}</strong><small class="cell-subtitle">${escapeHtml(room.roomCode)}</small></td><td>${escapeHtml(room.location || "—")}</td><td>${escapeHtml(room.expectedStartTime)}</td><td>${statusBadge(room.qrActive ? "QR active" : "Not generated")}</td><td><button class="btn btn-secondary btn-sm" data-action="generate-room-qr" data-id="${room.id}">${room.qrActive ? "Reissue / print" : "Generate QR"}</button></td></tr>`), "No classrooms have been added yet.") : emptyState("No classrooms yet", "Add a classroom to generate its permanent QR code.", '<button class="btn btn-primary" data-action="create-room">Add classroom</button>')}
        </section>`;
    }

    if (state.user.role === "administration") {
      const data = state.cache.performance || { totals: {}, byRole: [], recentCheckIns: [] };
      const totals = data.totals || {};
      return `${heading("Academy attendance overview", "Review check-ins and punctuality across Staff, Lecturers, Mentors, Interns and Students.", `<button class="btn btn-primary" data-page="performance">${icon("chart", 15)} Open attendance review</button>`)}
        <div class="grid stats-grid">
          ${statCard("Active accounts", totals.activeUsers ?? 0, "users", "Monitored Academy accounts")}
          ${statCard("Check-ins", totals.checkIns ?? 0, "clipboard", "Last 30 days")}
          ${statCard("On time", totals.onTimeCheckIns ?? 0, "check", "Recorded check-ins", "success")}
          ${statCard("Late", totals.lateCheckIns ?? 0, "clock", "Recorded late arrivals", "warning")}
        </div>
        <section class="card section">
          <div class="card-title-row"><div><h2 class="h2">Attendance by role</h2><p class="muted small">Last 30 days · Presence records only</p></div><span class="badge purple">READ ONLY</span></div>
          ${renderRoleSummary(data.byRole || [])}
        </section>
        <section class="card section">
          <div class="card-title-row"><h2 class="h2">Recent check-ins</h2><button class="btn btn-ghost btn-sm" data-page="performance">View all</button></div>
          ${renderRecentCheckIns(data.recentCheckIns || [])}
        </section>`;
    }

    const records = state.cache.myAttendance || [];
    const onTime = records.filter((record) => record.status === "Present").length;
    const late = records.filter((record) => record.status === "Late").length;
    const latest = records[0];
    return `${heading("Welcome, " + escapeHtml(state.user.fullName.split(" ")[0]) + ".", "Your own classroom check-ins and punctuality at a glance.", `<button class="btn btn-primary" data-page="checkin">${icon("scan", 15)} Scan QR</button>`)}
      <div class="grid stats-grid">
        ${statCard("Check-ins", records.length, "calendar", "Your recent attendance")}
        ${statCard("On time", onTime, "check", "Recorded on time", "success")}
        ${statCard("Late", late, "clock", "Late arrivals", "warning")}
        ${statCard("Punctuality", records.length ? Math.round((onTime / records.length) * 100) + "%" : "—", "chart", "On-time check-ins")}
      </div>
      <div class="section two-col">
        <section class="card"><div class="card-title-row"><h2 class="h2">Latest check-in</h2>${latest ? statusBadge(latest.status) : ""}</div>
          ${latest ? `<h3 class="h3">${escapeHtml(latest.roomName)} · ${escapeHtml(latest.roomCode)}</h3><p class="muted small">${escapeHtml(formatDate(latest.checkedInAt))}</p><p class="muted tiny">${latest.status === "Late" ? `${escapeHtml(latest.minutesLate)} minute(s) late` : "You checked in on time."}</p>` : emptyState("No check-ins yet", "Scan the permanent QR code displayed in your classroom.")}
        </section>
        <section class="card"><div class="card-title-row"><h2 class="h2">Recent attendance</h2><button class="btn btn-ghost btn-sm" data-page="my-attendance">View history</button></div>
          ${records.slice(0,4).map((record) => `<div class="list-row"><div style="flex:1"><strong class="small">${escapeHtml(record.roomName)} · ${escapeHtml(record.roomCode)}</strong><div class="muted tiny">${escapeHtml(formatDate(record.checkedInAt))}</div></div>${statusBadge(record.status)}</div>`).join("") || '<p class="muted small">Your check-in history will appear here.</p>'}
        </section>
      </div>`;
  }

  function renderMyAttendance() {
    const roomRecords = state.cache.myAttendance || [];
    const sessionRecords = state.cache.mySessionAttendance || [];
    const entries = [
      ...sessionRecords.map((record) => ({
        sortAt: record.checkedInAt,
        html: `<tr>
          <td><span class="badge purple">SESSION</span></td>
          <td><strong>${escapeHtml(record.title)}</strong><small class="cell-subtitle">${escapeHtml(record.groupCode || "Academy session")}</small></td>
          <td>${escapeHtml(formatDate(record.checkedInAt))}</td>
          <td>${statusBadge(record.status)}</td>
          <td>${escapeHtml(formatDuration(record.presentSeconds))}</td>
          <td>${escapeHtml(formatDuration(record.totalBreakSeconds))}</td>
        </tr>`,
      })),
      ...roomRecords.map((record) => ({
        sortAt: record.checkedInAt,
        html: `<tr>
          <td><span class="badge neutral">ROOM</span></td>
          <td><strong>${escapeHtml(record.roomName)}</strong><small class="cell-subtitle">${escapeHtml(record.roomCode)} · ${escapeHtml(record.location || "")}</small></td>
          <td>${escapeHtml(formatDate(record.checkedInAt))}</td>
          <td>${statusBadge(record.status)}</td>
          <td>${record.minutesLate ? `${escapeHtml(record.minutesLate)} min late` : "On time"}</td>
          <td>${escapeHtml(formatDate(record.expectedAt))}</td>
        </tr>`,
      })),
    ].sort((left, right) => new Date(right.sortAt || 0).getTime() - new Date(left.sortAt || 0).getTime());
    return `${heading("My attendance", "Your personal attendance across permanent classroom QR and live session QR check-ins.", `<button class="btn btn-primary" data-page="checkin">${icon("scan", 15)} Scan QR</button>`)}
      ${table(["TYPE", "CLASSROOM / SESSION", "CHECKED IN", "STATUS", "TIME IN CLASS / LATENESS", "BREAK TIME / EXPECTED"], entries.map((entry) => entry.html), "No classroom or live-session check-ins have been recorded for your account yet.")}`;
  }

  function updateBreakCountdown() {
    const countdown = document.getElementById("break-countdown");
    if (!countdown) return;

    const expectedAt = new Date(countdown.dataset.expectedReturnAt).getTime();
    if (!Number.isFinite(expectedAt)) {
      countdown.textContent = "Return time unavailable";
      return;
    }

    const secondsUntilReturn = Math.ceil((expectedAt - Date.now()) / 1000);
    const graceSeconds = Math.max(0, Number(countdown.dataset.graceSeconds) || 0);
    if (secondsUntilReturn > 0) {
      countdown.textContent = `${formatDuration(secondsUntilReturn)} remaining`;
      countdown.dataset.state = "on-time";
    } else if (secondsUntilReturn >= -graceSeconds) {
      countdown.textContent = `Return due · ${formatDuration(Math.abs(secondsUntilReturn))} past deadline`;
      countdown.dataset.state = "return-due";
    } else {
      countdown.textContent = `Overdue · ${formatDuration(Math.abs(secondsUntilReturn) - graceSeconds)}`;
      countdown.dataset.state = "overdue";
    }
  }

  function renderNotifications() {
    const data = state.cache.notificationsData || { notifications: [], unreadCount: 0 };
    const notifications = data.notifications || [];
    const activeBreaks = state.cache.activeBreaks || [];
    const currentBreak = activeBreaks.find((item) => !item.endedAt);
    const rows = notifications.map((item) => `<article class="notification-card ${item.readAt ? "" : "is-unread"}">
      <div class="notification-card-copy">
        <div class="notification-card-meta"><span class="eyebrow">${escapeHtml(String(item.notificationType || "NOTICE").replaceAll("_", " ").toUpperCase())}</span>${item.readAt ? "" : '<span class="badge purple">NEW</span>'}</div>
        <strong>${escapeHtml(item.title)}</strong>
        <p class="muted small">${escapeHtml(item.body)}</p>
        <small class="muted tiny">${escapeHtml(formatDate(item.createdAt))}</small>
      </div>
      ${item.readAt ? '<span class="badge neutral">Read</span>' : `<button class="btn btn-secondary btn-sm" data-action="read-notification" data-id="${item.id}">Mark read</button>`}
    </article>`).join("");
    const activeBreakPanel = currentBreak
      ? `<section class="card active-break-card">
          <div class="card-title-row"><div><div class="eyebrow">CURRENT BREAK</div><h2 class="h2">${escapeHtml(currentBreak.sessionTitle)}</h2></div>${statusBadge(currentBreak.status)}</div>
          <p class="muted small">Group ${escapeHtml(currentBreak.groupCode)} · Started ${escapeHtml(formatDate(currentBreak.startedAt))}</p>
          <div class="active-break-deadline"><span>Time to return</span><strong id="break-countdown" data-expected-return-at="${escapeHtml(currentBreak.expectedReturnAt)}" data-grace-seconds="${Number(currentBreak.breakGraceMinutes || 0) * 60}">Calculating…</strong></div>
          <p class="muted tiny">Expected return: ${escapeHtml(formatDate(currentBreak.expectedReturnAt))}</p>
          <p class="muted tiny">Return to class and scan the same live session QR to confirm your return.</p>
        </section>`
      : `<section class="card active-break-card"><div class="card-title-row"><div><div class="eyebrow">CURRENT BREAK</div><h2 class="h2">No active break</h2></div>${statusBadge("In class")}</div><p class="muted small">When you scan a live session QR to start a break, its countdown and return reminders will appear here.</p></section>`;
    const readAll = Number(data.unreadCount) > 0
      ? '<button class="btn btn-secondary" data-action="read-all-notifications">Mark all as read</button>'
      : "";
    return `${heading("Notifications", "Personal break reminders and attendance notices for your account.", readAll)}
      ${activeBreakPanel}
      <section class="section">
        <div class="section-head"><div><h2 class="h2">Notification history</h2><p class="muted small">${Number(data.unreadCount) || 0} unread · Latest 50 notices</p></div><button class="btn btn-ghost btn-sm" data-action="refresh-page">Refresh</button></div>
        <div class="notification-list">${rows || emptyState("You're all caught up", "New break reminders and return notices will appear here.")}</div>
      </section>`;
  }

  function renderBreakMonitor() {
    const breaks = state.cache.activeBreaks || [];
    const overdue = breaks.filter((item) => item.status === "Overdue").length;
    const returnDue = breaks.filter((item) => item.status === "Return due").length;
    const admin = state.user.role === "admin";
    const rows = breaks.map((item) => `<tr>
      <td><strong>${escapeHtml(item.studentName)}</strong><small class="cell-subtitle">${escapeHtml(item.groupCode)}</small></td>
      <td>${escapeHtml(item.sessionTitle)}</td>
      <td>${escapeHtml(formatDate(item.startedAt))}</td>
      <td>${escapeHtml(formatDate(item.expectedReturnAt))}</td>
      <td>${statusBadge(item.status)}</td>
      <td>${item.status === "Overdue" ? escapeHtml(formatDuration(item.overdueSeconds)) : "—"}</td>
      <td>${admin ? `<button class="btn btn-secondary btn-sm" data-action="confirm-break-return" data-id="${item.breakId}">Confirm return</button>` : '<span class="muted small">Read only</span>'}</td>
    </tr>`).join("");
    return `${heading("Break monitor", admin ? "Review active breaks and confirm a Student return when attendance has been verified." : "Read-only view of active breaks in your assigned groups.")}
      <div class="grid stats-grid">
        ${statCard("Break records", breaks.length, "clock", "Active or awaiting return confirmation")}
        ${statCard("Return due", returnDue, "alert", "Deadline reached", "warning")}
        ${statCard("Overdue", overdue, "alert", "Past grace period", "danger")}
      </div>
      <section class="card">
        <div class="card-title-row"><div><h2 class="h2">Live Student breaks</h2><p class="muted small">Admin and Administration see Academy-wide records; Lecturers see assigned groups only.</p></div><button class="btn btn-ghost btn-sm" data-action="refresh-page">Refresh</button></div>
        ${table(["STUDENT", "SESSION", "STARTED", "EXPECTED RETURN", "STATUS", "OVERDUE BY", "ACTION"], rows, "No active or unconfirmed Student breaks.") }
      </section>`;
  }

  function renderRooms() {
    const rooms = state.cache.rooms || [];
    const rows = rooms.map((room) => `<tr data-status="${escapeHtml(room.status)}">
      <td><strong>${escapeHtml(room.name)}</strong><small class="cell-subtitle">${escapeHtml(room.roomCode)}</small></td>
      <td>${escapeHtml(room.location || "—")}</td>
      <td>${escapeHtml(room.expectedStartTime)}</td>
      <td>${statusBadge(room.status)}</td>
      <td>${statusBadge(room.qrActive ? "QR active" : "Not generated")}</td>
      <td>
        <div class="actions">
          <button class="icon-btn table-action" data-action="edit-room" data-id="${room.id}" title="Edit classroom" aria-label="Edit classroom">${icon("edit", 15)}</button>
          <button class="icon-btn table-action danger-action" data-action="delete-room" data-id="${room.id}" title="Delete classroom" aria-label="Delete classroom">${icon("trash", 15)}</button>
          <button class="btn btn-secondary btn-sm" data-action="generate-room-qr" data-id="${room.id}" ${room.status !== "Active" ? "disabled" : ""}>${room.qrActive ? "Replace / print QR" : "Generate / print QR"}</button>
        </div>
      </td>
    </tr>`);
    return `${heading("Classroom management", "Create, review, edit and remove classrooms. QR codes can be issued separately for active rooms.", `<button class="btn btn-primary" data-action="create-room">${icon("plus", 15)} Add classroom</button>`)}
      <section class="card room-qr-notice"><strong>Admin responsibility</strong><p class="muted small">This CRUD manages classroom records only. It does not manage Student, Intern, Lecturer or Mentor accounts. Rooms with attendance history cannot be permanently deleted; set them to Inactive instead.</p></section>
      ${managementToolbar(rooms, "Search classrooms...")}
      ${table(["CLASSROOM", "LOCATION", "EXPECTED ARRIVAL", "ROOM STATUS", "QR STATUS", "ACTIONS"], rows, "No classrooms yet. Add the first classroom to generate its QR code.")}`;
  }

  function renderTeamAccounts() {
    const accounts = state.cache.teamAccounts || [];
    const rows = accounts.map((account) => `<tr data-status="${escapeHtml(account.status)}">
      <td>${personCell(account.fullName, account.email)}</td>
      <td><span class="badge purple">${roleName(account.role)}</span></td>
      <td>${statusBadge(account.status)}</td>
      <td>
        <div class="actions">
          <button class="icon-btn table-action" data-action="edit-team-account" data-id="${account.id}" title="Edit account" aria-label="Edit account">${icon("edit", 15)}</button>
          <button class="icon-btn table-action danger-action" data-action="delete-team-account" data-id="${account.id}" title="Delete account" aria-label="Delete account" ${Number(account.id) === Number(state.user.id) ? "disabled" : ""}>${icon("trash", 15)}</button>
        </div>
      </td>
    </tr>`);
    return `${heading("Team accounts", "Create and manage Admin, Administration and Staff login accounts.", `<button class="btn btn-primary" data-action="create-team-account">${icon("plus", 15)} Add account</button>`)}
      <section class="card room-qr-notice"><strong>Restricted account directory</strong><p class="muted small">This CRUD includes only Admin, Administration and Staff. Student, Intern, Lecturer and Mentor accounts are intentionally excluded. The last active Admin cannot be removed or deactivated.</p></section>
      ${managementToolbar(accounts, "Search team accounts...")}
      ${table(["TEAM MEMBER", "ROLE", "STATUS", "ACTIONS"], rows, "No team accounts yet.")}`;
  }

  function renderRoleSummary(items) {
    const names = { staff: "Staff", lecturer: "Lecturer", mentor: "Mentor", intern: "Intern", student: "Student" };
    const rows = items.map((item) => `<tr>
      <td><strong>${names[item.role] || escapeHtml(item.role)}</strong></td>
      <td>${escapeHtml(item.activeUsers)}</td>
      <td>${escapeHtml(item.checkIns)}</td>
      <td>${escapeHtml(item.lateCheckIns)}</td>
      <td>${escapeHtml(item.averageMinutesLate)} min</td>
      <td>${Number(item.checkIns) ? Math.round(((Number(item.checkIns) - Number(item.lateCheckIns)) / Number(item.checkIns)) * 100) + "%" : "—"}</td>
    </tr>`);
    return table(["ROLE", "ACTIVE ACCOUNTS", "CHECK-INS", "LATE", "AVG. LATE", "ON-TIME RATE"], rows, "No attendance information for the selected period.");
  }

  function renderRecentCheckIns(records) {
    const rows = records.map((record) => `<tr>
      <td>${personCell(record.fullName, record.email)}</td>
      <td><span class="badge purple">${roleName(record.role)}</span></td>
      <td>${escapeHtml(record.roomName)} · ${escapeHtml(record.roomCode)}</td>
      <td>${escapeHtml(formatDate(record.checkedInAt))}</td>
      <td>${statusBadge(record.status)}</td>
      <td>${record.minutesLate ? `${escapeHtml(record.minutesLate)} min` : "—"}</td>
    </tr>`);
    return table(["PERSON", "ROLE", "CLASSROOM", "CHECKED IN", "STATUS", "LATE BY"], rows, "No recent check-ins.");
  }

  function renderPerformance() {
    const data = state.cache.performance || { totals: {}, byRole: [], recentCheckIns: [] };
    const totals = data.totals || {};
    return `${heading("Attendance review", "Read-only attendance and punctuality review across Staff, Lecturers, Mentors, Interns and Students.")}
      <div class="grid stats-grid">
        ${statCard("Active accounts", totals.activeUsers ?? 0, "users", "Monitored roles")}
        ${statCard("Check-ins", totals.checkIns ?? 0, "clipboard", "Last 30 days")}
        ${statCard("On time", totals.onTimeCheckIns ?? 0, "check", "Recorded on time", "success")}
        ${statCard("Late", totals.lateCheckIns ?? 0, "clock", "Recorded late", "warning")}
      </div>
      <section class="card section"><div class="card-title-row"><div><h2 class="h2">Performance by role</h2><p class="muted tiny">Last 30 days · Based on recorded check-ins</p></div><span class="badge purple">READ ONLY</span></div>${renderRoleSummary(data.byRole || [])}</section>
      <section class="card section"><div class="card-title-row"><h2 class="h2">Recent attendance</h2><span class="muted tiny">Latest 250 records</span></div>${renderRecentCheckIns(data.recentCheckIns || [])}</section>`;
  }

  function formatClock(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  const DEMO_ATTENDANCE_STORAGE_KEY = "smart-checkin-demo-attendance-v1";

  function demoAttendanceSeed() {
    return [
      { id: "demo-1", name: "Mia Harper", email: "mia.harper@student.example.test", role: "student", date: "2026-12-03", room: "Design Lab", expected: "09:00", checkedIn: "08:56", status: "Present", minutesLate: 0 },
      { id: "demo-2", name: "Noah Bennett", email: "noah.bennett@student.example.test", role: "student", date: "2026-12-03", room: "Design Lab", expected: "09:00", checkedIn: "09:08", status: "Late", minutesLate: 8 },
      { id: "demo-3", name: "Ava Collins", email: "ava.collins@student.example.test", role: "student", date: "2026-12-03", room: "Studio 2", expected: "09:00", checkedIn: "08:53", status: "Present", minutesLate: 0 },
      { id: "demo-4", name: "Ethan Brooks", email: "ethan.brooks@student.example.test", role: "student", date: "2026-12-03", room: "Studio 2", expected: "09:00", checkedIn: "09:17", status: "Late", minutesLate: 17 },
      { id: "demo-5", name: "Olivia Reed", email: "olivia.reed@student.example.test", role: "student", date: "2026-12-02", room: "Design Lab", expected: "09:00", checkedIn: "08:59", status: "Present", minutesLate: 0 },
      { id: "demo-6", name: "Liam Foster", email: "liam.foster@student.example.test", role: "student", date: "2026-12-02", room: "Studio 2", expected: "09:00", checkedIn: "09:04", status: "Late", minutesLate: 4 },
      { id: "demo-7", name: "Sofia Murphy", email: "sofia.murphy@lecturer.example.test", role: "lecturer", date: "2026-12-03", room: "Design Lab", expected: "09:00", checkedIn: "08:48", status: "Present", minutesLate: 0 },
      { id: "demo-8", name: "James Cooper", email: "james.cooper@lecturer.example.test", role: "lecturer", date: "2026-12-02", room: "Studio 2", expected: "09:00", checkedIn: "09:11", status: "Late", minutesLate: 11 },
      { id: "demo-9", name: "Grace Peterson", email: "grace.peterson@mentor.example.test", role: "mentor", date: "2026-12-03", room: "Design Lab", expected: "09:00", checkedIn: "08:52", status: "Present", minutesLate: 0 },
      { id: "demo-10", name: "Lucas Ward", email: "lucas.ward@mentor.example.test", role: "mentor", date: "2026-12-02", room: "Studio 2", expected: "09:00", checkedIn: "09:06", status: "Late", minutesLate: 6 },
      { id: "demo-11", name: "Chloe Price", email: "chloe.price@intern.example.test", role: "intern", date: "2026-12-03", room: "Design Lab", expected: "09:00", checkedIn: "08:57", status: "Present", minutesLate: 0 },
      { id: "demo-12", name: "Henry Ross", email: "henry.ross@intern.example.test", role: "intern", date: "2026-12-02", room: "Studio 2", expected: "09:00", checkedIn: "09:14", status: "Late", minutesLate: 14 },
      { id: "demo-13", name: "Ella Bailey", email: "ella.bailey@staff.example.test", role: "staff", date: "2026-12-03", room: "Design Lab", expected: "09:00", checkedIn: "08:45", status: "Present", minutesLate: 0 },
      { id: "demo-14", name: "Jack Turner", email: "jack.turner@staff.example.test", role: "staff", date: "2026-12-02", room: "Studio 2", expected: "09:00", checkedIn: "09:03", status: "Late", minutesLate: 3 },
      { id: "demo-15", name: "Amelia Hayes", email: "amelia.hayes@student.example.test", role: "student", date: "2026-12-01", room: "Design Lab", expected: "09:00", checkedIn: "08:54", status: "Present", minutesLate: 0 },
      { id: "demo-16", name: "Benjamin Gray", email: "benjamin.gray@student.example.test", role: "student", date: "2026-12-01", room: "Studio 2", expected: "09:00", checkedIn: "09:12", status: "Late", minutesLate: 12 },
      { id: "demo-17", name: "Isabella James", email: "isabella.james@lecturer.example.test", role: "lecturer", date: "2026-12-01", room: "Design Lab", expected: "09:00", checkedIn: "08:58", status: "Present", minutesLate: 0 },
      { id: "demo-18", name: "Daniel Scott", email: "daniel.scott@mentor.example.test", role: "mentor", date: "2026-12-01", room: "Studio 2", expected: "09:00", checkedIn: "09:09", status: "Late", minutesLate: 9 },
      { id: "demo-19", name: "Lily Morgan", email: "lily.morgan@intern.example.test", role: "intern", date: "2026-12-01", room: "Design Lab", expected: "09:00", checkedIn: "08:51", status: "Present", minutesLate: 0 },
      { id: "demo-20", name: "Alexander Bell", email: "alexander.bell@staff.example.test", role: "staff", date: "2026-12-01", room: "Studio 2", expected: "09:00", checkedIn: "09:07", status: "Late", minutesLate: 7 },
    ];
  }

  function readDemoAttendance() {
    try {
      const saved = window.localStorage.getItem(DEMO_ATTENDANCE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Fall back to the original sample records when browser storage is unavailable.
    }
    const seed = demoAttendanceSeed();
    persistDemoAttendance(seed);
    return seed;
  }

  function persistDemoAttendance(records) {
    state.cache.demoAttendanceRecords = records;
    try {
      window.localStorage.setItem(DEMO_ATTENDANCE_STORAGE_KEY, JSON.stringify(records));
    } catch {
      toast("Demo changes are available only until this page is closed because browser storage is unavailable.", true);
    }
  }

  function attendanceModeSwitch(mode) {
    return `<div class="attendance-mode-switch" role="group" aria-label="Attendance history mode">
      <button type="button" class="btn ${mode === "live" ? "btn-primary" : "btn-secondary"}" data-action="set-attendance-mode" data-mode="live">Live records</button>
      <button type="button" class="btn ${mode === "demo" ? "btn-primary" : "btn-secondary"}" data-action="set-attendance-mode" data-mode="demo">Demo records</button>
    </div>`;
  }

  function renderAttendanceHistory() {
    const mode = state.cache.attendanceMode || "live";
    if (mode === "demo") return renderDemoAttendanceHistory();

    const records = state.cache.attendanceRecords || [];
    const liveError = state.cache.attendanceLoadError || "";
    const presentCount = records.filter((record) => record.status === "Present").length;
    const lateCount = records.filter((record) => record.status === "Late").length;
    const uniquePeople = new Set(records.map((record) => record.userId)).size;
    const rows = records.map((record) => `<tr data-attendance-row data-role="${escapeHtml(record.role)}" data-status="${escapeHtml(record.status.toLowerCase())}">
      <td>${formatCalendarDate(record.attendanceDate)}</td>
      <td>${personCell(record.fullName, record.email)}</td>
      <td><span class="badge purple">${roleName(record.role)}</span></td>
      <td>${escapeHtml(record.roomName)} <small class="cell-subtitle">${escapeHtml(record.roomCode)}</small></td>
      <td>${formatClock(record.expectedAt)}</td>
      <td><strong>${formatClock(record.checkedInAt)}</strong></td>
      <td>${statusBadge(record.status)}</td>
      <td>${record.minutesLate ? `${escapeHtml(record.minutesLate)} min` : "—"}</td>
      <td><span class="badge ${record.source === "Manual" ? "warning" : "neutral"}">${escapeHtml(record.source)}</span></td>
      <td><div class="actions">
        <button class="icon-btn table-action" data-action="edit-attendance" data-id="${record.id}" title="Correct attendance" aria-label="Correct attendance">${icon("edit", 15)}</button>
        <button class="icon-btn table-action danger-action" data-action="delete-attendance" data-id="${record.id}" title="Delete attendance" aria-label="Delete attendance">${icon("trash", 15)}</button>
      </div></td>
    </tr>`);

    return `${heading("Attendance History", "Real PostgreSQL check-ins. Use this view to correct actual attendance records.", `<button class="btn btn-primary" data-action="create-attendance">${icon("plus", 15)} Add attendance</button>`)}
      ${attendanceModeSwitch(mode)}
      ${liveError ? "<section class=\"card demo-attendance-banner\"><div><strong>LIVE RECORDS COULD NOT BE LOADED</strong><p>" + escapeHtml(liveError) + " You can still use Demo Records. Check the database connection and server logs before editing live attendance.</p></div><span class=\"badge warning\">DATABASE</span></section>" : ""}
      <section class="card demo-attendance-banner">
        <div><strong>LIVE ATTENDANCE RECORDS</strong><p>These entries are stored in PostgreSQL. Manual changes require a reason and are recorded in the immutable Audit Log.</p></div>
        <span class="badge success">REAL DATA</span>
      </section>
      <div class="grid stats-grid">
        ${statCard("Visits recorded", records.length, "clipboard", "Loaded records · max 1,000")}
        ${statCard("Unique people", uniquePeople, "users", "Across five Academy roles")}
        ${statCard("Present", presentCount, "check", "On-time attendance", "success")}
        ${statCard("Late arrivals", lateCount, "clock", "Late attendance", "warning")}
      </div>
      <div class="demo-attendance-toolbar">
        <div class="search-wrap">${icon("search", 16)}<input class="field" id="attendance-search" type="search" placeholder="Search name, email or classroom..." autocomplete="off" /></div>
        <select class="select" id="attendance-role-filter" aria-label="Filter by role">
          <option value="all">All roles</option><option value="student">Students</option><option value="lecturer">Lecturers</option><option value="mentor">Mentors</option><option value="intern">Interns</option><option value="staff">Staff</option>
        </select>
        <select class="select" id="attendance-status-filter" aria-label="Filter by attendance status">
          <option value="all">All statuses</option><option value="present">Present</option><option value="late">Late</option>
        </select>
        <div class="demo-attendance-count"><strong>${records.length}</strong> records · <span data-attendance-visible-count>${records.length} shown</span></div>
      </div>
      ${table(["DATE", "PERSON", "ROLE", "CLASSROOM", "EXPECTED", "CHECK-IN", "STATUS", "LATE BY", "SOURCE", "ACTIONS"], rows, "No real check-ins yet. Use Add attendance to record a verified missed check-in.")}`;
  }

  function renderDemoAttendanceHistory() {
    const records = state.cache.demoAttendanceRecords || [];
    const presentCount = records.filter((record) => record.status === "Present").length;
    const lateCount = records.filter((record) => record.status === "Late").length;
    const uniquePeople = new Set(records.map((record) => record.email)).size;
    const rows = records.map((record) => `<tr data-attendance-row data-role="${escapeHtml(record.role)}" data-status="${escapeHtml(record.status.toLowerCase())}">
      <td>${formatCalendarDate(record.date)}</td>
      <td>${personCell(record.name, record.email)}</td>
      <td><span class="badge purple">${roleName(record.role)}</span></td>
      <td>${escapeHtml(record.room)}</td>
      <td>${escapeHtml(record.expected)}</td>
      <td><strong>${escapeHtml(record.checkedIn)}</strong></td>
      <td>${statusBadge(record.status)}</td>
      <td>${record.minutesLate ? `${escapeHtml(record.minutesLate)} min` : "—"}</td>
      <td><span class="badge warning">DEMO</span></td>
      <td><div class="actions">
        <button class="icon-btn table-action" data-action="edit-demo-attendance" data-id="${escapeHtml(record.id)}" title="Edit demo attendance" aria-label="Edit demo attendance">${icon("edit", 15)}</button>
        <button class="icon-btn table-action danger-action" data-action="delete-demo-attendance" data-id="${escapeHtml(record.id)}" title="Delete demo attendance" aria-label="Delete demo attendance">${icon("trash", 15)}</button>
      </div></td>
    </tr>`);

    return `${heading("Attendance History · Demo", "Fictional sample people for UI demonstrations and CRUD testing. Changes stay in this browser and never touch PostgreSQL.", `<button class="btn btn-secondary" data-action="reset-demo-attendance">${icon("refresh", 15)} Reset samples</button><button class="btn btn-primary" data-action="create-demo-attendance">${icon("plus", 15)} Add demo visit</button>`)}
      ${attendanceModeSwitch("demo")}
      <section class="card demo-attendance-banner">
        <div><strong>DEMO DATA · FICTIONAL PEOPLE</strong><p>These sample Students, Lecturers, Mentors, Interns and Staff are not real Academy accounts. Create, edit and delete their attendance freely to test the interface.</p></div>
        <span class="badge warning">MOCK ONLY</span>
      </section>
      <div class="grid stats-grid">
        ${statCard("Visits recorded", records.length, "clipboard", "Browser demo records")}
        ${statCard("Unique people", uniquePeople, "users", "Across five roles")}
        ${statCard("Present", presentCount, "check", "Sample on-time records", "success")}
        ${statCard("Late arrivals", lateCount, "clock", "Sample late records", "warning")}
      </div>
      <div class="demo-attendance-toolbar">
        <div class="search-wrap">${icon("search", 16)}<input class="field" id="attendance-search" type="search" placeholder="Search fake name, email or classroom..." autocomplete="off" /></div>
        <select class="select" id="attendance-role-filter" aria-label="Filter by role">
          <option value="all">All roles</option><option value="student">Students</option><option value="lecturer">Lecturers</option><option value="mentor">Mentors</option><option value="intern">Interns</option><option value="staff">Staff</option>
        </select>
        <select class="select" id="attendance-status-filter" aria-label="Filter by attendance status">
          <option value="all">All statuses</option><option value="present">Present</option><option value="late">Late</option>
        </select>
        <div class="demo-attendance-count"><strong>${records.length}</strong> records · <span data-attendance-visible-count>${records.length} shown</span></div>
      </div>
      ${table(["DATE", "PERSON", "ROLE", "CLASSROOM", "EXPECTED", "CHECK-IN", "STATUS", "LATE BY", "SOURCE", "ACTIONS"], rows, "No demo attendance yet. Add a demo visit to test CRUD.")}`;
  }

  function filterAttendanceHistory() {
    const search = (document.getElementById("attendance-search")?.value || "").trim().toLowerCase();
    const role = document.getElementById("attendance-role-filter")?.value || "all";
    const status = document.getElementById("attendance-status-filter")?.value || "all";
    const rows = [...document.querySelectorAll("[data-attendance-row]")];
    let visible = 0;

    rows.forEach((row) => {
      const matchesSearch = row.textContent.toLowerCase().includes(search);
      const matchesRole = role === "all" || row.dataset.role === role;
      const matchesStatus = status === "all" || row.dataset.status === status;
      row.hidden = !(matchesSearch && matchesRole && matchesStatus);
      if (!row.hidden) visible += 1;
    });

    const counter = document.querySelector("[data-attendance-visible-count]");
    if (counter) counter.textContent = `${visible} shown`;
  }

  function renderPage() {
    if (state.loading && !state.cache[state.page]) {
      return `${heading(labels[state.page]?.[0] || "Workspace", "Loading Academy data…")}<div class="loading-line"><span></span></div>`;
    }

    if (state.pageError) {
      return `${heading(labels[state.page]?.[0] || "Workspace", "This page could not load its latest data.")}${emptyState(
        "Unable to load data",
        escapeHtml(state.pageError),
        '<button class="btn btn-primary" type="button" data-action="refresh-page">Try again</button>'
      )}`;
    }

    switch (state.page) {
      case "overview": return renderOverview();
      case "rooms": return renderRooms();
      case "team-accounts": return renderTeamAccounts();
      case "performance": return renderPerformance();
      case "my-attendance": return renderMyAttendance();
      case "notifications": return renderNotifications();
      case "break-monitor": return renderBreakMonitor();
      case "attendance-history": return renderAttendanceHistory();
      case "management": return renderManagement();
      case "students": return renderStudents();
      case "lecturers": return renderLecturers();
      case "courses": return renderCourses();
      case "groups": return renderGroups();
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

  function formatCalendarDate(value) {
    if (!value) return "—";
    const raw = String(value).slice(0, 10);
    const parts = raw.split("-").map(Number);
    if (parts.length !== 3 || parts.some((part) => !Number.isInteger(part))) return escapeHtml(value);
    const [year, month, day] = parts;
    return new Date(year, month - 1, day).toLocaleDateString([], {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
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
    if (page === "overview") {
      if (user.role === "admin") {
        const data = await api("/api/rooms");
        state.cache.rooms = data.rooms || [];
      } else if (user.role === "administration") {
        state.cache.performance = await api("/api/performance/overview");
      } else {
        const data = await api("/api/room-attendance/mine");
        state.cache.myAttendance = data.records || [];
      }
      return;
    }
    if (page === "rooms") {
      const data = await api("/api/rooms");
      state.cache.rooms = data.rooms || [];
    }
    if (page === "students") {
      const [students, groups] = await Promise.all([api("/api/students"), api("/api/groups")]);
      state.cache.students = Array.isArray(students) ? students : students.students || [];
      state.cache.groups = Array.isArray(groups) ? groups : groups.groups || [];
    }
    if (page === "groups") {
      const [groups, courses, lecturers] = await Promise.all([
        api("/api/groups"), api("/api/courses"), api("/api/lecturers"),
      ]);
      state.cache.groups = Array.isArray(groups) ? groups : groups.groups || [];
      state.cache.courses = Array.isArray(courses) ? courses : courses.courses || [];
      state.cache.lecturers = Array.isArray(lecturers) ? lecturers : lecturers.lecturers || [];
    }
    if (page === "courses") {
      const courses = await api("/api/courses");
      state.cache.courses = Array.isArray(courses) ? courses : courses.courses || [];
    }
    if (page === "lecturers") {
      const lecturers = await api("/api/lecturers");
      state.cache.lecturers = Array.isArray(lecturers) ? lecturers : lecturers.lecturers || [];
    }
    if (page === "users") {
      const users = await api("/api/users");
      state.cache.users = Array.isArray(users) ? users : users.users || [];
    }
    if (page === "sessions") {
      const [sessions, groups] = await Promise.all([
        api("/api/attendance/sessions"), api("/api/groups"),
      ]);
      state.cache.sessions = Array.isArray(sessions) ? sessions : sessions.sessions || [];
      state.cache.groups = Array.isArray(groups) ? groups : groups.groups || [];
    }
    if (page === "team-accounts") {
      const data = await api("/api/admin/accounts");
      state.cache.teamAccounts = data.accounts || [];
    }
    if (page === "attendance-history") {
      // Prepare fictional records before any database request so Demo mode always works.
      if (!state.cache.demoAttendanceRecords) {
        state.cache.demoAttendanceRecords = readDemoAttendance();
      }
      if (!state.cache.attendanceMode) state.cache.attendanceMode = "demo";

      state.cache.attendanceRecords = state.cache.attendanceRecords || [];
      state.cache.attendanceOptions = state.cache.attendanceOptions || { people: [], rooms: [] };

      // A failed live endpoint must not block the Attendance page or Demo Records.
      const [historyResult, optionsResult] = await Promise.allSettled([
        api("/api/admin/attendance"),
        api("/api/admin/attendance/options"),
      ]);
      const liveErrors = [];

      if (historyResult.status === "fulfilled") {
        state.cache.attendanceRecords = historyResult.value.records || [];
      } else {
        state.cache.attendanceRecords = [];
        liveErrors.push(historyResult.reason?.message || "Could not load live attendance records.");
      }

      if (optionsResult.status === "fulfilled") {
        state.cache.attendanceOptions = optionsResult.value || { people: [], rooms: [] };
      } else {
        state.cache.attendanceOptions = { people: [], rooms: [] };
        liveErrors.push(optionsResult.reason?.message || "Could not load attendance form options.");
      }

      state.cache.attendanceLoadError = liveErrors.join(" ");
    }
    if (page === "performance") {
      state.cache.performance = await api("/api/performance/overview");
    }
    if (page === "my-attendance") {
      const [roomData, sessionData] = await Promise.all([
        api("/api/room-attendance/mine"),
        api("/api/attendance/mine"),
      ]);
      state.cache.myAttendance = roomData.records || [];
      state.cache.mySessionAttendance = Array.isArray(sessionData) ? sessionData : sessionData.records || [];
    }
    if (page === "break-monitor") {
      const data = await api("/api/breaks/active");
      state.cache.activeBreaks = data.breaks || [];
    }
    if (page === "notifications") {
      const [notifications, breaks] = await Promise.all([
        api("/api/notifications"),
        api("/api/breaks/active"),
      ]);
      state.cache.notificationsData = notifications;
      state.cache.activeBreaks = breaks.breaks || [];
    }
    if (page === "profile") {
      state.cache.profile = await api("/api/profile");
      state.user = state.cache.profile.profile;
      applyTheme(state.user.theme);
    }
  }

  async function navigate(page) {
    const allowedPages = navigation().flatMap((section) => section.items.map((item) => item[0]));
    if (!allowedPages.includes(page)) return;
    if (page !== "qr-session") stopQrMonitoring();
    if (page !== "checkin") stopCamera();
    clearInterval(state.breakPollTimer);
    clearInterval(state.breakCountdownTimer);
    state.breakPollTimer = null;
    state.breakCountdownTimer = null;
    state.page = page;
    state.pageError = "";
    state.loading = true;
    renderShell(renderPage());
    try {
      await loadPageData(page);
    } catch (error) {
      state.pageError = error?.message || "An unexpected error occurred while loading this page."; 
    } finally {
      state.loading = false;
      renderShell(renderPage());
      if (page === "qr-session") drawQrCode();
      if (page === "notifications") {
        updateBreakCountdown();
        state.breakCountdownTimer = setInterval(updateBreakCountdown, 1000);
      }
      if (page === "notifications" || page === "break-monitor") {
        state.breakPollTimer = setInterval(async () => {
          if (state.page !== page || document.hidden) return;
          try {
            await loadPageData(page);
            if (state.page === page) renderShell(renderPage());
          } catch (error) {
            toast(error.message, true);
          }
        }, 30000);
      }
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
    if (state.refreshRoomsAfterQrModal) {
      state.refreshRoomsAfterQrModal = false;
      void navigate(state.page);
    }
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
      formFields.push(selectField("Group", "group", groupOptions, record?.group || "Unassigned"));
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
      const lecturerOptions = [["Unassigned", "Unassigned"], ...(state.cache.lecturers || []).map((l) => [l.name, l.name])];
      formFields.push(selectField("Lecturer", "lecturer", lecturerOptions, record?.lecturer || "Unassigned"));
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
    const studentOptions = (state.cache.students || []).map((student) => [student.id, `${student.name} · ${student.studentId}`]);
    const lecturerOptions = (state.cache.lecturers || []).map((lecturer) => [lecturer.id, `${lecturer.name} · ${lecturer.email}`]);
    showModal(`
      <form class="modal" data-form="account">
        <div class="modal-head"><div><div class="eyebrow">ACCESS MANAGEMENT</div><h2 class="h2">Create user account</h2></div><button type="button" class="icon-btn" data-action="close-modal">${icon("close")}</button></div>
        <p class="muted small">Link a login to an existing student or lecturer record. Staff accounts are provisioned separately.</p>
        ${selectField("Account role", "role", [["student", "Student"], ["lecturer", "Lecturer"]], "student")}
        <div id="account-profile-field">${selectField("Student profile", "studentId", studentOptions, studentOptions[0]?.[0])}</div>
        ${field("Initial password", "password", "", "password", 'required minlength="12" autocomplete="new-password"')}
        <p class="field-help">Minimum 12 characters. Share the initial password securely with the account owner.</p>
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">Create account</button></div>
      </form>`);
    const form = modal.querySelector('[data-form="account"]');
    form.dataset.studentOptions = JSON.stringify(studentOptions);
    form.dataset.lecturerOptions = JSON.stringify(lecturerOptions);
  }

  function dateTimeLocalValue(value) {
    const date = value ? new Date(value) : new Date();
    if (Number.isNaN(date.getTime())) return "";
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }

  function openAttendanceForm(id = null) {
    const records = state.cache.attendanceRecords || [];
    const options = state.cache.attendanceOptions || { people: [], rooms: [] };
    const record = id ? records.find((item) => Number(item.id) === Number(id)) : null;
    if (id && !record) {
      toast("Attendance record was not found. Refresh the history and try again.", true);
      return;
    }

    const editing = Boolean(record);
    const peopleOptions = (options.people || []).map((person) => [
      person.id,
      `${person.fullName} · ${roleName(person.role)} · ${person.email}`,
    ]);
    const roomList = [...(options.rooms || [])];
    if (editing && !roomList.some((room) => Number(room.id) === Number(record.roomId))) {
      roomList.push({ id: record.roomId, name: record.roomName, roomCode: record.roomCode, expectedStartTime: formatClock(record.expectedAt), inactive: true });
    }
    const roomOptions = roomList.map((room) => [
      room.id,
      `${room.name} · ${room.roomCode}${room.inactive ? " · INACTIVE" : ""}`,
    ]);

    if (!editing && (!peopleOptions.length || !roomOptions.length)) {
      toast("An active Academy account and an active classroom are required before adding attendance.", true);
      return;
    }
    if (editing && !roomOptions.length) {
      toast("No classroom options are available.", true);
      return;
    }

    showModal(`
      <form class="modal" data-form="attendance-record" ${editing ? `data-id="${record.id}"` : ""}>
        <div class="modal-head"><div><div class="eyebrow">ATTENDANCE MANAGEMENT</div><h2 class="h2">${editing ? "Correct attendance" : "Add missed attendance"}</h2></div><button type="button" class="icon-btn" data-action="close-modal">${icon("close")}</button></div>
        ${editing
          ? `<section class="card"><strong>${escapeHtml(record.fullName)}</strong><p class="muted tiny">${escapeHtml(record.email)} · ${roleName(record.role)}</p></section>`
          : selectField("Academy member", "userId", peopleOptions, peopleOptions[0]?.[0])}
        ${selectField("Classroom", "roomId", roomOptions, record?.roomId || roomOptions[0]?.[0])}
        ${field("Check-in date and time · local timezone", "checkedInAt", dateTimeLocalValue(record?.checkedInAt), "datetime-local", "required")}
        ${selectField("Attendance status", "status", [
          ["Automatic", "Automatic (based on room arrival time)"],
          ["Present", "Present"],
          ["Late", "Late"],
        ], "Automatic")}
        <label class="field-label" for="attendance-reason">Reason for ${editing ? "correction" : "manual entry"}</label>
        <textarea class="field" id="attendance-reason" name="reason" rows="3" minlength="5" maxlength="500" required placeholder="${editing ? "Explain why this attendance record is being corrected..." : "Example: Student attended class but forgot to scan the classroom QR..."}"></textarea>
        <p class="muted tiny">Use manual entry only after confirming the person attended in person. The record will be marked Manual; your reason and previous values are saved in the immutable Audit Log. Dates are evaluated using Asia/Yerevan.</p>
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">${editing ? "Save correction" : "Create attendance"}</button></div>
      </form>`);
  }

  async function deleteAttendanceRecord(id) {
    const record = (state.cache.attendanceRecords || []).find((item) => Number(item.id) === Number(id));
    if (!record) {
      toast("Attendance record was not found.", true);
      return;
    }
    if (!window.confirm(`Delete the attendance entry for ${record.fullName} at ${record.roomName}?`)) return;
    const reason = window.prompt("Required: explain why this attendance record is being deleted (5–500 characters).");
    if (reason === null) return;
    if (reason.trim().length < 5 || reason.trim().length > 500) {
      toast("Enter a deletion reason between 5 and 500 characters.", true);
      return;
    }

    try {
      await api(`/api/admin/attendance/${id}`, {
        method: "DELETE",
        body: JSON.stringify({ reason: reason.trim() }),
      });
      await navigate("attendance-history");
      toast("Attendance record deleted and logged.");
    } catch (error) {
      toast(error.message, true);
    }
  }

  function demoTimeToMinutes(value) {
    const match = /^(?:([01]?[0-9]|2[0-3])):([0-5][0-9])$/.exec(String(value || ""));
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
  }

  function openDemoAttendanceForm(id = null) {
    const records = state.cache.demoAttendanceRecords || [];
    const record = id ? records.find((item) => String(item.id) === String(id)) : null;
    if (id && !record) {
      toast("Demo attendance record was not found.", true);
      return;
    }

    const people = [...new Map(demoAttendanceSeed().map((item) => [item.email, {
      name: item.name, email: item.email, role: item.role,
    }])).values()];
    const peopleOptions = people.map((person) => [
      person.email,
      `${person.name} · ${roleName(person.role)}`,
    ]);
    const rooms = [...new Set(demoAttendanceSeed().map((item) => item.room))];
    const roomOptions = rooms.map((room) => [room, room]);

    showModal(`
      <form class="modal" data-form="demo-attendance" ${record ? `data-id="${escapeHtml(record.id)}"` : ""}>
        <div class="modal-head"><div><div class="eyebrow">DEMO DATA ONLY</div><h2 class="h2">${record ? "Edit demo visit" : "Add demo visit"}</h2></div><button type="button" class="icon-btn" data-action="close-modal">${icon("close")}</button></div>
        ${selectField("Fictional person", "email", peopleOptions, record?.email || peopleOptions[0]?.[0])}
        ${field("Attendance date", "date", record?.date || new Date().toISOString().slice(0, 10), "date", "required")}
        ${selectField("Classroom", "room", roomOptions, record?.room || roomOptions[0]?.[0])}
        ${field("Expected arrival", "expected", record?.expected || "09:00", "time", "required")}
        ${field("Check-in time", "checkedIn", record?.checkedIn || "09:00", "time", "required")}
        ${selectField("Status", "status", [["Automatic", "Automatic (calculate from time)"], ["Present", "Present"], ["Late", "Late"]], "Automatic")}
        <p class="muted tiny">These are fictional sample profiles. Demo changes are saved in this browser only and never create or update PostgreSQL records.</p>
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">${record ? "Save demo changes" : "Add demo visit"}</button></div>
      </form>`);
  }

  function isHtmlForm(candidate) {
    return Boolean(
      candidate &&
      candidate.nodeType === 1 &&
      candidate.tagName === "FORM" &&
      candidate.namespaceURI === "http://www.w3.org/1999/xhtml" &&
      candidate.ownerDocument === document
    );
  }

  function getFormValues(form) {
    if (!isHtmlForm(form)) {
      const received = form?.tagName || form?.constructor?.name || typeof form;
      throw new TypeError(`Form submission handler expected an HTMLFormElement; received ${received}.`);
    }

    // FormData is only constructed from the verified native form element.
    // This preserves standard browser handling for successful form controls.
    return Object.fromEntries(new FormData(form).entries());
  }

  function saveDemoAttendanceForm(form) {
    const data = getFormValues(form);
    const records = [...(state.cache.demoAttendanceRecords || [])];
    const person = [...new Map(demoAttendanceSeed().map((item) => [item.email, {
      name: item.name, email: item.email, role: item.role,
    }])).values()].find((item) => item.email === data.email);
    if (!person) {
      toast("Choose one of the fictional sample people.", true);
      return false;
    }

    const expectedMinutes = demoTimeToMinutes(data.expected);
    const checkedMinutes = demoTimeToMinutes(data.checkedIn);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date) ||
        expectedMinutes === null || checkedMinutes === null) {
      toast("Enter a valid date and both times.", true);
      return false;
    }

    const duplicate = records.find((item) =>
      String(item.id) !== String(form.dataset.id || "") &&
      item.email === person.email && item.room === data.room && item.date === data.date
    );
    if (duplicate) {
      toast("This fictional person already has a demo visit for that room and date.", true);
      return false;
    }

    const calculatedLate = Math.max(0, checkedMinutes - expectedMinutes);
    const status = data.status === "Automatic"
      ? (calculatedLate > 0 ? "Late" : "Present")
      : data.status;
    if (!["Present", "Late"].includes(status)) {
      toast("Choose Automatic, Present or Late.", true);
      return false;
    }
    const minutesLate = status === "Late" ? Math.max(1, calculatedLate) : 0;

    const updated = {
      id: form.dataset.id || `demo-${Date.now()}`,
      ...person,
      date: data.date,
      room: data.room,
      expected: data.expected,
      checkedIn: data.checkedIn,
      status,
      minutesLate,
    };

    const index = records.findIndex((item) => String(item.id) === String(updated.id));
    if (index >= 0) records[index] = updated;
    else records.unshift(updated);

    persistDemoAttendance(records);
    closeModal();
    renderShell(renderPage());
    toast(index >= 0 ? "Demo visit updated." : "Demo visit added.");
    return true;
  }

  function resetDemoAttendance() {
    if (!window.confirm("Restore the original 20 fictional attendance examples? Your current browser-only demo edits will be replaced.")) return;
    persistDemoAttendance(demoAttendanceSeed());
    renderShell(renderPage());
    toast("The original fictional demo records have been restored.");
  }

  function deleteDemoAttendance(id) {
    const records = state.cache.demoAttendanceRecords || [];
    const record = records.find((item) => String(item.id) === String(id));
    if (!record) {
      toast("Demo visit was not found.", true);
      return;
    }
    if (!window.confirm(`Delete the fictional visit for ${record.name}?`)) return;
    persistDemoAttendance(records.filter((item) => String(item.id) !== String(id)));
    renderShell(renderPage());
    toast("Demo visit deleted. Live attendance was not changed.");
  }

  function openSessionForm() {
    const groups = state.cache.groups || [];
    const groupOptions = groups.map((group) => [group.id, `${group.groupId} · ${group.program}`]);
    const now = new Date();
    const start = new Date(now.getTime() + 10 * 60000);
    const end = new Date(start.getTime() + 90 * 60000);
    const localValue = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0,16);

    showModal(`
      <form class="modal" data-form="session">
        <div class="modal-head"><div><div class="eyebrow">CLASS OPERATIONS</div><h2 class="h2">Create session</h2></div><button type="button" class="icon-btn" data-action="close-modal">${icon("close")}</button></div>
        ${field("Session title", "title", "", "text", "required maxlength=\"160\"")}
        ${selectField("Group", "groupId", groupOptions, groupOptions[0]?.[0])}
        ${field("Starts at", "startsAt", localValue(start), "datetime-local", "required")}
        ${field("Ends at", "endsAt", localValue(end), "datetime-local", "required")}
        ${selectField("QR rotation", "qrRotationSeconds", [[30,"30 seconds"],[45,"45 seconds"],[60,"60 seconds"]], "30")}
        <div class="section-head"><div><h3 class="h3">Break policy</h3><p class="muted small">Defaults are 10 minutes, a reminder 2 minutes before return and a 2-minute grace period.</p></div></div>
        ${field("Break allowance (minutes)", "breakDurationMinutes", "10", "number", 'required min="1" max="60"')}
        ${field("Reminder before return (minutes)", "breakReminderMinutes", "2", "number", 'required min="0" max="15"')}
        ${field("Grace period (minutes)", "breakGraceMinutes", "2", "number", 'required min="0" max="15"')}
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

  function openBreakReturnForm(breakId) {
    const item = (state.cache.activeBreaks || []).find((record) => Number(record.breakId) === Number(breakId));
    if (!item) {
      toast("Break record was not found. Refresh the monitor and try again.", true);
      return;
    }
    showModal(`
      <form class="modal" data-form="break-return" data-id="${item.breakId}">
        <div class="modal-head"><div><div class="eyebrow">MANUAL RETURN CONFIRMATION</div><h2 class="h2">${escapeHtml(item.studentName)}</h2></div><button type="button" class="icon-btn" data-action="close-modal">${icon("close")}</button></div>
        <p class="muted small">${escapeHtml(item.sessionTitle)} · ${escapeHtml(item.groupCode)}</p>
        ${field("Actual return time", "returnedAt", dateTimeLocalValue(new Date()), "datetime-local", "required")}
        <label class="field-label" for="form-reason">Reason for manual confirmation</label>
        <textarea id="form-reason" name="reason" required minlength="5" maxlength="500" placeholder="Describe how the Student's return was verified."></textarea>
        <p class="field-help">This action updates the break record and writes an audit event.</p>
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">Confirm return</button></div>
      </form>`);
  }

  async function markNotificationRead(id) {
    try {
      await api(`/api/notifications/${id}/read`, { method: "PATCH" });
      const data = state.cache.notificationsData || { notifications: [], unreadCount: 0 };
      data.notifications = (data.notifications || []).map((item) =>
        Number(item.id) === Number(id) ? { ...item, readAt: new Date().toISOString() } : item
      );
      data.unreadCount = Math.max(0, Number(data.unreadCount || 0) - 1);
      state.cache.notificationsData = data;
      renderShell(renderPage());
    } catch (error) {
      toast(error.message, true);
    }
  }

  async function markAllNotificationsRead() {
    try {
      await api("/api/notifications/read-all", { method: "POST" });
      const data = state.cache.notificationsData || { notifications: [], unreadCount: 0 };
      data.notifications = (data.notifications || []).map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() }));
      data.unreadCount = 0;
      state.cache.notificationsData = data;
      renderShell(renderPage());
      toast("All notifications marked as read.");
    } catch (error) {
      toast(error.message, true);
    }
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
    const data = getFormValues(form);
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

  function openRoomForm(id = null) {
    const room = id
      ? (state.cache.rooms || []).find((item) => Number(item.id) === Number(id))
      : null;
    if (id && !room) {
      toast("Classroom was not found. Refresh the list and try again.", true);
      return;
    }

    const editing = Boolean(room);
    showModal(`
      <form class="modal" data-form="room" ${editing ? `data-id="${room.id}"` : ""}>
        <div class="modal-head"><div><div class="eyebrow">CLASSROOM SETUP</div><h2 class="h2">${editing ? "Edit classroom" : "Add classroom"}</h2></div><button type="button" class="icon-btn" data-action="close-modal">${icon("close")}</button></div>
        ${field("Room code", "roomCode", room?.roomCode || "", "text", 'required maxlength="20" placeholder="ROOM-101"')}
        ${field("Classroom name", "name", room?.name || "", "text", 'required maxlength="120" placeholder="Room 101"')}
        ${field("Building / location", "location", room?.location || "", "text", 'maxlength="160" placeholder="Main building, first floor"')}
        ${field("Expected daily arrival time", "expectedStartTime", room?.expectedStartTime || "09:00", "time", "required")}
        ${editing ? selectField("Room status", "status", [["Active", "Active"], ["Inactive", "Inactive"]], room.status) : ""}
        <p class="muted tiny">The expected time determines whether check-ins are marked Present or Late. Inactive rooms cannot receive new QR codes or check-ins.</p>
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">${editing ? "Save changes" : "Create classroom"}</button></div>
      </form>`);
  }

  async function removeRoom(id) {
    const room = (state.cache.rooms || []).find((item) => Number(item.id) === Number(id));
    const name = room?.name || "this classroom";
    if (!window.confirm(`Delete ${name}? Rooms with attendance history cannot be deleted.`)) return;

    try {
      await api(`/api/rooms/${id}`, { method: "DELETE" });
      await navigate(state.page === "overview" ? "overview" : "rooms");
      toast("Classroom deleted.");
    } catch (error) {
      toast(error.message, true);
    }
  }

  function openTeamAccountForm(id = null) {
    const account = id
      ? (state.cache.teamAccounts || []).find((item) => Number(item.id) === Number(id))
      : null;
    if (id && !account) {
      toast("Team account was not found. Refresh the list and try again.", true);
      return;
    }

    const editing = Boolean(account);
    const roleOptions = [
      ["admin", "Admin"],
      ["administration", "Administration"],
      ["staff", "Staff"],
    ];
    showModal(`
      <form class="modal" data-form="team-account" ${editing ? `data-id="${account.id}"` : ""}>
        <div class="modal-head"><div><div class="eyebrow">TEAM ACCESS</div><h2 class="h2">${editing ? "Edit team account" : "Create team account"}</h2></div><button type="button" class="icon-btn" data-action="close-modal">${icon("close")}</button></div>
        ${field("Full name", "fullName", account?.fullName || "", "text", 'required maxlength="120"')}
        ${field("Email address", "email", account?.email || "", "email", "required maxlength=\"254\"")}
        ${selectField("Account role", "role", roleOptions, account?.role || "staff")}
        ${editing ? selectField("Account status", "status", [["Active", "Active"], ["Inactive", "Inactive"]], account.status) : ""}
        ${field(editing ? "New password (optional)" : "Initial password", "password", "", "password", `${editing ? "" : "required"} minlength="12" autocomplete="new-password" placeholder="${editing ? "Leave blank to keep the current password" : "At least 12 characters"}"`)}
        <p class="muted tiny">Only Admin, Administration and Staff accounts can be managed here. Student, Intern, Lecturer and Mentor are not available in this form.</p>
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">${editing ? "Save changes" : "Create account"}</button></div>
      </form>`);
  }

  async function removeTeamAccount(id) {
    const account = (state.cache.teamAccounts || []).find((item) => Number(item.id) === Number(id));
    if (Number(id) === Number(state.user.id)) {
      toast("You cannot delete your own account.", true);
      return;
    }
    const name = account?.fullName || "this team account";
    if (!window.confirm(`Delete ${name}? Accounts with attendance history must be deactivated instead.`)) return;

    try {
      await api(`/api/admin/accounts/${id}`, { method: "DELETE" });
      await navigate("team-accounts");
      toast("Team account deleted.");
    } catch (error) {
      toast(error.message, true);
    }
  }

  async function openRoomQr(id) {
    try {
      const result = await api(`/api/rooms/${id}/qr`, { method: "POST" });
      state.currentRoomQr = result;
      showModal(`
        <div class="modal room-qr-modal">
          <div class="modal-head"><div><div class="eyebrow">PERMANENT CLASSROOM QR</div><h2 class="h2">${escapeHtml(result.room.name)}</h2></div><button type="button" class="icon-btn" data-action="close-modal">${icon("close")}</button></div>
          <div class="room-qr-print">
            <div class="room-qr-brand">PICSART ACADEMY · SMART CHECK-IN</div>
            <h1>${escapeHtml(result.room.name)}</h1>
            <p>${escapeHtml(result.room.roomCode)} · ${escapeHtml(result.room.location || "Academy")}</p>
            <div id="room-qr-code" class="room-qr-code"></div>
            <h2>SCAN TO CHECK IN</h2>
            <p>Open Smart Check-In and scan this code with your Academy account.</p>
          </div>
          <p class="muted tiny room-qr-instructions">Print this poster and place it in the matching classroom. Reissuing the code makes the previous printed QR invalid.</p>
          <div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">Close</button><button class="btn btn-primary" type="button" data-action="print-room-qr">${icon("download", 15)} Print QR poster</button></div>
        </div>`);
      const target = document.getElementById("room-qr-code");
      if (target && typeof window.QRCode === "function") {
        new window.QRCode(target, {
          text: result.qr.token,
          width: 280,
          height: 280,
          correctLevel: window.QRCode.CorrectLevel?.M,
        });
      } else if (target) {
        target.textContent = "QR generator could not load. Check your internet connection and try again.";
      }
      const roomsData = await api("/api/rooms");
      state.cache.rooms = roomsData.rooms || [];
      state.refreshRoomsAfterQrModal = true;
    } catch (error) {
      toast(error.message, true);
    }
  }

  function printRoomQr() {
    if (!state.currentRoomQr || !document.getElementById("room-qr-code")?.childElementCount) {
      toast("The QR code is not ready to print.", true);
      return;
    }
    window.print();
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
    // The submit event target is the form itself. Do not search composedPath():
    // that path may contain non-form wrappers and can select the wrong element
    // when dynamically-created modal content is involved.
    const form = event.target;
    if (!isHtmlForm(form) || !form.hasAttribute("data-form")) return;
    event.preventDefault();

    try {
      if (form.dataset.form === "login") {
        const data = getFormValues(form);
        const result = await api("/api/auth/login", { method: "POST", body: JSON.stringify(data) });
        state.user = result.user;
        applyTheme(state.user.theme);
        state.page = "overview";
        state.cache = {};
        await navigate("overview");
        return;
      }

      if (form.dataset.form === "room") {
        const data = getFormValues(form);
        const roomId = form.dataset.id;
        await api(roomId ? `/api/rooms/${roomId}` : "/api/rooms", {
          method: roomId ? "PATCH" : "POST",
          body: JSON.stringify(data),
        });
        closeModal();
        await navigate(state.page === "overview" ? "overview" : "rooms");
        toast(roomId ? "Classroom updated." : "Classroom created. Generate its QR code and print the poster.");
        return;
      }

      if (form.dataset.form === "demo-attendance") {
        saveDemoAttendanceForm(form);
        return;
      }

      if (form.dataset.form === "attendance-record") {
        const data = getFormValues(form);
        const recordId = form.dataset.id;
        data.roomId = Number(data.roomId);
        if (!recordId) data.userId = Number(data.userId);
        const localDateTime = data.checkedInAt;
        const parsedDateTime = new Date(localDateTime);
        if (!localDateTime || Number.isNaN(parsedDateTime.getTime())) {
          toast("Choose a valid attendance date and time.", true);
          return;
        }
        data.checkedInAt = parsedDateTime.toISOString();
        if (!data.status) delete data.status;

        await api(recordId ? `/api/admin/attendance/${recordId}` : "/api/admin/attendance", {
          method: recordId ? "PATCH" : "POST",
          body: JSON.stringify(data),
        });
        closeModal();
        await navigate("attendance-history");
        toast(recordId ? "Attendance corrected and added to the Audit Log." : "Manual attendance created and added to the Audit Log.");
        return;
      }

      if (form.dataset.form === "team-account") {
        const data = getFormValues(form);
        if (!data.password) delete data.password;
        const accountId = form.dataset.id;
        await api(accountId ? `/api/admin/accounts/${accountId}` : "/api/admin/accounts", {
          method: accountId ? "PATCH" : "POST",
          body: JSON.stringify(data),
        });
        closeModal();
        await navigate("team-accounts");
        toast(accountId ? "Team account updated." : "Team account created.");
        return;
      }

      if (form.dataset.form === "entity") {
        await saveEntity(form);
        return;
      }

      if (form.dataset.form === "account") {
        const data = getFormValues(form);
        const payload = {
          role: data.role,
          password: data.password,
          ...(data.role === "student" ? { studentId: Number(data.studentId) } : { lecturerId: Number(data.lecturerId) }),
        };
        await api("/api/users", { method: "POST", body: JSON.stringify(payload) });
        closeModal();
        await navigate("users");
        toast("User account created.");
        return;
      }

      if (form.dataset.form === "session") {
        const data = getFormValues(form);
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

      if (form.dataset.form === "break-return") {
        const data = getFormValues(form);
        const returnedAt = new Date(data.returnedAt);
        if (!data.returnedAt || Number.isNaN(returnedAt.getTime())) {
          toast("Choose a valid return time.", true);
          return;
        }
        data.returnedAt = returnedAt.toISOString();
        await api(`/api/breaks/${form.dataset.id}/return`, {
          method: "PATCH",
          body: JSON.stringify(data),
        });
        closeModal();
        await navigate("break-monitor");
        toast("Student return confirmed and added to the Audit Log.");
        return;
      }

      if (form.dataset.form === "correction") {
        const data = getFormValues(form);
        await api(`/api/attendance/records/${form.dataset.id}`, { method: "PATCH", body: JSON.stringify(data) });
        closeModal();
        await openSession(state.currentSession.session.id);
        toast("Attendance corrected and recorded in the audit log.");
        return;
      }

      if (form.dataset.form === "finalize") {
        const data = getFormValues(form);
        const result = await api(`/api/attendance/sessions/${form.dataset.id}/finalize`, { method: "POST", body: JSON.stringify(data) });
        closeModal();
        toast(`Attendance finalized. ${result.markedAbsent} students marked absent.`);
        await navigate("sessions");
        return;
      }
      if (form.dataset.form === "profile") {
        const data = getFormValues(form);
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
    if (form.dataset.form !== "account" || !target.matches('[name="role"]')) return;
    const isStudent = target.value === "student";
    const formElement = form.querySelector("#account-profile-field");
    const options = JSON.parse(isStudent ? form.dataset.studentOptions : form.dataset.lecturerOptions);
    const name = isStudent ? "studentId" : "lecturerId";
    const label = isStudent ? "Student profile" : "Lecturer profile";
    formElement.innerHTML = selectField(label, name, options, options[0]?.[0]);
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
    clearInterval(state.breakPollTimer);
    clearInterval(state.breakCountdownTimer);
    state.breakPollTimer = null;
    state.breakCountdownTimer = null;
    state.user = null;
    state.cache = {};
    state.pageError = "";
    state.currentQr = null;
    state.currentRoomQr = null;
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
    if (action === "create") openEntityForm(kind);
    if (action === "create-room") openRoomForm();
    if (action === "create-team-account") openTeamAccountForm();
    if (action === "edit-team-account") openTeamAccountForm(id);
    if (action === "delete-team-account") await removeTeamAccount(id);
    if (action === "edit-room") openRoomForm(id);
    if (action === "delete-room") await removeRoom(id);
    if (action === "set-attendance-mode") {
      if (["live", "demo"].includes(actionButton.dataset.mode)) {
        state.cache.attendanceMode = actionButton.dataset.mode;
        renderShell(renderPage());
      }
    }
    if (action === "create-demo-attendance") openDemoAttendanceForm();
    if (action === "edit-demo-attendance") openDemoAttendanceForm(id);
    if (action === "delete-demo-attendance") deleteDemoAttendance(id);
    if (action === "reset-demo-attendance") resetDemoAttendance();
    if (action === "create-attendance") openAttendanceForm();
    if (action === "edit-attendance") openAttendanceForm(id);
    if (action === "delete-attendance") await deleteAttendanceRecord(id);
    if (action === "generate-room-qr") await openRoomQr(id);
    if (action === "print-room-qr") printRoomQr();
    if (action === "edit") openEntityForm(kind, id);
    if (action === "delete") await removeEntity(kind, id);
    if (action === "create-account") openAccountForm();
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
    if (action === "confirm-break-return") openBreakReturnForm(id);
    if (action === "read-notification") await markNotificationRead(id);
    if (action === "read-all-notifications") await markAllNotificationsRead();
    if (action === "refresh-page") await navigate(state.page);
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
    if (event.target.matches("#attendance-search")) filterAttendanceHistory();
  });

  document.addEventListener("change", async (event) => {
    if (event.target.id === "avatar-input") {
      await uploadAvatar(event.target);
      return;
    }

    if (event.target.matches("#table-status-filter")) filterManagementTable();
    if (event.target.matches("#attendance-role-filter, #attendance-status-filter")) filterAttendanceHistory();

    const accountForm = event.target.closest('form[data-form="account"]');
    if (accountForm && event.target.name === "role") {
      handleRoleChange(accountForm, event.target);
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
      await navigate("overview");
    } catch (error) {
      renderLogin();
    }
  }

  boot();
})();
