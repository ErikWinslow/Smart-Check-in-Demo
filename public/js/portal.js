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
    currentGroupQr: null,
    selectedScanGroupId: "",
    scanDurationMinutes: 90,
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
    checkin: ["Scan group QR", "Scan the permanent QR poster for your Academy group."],
    "my-attendance": ["My attendance", "Your personal classroom check-in and punctuality history."],
    "attendance-history": ["Attendance History", "Review and correct real classroom attendance records."],
    "team-accounts": ["Team Accounts", "Manage Admin, Administration and Staff accounts."],
    students: ["Students", "Manage Student records, group assignments and status."],
    groups: ["Groups", "Manage Academy groups, courses and lecturer assignments."],
    courses: ["Courses", "Manage the Academy course catalog."],
    lecturers: ["Lecturers", "Manage lecturer profiles and assigned groups."],
    sessions: ["Sessions", "Review sessions started when a Lecturer scans a group QR."],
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
          ["my-attendance", "My attendance", "clipboard"],
          ["students", "Students", "users"],
          ["groups", "Groups", "book"],
          ["courses", "Courses", "file"],
          ["lecturers", "Lecturers", "graduation"],
          ["users", "User accounts", "shield"],
          ["sessions", "Sessions", "calendar"],
          ["attendance-history", "Attendance History", "clipboard"],
          ["team-accounts", "Team Accounts", "users"],
        ] },
        { label: "ACCOUNT", items: account },
      ];
    }

    if (state.user.role === "administration") {
      return [
        { label: "OVERSIGHT", items: [["overview", "Overview", "dashboard"], ["performance", "Attendance review", "chart"]] },
        { label: "MY ATTENDANCE", items: [["checkin", "Scan QR", "scan"], ["my-attendance", "My attendance", "clipboard"]] },
        { label: "ACCOUNT", items: account },
      ];
    }

    const workspaceItems = [["overview", "Overview", "dashboard"], ...(state.user.role === "lecturer" ? [["groups", "My groups", "book"]] : []), ["checkin", "Scan group QR", "scan"], ["my-attendance", "My attendance", "clipboard"]];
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
              <div><div class="crumb">PICSART ACADEMY <span>/</span> ${escapeHtml(roleName().toUpperCase())} <span>/</span> ${escapeHtml(pageLabel.toUpperCase())}</div></div>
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
      "In class": "success", "Checked in": "success", "Checked out": "info", "No check-out": "warning",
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
      ${canManage ? `<td>${statusBadge(group.qrActive ? "QR active" : "Not generated")}</td>
      <td><div class="actions">
        <button class="btn btn-secondary btn-sm" data-action="generate-group-qr" data-id="${group.id}" ${group.status !== "Active" ? "disabled" : ""}>${group.qrActive ? "Reissue / print QR" : "Generate QR"}</button>
        ${entityActions("groups", group)}
      </div></td>` : ""}
    </tr>`);
    const action = canManage ? `<button class="btn btn-primary" data-action="create" data-kind="groups">${icon("plus", 15)} Add group</button>` : "";
    return `${heading(canManage ? "Groups & QR posters" : "My groups", canManage
      ? "Create one permanent QR poster per group. Lecturer scans it to start class; Students scan the same poster to check in."
      : "Review the groups assigned to you.", action)}
      ${managementToolbar(state.cache.groups || [], "Search groups...")}
      ${table(["GROUP", "COURSE / PROGRAM", "STUDENTS", "LECTURER", "STATUS", ...(canManage ? ["QR STATUS", "ACTIONS"] : [])], rows, "No groups are available for this account.")}`;
  }

    function renderUsers() {
    const rows = (state.cache.users || []).map((user) => `<tr data-status="${escapeHtml(user.status)}">
      <td>${personCell(user.fullName, user.email)}</td>
      <td><span class="badge purple">${roleName(user.role)}</span></td>
      <td>${escapeHtml(user.role === "student" ? user.groupCode : user.role === "lecturer" ? user.assignedGroups : "Academy-wide")}</td>
      <td>${statusBadge(user.status)}</td>
      <td><div class="row">${Number(user.id) === Number(state.user?.id) ? "" : `<button class="btn btn-secondary btn-sm" data-action="change-role" data-id="${user.id}">Change role</button>`}<button class="btn btn-ghost btn-sm" data-action="user-history" data-id="${user.id}">History</button><button class="btn btn-ghost btn-sm" data-action="toggle-user" data-id="${user.id}" data-status="${user.status === "Active" ? "Inactive" : "Active"}">${user.status === "Active" ? "Deactivate" : "Activate"}</button></div></td>
    </tr>`);
    return `${heading("User accounts", "Provision login access for existing student and lecturer records.", `<button class="btn btn-primary" data-action="create-account">${icon("plus", 15)} Create account</button>`)}
      ${managementToolbar(state.cache.users || [], "Search accounts...")}
      ${table(["ACCOUNT", "ROLE", "ACADEMY AFFILIATION", "STATUS", "ACCESS"], rows, "No user accounts have been provisioned.")}`;
  }

  function renderSessions() {
    const sessions = state.cache.sessions || [];
    const rows = sessions.map((session) => {
      const isAdmin = state.user.role === "admin";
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
        <td>${checkedIn} checked in <small class="cell-subtitle">${Number(session.otherRoleCheckIns || 0)} Academy team check-in(s)</small></td>
        <td><div class="actions">${rosterAction}${closeAction}</div></td>
      </tr>`;
    });
    return `${heading("Sessions", "Sessions start automatically when an assigned Lecturer selects their group and scans its permanent QR poster.")}
      ${table(["SESSION", "GROUP", "STARTED", "STATUS", "CHECKED IN", "ACTIONS"], rows, "No sessions have been started from a group QR yet.")}`;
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
      <td>${escapeHtml(formatDuration(record.presentSeconds))}</td>
    </tr>`);
    return table(["CLASS SESSION", "DATE", "ATTENDANCE", "TIME IN SESSION"], rows, "Your attendance history will appear here after your first session.");
  }

  // Only Students and Lecturers check out; other roles have a check-in only.
  function usesCheckOut(role = state.user.role) {
    return role === "student" || role === "lecturer";
  }

  function presenceCell(record) {
    if (!record.checkedInAt) return statusBadge("Not checked-in");
    if (record.checkedOutAt) return `${statusBadge("Checked out")}<small class="cell-subtitle">${escapeHtml(formatDate(record.checkedOutAt))}</small>`;
    return statusBadge(record.presenceState === "No check-out" ? "No check-out" : "Checked in");
  }

  function renderCheckOutCard() {
    if (!usesCheckOut()) return "";
    const open = (state.cache.mySessionAttendance || []).find((record) => record.canCheckOut);
    if (!open) return "";
    const over = open.presenceState === "No check-out";
    return `<section class="card checkin-success-card check-out-card">
      <div class="checkin-success-icon">${icon("clock", 26)}</div>
      <div class="checkin-result-copy">
        <div class="eyebrow">${over ? "SESSION ENDED" : "YOU ARE CHECKED IN"}</div>
        <h2 class="h2">${escapeHtml(open.title)}</h2>
        <p class="muted small">Checked in ${escapeHtml(formatDate(open.checkedInAt))}</p>
        <p class="muted tiny">${over ? "You can still check out for 15 minutes after the session ends." : "Leaving? Scan the group QR again or use the button."}</p>
      </div>
      <button class="btn btn-primary" data-action="check-out">Check out</button>
    </section>`;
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
        <td>${presenceCell(record)}</td>
        <td>${escapeHtml(formatDuration(record.presentSeconds))}</td>
        <td>${isStudent ? `<button class="btn btn-ghost btn-sm" data-action="correct-attendance" data-id="${record.id}">Correct</button>` : "—"}</td>
      </tr>`;
    });
    const isAdmin = state.user.role === "admin";
    const actions = isAdmin ? `<button class="btn btn-ghost" data-page="sessions">Back to sessions</button>${session.status === "Closed" && !session.finalizedAt ? `<button class="btn btn-primary" data-action="finalize-session" data-id="${session.id}">Finalize attendance</button>` : ""}` : "";
    return `${heading(escapeHtml(session.groupCode) + " · " + escapeHtml(session.title), "Attendance roster. Every manual change requires a reason.", actions)}
      <div class="grid stats-grid session-summary">
        ${statCard("Participants", records.length, "users", "Student roster + Academy team")}
        ${statCard("Present", records.filter((x) => x.status === "Present").length, "check", "Checked in")}
        ${statCard("Late", records.filter((x) => x.status === "Late").length, "clock", "Late arrivals", "warning")}
        ${statCard("Not checked in", records.filter((x) => (x.role || "student") === "student" && x.status === "Not checked-in").length, "alert", "Students awaiting check-in")}
      </div>
      <div class="section-head"><div><h2 class="h2">Session participants</h2><p class="muted small">Student roster and other Academy role check-ins from PostgreSQL.</p></div>${statusBadge(session.status)}</div>
      ${table(["PARTICIPANT", "ATTENDANCE", "PRESENCE", "TIME IN SESSION", "ACTIONS"], rows, "No participants or active Students are recorded for this session.")}`;
  }



  function updateScanSteps() {
    const steps = document.querySelectorAll(".scan-step");
    if (!steps.length) return;
    const groupChosen = Boolean(state.selectedScanGroupId);
    steps.forEach((step, index) => {
      const done = index < 2 && groupChosen;
      const current = index === (groupChosen ? 2 : 0);
      step.classList.toggle("done", done);
      step.classList.toggle("current", current);
      step.querySelector(".scan-step-num").innerHTML = done ? icon("check", 14) : String(index + 1);
    });
  }

  function renderCheckin() {
    const result = state.checkinResult;
    const attendance = result?.attendance;
    const isLecturer = state.user.role === "lecturer";
    const groups = state.cache.scanGroups || [];
    const groupOptions = groups.map((group) =>
      `<option value="${escapeHtml(group.id)}" ${String(group.id) === String(state.selectedScanGroupId) ? "selected" : ""}>${escapeHtml(group.groupId)} · ${escapeHtml(group.program)}</option>`
    ).join("");
    const lecturerControls = isLecturer
      ? `<div class="scanner-group-controls">
          <ol class="scan-steps" aria-label="Session start steps">
            ${[["Select group", state.selectedScanGroupId], ["Duration", state.selectedScanGroupId], ["Camera", false], ["Scan QR", false]]
              .map(([label, done], index, steps) => {
                const firstOpen = steps.findIndex(([, isDone]) => !isDone);
                const stateClass = done ? "done" : index === firstOpen ? "current" : "";
                return `<li class="scan-step ${stateClass}"><span class="scan-step-num">${done ? icon("check", 14) : index + 1}</span>${label}</li>`;
              }).join("")}
          </ol>
          <div class="scan-fields">
          <div>
          <label class="field-label" for="scan-group-select">Assigned group</label>
          <select class="select" id="scan-group-select">
            <option value="">Choose a group…</option>${groupOptions}
          </select>
          </div>
          <div>
          <label class="field-label" for="scan-duration-select">Session duration</label>
          <select class="select" id="scan-duration-select">
            <option value="60" ${state.scanDurationMinutes === 60 ? "selected" : ""}>60 minutes</option>
            <option value="90" ${state.scanDurationMinutes === 90 ? "selected" : ""}>90 minutes</option>
            <option value="120" ${state.scanDurationMinutes === 120 ? "selected" : ""}>120 minutes</option>
            <option value="180" ${state.scanDurationMinutes === 180 ? "selected" : ""}>180 minutes</option>
            <option value="240" ${state.scanDurationMinutes === 240 ? "selected" : ""}>240 minutes</option>
          </select>
          </div>
          </div>
          <p class="muted tiny">Select the group before scanning. The scan starts the session automatically.</p>
        </div>`
      : `<p class="muted tiny checkin-camera-help">Scan the permanent QR poster for your group. Your Lecturer must scan it first to start the class.</p>`;
    const session = result?.session;
    const checkedOut = result?.action === "check_out";
    return `${heading("Scan group QR", isLecturer
      ? "Choose the group you are teaching, then scan its permanent QR poster to start the session."
      : "Scan the permanent QR poster for your group to record attendance in the live session.")}
      ${result ? `<section class="card checkin-success-card">
        <div class="checkin-success-icon">${icon("check", 26)}</div>
        <div class="checkin-result-copy">
          <div class="eyebrow">${checkedOut ? "CHECKED OUT" : result.sessionStarted ? "SESSION STARTED" : "ATTENDANCE RECORDED"}</div>
          <h2 class="h2">${escapeHtml(result.message || "Attendance recorded.")}</h2>
          <p class="muted small">${escapeHtml(session?.groupCode || attendance?.groupCode || "Academy group")}</p>
          <p class="muted tiny">${escapeHtml(formatDate(checkedOut ? attendance.checkedOutAt : attendance?.checkedInAt || session?.startsAt))}${checkedOut ? ` · Time in session ${escapeHtml(formatDuration(attendance.presentSeconds))}` : ""}</p>
          ${checkedOut ? statusBadge("Checked out") : attendance?.status ? statusBadge(attendance.status) : ""}
        </div>
        <button class="btn btn-secondary" data-page="my-attendance">View my attendance</button>
      </section>` : ""}
      ${renderCheckOutCard()}
      <div class="checkin-page-grid">
        <section class="card checkin-camera-card">
          <div class="card-title-row"><div><h2 class="h2">${isLecturer ? "Start a session" : "Check in"}</h2>${isLecturer ? `<p class="muted small">Select your group, set the duration, then scan the group QR.</p>` : ""}</div></div>
          ${lecturerControls}
          <div class="scan-camera-frame">
            <video id="checkin-video" autoplay playsinline muted hidden></video>
            <div class="scan-camera-placeholder" id="scan-camera-placeholder">${icon("scan", 34)}<strong>Camera is ready</strong><span>Allow camera access and scan the permanent group QR.</span></div>
            <div class="scan-camera-corners" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          </div>
          <canvas id="checkin-canvas" hidden></canvas>
          <p class="scan-camera-status" id="camera-status" role="status">${escapeHtml(state.cameraMessage || "Camera is off. Tap the button to begin.")}</p>
          <div class="checkin-camera-actions"><button class="btn btn-primary" data-action="start-camera">${icon("scan", 15)} Enable camera</button><button class="btn btn-secondary" data-action="stop-camera" disabled>Stop camera</button></div>
        </section>
        <aside class="checkin-side-column">
          <section class="card"><div class="card-title-row"><h2 class="h2">How check-in works</h2>${icon("shield", 19)}</div>
            <div class="checkin-step"><span>01</span><div><strong>Admin prepares the group poster</strong><small>One permanent QR code is created for each group.</small></div></div>
            <div class="checkin-step"><span>02</span><div><strong>Lecturer starts the class</strong><small>Lecturer selects the assigned group and scans its poster.</small></div></div>
            <div class="checkin-step"><span>03</span><div><strong>Students scan to check in</strong><small>Their account and group membership are verified by the server.</small></div></div>
            ${usesCheckOut() ? `<div class="checkin-step"><span>04</span><div><strong>Check out when you leave</strong><small>Scan the same poster again or press Check out. Open for 15 minutes after the session ends.</small></div></div>` : ""}
          </section>
          <section class="card"><div class="card-title-row"><h2 class="h2">Privacy & security</h2>${icon("lock", 19)}</div><p class="muted small">The printed QR identifies the group, not the person. Every attendance record is linked to the signed-in Academy account.</p></section>
        </aside>
      </div>`;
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
      if (typeof token !== "string" || !token.startsWith("gqr_")) {
        throw new Error("This is not a permanent Academy group QR poster.");
      }
      const payload = { token };
      if (state.user.role === "lecturer") {
        const selectedGroupId = Number(document.getElementById("scan-group-select")?.value || state.selectedScanGroupId);
        if (!Number.isSafeInteger(selectedGroupId) || selectedGroupId <= 0) {
          throw new Error("Select your assigned group before scanning its QR poster.");
        }
        payload.selectedGroupId = selectedGroupId;
        payload.durationMinutes = Number(document.getElementById("scan-duration-select")?.value || state.scanDurationMinutes || 90);
      }
      const result = await api("/api/group-attendance/scan", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      state.checkinResult = result;
      state.cameraMessage = "";
      await refreshMyAttendance();
      renderShell(renderCheckin());
      toast(result.message || "Attendance recorded.");
    } catch (error) {
      state.checkinResult = null;
      state.cameraMessage = error.message;
      renderShell(renderCheckin());
      toast(error.message, true);
    } finally {
      state.scannerBusy = false;
    }
  }

  // The scan itself already succeeded, so a failed refresh only hides the check-out card.
  async function refreshMyAttendance() {
    if (!usesCheckOut()) return;
    try {
      const records = await api("/api/attendance/mine");
      state.cache.mySessionAttendance = Array.isArray(records) ? records : records.records || [];
    } catch {
      state.cache.mySessionAttendance = [];
    }
  }

  async function checkOut() {
    if (state.scannerBusy) return;
    if (!window.confirm("Check out of this session? You cannot check in to it again.")) return;
    state.scannerBusy = true;
    stopCamera();
    try {
      const result = await api("/api/group-attendance/check-out", { method: "POST" });
      state.checkinResult = result;
      state.cameraMessage = "";
      toast(result.message);
    } catch (error) {
      toast(error.message, true);
    } finally {
      state.scannerBusy = false;
    }
    await navigate(state.page);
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
    let decoded = null;
    // Native detector first: it runs off the main thread and keeps phones responsive.
    // state.barcodeDetector === false means "not available here, use jsQR".
    if (!("BarcodeDetector" in window)) state.barcodeDetector = false;
    if (state.barcodeDetector !== false) {
      try {
        if (!state.barcodeDetector) state.barcodeDetector = new window.BarcodeDetector({ formats: ["qr_code"] });
        const codes = await state.barcodeDetector.detect(video);
        decoded = codes[0] ? { data: codes[0].rawValue } : null;
      } catch {
        state.barcodeDetector = false;
      }
    }
    if (!state.scannerRunning) return; // camera stopped while the detector was working
    if (!decoded && state.barcodeDetector === false && typeof window.jsQR === "function") {
      // jsQR runs on the main thread: decode a downscaled frame (max 640px side).
      const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
      const width = Math.round(video.videoWidth * scale);
      const height = Math.round(video.videoHeight * scale);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.drawImage(video, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height);
      decoded = window.jsQR(pixels.data, width, height, { inversionAttempts: "dontInvert" });
    } else if (state.barcodeDetector === false && typeof window.jsQR !== "function") {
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
    if (state.user.role === "lecturer" && !Number(state.selectedScanGroupId)) {
      state.cameraMessage = "Select your assigned group before enabling the camera.";
      renderShell(renderCheckin());
      return;
    }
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
      admin: ["Manage Academy groups, Students, Courses and Lecturers", "Generate and print permanent QR posters for groups", "Review and manage attendance sessions"],
      administration: ["Review attendance for monitored Academy roles", "Review late arrivals and punctuality summaries", "Scan group QR and view your own attendance"],
      staff: ["Scan the permanent QR poster for a group session", "View your own attendance and punctuality"],
      lecturer: ["View your assigned groups", "Select a group and scan its QR poster to start a session", "View your own attendance"],
      mentor: ["Scan the permanent QR poster for a group session", "View your own attendance and punctuality"],
      intern: ["Scan the permanent QR poster for a group session", "View your own attendance and punctuality"],
      student: ["Scan the permanent QR poster for your group to check in", "View your own session attendance"],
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
      const groups = state.cache.groups || [];
      const activeGroups = groups.filter((group) => group.status === "Active").length;
      const qrReady = groups.filter((group) => group.qrActive).length;
      const rows = groups.slice(0, 8).map((group) => `<tr>
        <td><strong>${escapeHtml(group.groupId)}</strong><small class="cell-subtitle">${escapeHtml(group.program)}</small></td>
        <td>${escapeHtml(group.lecturer || "Unassigned")}</td>
        <td>${statusBadge(group.qrActive ? "QR active" : "Not generated")}</td>
        <td><button class="btn btn-secondary btn-sm" data-action="generate-group-qr" data-id="${group.id}" ${group.status !== "Active" ? "disabled" : ""}>${group.qrActive ? "Reissue / print" : "Generate QR"}</button></td>
      </tr>`);
      return `${heading("Group QR management", "Admin creates one permanent QR poster for each group. Lecturers start sessions by scanning; Students scan the same poster to check in.", `<button class="btn btn-secondary" data-page="groups">Manage groups</button>`)}
        <div class="grid stats-grid">
          ${statCard("Groups", groups.length, "book", "Registered Academy groups")}
          ${statCard("Active groups", activeGroups, "check", "Available for attendance", "success")}
          ${statCard("QR posters", qrReady, "qr", "Groups with an active permanent QR")}
          ${statCard("To prepare", Math.max(0, activeGroups - qrReady), "alert", "Active groups without a QR", "warning")}
        </div>
        <section class="card section">
          <div class="card-title-row"><div><h2 class="h2">Permanent group QR posters</h2><p class="muted small">Print each poster and place it with its matching group.</p></div><span class="badge purple">ADMIN ONLY</span></div>
          ${groups.length ? table(["GROUP", "ASSIGNED LECTURER", "QR STATUS", "ACTION"], rows, "No active groups yet.") : emptyState("No groups yet", "Create a group before generating its QR poster.", '<button class="btn btn-primary" data-page="groups">Open Groups</button>')}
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
          <div class="card-title-row"><div><h2 class="h2">Attendance by role</h2><p class="muted tiny">Last 30 days · Presence records only</p></div><span class="badge purple">READ ONLY</span></div>
          ${renderRoleSummary(data.byRole || [])}
        </section>
        <section class="card section">
          <div class="card-title-row"><h2 class="h2">Recent check-ins</h2><button class="btn btn-ghost btn-sm" data-page="performance">View all</button></div>
          ${renderRecentCheckIns(data.recentCheckIns || [])}
        </section>`;
    }

    const records = state.cache.mySessionAttendance || [];
    const onTime = records.filter((record) => record.status === "Present").length;
    const late = records.filter((record) => record.status === "Late").length;
    const latest = records[0];
    return `${heading("Welcome, " + escapeHtml(state.user.fullName.split(" ")[0]) + ".", "Your group session attendance at a glance.", `<button class="btn btn-primary" data-page="checkin">${icon("scan", 15)} Scan group QR</button>`)}
      ${renderCheckOutCard()}
      <div class="grid stats-grid">
        ${statCard("Sessions", records.length, "calendar", "Your attendance history")}
        ${statCard("Present", onTime, "check", "Recorded on time", "success")}
        ${statCard("Late", late, "clock", "Late arrivals", "warning")}
        ${statCard("Punctuality", records.length ? Math.round((onTime / records.length) * 100) + "%" : "—", "chart", "On-time check-ins")}
      </div>
      <div class="section two-col">
        <section class="card"><div class="card-title-row"><h2 class="h2">Latest session</h2>${latest ? statusBadge(latest.status) : ""}</div>
          ${latest ? `<h3 class="h3">${escapeHtml(latest.groupCode)} · ${escapeHtml(latest.title)}</h3><p class="muted small">${escapeHtml(formatDate(latest.checkedInAt))}</p>` : emptyState("No sessions yet", state.user.role === "lecturer" ? "Select your assigned group and scan its permanent QR poster to start class." : "Your Lecturer starts the class by scanning the group's QR poster. Then scan the same poster to record attendance.")}
        </section>
        <section class="card"><div class="card-title-row"><h2 class="h2">Recent attendance</h2><button class="btn btn-ghost btn-sm" data-page="my-attendance">View history</button></div>
          ${records.slice(0,4).map((record) => `<div class="list-row"><div style="flex:1"><strong class="small">${escapeHtml(record.groupCode)} · ${escapeHtml(record.title)}</strong><div class="muted tiny">${escapeHtml(formatDate(record.checkedInAt))}</div></div>${statusBadge(record.status)}</div>`).join("") || '<p class="muted small">Your attendance history will appear here.</p>'}
        </section>
      </div>`;
  }

    function renderMyAttendance() {
    const records = state.cache.mySessionAttendance || [];
    const rows = records.map((record) => `<tr>
      <td><strong>${escapeHtml(record.title)}</strong><small class="cell-subtitle">${escapeHtml(record.groupCode || "Academy group")}</small></td>
      <td>${escapeHtml(formatDate(record.checkedInAt))}</td>
      ${usesCheckOut() ? `<td>${record.checkedOutAt ? escapeHtml(formatDate(record.checkedOutAt)) : record.checkedInAt ? statusBadge(record.presenceState) : "—"}</td>` : ""}
      <td>${statusBadge(record.status)}</td>
      <td>${escapeHtml(formatDuration(record.presentSeconds))}</td>
    </tr>`);
    const scanAction = state.user.role === "admin" ? "" : `<button class="btn btn-primary" data-page="checkin">${icon("scan", 15)} Scan group QR</button>`;
    return `${heading("My attendance", "Your personal attendance in Academy group sessions.", scanAction)}
      ${renderCheckOutCard()}
      ${table(["GROUP / SESSION", "CHECKED IN", ...(usesCheckOut() ? ["CHECKED OUT"] : []), "STATUS", "TIME IN SESSION"], rows, "No group-session check-ins have been recorded for your account yet.")}`;
  }

    function renderRooms() {
    const rooms = state.cache.rooms || [];
    const rows = rooms.map((room) => `<tr data-status="${escapeHtml(room.status)}">
      <td><strong>${escapeHtml(room.name)}</strong><small class="cell-subtitle">${escapeHtml(room.roomCode)}</small></td>
      <td>${escapeHtml(room.location || "—")}</td>
      <td>${escapeHtml(room.expectedStartTime)}</td>
      <td>${statusBadge(room.status)}</td>
      <td>
        <div class="actions">
          <button class="icon-btn table-action" data-action="edit-room" data-id="${room.id}" title="Edit classroom" aria-label="Edit classroom">${icon("edit", 15)}</button>
          <button class="icon-btn table-action danger-action" data-action="delete-room" data-id="${room.id}" title="Delete classroom" aria-label="Delete classroom">${icon("trash", 15)}</button>
        </div>
      </td>
    </tr>`);
    return `${heading("Classroom management", "Manage Academy classroom records. Attendance QR posters are generated for groups, not rooms.", `<button class="btn btn-primary" data-action="create-room">${icon("plus", 15)} Add classroom</button>`)}
      <section class="card room-qr-notice"><strong>Classroom directory</strong><p class="muted small">This CRUD maintains classroom information. Admin generates permanent attendance QR posters from the Groups workspace.</p></section>
      ${managementToolbar(rooms, "Search classrooms...")}
      ${table(["CLASSROOM", "LOCATION", "EXPECTED ARRIVAL", "ROOM STATUS", "ACTIONS"], rows, "No classrooms yet.")}`;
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
      case "attendance-history": return renderAttendanceHistory();
      case "management": return renderManagement();
      case "students": return renderStudents();
      case "lecturers": return renderLecturers();
      case "courses": return renderCourses();
      case "groups": return renderGroups();
      case "sessions": return renderSessions();
      case "attendance": return renderAttendance();
      case "session": return renderSession();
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
        const groups = await api("/api/groups");
        state.cache.groups = Array.isArray(groups) ? groups : groups.groups || [];
      } else if (user.role === "administration") {
        state.cache.performance = await api("/api/performance/overview");
      } else {
        const records = await api("/api/attendance/mine");
        state.cache.mySessionAttendance = Array.isArray(records) ? records : records.records || [];
      }
      return;
    }
    if (page === "rooms") {
      const data = await api("/api/rooms");
      state.cache.rooms = data.rooms || [];
    }
    if (page === "checkin") await refreshMyAttendance();
    if (page === "checkin" && user.role === "lecturer") {
      const groups = await api("/api/groups");
      state.cache.scanGroups = Array.isArray(groups) ? groups : groups.groups || [];
    }
    if (page === "students") {
      const [students, groups] = await Promise.all([api("/api/students"), api("/api/groups")]);
      state.cache.students = Array.isArray(students) ? students : students.students || [];
      state.cache.groups = Array.isArray(groups) ? groups : groups.groups || [];
    }
    if (page === "groups") {
      if (user.role === "lecturer") {
        const groups = await api("/api/groups");
        state.cache.groups = Array.isArray(groups) ? groups : groups.groups || [];
      } else {
        const [groups, courses, lecturers] = await Promise.all([
          api("/api/groups"), api("/api/courses"), api("/api/lecturers"),
        ]);
        state.cache.groups = Array.isArray(groups) ? groups : groups.groups || [];
        state.cache.courses = Array.isArray(courses) ? courses : courses.courses || [];
        state.cache.lecturers = Array.isArray(lecturers) ? lecturers : lecturers.lecturers || [];
      }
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
      const sessionData = await api("/api/attendance/mine");
      state.cache.mySessionAttendance = Array.isArray(sessionData) ? sessionData : sessionData.records || [];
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
    if (page !== "checkin") stopCamera();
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

  const ACADEMY_ROLES = ["admin", "administration", "staff", "lecturer", "mentor", "intern", "student"];

  function roleChangeNote(fromRole, toRole) {
    const notes = [];
    if (fromRole === "student") notes.push("The Student record becomes Inactive. Its attendance history is kept and stays visible in History.");
    if (fromRole === "lecturer") notes.push("The Lecturer profile becomes Inactive. Groups assigned to this Lecturer must be reassigned first.");
    if (toRole === "lecturer") notes.push("A Lecturer profile is created (or the previous one is restored). Assign groups afterwards.");
    if (toRole === "student") notes.push("The account joins the selected group. A previous Student record is restored when one exists.");
    if (toRole === "admin") notes.push("Admin has full access. Confirm with your own password.");
    return notes.join(" ") || "Permissions change immediately; the change and its reason are recorded in the audit log.";
  }

  function updateRoleChangeFields(form) {
    const toRole = form.elements.role.value;
    const studentFields = form.querySelector("#role-student-fields");
    const adminFields = form.querySelector("#role-admin-fields");
    studentFields.hidden = toRole !== "student";
    adminFields.hidden = toRole !== "admin";
    form.elements.groupCode.required = toRole === "student";
    form.elements.currentPassword.required = toRole === "admin";
    form.querySelector("#role-change-note").textContent = roleChangeNote(form.dataset.fromRole, toRole);
  }

  async function openRoleChangeForm(id) {
    const user = (state.cache.users || []).find((item) => Number(item.id) === Number(id));
    if (!user) {
      toast("Account was not found. Refresh the list and try again.", true);
      return;
    }
    try {
      if (!state.cache.groups) {
        const groups = await api("/api/groups");
        state.cache.groups = Array.isArray(groups) ? groups : groups.groups || [];
      }
    } catch (error) {
      toast(error.message, true);
      return;
    }
    const firstChoice = ACADEMY_ROLES.find((role) => role !== user.role);
    // The current role stays visible but disabled, so every role is listed.
    const roleSelect = `
        <label class="field-label" for="form-role">New role</label>
        <select class="select" id="form-role" name="role" required>
          ${ACADEMY_ROLES.map((role) => role === user.role
            ? `<option value="${escapeHtml(role)}" disabled>${escapeHtml(roleName(role))} (current)</option>`
            : `<option value="${escapeHtml(role)}" ${role === firstChoice ? "selected" : ""}>${escapeHtml(roleName(role))}</option>`).join("")}
        </select>`;
    const groupOptions = (state.cache.groups || [])
      .filter((group) => (group.status || "Active") === "Active")
      .map((group) => [group.groupId || group.groupCode, `${group.groupId || group.groupCode} · ${group.program || ""}`]);
    showModal(`
      <form class="modal" data-form="role-change" data-id="${user.id}" data-from-role="${escapeHtml(user.role)}">
        <div class="modal-head"><div><div class="eyebrow">ACCESS MANAGEMENT</div><h2 class="h2">Change role</h2></div><button type="button" class="icon-btn" data-action="close-modal">${icon("close")}</button></div>
        <section class="card"><strong>${escapeHtml(user.fullName)}</strong><p class="muted tiny">${escapeHtml(user.email)} · current role: ${roleName(user.role)}</p></section>
        ${roleSelect}
        <p class="field-help" id="role-change-note"></p>
        <div id="role-student-fields" hidden>
          ${selectField("Student group", "groupCode", groupOptions, groupOptions[0]?.[0])}
          ${field("Student code", "studentCode", "", "text", 'maxlength="30" placeholder="Required for a new Student record"')}
        </div>
        <div id="role-admin-fields" hidden>
          ${field("Your password", "currentPassword", "", "password", 'autocomplete="current-password"')}
        </div>
        <label class="field-label" for="role-change-reason">Reason</label>
        <textarea class="field" id="role-change-reason" name="reason" rows="3" maxlength="500" required placeholder="Example: Graduated and joined the team as a teaching assistant"></textarea>
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">Change role</button></div>
      </form>`);
    updateRoleChangeFields(modal.querySelector('[data-form="role-change"]'));
  }

  async function openUserHistory(id) {
    let history;
    try {
      history = await api(`/api/users/${id}/history`);
    } catch (error) {
      toast(error.message, true);
      return;
    }
    const changes = history.roleChanges.map((change) => `<tr>
      <td>${escapeHtml(formatDate(change.changedAt))}</td>
      <td>${roleName(change.fromRole)} → <strong>${roleName(change.toRole)}</strong></td>
      <td>${escapeHtml(change.reason)}</td>
      <td>${escapeHtml(change.changedBy || "—")}</td>
    </tr>`);
    const attendance = history.attendance.map((row) => `<tr>
      <td>${escapeHtml(formatDate(row.startsAt))}</td>
      <td>${escapeHtml(row.title)}</td>
      <td>${roleName(row.asRole)}</td>
      <td>${statusBadge(row.status)}</td>
      <td>${escapeHtml(row.checkedInAt ? formatDate(row.checkedInAt) : "—")}</td>
    </tr>`);
    showModal(`
      <div class="modal modal-wide">
        <div class="modal-head"><div><div class="eyebrow">ACCOUNT HISTORY</div><h2 class="h2">${escapeHtml(history.account.fullName)}</h2><p class="muted tiny">${escapeHtml(history.account.email)} · ${roleName(history.account.role)} · ${escapeHtml(history.account.status)}</p></div><button type="button" class="icon-btn" data-action="close-modal">${icon("close")}</button></div>
        <h3 class="h3">Role changes</h3>
        ${table(["DATE", "CHANGE", "REASON", "BY"], changes, "No role changes recorded.")}
        <h3 class="h3">Attendance</h3>
        <p class="muted tiny">Includes attendance recorded under former Student profiles. Latest ${history.limit} entries.</p>
        ${table(["SESSION START", "SESSION", "AS", "STATUS", "CHECKED IN"], attendance, "No attendance recorded.")}
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">Close</button></div>
      </div>`);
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

  async function openGroupQr(id) {
    try {
      const result = await api(`/api/groups/${id}/qr`, { method: "POST" });
      state.currentGroupQr = result;
      const groups = await api("/api/groups");
      state.cache.groups = Array.isArray(groups) ? groups : groups.groups || [];
      showModal(`
        <div class="modal room-qr-modal">
          <div class="modal-head"><div><div class="eyebrow">PERMANENT GROUP QR</div><h2 class="h2">${escapeHtml(result.group.groupId)}</h2></div><button type="button" class="icon-btn" data-action="close-modal">${icon("close")}</button></div>
          <div class="room-qr-print">
            <div class="room-qr-brand">PICSART ACADEMY · SMART CHECK-IN</div>
            <h1>${escapeHtml(result.group.groupId)}</h1>
            <p>${escapeHtml(result.group.program)} · Lecturer: ${escapeHtml(result.group.lecturer || "Unassigned")}</p>
            <div id="group-qr-code" class="room-qr-code"></div>
            <h2>SCAN TO CHECK IN</h2>
            <p>Lecturer selects this group and scans to start class. Students scan the same poster to record attendance.</p>
          </div>
          <p class="muted tiny room-qr-instructions">Print and place this poster with its matching group. Reissuing the code invalidates the previous poster.</p>
          <div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">Close</button><button class="btn btn-primary" type="button" data-action="print-group-qr">${icon("download", 15)} Print group QR</button></div>
        </div>`);
      const target = document.getElementById("group-qr-code");
      if (target && typeof window.QRCode === "function") {
        new window.QRCode(target, {
          text: result.qr.token,
          width: 280,
          height: 280,
          colorDark: "#09090d",
          colorLight: "#ffffff",
          correctLevel: window.QRCode.CorrectLevel?.H,
        });
      } else if (target) {
        target.textContent = "QR generator could not load. Check your internet connection and try again.";
      }
    } catch (error) {
      toast(error.message, true);
    }
  }

  function printGroupQr() {
    if (!state.currentGroupQr || !document.getElementById("group-qr-code")?.childElementCount) {
      toast("The group QR code is not ready to print.", true);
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

      if (form.dataset.form === "role-change") {
        const data = getFormValues(form);
        const payload = { role: data.role, reason: data.reason };
        if (data.role === "student") Object.assign(payload, { groupCode: data.groupCode, studentCode: data.studentCode });
        if (data.role === "admin") payload.currentPassword = data.currentPassword;
        await api(`/api/users/${form.dataset.id}/role`, { method: "POST", body: JSON.stringify(payload) });
        closeModal();
        await navigate("users");
        toast(`Role changed to ${roleName(data.role)}.`);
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
    stopCamera();
    state.user = null;
    state.cache = {};
    state.pageError = "";
    state.currentGroupQr = null;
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
    if (action === "generate-group-qr") await openGroupQr(id);
    if (action === "print-group-qr") printGroupQr();
    if (action === "edit") openEntityForm(kind, id);
    if (action === "delete") await removeEntity(kind, id);
    if (action === "create-account") openAccountForm();
    if (action === "change-role") await openRoleChangeForm(id);
    if (action === "user-history") await openUserHistory(id);
    if (action === "start-camera") await startCamera();
    if (action === "stop-camera") stopCamera();
    if (action === "check-out") await checkOut();
    if (action === "open-session") await openSession(id);
    if (action === "close-session") await closeSession(id);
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

    if (event.target.id === "scan-group-select") {
      state.selectedScanGroupId = event.target.value;
      state.cameraMessage = "";
      updateScanSteps();
    }
    if (event.target.id === "scan-duration-select") state.scanDurationMinutes = Number(event.target.value) || 90;
    if (event.target.matches("#table-status-filter")) filterManagementTable();
    if (event.target.matches("#attendance-role-filter, #attendance-status-filter")) filterAttendanceHistory();

    const roleChangeForm = event.target.closest('form[data-form="role-change"]');
    if (roleChangeForm && event.target.name === "role") updateRoleChangeFields(roleChangeForm);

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
