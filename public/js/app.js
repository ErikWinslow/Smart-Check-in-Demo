const paths = {
  dashboard: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="11" width="7" height="10" rx="1.5"/><rect x="3" y="14" width="8" height="7" rx="1.5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M8 10h8M8 14h8M8 18h5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.8 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.8-1l-1.7.7-1.4-2.4 1.4-1.1a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.8-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.8 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1 0 2Z" transform="translate(-1 -1)"/>',
  chart: '<path d="M3 3v18h18M8 15l4-4 3 3 6-7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v2M17 20h4M20 18v3"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  x: '<path d="m18 6-12 12M6 6l12 12"/>',
  wifi: '<path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/>',
  wifiOff: '<path d="m3 3 18 18M5 12.55a11 11 0 0 1 8.3-1.12M1.42 9A16 16 0 0 1 17.5 7.1M8.53 16.11a6 6 0 0 1 2.3-.94M12 20h.01"/>',
  radio: '<path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22zM4 5.5V22M8 7h8M8 11h8"/>',
  arrow: '<path d="M5 12h14m-7-7 7 7-7 7"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  filter: '<path d="M4 6h16M7 12h10m-7 6h4"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  monitor: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  userPlus: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6m-3-3h6"/>',
  graduation: '<path d="m2 10 10-5 10 5-10 5zM6 12v5c4 3 8 3 12 0v-5M22 10v6"/>',
  usersRound: '<path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M20 8a3 3 0 0 1 0 6m1 7v-2a4 4 0 0 0-3-3.87"/>',
  calendarPlus: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M12 13v5m-2.5-2.5h5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.6 1.3c-1.2 1.5-2.2 1.5-2.2 3.2M12 17h.01"/>',
  logout: '<path d="M10 17l5-5-5-5m5 5H3M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/>',
  shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="m18 6-12 12M6 6l12 12"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3"/>',
  spark: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
  archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9m-9 4h4"/>',
  calendarCheck: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m5 5 2 2 4-4"/>',
  alert: '<path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 4h.01"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  clockArrow: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2M19 4l2 2-2 2"/>',
};
function ic(name, size = 17) { return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.spark}</svg>` }
const studentNavConfig = [['home', 'Home', 'dashboard'], ['history', 'History', 'clock'], ['profile', 'Profile', 'user']];
let role = 'lecturer', page = 'overview', toastTimer = null, qrTimer = null, qrTick = 10, qrOnline = true, sessionState = 'Active', modalState = null;
const today = 'November 27, 2026';
let attendance = [
  { id: 'ST-102', name: 'Alex Morgan', group: 'JS-02', time: '14:02', status: 'Present', network: 'Verified', method: 'QR' },
  { id: 'ST-108', name: 'Emily Carter', group: 'JS-02', time: '14:18', status: 'Late', network: 'Verified', method: 'QR' },
  { id: 'ST-115', name: 'Daniel Smith', group: 'JS-02', time: '14:04', status: 'Present', network: 'Verified', method: 'QR' },
  { id: 'ST-121', name: 'Sarah Wilson', group: 'JS-02', time: '—', status: 'Not checked-in', network: '—', method: '—' },
  { id: 'ST-126', name: 'Michael Brown', group: 'JS-02', time: '14:06', status: 'Present', network: 'Verified', method: 'QR' },
  { id: 'ST-133', name: 'Olivia Davis', group: 'JS-02', time: '14:21', status: 'Late', network: 'Verified', method: 'QR' },
  { id: 'ST-137', name: 'Noah Wilson', group: 'JS-02', time: '—', status: 'Not checked-in', network: '—', method: '—' },
  { id: 'ST-142', name: 'Emma Taylor', group: 'JS-02', time: '14:05', status: 'Present', network: 'Verified', method: 'QR' },
  { id: 'ST-148', name: 'Liam Anderson', group: 'JS-02', time: '14:09', status: 'Present', network: 'Verified', method: 'QR' },
  { id: 'ST-153', name: 'Sophia Thomas', group: 'JS-02', time: '14:24', status: 'Late', network: 'Verified', method: 'QR' },
  { id: 'ST-157', name: 'James Jackson', group: 'JS-02', time: '—', status: 'Not checked-in', network: '—', method: '—' },
  { id: 'ST-162', name: 'Isabella White', group: 'JS-02', time: '14:11', status: 'Present', network: 'Verified', method: 'QR' },
  { id: 'ST-168', name: 'Benjamin Harris', group: 'JS-02', time: '14:03', status: 'Present', network: 'Verified', method: 'QR' },
  { id: 'ST-172', name: 'Mia Martin', group: 'JS-02', time: '14:07', status: 'Present', network: 'Verified', method: 'QR' },
  { id: 'ST-177', name: 'Lucas Thompson', group: 'JS-02', time: '—', status: 'Not checked-in', network: '—', method: '—' },
  { id: 'ST-181', name: 'Charlotte Garcia', group: 'JS-02', time: '14:12', status: 'Present', network: 'Verified', method: 'QR' },
  { id: 'ST-186', name: 'Henry Martinez', group: 'JS-02', time: '14:14', status: 'Present', network: 'Verified', method: 'QR' },
  { id: 'ST-191', name: 'Amelia Robinson', group: 'JS-02', time: '14:19', status: 'Late', network: 'Verified', method: 'QR' },
  { id: 'ST-196', name: 'Alexander Clark', group: 'JS-02', time: '14:08', status: 'Present', network: 'Verified', method: 'QR' },
  { id: 'ST-201', name: 'Harper Lewis', group: 'JS-02', time: '—', status: 'Not checked-in', network: '—', method: '—' },
  { id: 'ST-206', name: 'Ethan Lee', group: 'JS-02', time: '14:10', status: 'Present', network: 'Verified', method: 'QR' },
  { id: 'ST-211', name: 'Evelyn Walker', group: 'JS-02', time: '14:13', status: 'Present', network: 'Verified', method: 'QR' },
  { id: 'ST-216', name: 'Logan Hall', group: 'JS-02', time: '—', status: 'Not checked-in', network: '—', method: '—' },
  { id: 'ST-222', name: 'Abigail Allen', group: 'JS-02', time: '14:16', status: 'Present', network: 'Verified', method: 'QR' }
];
let audit = [
  { name: 'John Doe', student: 'Emily Carter', id: 'ST-108', from: 'Present', to: 'Late', reason: 'Registration after the allowed arrival window.', time: '14:22 · Nov 26', source: 'Lecturer Dashboard' },
  { name: 'Admin User', student: 'Group JS-02', id: 'JS-02', from: 'Draft', to: 'Active', reason: 'Group schedule approved.', time: '09:15 · Nov 25', source: 'Admin Dashboard' }
];
let adminData = {
  students: [['Alex Morgan', 'ST-102', 'JS-02', 'alex@student.academy', 'Active'], ['Emily Carter', 'ST-108', 'JS-02', 'emily@student.academy', 'Active'], ['Daniel Smith', 'ST-115', 'JS-02', 'daniel@student.academy', 'Active'], ['Sarah Wilson', 'ST-121', 'JS-02', 'sarah@student.academy', 'Active'], ['Michael Brown', 'ST-126', 'JS-02', 'michael@student.academy', 'Active']],
  lecturers: [['John Doe', 'john@academy.edu', 'JS-02, JS-03', '4 classes', 'Active'], ['Anna Smith', 'anna@academy.edu', 'DB-01', '3 classes', 'Active'], ['David Brown', 'david@academy.edu', 'JS-03', '2 classes', 'Active']],
  groups: [['JS-02', 'JavaScript Fundamentals', '24', 'John Doe', 'Active'], ['DB-01', 'Database Development', '18', 'Anna Smith', 'Active'], ['JS-03', 'JavaScript Advanced', '20', 'David Brown', 'Active']],
  classes: [['JavaScript Fundamentals', 'JS-02', 'John Doe', '14:00–16:00', 'Active'], ['Database Basics', 'DB-01', 'Anna Smith', '10:00–12:00', 'Scheduled'], ['JavaScript Advanced', 'JS-03', 'David Brown', '16:00–18:00', 'Scheduled'], ['HTML & CSS', 'WD-01', 'John Doe', '09:00–11:00', 'Completed']]
};


// Convert an API student object into the row format used by the existing table.
function studentApiRecordToRow(student) {
  const row = [
    student.name,
    student.studentId,
    student.group,
    student.email,
    student.status,
  ];

  // Keep the database-style API ID without showing it as a table column.
  row.apiId = student.id;
  return row;
}

// Load student records from the Express REST API.
async function loadStudentsFromApi(showError = true) {
  try {
    const students = await StudentApi.getAll();

    adminData.students = students.map(studentApiRecordToRow);
    studentsApiReady = true;

    if (role === 'admin' && page === 'students') {
      render();
    }

    return true;
  } catch (error) {
    studentsApiReady = false;

    if (showError) {
      toast('Students API is unavailable. Start the project with npm start.');
    }

    console.error('Could not load students:', error);
    return false;
  }
}

// Convert a Group API object into the row format used by the admin table.
function groupApiRecordToRow(group) {
  const row = [
    group.groupId,
    group.program,
    String(group.studentCount),
    group.lecturer,
    group.status,
  ];

  row.apiId = group.id;
  return row;
}

// Load groups from the Express REST API.
async function loadGroupsFromApi(showError = true) {
  try {
    const groups = await GroupApi.getAll();

    adminData.groups = groups.map(groupApiRecordToRow);
    groupsApiReady = true;

    if (role === 'admin' && page === 'groups') {
      render();
    }

    return true;
  } catch (error) {
    groupsApiReady = false;

    if (showError) {
      toast('Groups API is unavailable. Start the project with npm start.');
    }

    console.error('Could not load groups:', error);
    return false;
  }
}

// Convert a Lecturer API object into the row format used by the admin table.
function lecturerApiRecordToRow(lecturer) {
  const row = [
    lecturer.name,
    lecturer.email,
    lecturer.groups,
    `${lecturer.classes} classes`,
    lecturer.status,
  ];

  row.apiId = lecturer.id;
  return row;
}

// Load lecturer records from the Express REST API.
async function loadLecturersFromApi(showError = true) {
  try {
    const lecturers = await LecturerApi.getAll();

    adminData.lecturers = lecturers.map(lecturerApiRecordToRow);
    lecturersApiReady = true;

    if (role === 'admin' && page === 'lecturers') {
      render();
    }

    return true;
  } catch (error) {
    lecturersApiReady = false;

    if (showError) {
      toast('Lecturers API is unavailable. Start the project with npm start.');
    }

    console.error('Could not load lecturers:', error);
    return false;
  }
}

function addGroupAuditEntry(groupName, action, reason) {
  audit.unshift({
    name: 'Admin User',
    student: groupName,
    from: action === 'Created' ? '—' : 'Existing record',
    to: action,
    reason,
    time: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    }),
    source: 'Admin Dashboard',
  });
}

function addLecturerAuditEntry(lecturerName, action, reason) {
  audit.unshift({
    name: 'Admin User',
    student: lecturerName,
    from: action === 'Created' ? '—' : 'Existing record',
    to: action,
    reason,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    source: 'Admin Dashboard',
  });
}

function addStudentAuditEntry(studentName, action, reason) {
  audit.unshift({
    name: 'Admin User',
    student: studentName,
    from: action === 'Created' ? '—' : 'Existing record',
    to: action,
    reason,
    time: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    }),
    source: 'Admin Dashboard',
  });
}

let studentStatus = 'Present', studentHasCheckedIn = false, studentFilter = 'All';
let studentsApiReady = false;
let groupsApiReady = false;
let lecturersApiReady = false;
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])) }
function badge(status) { let cls = status === 'Present' || status === 'Active' || status === 'Completed' || status === 'Verified' ? 'success' : status === 'Late' || status === 'Scheduled' || status === 'Refreshing' ? 'warning' : status === 'Absent' || status === 'Inactive' || status === 'Cancelled' ? 'danger' : status === 'Not checked-in' ? 'neutral' : status === 'Live' ? 'success' : 'purple'; return `<span class="badge ${cls}">${status === 'Live' ? '<span class="dot"></span>' : ''}${esc(status)}</span>` }
function initials(name) { return name.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase() }
function heading(title, subtitle, actions = '') { return `<div class="page-heading"><div><div class="eyebrow">${role === 'admin' ? 'ADMINISTRATION' : role === 'lecturer' ? 'LECTURER WORKSPACE' : 'STUDENT PORTAL'}</div><h1 class="h1">${title}</h1><div class="subtitle">${subtitle}</div></div>${actions ? `<div class="row" style="flex-wrap:wrap">${actions}</div>` : ''}</div>` }
function stat(label, value, iconName, note = '', tone = 'purple') { let color = tone === 'success' ? 'var(--success)' : tone === 'warning' ? 'var(--warning)' : tone === 'danger' ? 'var(--danger)' : 'var(--accent)'; return `<div class="stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon" style="color:${color}">${ic(iconName, 18)}</span></div><div class="stat-value">${value}</div><div class="stat-note">${note}</div></div>` }
function shell(body) { let groups = role === 'lecturer' ? [{ label: 'WORKSPACE', items: [['overview', 'Overview', 'dashboard'], ['classes', 'Classes', 'calendar'], ['attendance', 'Attendance', 'clipboard'], ['audit', 'Audit Log', 'clock']] }, { label: 'PREFERENCES', items: [['settings', 'Settings', 'settings']] }] : [{ label: 'ADMINISTRATION', items: [['overview', 'Overview', 'dashboard'], ['students', 'Students', 'users'], ['lecturers', 'Lecturers', 'graduation'], ['groups', 'Groups', 'usersRound'], ['classes', 'Classes', 'calendar'], ['attendance', 'Attendance', 'clipboard'], ['analytics', 'Analytics', 'chart'], ['audit', 'Audit Log', 'clock']] }, { label: 'SYSTEM', items: [['settings', 'Settings', 'settings']] }]; let user = role === 'admin' ? ['AD', 'Admin User', 'Administrator'] : ['JD', 'John Doe', 'Lecturer']; return `<div class="app-shell"><aside class="sidebar" id="sidebar"><div class="brand"><div class="brand-mark">${ic('scan', 21)}</div><div><div class="brand-name">SMART CHECK-IN</div><div class="brand-sub">ACADEMY ATTENDANCE</div></div></div>${groups.map(g => `<div class="nav-group"><div class="nav-label">${g.label}</div>${g.items.map(i => `<button class="nav-item ${page === i[0] ? 'active' : ''}" onclick="go('${i[0]}')">${ic(i[2], 17)}<span>${i[1]}</span></button>`).join('')}</div>`).join('')}<div class="sidebar-bottom"><div class="user-row"><div class="avatar">${user[0]}</div><div style="flex:1"><div class="user-name">${user[1]}</div><div class="user-role">${user[2]}</div></div>${ic('chevronDown', 14)}</div></div></aside><main class="main"><header class="topbar"><div class="row"><button class="icon-btn mobile-menu" onclick="toggleSidebar()" aria-label="Open navigation">${ic('menu')}</button><div class="crumb">${role === 'admin' ? 'ADMINISTRATION' : 'WORKSPACE'} / ${page.replace('-', ' ').toUpperCase()}</div></div><div class="top-actions"><button class="icon-btn" onclick="toast('You are viewing sample notifications.')" aria-label="Notifications">${ic('bell')}</button><select class="role-select" aria-label="Switch preview role" onchange="switchRole(this.value)"><option value="student" ${role === 'student' ? 'selected' : ''}>Student preview</option><option value="lecturer" ${role === 'lecturer' ? 'selected' : ''}>Lecturer preview</option><option value="admin" ${role === 'admin' ? 'selected' : ''}>Admin preview</option></select></div></header>${body}</main></div>` }
function switchRole(r) { role = r; page = r === 'student' ? 'home' : 'overview'; clearInterval(qrTimer); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => { }); render() }
function go(nextPage) {
  page = nextPage;
  clearInterval(qrTimer);

  if (role === 'student' && nextPage === 'checkin') {
    studentHasCheckedIn = false;
  }

  render();

  if (role === 'admin' && nextPage === 'students') {
    loadStudentsFromApi();
  }

  if (role === 'admin' && nextPage === 'groups') {
    loadGroupsFromApi();
  }

  if (role === 'admin' && nextPage === 'lecturers') {
    loadLecturersFromApi();
  }

  window.scrollTo(0, 0);
}

function toggleSidebar() { document.getElementById('sidebar')?.classList.toggle('open') }
function lecturerOverview() { let present = attendance.filter(x => x.status === 'Present').length, late = attendance.filter(x => x.status === 'Late').length, remaining = attendance.filter(x => x.status === 'Not checked-in').length, checked = present + late; return `<div class="content">${heading('Dashboard', "Welcome back, John. Here's your attendance overview.", `<button class="btn btn-secondary" onclick="go('classes')">${ic('calendar', 15)} My classes</button>`)}<div class="grid stats-grid">${stat('Total students', '24', 'users', 'Group JS-02')}${stat('Present', present, 'checkCircle', 'Checked in on time', 'success')}${stat('Late', late, 'clock', 'After arrival window', 'warning')}${stat('Not checked-in', remaining, 'user', 'May still arrive', 'danger')}</div><div class="section"><div class="section-head"><h2 class="h2">Active session</h2>${badge(sessionState === 'Active' ? 'Live' : 'Completed')}</div><div class="session-grid"><div class="card"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><div class="eyebrow">GROUP JS-02</div><h2 style="font-size:22px;margin:7px 0">JavaScript Fundamentals</h2><div class="muted small">Friday, November 27 · 14:00–16:00</div></div>${badge(sessionState)}</div><div class="divider"></div><div class="session-info"><div><div class="muted tiny">LECTURER</div><strong>John Doe</strong></div><div><div class="muted tiny">SESSION</div><strong>JS02-2026-11-27</strong></div></div><div class="section" style="margin-top:22px"><div class="between"><span class="muted small">Attendance progress</span><strong>${Math.round(checked / 24 * 100)}%</strong></div><div class="progress" style="margin:10px 0"><span style="width:${checked / 24 * 100}%"></span></div><div class="between muted tiny"><span>${checked} of 24 checked-in</span><span>${remaining} remaining</span></div></div><div class="row" style="margin-top:21px;flex-wrap:wrap"><button class="btn btn-primary" onclick="openQR()">${ic('qr', 15)} Open QR Display</button><button class="btn btn-secondary" onclick="go('attendance')">Manage attendance</button></div></div><div class="card" style="background:linear-gradient(150deg,#21172F,#15151D 70%);border-color:#493363;display:flex;flex-direction:column;justify-content:space-between"><div><div class="row between"><span class="eyebrow">PROJECTOR DISPLAY</span>${badge('Live')}</div><div style="display:grid;place-items:center;padding:17px"><div class="qr-demo" style="width:150px;height:150px;min-width:150px;min-height:150px;padding:8px">${qrPattern('mini')}</div></div><h3 class="h3" style="text-align:center">Dynamic QR ready</h3><p class="muted small" style="text-align:center">Open the central display for students to scan.</p></div><button class="btn btn-secondary" onclick="openQR()">Open display ${ic('arrow', 14)}</button></div></div></div><div class="section two-col"><div class="card"><div class="card-title-row"><h2 class="h2">Recent check-ins</h2><button class="btn btn-ghost btn-sm" onclick="go('attendance')">View all</button></div>${attendance.filter(x => x.status === 'Present' || x.status === 'Late').slice(0, 5).map(s => `<div class="list-row"><div class="person-avatar">${initials(s.name)}</div><div style="flex:1"><strong>${s.name}</strong><div class="muted tiny">${s.id} · ${s.time}</div></div>${badge(s.status)}</div>`).join('')}</div><div class="card"><div class="card-title-row"><h2 class="h2">Session notes</h2>${ic('spark', 18)}</div><p class="muted small">Attendance is updating in this local preview. New registrations can be simulated from the Student view.</p><div class="flow-box"><div class="row">${ic('radio', 16)}<strong class="small">Live update preview</strong></div><p class="muted small" style="margin-bottom:0">Switch to Student preview and complete a check-in to see the attendance totals change here.</p></div></div></div></div>` }
function classesPage() { return `<div class="content">${heading('Classes', 'Your assigned classes and attendance sessions.', `<button class="btn btn-primary" onclick="toast('Class creation is managed by an Academy administrator.')">${ic('plus', 15)} Request a class</button>`)}<div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">${[['JavaScript Fundamentals', 'JS-02', '14:00–16:00', 'Active', '24 students'], ['Database Basics', 'DB-01', '10:00–12:00', 'Scheduled', '18 students'], ['JavaScript Advanced', 'JS-03', '16:00–18:00', 'Scheduled', '20 students'], ['HTML & CSS', 'WD-01', '09:00–11:00', 'Completed', '22 students']].map(c => `<div class="card"><div class="between">${badge(c[3])}<span class="muted tiny">${c[1]}</span></div><h3 style="margin:15px 0 5px">${c[0]}</h3><div class="muted small">${c[2]} · ${c[4]}</div><div class="row" style="margin-top:18px"><button class="btn btn-secondary btn-sm" onclick="go('attendance')">Attendance</button>${c[3] === 'Active' ? '<button class="btn btn-primary btn-sm" onclick="openQR()">Open QR</button>' : ''}</div></div>`).join('')}</div></div>` }
function attendanceStats() { let total = attendance.length, p = attendance.filter(x => x.status === 'Present').length, l = attendance.filter(x => x.status === 'Late').length, a = attendance.filter(x => x.status === 'Absent').length, n = attendance.filter(x => x.status === 'Not checked-in').length, e = attendance.filter(x => x.status === 'Excused').length; return { total, p, l, a, n, e, checked: p + l, rate: total ? Math.round((p + l) / total * 100) : 0 } }
let attendanceFilter = 'All', attendanceSearch = '';
function attendancePage() { let s = attendanceStats(); let visible = attendance.filter(x => (attendanceFilter === 'All' || x.status === attendanceFilter) && [x.name, x.id, x.group].join(' ').toLowerCase().includes(attendanceSearch.toLowerCase())); let filterItems = ['All', 'Present', 'Late', 'Not checked-in', 'Absent', 'Excused']; return `<div class="content">${heading('Attendance', 'Review and manage all student records for a class.', `<button class="btn btn-secondary" onclick="go('audit')">${ic('clock', 15)} Audit log</button><button class="btn btn-ghost" onclick="exportAttendance()">${ic('download', 15)} Export CSV</button>`)}<div class="card" style="margin-bottom:18px"><div class="between" style="flex-wrap:wrap"><div><div class="eyebrow">SELECTED CLASS</div><h2 style="margin:6px 0 3px">JavaScript Fundamentals</h2><div class="muted small">Group JS-02 · Friday, November 27, 2026 · 14:00–16:00</div></div>${badge(sessionState === 'Active' ? 'Live session' : 'Completed session')}</div></div><div class="grid stats-grid">${stat('Total students', s.total, 'users', 'Current group')}${stat('Present', s.p, 'checkCircle', 'On-time registrations', 'success')}${stat('Late', s.l, 'clock', 'Late registrations', 'warning')}${stat(sessionState === 'Active' ? 'Not checked-in' : 'Absent', sessionState === 'Active' ? s.n : s.a, 'user', sessionState === 'Active' ? 'Still may arrive' : 'Final absences', 'danger')}</div><div class="section"><div class="section-head"><div><h2 class="h2">Student records</h2><div class="muted small" style="margin-top:4px">${visible.length} records shown</div></div>${sessionState === 'Active' ? '<button class="btn btn-secondary" onclick="closeSession()">End session</button>' : badge('Completed')}</div><div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;margin-bottom:15px"><div class="search-wrap">${ic('search', 16)}<input class="field" value="${esc(attendanceSearch)}" placeholder="Search name, surname or ID..." oninput="attendanceSearch=this.value;refreshAttendanceRows()"/></div><select class="select" onchange="attendanceFilter=this.value;refreshAttendanceRows()">${filterItems.map(x => `<option ${attendanceFilter === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="tabs" style="margin-bottom:15px">${filterItems.map(x => `<button class="tab ${attendanceFilter === x ? 'active' : ''}" onclick="attendanceFilter='${x}';render()">${x === 'All' ? `All ${s.total}` : x === 'Present' ? `Present ${s.p}` : x === 'Late' ? `Late ${s.l}` : x === 'Not checked-in' ? `Not checked-in ${s.n}` : x === 'Absent' ? `Absent ${s.a}` : `Excused ${s.e}`}</button>`).join('')}</div><div class="table-wrap"><table><thead><tr><th>STUDENT</th><th>STUDENT ID</th><th>CHECK-IN TIME</th><th>NETWORK</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody id="attendance-rows">${attendanceRows(visible)}</tbody></table></div><div class="pagination"><span class="muted tiny">Showing ${visible.length} of ${s.total} students</span><span class="muted tiny">Demo dataset · 1 page</span></div></div></div><div class="section two-col"><div class="card"><div class="card-title-row"><h2 class="h2">Attendance summary</h2>${badge(s.rate + '% attendance')}</div><div class="between"><div><div class="stat-value" style="margin-top:0">${s.checked}/${s.total}</div><div class="muted small">Checked in (Present + Late)</div></div><div class="donut"><div class="donut-center"><strong style="font-size:21px">${s.rate}%</strong><div class="muted tiny">Rate</div></div></div></div></div><div class="card"><div class="card-title-row"><h2 class="h2">Need attention</h2>${ic('alert', 18)}</div><p class="muted small">Students without a recorded check-in appear here while the session is active. Final absence status is assigned according to Academy rules after the session closes.</p><strong>${s.n} not checked-in</strong></div></div></div>` }
function attendanceRows(rows) { if (!rows.length) return '<tr><td colspan="6"><div class="empty">No students match these filters.</div></td></tr>'; return rows.map(s => `<tr><td><div class="person"><div class="person-avatar">${initials(s.name)}</div><div><strong>${esc(s.name)}</strong><div class="muted tiny">${esc(s.group)}</div></div></div></td><td>${esc(s.id)}</td><td>${esc(s.time)}</td><td>${badge(s.network)}</td><td>${badge(s.status)}</td><td><div class="actions"><button class="btn btn-ghost btn-sm" onclick="openDetails('${s.id}')">Details</button><button class="icon-btn" style="width:30px;height:30px" onclick="openEdit('${s.id}')" title="Edit attendance">${ic('edit', 14)}</button></div></td></tr>`).join('') }
function refreshAttendanceRows() { let rows = attendance.filter(x => (attendanceFilter === 'All' || x.status === attendanceFilter) && [x.name, x.id, x.group].join(' ').toLowerCase().includes(attendanceSearch.toLowerCase())); let tbody = document.getElementById('attendance-rows'); if (tbody) tbody.innerHTML = attendanceRows(rows); let count = document.querySelector('.pagination span'); if (count) count.textContent = `Showing ${rows.length} of ${attendance.length} students`; }
function openDetails(id) { let s = attendance.find(x => x.id === id); if (!s) return; modalState = { type: 'details', id }; document.getElementById('modal').innerHTML = `<div class="modal" role="dialog" aria-modal="true"><div class="modal-head"><div><div class="eyebrow">ATTENDANCE DETAILS</div><h2 class="h2" style="margin-top:5px">${esc(s.name)}</h2></div><button class="icon-btn" onclick="closeModal()">${ic('x')}</button></div><div class="divider"></div><div class="grid" style="grid-template-columns:1fr 1fr;gap:16px"><div><div class="muted tiny">STUDENT ID</div><strong>${esc(s.id)}</strong></div><div><div class="muted tiny">GROUP</div><strong>${esc(s.group)}</strong></div><div><div class="muted tiny">CLASS</div><strong>JavaScript Fundamentals</strong></div><div><div class="muted tiny">CHECK-IN TIME</div><strong>${esc(s.time)}</strong></div><div><div class="muted tiny">NETWORK VERIFICATION</div>${badge(s.network)}</div><div><div class="muted tiny">REGISTRATION SOURCE</div><strong>${esc(s.method)}</strong></div></div><div class="divider"></div><div class="between"><span class="muted small">Current attendance status</span>${badge(s.status)}</div><div class="modal-actions"><button class="btn btn-ghost" onclick="closeModal()">Close</button>${role === 'lecturer' || role === 'admin' ? `<button class="btn btn-primary" onclick="closeModal();openEdit('${s.id}')">Edit attendance</button>` : ''}</div></div>`; document.getElementById('modal').classList.add('open') }
function openEdit(id) { let s = attendance.find(x => x.id === id); if (!s) return; modalState = { type: 'edit', id }; document.getElementById('modal').innerHTML = `<div class="modal" role="dialog" aria-modal="true"><div class="modal-head"><div><div class="eyebrow">MANUAL OVERRIDE</div><h2 class="h2" style="margin-top:5px">Edit attendance</h2></div><button class="icon-btn" onclick="closeModal()">${ic('x')}</button></div><p class="muted small">Update the student's status. The original value and this change will be kept in the audit history.</p><div class="divider"></div><div class="stack"><div class="muted tiny">STUDENT</div><strong>${esc(s.name)}</strong><div class="muted tiny">${esc(s.id)} · JavaScript Fundamentals</div></div><label class="field-label">Current status</label><div>${badge(s.status)}</div><label class="field-label" for="new-status">New status</label><select class="select" id="new-status" style="width:100%">${['Present', 'Late', 'Absent', 'Excused', 'Not checked-in'].map(x => `<option ${s.status === x ? 'selected' : ''}>${x}</option>`).join('')}</select><label class="field-label" for="change-reason">Reason for change <span style="color:var(--danger)">*</span></label><textarea id="change-reason" placeholder="Explain why this record is being changed..."></textarea><div class="flow-box" style="margin-top:12px"><div class="row">${ic('shield', 16)}<strong class="small">Audit trail</strong></div><p class="muted small" style="margin:6px 0 0">Your name, timestamp, previous status, new status and reason will be recorded.</p></div><div class="modal-actions"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="saveEdit('${id}')">Save changes</button></div></div>`; document.getElementById('modal').classList.add('open') }
function saveEdit(id) { let s = attendance.find(x => x.id === id), next = document.getElementById('new-status')?.value, reason = document.getElementById('change-reason')?.value.trim(); if (!reason) { toast('Please provide a reason for the change.'); return } if (next === s.status) { toast('No status change detected.'); return } let previous = s.status; s.status = next; if (next === 'Present' || next === 'Late') { if (s.time === '—') s.time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); s.network = s.network === '—' ? 'Manual override' : s.network; s.method = 'Manual' } else if (next === 'Absent' || next === 'Excused' || next === 'Not checked-in') { s.time = '—'; s.method = 'Manual' } audit.unshift({ name: role === 'admin' ? 'Admin User' : 'John Doe', student: s.name, id: s.id, from: previous, to: next, reason, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' · Nov 27', source: role === 'admin' ? 'Admin Dashboard' : 'Lecturer Dashboard' }); closeModal(); render(); toast('Attendance updated. Audit event added to this preview.') }
function closeSession() { if (!confirm('End this attendance session? Students who have not checked in will be marked Absent in this demo.')) return; attendance.forEach(s => { if (s.status === 'Not checked-in') { audit.unshift({ name: 'John Doe', student: s.name, id: s.id, from: 'Not checked-in', to: 'Absent', reason: 'Session closed; no check-in was recorded.', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' · Nov 27', source: 'Lecturer Dashboard' }); s.status = 'Absent' } }); sessionState = 'Completed'; render(); toast('Session ended in this local preview.') }
function exportAttendance() { let rows = [['Student', 'Student ID', 'Group', 'Check-in Time', 'Status', 'Network', 'Source'], ...attendance.map(s => [s.name, s.id, s.group, s.time, s.status, s.network, s.method])]; let csv = rows.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\n'); let blob = new Blob([csv], { type: 'text/csv' }), url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = 'smart-checkin-attendance-demo.csv'; a.click(); URL.revokeObjectURL(url); toast('Demo attendance CSV exported.') }
function auditPage() { return `<div class="content">${heading('Audit Log', 'A chronological record of attendance and administrative changes.', `<span class="badge neutral">Append-only preview</span>`)}<div class="card"><div class="card-title-row"><div><h2 class="h2">Activity history</h2><p class="muted small" style="margin:5px 0 0">Changes made in this browser preview.</p></div><select class="select" id="audit-filter" onchange="filterAudit(this.value)"><option value="All">All events</option><option value="Lecturer Dashboard">Lecturer</option><option value="Admin Dashboard">Administrator</option></select></div><div id="audit-list">${auditRows(audit)}</div></div></div>` }
function auditRows(rows) { return rows.map(a => `<div class="list-row" style="align-items:flex-start"><div class="person-avatar">${initials(a.name)}</div><div style="flex:1;min-width:0"><strong>${esc(a.name)}</strong> updated <strong>${esc(a.student)}</strong><div class="row" style="margin:8px 0;flex-wrap:wrap">${badge(a.from)} ${ic('arrow', 13)} ${badge(a.to)}</div><div class="muted small">${esc(a.reason)}</div><div class="muted tiny" style="margin-top:6px">${esc(a.time)} · ${esc(a.source)}</div></div></div>`).join('') || '<div class="empty">No audit events yet.</div>' }
function filterAudit(v) { document.getElementById('audit-list').innerHTML = auditRows(v === 'All' ? audit : audit.filter(x => x.source === v)) }
function qrPattern(size = 'full') { let n = size === 'mini' ? 21 : 29, seed = 17; function rand() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280 } let m = Array.from({ length: n }, () => Array.from({ length: n }, () => rand() > .52)); function finder(x, y) { for (let r = 0; r < 7; r++)for (let c = 0; c < 7; c++)m[y + r][x + c] = (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)); } finder(0, 0); finder(n - 7, 0); finder(0, n - 7); let cell = 100 / n, rects = ''; for (let y = 0; y < n; y++)for (let x = 0; x < n; x++)if (m[y][x]) rects += `<rect x="${(x * cell).toFixed(2)}" y="${(y * cell).toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}"/>`; return `<svg viewBox="0 0 100 100" role="img" aria-label="Decorative non-scannable QR preview">${rects}</svg>` }
function qrPage() { return `<div class="qr-screen" id="qr-screen"><div class="qr-top"><div class="brand"><div class="brand-mark">${ic('scan', 21)}</div><div><div class="brand-name">SMART CHECK-IN</div><div class="brand-sub">ACADEMY ATTENDANCE</div></div></div><div class="qr-top-actions"><span id="qr-online-badge">${qrOnline ? badge('Live session') : badge('Connection lost')}</span><button class="btn btn-secondary btn-sm preview-only" onclick="toggleQrConnection()">${ic('wifi', 14)} Simulate connection</button><button class="btn btn-ghost btn-sm" onclick="exitQr()">Exit display</button><button class="btn btn-primary btn-sm fullscreen-action" onclick="enterFullscreen()">${ic('monitor', 14)} Fullscreen</button></div></div>${!qrOnline ? '<div class="qr-offline">Connection interrupted — check-in is unavailable. The previous QR has been hidden.</div>' : ''}<div class="qr-center"><div><div class="eyebrow">STUDENT CHECK-IN</div><h1 class="h1" style="font-size:34px;margin:7px 0">Scan to check in</h1><div class="subtitle">Use your phone camera to scan the QR code below.</div><div style="margin-top:12px;font-weight:700;font-size:17px">JavaScript Fundamentals</div><div class="muted small">Group JS-02 · 14:00–16:00 · John Doe</div></div><div class="qr-demo">${qrOnline ? qrPattern() : `<div style="color:#514B59;text-align:center;font-size:13px">QR unavailable<br/>Waiting for connection</div>`}</div><div class="qr-demo-label">${qrOnline ? 'DEMO PREVIEW · NOT SCANNABLE' : 'QR TEMPORARILY DISABLED'}</div><div class="qr-count"><div class="between"><div><div class="muted tiny">NEXT QR REFRESH IN</div><div id="qr-count" style="font-size:28px;font-weight:780;color:#D6B8FF;letter-spacing:-.04em">00:${String(qrTick).padStart(2, '0')}</div></div><div class="stat-icon">${ic('refresh', 20)}</div></div><div class="progress" style="margin:8px 0"><span id="qr-progress" style="width:${qrTick * 10}%"></span></div><div class="muted tiny">Automatic token rotation · 10-second preview interval</div></div><div class="flow-box" style="width:min(100%,430px);text-align:left"><div class="row">${ic('phone', 17)}<strong>How to check in</strong></div><div class="muted small" style="margin-top:8px">01. Open your phone camera<br/>02. Scan the QR code<br/>03. Wait for attendance confirmation</div></div></div><div class="qr-bottom"><div><div class="muted tiny">STUDENT ATTENDANCE</div><div style="font-size:27px;font-weight:780">${attendanceStats().checked} <span class="muted" style="font-size:15px">/ ${attendance.length}</span></div><div class="muted tiny">${attendanceStats().rate}% checked in</div></div><div style="flex:1;max-width:460px"><div class="progress"><span style="width:${attendanceStats().rate}%"></span></div><div class="between muted tiny" style="margin-top:8px"><span>${attendanceStats().checked} checked-in</span><span>${attendanceStats().n} remaining</span></div></div><div class="row"><span style="color:var(--success)">${ic('wifi', 14)} Academy Wi-Fi</span></div></div><div class="qr-display-note">Public classroom display · No student names are shown · UI preview only</div></div>` }
function openQR() { page = 'qr'; render(); qrTick = 10; startQrTimer(); enterFullscreen() }
function enterFullscreen() { let el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) { el.requestFullscreen().catch(() => toast('Fullscreen was blocked. Use the Fullscreen button.')) } }
function exitQr() { clearInterval(qrTimer); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => { }); page = 'overview'; render() }
function toggleQrConnection() { qrOnline = !qrOnline; render(); startQrTimer(); toast(qrOnline ? 'Preview connection restored.' : 'Preview connection interrupted.') }
function startQrTimer() { clearInterval(qrTimer); qrTick = 10; qrTimer = setInterval(() => { if (page !== 'qr') { clearInterval(qrTimer); return } if (!qrOnline) return; qrTick = qrTick <= 1 ? 10 : qrTick - 1; let e = document.getElementById('qr-count'), p = document.getElementById('qr-progress'); if (e) e.textContent = '00:' + String(qrTick).padStart(2, '0'); if (p) p.style.width = (qrTick * 10) + '%'; }, 1000) }
function studentHeader() { return `<div class="student-header"><div class="brand" style="padding:0"><div class="brand-mark">${ic('scan', 19)}</div><div><div class="brand-name">SMART CHECK-IN</div><div class="brand-sub">STUDENT PORTAL</div></div></div><div class="row"><select class="role-select" aria-label="Preview role" onchange="switchRole(this.value)"><option value="student" selected>Student preview</option><option value="lecturer">Lecturer preview</option><option value="admin">Admin preview</option></select><button class="icon-btn" onclick="go('profile')" aria-label="Profile"><div class="avatar" style="width:26px;height:26px">SW</div></button></div></div>` }
function studentNav() { return `<nav class="student-nav">${studentNavItems()}</nav>` }
function studentNavItems() { return studentNavConfig.map(n => `<button class="${page === n[0] ? 'active' : ''}" onclick="go('${n[0]}')">${ic(n[2], 20)}<span>${n[1]}</span></button>`).join('') }
function studentWrap(inner) { return `<div class="student-viewport"><div class="student-shell">${studentHeader()}${inner}</div></div>${studentNav()}` }
function studentHome() { let checked = studentHasCheckedIn; return studentWrap(`<div class="student-hero"><div class="eyebrow">FRIDAY · NOVEMBER 27</div><h1>Hello, Sarah!</h1><div class="subtitle">Ready for your next class?</div></div><div class="student-card"><div class="between"><span class="badge ${checked ? 'success' : 'success'}">${checked ? 'CHECKED IN' : 'ACTIVE CLASS'}</span>${ic('book', 20)}</div><h2 style="font-size:20px;margin:15px 0 4px">JavaScript Fundamentals</h2><div class="muted small">Group JS-02</div><div class="divider"></div><div class="between"><span class="muted small">Lecturer</span><strong class="small">John Doe</strong></div><div class="between" style="margin-top:9px"><span class="muted small">Schedule</span><strong class="small">14:00–16:00</strong></div>${checked ? `<div class="flow-box" style="margin-top:17px"><div class="row">${ic('checkCircle', 18)}<strong class="small">Attendance confirmed</strong></div><p class="muted small" style="margin:6px 0 0">Your check-in was recorded at ${esc(studentCheckinTime)}.</p></div>` : `<div class="flow-box" style="margin-top:17px"><div class="row">${ic('scan', 18)}<strong class="small">How to check in</strong></div><p class="muted small" style="margin:7px 0 0">Open your phone camera and scan the QR code displayed in your classroom.</p></div><button class="btn btn-primary" style="width:100%;margin-top:15px" onclick="go('checkin')">${ic('qr', 16)} Simulate QR scan</button><div class="muted tiny" style="text-align:center;margin-top:7px">Demo action · no real QR scan</div>`}</div><div class="section-head"><h2 class="h2">My attendance</h2><span class="muted tiny">This month</span></div><div class="student-stats"><div class="student-stat"><div class="muted tiny">ATTENDANCE RATE</div><div class="stat-value" style="font-size:27px">92%</div><div class="stat-note">November 2026</div></div><div class="student-stat"><div class="muted tiny">CLASSES ATTENDED</div><div class="stat-value" style="font-size:27px">11</div><div class="stat-note">Out of 12 classes</div></div></div><div class="section"><div class="section-head"><h2 class="h2">Recent attendance</h2><button class="btn btn-ghost btn-sm" onclick="go('history')">View all</button></div><div class="card">${[['JavaScript Fundamentals', 'Nov 26', 'Present'], ['Database Basics', 'Nov 24', 'Late']].map(x => `<div class="student-list-item"><div style="flex:1"><strong class="small">${x[0]}</strong><div class="muted tiny">${x[1]}</div></div>${badge(x[2])}</div>`).join('')}</div></div>`) }
let studentCheckinTime = '14:02:35', checkStep = 0;
function studentCheckin() { return studentWrap(`<div class="section-head"><button class="btn btn-ghost btn-sm" onclick="go('home')">${ic('chevron', 13)} Back</button><span class="muted tiny">CHECK-IN</span></div><div class="student-hero" style="text-align:center;margin-top:15px"><div class="success-mark" style="background:#261B36;color:#C7A5FF">${ic('shield', 36)}</div><h1 style="font-size:25px;margin-top:17px">Verifying check-in</h1><div class="subtitle">Please wait while we confirm your attendance.</div></div><div class="card" style="margin-top:25px"><div class="list-row">${ic('checkCircle', 18)}<div style="flex:1" class="small">Session received</div>${badge('Done')}</div><div class="list-row">${ic('user', 18)}<div style="flex:1" class="small">Account verification</div>${badge(checkStep >= 1 ? 'Done' : 'Checking')}</div><div class="list-row">${ic('wifi', 18)}<div style="flex:1" class="small">Academy network</div>${badge(checkStep >= 2 ? 'Done' : 'Pending')}</div><div class="list-row">${ic('database', 18)}<div style="flex:1" class="small">Save attendance</div>${badge(checkStep >= 3 ? 'Done' : 'Pending')}</div></div><div class="flow-box" style="margin-top:16px"><strong class="small">Demo verification</strong><p class="muted small" style="margin:5px 0 0">This preview simulates the server checks. It does not contact Academy services.</p></div><button class="btn btn-primary" style="width:100%;margin-top:17px" onclick="completeStudentCheckin()">${ic('check', 15)} Complete demo check-in</button><button class="btn btn-ghost" style="width:100%;margin-top:9px" onclick="go('network-error')">Preview Wi-Fi error state</button>`) }
function completeStudentCheckin() { studentHasCheckedIn = true; studentStatus = 'Present'; studentCheckinTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }); let s = attendance.find(x => x.id === 'ST-121'); let previous = s?.status || 'Not checked-in'; if (s) { s.status = 'Present'; s.time = studentCheckinTime; s.network = 'Demo verified'; s.method = 'QR preview' } audit.unshift({ name: 'Sarah Wilson', student: 'Sarah Wilson', id: 'ST-121', from: previous, to: 'Present', reason: 'Student check-in simulated in UI preview.', time: studentCheckinTime + ' · Nov 27', source: 'Student Mobile' }); go('success') }
function studentSuccess() { return studentWrap(`<div class="section-head"><button class="btn btn-ghost btn-sm" onclick="go('home')">${ic('chevron', 13)} Home</button><span class="muted tiny">CHECK-IN RESULT</span></div><div style="text-align:center;padding:25px 0 20px"><div class="success-mark">${ic('check', 38)}</div><h1 style="font-size:28px;margin:17px 0 5px">You're checked in!</h1><p class="muted small">Your attendance has been successfully recorded in this preview.</p>${badge(studentStatus.toUpperCase())}</div><div class="card"><div class="muted tiny">CLASS</div><h2 style="font-size:18px;margin:6px 0">JavaScript Fundamentals</h2><div class="divider"></div><div class="between"><span class="muted small">Student</span><strong class="small">Sarah Wilson</strong></div><div class="between" style="margin-top:12px"><span class="muted small">Date</span><strong class="small">${today}</strong></div><div class="between" style="margin-top:12px"><span class="muted small">Check-in time</span><strong class="small">${esc(studentCheckinTime)}</strong></div><div class="between" style="margin-top:12px"><span class="muted small">Status</span>${badge(studentStatus)}</div></div><button class="btn btn-primary" style="width:100%;margin-top:18px" onclick="go('home')">Back to Home</button><div class="muted tiny" style="text-align:center;margin-top:11px">You can safely close this page.</div>`) }
function networkError() { return studentWrap(`<div class="section-head"><button class="btn btn-ghost btn-sm" onclick="go('checkin')">${ic('chevron', 13)} Back</button></div><div style="text-align:center;padding:22px 0"><div class="success-mark" style="background:#382A1B;color:var(--warning)">${ic('wifiOff', 34)}</div><h1 style="font-size:25px;margin:17px 0 6px">Network required</h1><p class="muted small">Connect to Academy Wi-Fi to complete attendance.</p></div><div class="card"><strong class="small">What should you do?</strong><p class="muted small">1. Open your phone's Wi-Fi settings.<br/>2. Connect to Academy Wi-Fi.<br/>3. Scan the current classroom QR code again.</p></div><button class="btn btn-primary" style="width:100%;margin-top:17px" onclick="go('checkin')">Try again</button><div class="muted tiny" style="text-align:center;margin-top:10px">No attendance was recorded in this error simulation.</div>`) }
function studentHistory() { let rows = [['Nov 26', 'JavaScript Fundamentals', '14:02', 'Present'], ['Nov 24', 'Database Basics', '14:18', 'Late'], ['Nov 21', 'JavaScript Fundamentals', '—', 'Absent'], ['Nov 19', 'HTML & CSS', '13:55', 'Present'], ['Nov 17', 'Database Basics', '14:03', 'Present'], ['Nov 14', 'JavaScript Fundamentals', '—', 'Excused'], ['Nov 12', 'HTML & CSS', '14:08', 'Present']].filter(x => studentFilter === 'All' || x[3] === studentFilter); return studentWrap(`<div class="student-hero"><div class="eyebrow">STUDENT RECORDS</div><h1>My Attendance</h1><div class="subtitle">Your attendance history and monthly summary.</div></div><div class="student-card"><div class="muted tiny">ATTENDANCE RATE · NOVEMBER 2026</div><div class="stat-value" style="font-size:34px">92%</div><div class="progress"><span style="width:92%"></span></div><div class="muted tiny" style="margin-top:8px">11 attended out of 12 recorded classes</div></div><div class="student-stats"><div class="student-stat"><div class="muted tiny">PRESENT</div><div class="stat-value" style="font-size:25px;color:var(--success)">9</div></div><div class="student-stat"><div class="muted tiny">LATE</div><div class="stat-value" style="font-size:25px;color:var(--warning)">1</div></div><div class="student-stat"><div class="muted tiny">ABSENT</div><div class="stat-value" style="font-size:25px;color:var(--danger)">1</div></div><div class="student-stat"><div class="muted tiny">EXCUSED</div><div class="stat-value" style="font-size:25px">1</div></div></div><div class="section"><div class="section-head"><h2 class="h2">November 2026</h2><select class="select" style="min-width:125px" onchange="toast('Month selector is a visual demo.')"><option>November 2026</option><option>October 2026</option><option>September 2026</option></select></div><div class="tabs" style="margin-bottom:13px">${['All', 'Present', 'Late', 'Absent', 'Excused'].map(x => `<button class="tab ${studentFilter === x ? 'active' : ''}" onclick="studentFilter='${x}';render()">${x}</button>`).join('')}</div><div class="card">${rows.map(x => `<div class="student-list-item"><div style="width:48px;background:#201B2A;border-radius:9px;padding:8px;text-align:center"><div class="eyebrow" style="font-size:8px">${x[0].split(' ')[0]}</div><strong>${x[0].split(' ')[1]}</strong></div><div style="flex:1;min-width:0"><strong class="small">${x[1]}</strong><div class="muted tiny">${x[2] === '—' ? 'No check-in' : `Checked in at ${x[2]}`}</div></div>${badge(x[3])}</div>`).join('') || '<div class="empty">No matching records.</div>'}</div></div>`) }
function studentProfile() { return studentWrap(`<div class="student-hero"><div class="eyebrow">ACCOUNT</div><h1>My Profile</h1><div class="subtitle">Your Academy account information.</div></div><div class="student-card" style="text-align:center"><div class="avatar" style="width:72px;height:72px;font-size:20px;margin:0 auto 12px">SW</div><h2 style="margin:0 0 4px">Sarah Wilson</h2><div class="muted small">Student · Group JS-02</div></div><div class="card"><div class="health-row"><span class="muted small">Student ID</span><strong class="small">ST-121</strong></div><div class="health-row"><span class="muted small">Email</span><strong class="small">sarah@student.academy</strong></div><div class="health-row"><span class="muted small">Group</span><strong class="small">JS-02</strong></div><div class="health-row"><span class="muted small">Account status</span>${badge('Active')}</div></div><div class="card" style="margin-top:15px"><div class="row">${ic('shield', 18)}<strong class="small">Account security</strong></div><p class="muted small">Sign-in and identity are managed by Academy Account.</p><button class="btn btn-secondary btn-sm" onclick="toast('Academy account settings are not connected in this preview.')">Account settings</button></div><button class="btn btn-danger" style="width:100%;margin-top:15px" onclick="toast('Sign-out is disabled in this UI preview.')">${ic('logout', 15)} Sign out</button>`) }
function adminOverview() { return `<div class="content">${heading('Administration', 'Manage Academy users, classes and system configuration.', `<button class="btn btn-secondary" onclick="go('settings')">${ic('settings', 15)} System settings</button>`)}<div class="grid stats-grid">${stat('Total students', '248', 'users', 'Across all active groups')}${stat('Lecturers', '18', 'graduation', 'Academy teaching staff')}${stat('Groups', '16', 'usersRound', 'Currently configured')}${stat('Active classes', '32', 'book', 'Scheduled and live')}</div><div class="section two-col"><div class="card"><div class="card-title-row"><h2 class="h2">System integrations</h2>${badge('Preview')}</div>${[['QR service', 'Dynamic token display', 'Preview only'], ['WebSocket', 'Live attendance updates', 'Preview only'], ['Core Engine', 'Attendance event delivery', 'Not connected'], ['Slack', 'Lecturer overrides', 'Not connected'], ['Retention Radar', 'Follow-up workflow', 'Not connected']].map(x => `<div class="health-row"><div><strong class="small">${x[0]}</strong><div class="muted tiny">${x[1]}</div></div>${badge(x[2])}</div>`).join('')}</div><div class="card"><div class="card-title-row"><h2 class="h2">Attendance overview</h2><span class="muted tiny">This month</span></div><div class="between"><div><div class="stat-value" style="font-size:34px;margin:0">89%</div><div class="muted small">Average attendance rate</div></div><div class="donut"><div class="donut-center"><strong style="font-size:20px">89%</strong><div class="muted tiny">Average</div></div></div></div><div class="divider"></div><div class="between"><span class="muted small">Groups with follow-up flags</span><strong>4</strong></div><div class="between" style="margin-top:10px"><span class="muted small">Classes today</span><strong>12</strong></div><button class="btn btn-secondary btn-sm" style="margin-top:18px" onclick="go('analytics')">View analytics</button></div></div><div class="section"><div class="section-head"><h2 class="h2">Quick actions</h2><span class="muted tiny">Common administration tasks</span></div><div class="grid quick-grid">${[['Add student', 'Create a student account', 'userPlus', 'students'], ['Add lecturer', 'Create a lecturer profile', 'graduation', 'lecturers'], ['Create group', 'Set up a learning group', 'usersRound', 'groups'], ['Create class', 'Schedule a new class', 'calendarPlus', 'classes']].map(x => `<button class="quick-card" onclick="openCreate('${x[3]}')">${ic(x[2], 23)}<strong>${x[0]}</strong><span>${x[1]}</span></button>`).join('')}</div></div><div class="section"><div class="card"><div class="card-title-row"><h2 class="h2">Recent administrative activity</h2><button class="btn btn-ghost btn-sm" onclick="go('audit')">View audit log</button></div>${audit.slice(0, 4).map(a => `<div class="list-row"><div class="person-avatar">${initials(a.name)}</div><div style="flex:1"><strong>${esc(a.name)}</strong><div class="muted tiny">${esc(a.student)} · ${esc(a.time)}</div></div>${badge('Updated')}</div>`).join('')}</div></div></div>` }
function adminTable(section) {
  const columnsBySection = {
    students: ['Student', 'Student ID', 'Group', 'Email', 'Status'],
    lecturers: ['Lecturer', 'Email', 'Assigned Groups', 'Classes', 'Status'],
    groups: ['Group ID', 'Program', 'Students', 'Lecturer', 'Status'],
    classes: ['Class', 'Group', 'Lecturer', 'Schedule', 'Status'],
  };

  const titles = {
    students: 'Students',
    lecturers: 'Lecturers',
    groups: 'Groups',
    classes: 'Classes',
  };

  const columns = columnsBySection[section];
  const rows = adminData[section];
  const demoTotals = { students: 248, lecturers: 18, groups: 16, classes: 32 };
  const total = ['students', 'groups', 'lecturers'].includes(section) ? rows.length : demoTotals[section];
  const dataSourceLabel = section === 'students'
    ? (studentsApiReady ? 'PostgreSQL connected' : 'API data loading')
    : section === 'groups'
      ? (groupsApiReady ? 'PostgreSQL connected' : 'API data loading')
      : section === 'lecturers'
        ? (lecturersApiReady ? 'PostgreSQL connected' : 'API data loading')
        : 'Demo data';

  return `
    <div class="content">
      ${heading(
    titles[section],
    `Manage Academy ${section}.`,
    `<button class="btn btn-primary" onclick="openCreate('${section}')">
          ${ic('plus', 15)} Add ${section === 'classes' ? 'class' : section.slice(0, -1)}
        </button>`
  )}
      <div class="card">
        <div class="row" style="margin-bottom:16px;flex-wrap:wrap">
          <div class="search-wrap">
            ${ic('search', 16)}
            <input class="field" placeholder="Search ${section}..." oninput="adminSearch(this.value,'${section}')" />
          </div>
          <span class="muted small">${total} ${section === 'students' ? 'API records' : 'total records'}</span>
          <span style="margin-left:auto">${badge(dataSourceLabel)}</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>${columns.map((column) => `<th>${column.toUpperCase()}</th>`).join('')}<th>ACTION</th></tr>
            </thead>
            <tbody id="admin-${section}-rows">${renderAdminRows(rows, section)}</tbody>
          </table>
        </div>
        <div class="pagination">
          <span class="muted tiny">Showing ${rows.length} records</span>
          <span class="muted tiny">${section === 'students' ? 'Connected to /api/students' : section === 'groups' ? 'Connected to /api/groups' : section === 'lecturers' ? 'Connected to /api/lecturers' : 'Preview data'}</span>
        </div>
      </div>
    </div>`;
}

function renderAdminRows(rows, section) {
  if (rows.length === 0) {
    return '<tr><td colspan="7"><div class="empty">No matching records.</div></td></tr>';
  }

  return rows.map((row) => {
    const realIndex = adminData[section].indexOf(row);
    let deleteButton = '';

    if (section === 'students' && row.apiId) {
      deleteButton = `<button class="btn btn-danger btn-sm" onclick="deleteStudent(${row.apiId})">Delete</button>`;
    }

    if (section === 'groups' && row.apiId) {
      deleteButton = `<button class="btn btn-danger btn-sm" onclick="deleteGroup(${row.apiId})">Delete</button>`;
    }

    if (section === 'lecturers' && row.apiId) {
      deleteButton = `<button class="btn btn-danger btn-sm" onclick="deleteLecturer(${row.apiId})">Delete</button>`;
    }

    const cells = row.map((value, index) => {
      const isStatus = index === row.length - 1 &&
        ['Active', 'Inactive', 'Completed', 'Scheduled'].includes(value);

      return `<td>${index === 0 ? `<strong>${esc(value)}</strong>` : isStatus ? badge(value) : esc(value)}</td>`;
    }).join('');

    return `
      <tr>
        ${cells}
        <td>
          <div class="actions">
            <button class="btn btn-ghost btn-sm" onclick="openAdminEdit('${section}', ${realIndex})">View / Edit</button>
            ${deleteButton}
          </div>
        </td>
      </tr>`;
  }).join('');
}

function adminSearch(val, p) { let f = adminData[p].filter(r => r.join(' ').toLowerCase().includes(val.toLowerCase())); let body = document.getElementById(`admin-${p}-rows`); if (body) body.innerHTML = renderAdminRows(f, p) }


async function deleteStudent(studentId) {
  const student = adminData.students.find((row) => row.apiId === studentId);

  if (!student) {
    toast('Student record not found.');
    return;
  }

  const confirmed = window.confirm(`Delete ${student[0]} from the PostgreSQL database?`);
  if (!confirmed) return;

  try {
    await StudentApi.remove(studentId);

    addStudentAuditEntry(student[0], 'Deleted', 'Student deleted through the PostgreSQL-backed REST API.');
    await loadStudentsFromApi(false);
    render();
    toast('Student deleted from the database.');
  } catch (error) {
    console.error('Delete student failed:', error);
    toast(error.message || 'Could not connect to the Students API.');
  }
}

async function deleteGroup(groupId) {
  const group = adminData.groups.find((row) => row.apiId === groupId);

  if (!group) {
    toast('Group record not found.');
    return;
  }

  const confirmed = window.confirm(`Delete group ${group[0]} from the PostgreSQL database?`);
  if (!confirmed) return;

  try {
    await GroupApi.remove(groupId);

    addGroupAuditEntry(
      group[0],
      'Deleted',
      'Group deleted through the PostgreSQL-backed REST API.'
    );

    await loadGroupsFromApi(false);
    render();
    toast('Group deleted from the database.');
  } catch (error) {
    console.error('Delete group failed:', error);
    toast(error.message || 'Could not connect to the Groups API.');
  }
}

async function deleteLecturer(lecturerId) {
  const lecturer = adminData.lecturers.find((row) => row.apiId === lecturerId);

  if (!lecturer) {
    toast('Lecturer record not found.');
    return;
  }

  const confirmed = window.confirm(`Delete ${lecturer[0]} from the PostgreSQL database?`);
  if (!confirmed) return;

  try {
    await LecturerApi.remove(lecturerId);

    addLecturerAuditEntry(
      lecturer[0],
      'Deleted',
      'Lecturer deleted through the Lecturers REST API.'
    );

    await loadLecturersFromApi(false);
    render();
    toast('Lecturer deleted from the database.');
  } catch (error) {
    console.error('Delete lecturer failed:', error);
    toast(error.message || 'Could not connect to the Lecturers API.');
  }
}

function openCreate(type) {
  const forms = {
    students: {
      title: 'Add student',
      fields: ['Full name', 'Student ID', 'Group', 'Email'],
      description: 'This student will be created through the REST API.',
    },
    lecturers: {
      title: 'Add lecturer',
      fields: ['Full name', 'Email', 'Assigned groups'],
      description: 'This lecturer will be created through the REST API.',
    },
    groups: {
      title: 'Create group',
      fields: ['Group ID', 'Program name', 'Lecturer'],
      description: 'This group will be created through the REST API.',
    },
    classes: {
      title: 'Create class',
      fields: ['Class name', 'Group', 'Lecturer', 'Schedule'],
      description: 'This record is stored only in the local UI preview.',
    },
  };

  const form = forms[type];
  modalState = { type: 'create', entity: type };

  const fieldsHtml = form.fields.map((field, index) => `
    <label class="field-label">${field}</label>
    <input class="field" style="width:100%" id="create-${index}" placeholder="Enter ${field.toLowerCase()}" />
  `).join('');

  document.getElementById('modal').innerHTML = `
    <div class="modal" role="dialog" aria-modal="true">
      <div class="modal-head">
        <div>
          <div class="eyebrow">ADMINISTRATION</div>
          <h2 class="h2" style="margin-top:5px">${form.title}</h2>
        </div>
        <button class="icon-btn" onclick="closeModal()">${ic('x')}</button>
      </div>
      <p class="muted small">${form.description}</p>
      ${fieldsHtml}
      <div class="modal-actions">
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveCreate('${type}')">Create</button>
      </div>
    </div>`;

  document.getElementById('modal').classList.add('open');
}
async function saveCreate(section) {
  const fields = [...document.querySelectorAll('#modal input')]
    .map((input) => input.value.trim());

  if (!fields[0]) {
    toast('Please enter a name or title.');
    return;
  }

  // Student records are created through the REST API.
  if (section === 'students') {
    const studentData = {
      name: fields[0],
      studentId: fields[1],
      group: fields[2] || 'Unassigned',
      email: fields[3],
    };

    try {
      const result = await StudentApi.create(studentData);

      addStudentAuditEntry(result.name, 'Created', 'Student created through the REST API.');
      closeModal();
      page = 'students';
      await loadStudentsFromApi(false);
      render();
      toast('Student created successfully.');
    } catch (error) {
      console.error('Create student failed:', error);
      toast(error.message || 'Could not connect to the Students API.');
    }

    return;
  }

  // Lecturer records are created through the REST API.
  if (section === 'lecturers') {
    const lecturerData = {
      name: fields[0],
      email: fields[1],
      groups: fields[2] || 'Unassigned',
    };

    try {
      const createdLecturer = await LecturerApi.create(lecturerData);

      addLecturerAuditEntry(
        createdLecturer.name,
        'Created',
        'Lecturer created through the Lecturers REST API.'
      );

      closeModal();
      page = 'lecturers';
      await loadLecturersFromApi(false);
      render();
      toast('Lecturer created successfully.');
    } catch (error) {
      console.error('Create lecturer failed:', error);
      toast(error.message || 'Could not connect to the Lecturers API.');
    }

    return;
  }

  // Groups are also created through the REST API.
  if (section === 'groups') {
    const groupData = {
      groupId: fields[0],
      program: fields[1],
      lecturer: fields[2] || 'Unassigned',
    };

    try {
      const createdGroup = await GroupApi.create(groupData);

      addGroupAuditEntry(
        createdGroup.groupId,
        'Created',
        'Group created through the Groups REST API.'
      );

      closeModal();
      page = 'groups';
      await loadGroupsFromApi(false);
      render();
      toast('Group created successfully.');
    } catch (error) {
      console.error('Create group failed:', error);
      toast(error.message || 'Could not connect to the Groups API.');
    }

    return;
  }

  // Other admin tables remain local demo data for now.
  const rows = adminData[section];
  let newRow;

  if (section === 'lecturers') {
    newRow = [fields[0], fields[1] || '—', fields[2] || 'Unassigned', fields[3] || '0 classes', 'Active'];
  } else if (section === 'groups') {
    newRow = [fields[1] || 'GR-NEW', fields[0], fields[2] || '0', fields[3] || 'Unassigned', 'Active'];
  } else {
    newRow = [fields[0], fields[1] || 'Unassigned', fields[2] || 'Unassigned', fields[3] || 'TBD', 'Scheduled'];
  }

  rows.unshift(newRow);
  audit.unshift({
    name: 'Admin User',
    student: newRow[0],
    id: newRow[1] || '',
    from: '—',
    to: 'Created',
    reason: `Created ${section.slice(0, -1)} record in UI preview.`,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' · Nov 27',
    source: 'Admin Dashboard',
  });

  closeModal();
  page = section;
  render();
  toast(`${section.slice(0, -1)} added to this local preview.`);
}

function openAdminEdit(type, index) {
  const row = adminData[type][index];
  if (!row) return;

  modalState = { type: 'admin-edit', entity: type, index };

  if (type === 'groups') {
    const fields = [
      { label: 'Group ID', value: row[0] },
      { label: 'Program name', value: row[1] },
      { label: 'Lecturer', value: row[3] },
      { label: 'Status (Active or Inactive)', value: row[4] },
    ];

    const fieldsHtml = fields.map((field, fieldIndex) => `
      <label class="field-label">${field.label}</label>
      <input class="field" style="width:100%" data-field="${fieldIndex}" value="${esc(field.value)}" />
    `).join('');

    document.getElementById('modal').innerHTML = `
      <div class="modal" role="dialog" aria-modal="true">
        <div class="modal-head">
          <h2 class="h2">Edit group</h2>
          <button class="icon-btn" onclick="closeModal()">${ic('x')}</button>
        </div>
        <p class="muted small">Changes will be sent to the Groups REST API.</p>
        ${fieldsHtml}
        <div class="modal-actions">
          <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
          <button class="btn btn-primary" onclick="saveAdminEdit()">Save changes</button>
        </div>
      </div>`;

    document.getElementById('modal').classList.add('open');
    return;
  }

  if (type === 'lecturers') {
    const fields = [
      { label: 'Full name', value: row[0] },
      { label: 'Email', value: row[1] },
      { label: 'Assigned groups', value: row[2] },
      { label: 'Status (Active or Inactive)', value: row[4] },
    ];

    const fieldsHtml = fields.map((field, fieldIndex) => `
      <label class="field-label">${field.label}</label>
      <input class="field" style="width:100%" data-field="${fieldIndex}" value="${esc(field.value)}" />
    `).join('');

    document.getElementById('modal').innerHTML = `
      <div class="modal" role="dialog" aria-modal="true">
        <div class="modal-head">
          <h2 class="h2">Edit lecturer</h2>
          <button class="icon-btn" onclick="closeModal()">${ic('x')}</button>
        </div>
        <p class="muted small">Changes will be sent to the Lecturers REST API.</p>
        ${fieldsHtml}
        <div class="modal-actions">
          <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
          <button class="btn btn-primary" onclick="saveAdminEdit()">Save changes</button>
        </div>
      </div>`;

    document.getElementById('modal').classList.add('open');
    return;
  }

  const labels = {
    students: ['Student', 'Student ID', 'Group', 'Email', 'Status'],
    lecturers: ['Lecturer', 'Email', 'Assigned groups', 'Classes', 'Status'],
    classes: ['Class', 'Group', 'Lecturer', 'Schedule', 'Status'],
  }[type];

  const fieldsHtml = row.map((value, fieldIndex) => `
    <label class="field-label">${labels[fieldIndex]}</label>
    <input class="field" style="width:100%" data-field="${fieldIndex}" value="${esc(value)}" />
  `).join('');

  document.getElementById('modal').innerHTML = `
    <div class="modal" role="dialog" aria-modal="true">
      <div class="modal-head">
        <h2 class="h2">Edit ${type.slice(0, -1)}</h2>
        <button class="icon-btn" onclick="closeModal()">${ic('x')}</button>
      </div>
      <p class="muted small">${type === 'students' ? 'Changes will be sent to the Students REST API.' : 'Update this demo record.'}</p>
      ${fieldsHtml}
      <div class="modal-actions">
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveAdminEdit()">Save changes</button>
      </div>
    </div>`;

  document.getElementById('modal').classList.add('open');
}

async function saveAdminEdit() {
  const modal = modalState;
  const currentRow = adminData[modal.entity][modal.index];
  const values = [...document.querySelectorAll('#modal [data-field]')]
    .map((input) => input.value.trim());

  if (modal.entity === 'students') {
    const changes = {
      name: values[0],
      studentId: values[1],
      group: values[2],
      email: values[3],
      status: values[4],
    };

    try {
      const result = await StudentApi.update(currentRow.apiId, changes);

      addStudentAuditEntry(result.name, 'Updated', 'Student details updated through the REST API.');
      closeModal();
      await loadStudentsFromApi(false);
      render();
      toast('Student updated successfully.');
    } catch (error) {
      console.error('Update student failed:', error);
      toast(error.message || 'Could not connect to the Students API.');
    }

    return;
  }

  if (modal.entity === 'groups') {
    const changes = {
      groupId: values[0],
      program: values[1],
      lecturer: values[2],
      status: values[3],
    };

    try {
      const updatedGroup = await GroupApi.update(currentRow.apiId, changes);

      addGroupAuditEntry(
        updatedGroup.groupId,
        'Updated',
        'Group details updated through the Groups REST API.'
      );

      closeModal();
      await loadGroupsFromApi(false);
      render();
      toast('Group updated successfully.');
    } catch (error) {
      console.error('Update group failed:', error);
      toast(error.message || 'Could not connect to the Groups API.');
    }

    return;
  }

  if (modal.entity === 'lecturers') {
    const changes = {
      name: values[0],
      email: values[1],
      groups: values[2],
      status: values[3],
    };

    try {
      const updatedLecturer = await LecturerApi.update(currentRow.apiId, changes);

      addLecturerAuditEntry(
        updatedLecturer.name,
        'Updated',
        'Lecturer details updated through the Lecturers REST API.'
      );

      closeModal();
      await loadLecturersFromApi(false);
      render();
      toast('Lecturer updated successfully.');
    } catch (error) {
      console.error('Update lecturer failed:', error);
      toast(error.message || 'Could not connect to the Lecturers API.');
    }

    return;
  }

  const oldName = currentRow[0];
  adminData[modal.entity][modal.index] = values;
  audit.unshift({
    name: 'Admin User',
    student: values[0],
    from: oldName,
    to: 'Updated',
    reason: `Updated ${modal.entity.slice(0, -1)} details in UI preview.`,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' · Nov 27',
    source: 'Admin Dashboard',
  });

  closeModal();
  render();
  toast('Record updated in this preview.');
}

function analyticsPage() { let bars = [52, 66, 61, 78, 72, 89, 82, 94], labels = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8']; return `<div class="content">${heading('Analytics', 'Explore attendance patterns across Academy.', `<select class="select" onchange="toast('Date range selection is a visual preview.')"><option>Last 8 weeks</option><option>This month</option><option>This term</option></select>`)}<div class="grid stats-grid">${stat('Average attendance', '89%', 'chart', 'Across active groups', 'success')}${stat('Late arrivals', '7.4%', 'clock', 'Of recorded check-ins', 'warning')}${stat('Absence rate', '10.2%', 'user', 'Across selected period', 'danger')}${stat('Follow-up flags', '4', 'alert', 'Groups requiring review', 'warning')}</div><div class="section two-col"><div class="card"><div class="card-title-row"><div><h2 class="h2">Attendance trend</h2><div class="muted tiny">Weekly attendance rate</div></div>${badge('8 weeks')}</div><div class="chart">${bars.map((v, i) => `<div class="chart-col"><strong class="tiny muted">${v}%</strong><div class="chart-bar" style="height:${v * 1.55}px"></div><span class="chart-label">${labels[i]}</span></div>`).join('')}</div></div><div class="card"><div class="card-title-row"><h2 class="h2">Attendance breakdown</h2><span class="muted tiny">Demo dataset</span></div><div class="between" style="gap:25px"><div class="donut"><div class="donut-center"><strong style="font-size:20px">89%</strong><div class="muted tiny">Attendance</div></div></div><div class="stack" style="flex:1"><div class="between"><span class="muted small">Present</span><strong>78%</strong></div><div class="between"><span class="muted small">Late</span><strong>11%</strong></div><div class="between"><span class="muted small">Absent</span><strong>8%</strong></div><div class="between"><span class="muted small">Excused</span><strong>3%</strong></div></div></div></div></div><div class="section two-col"><div class="card"><div class="card-title-row"><h2 class="h2">Groups needing attention</h2>${badge('4 groups')}</div>${[['JS-02', '3 students with repeated absences'], ['DB-01', '2 students with repeated absences'], ['WD-01', '2 students with repeated absences'], ['JS-03', '1 student with repeated absences']].map(x => `<div class="health-row"><div><strong class="small">${x[0]}</strong><div class="muted tiny">${x[1]}</div></div>${badge('Review')}</div>`).join('')}</div><div class="card"><div class="card-title-row"><h2 class="h2">Top attendance groups</h2></div>${[['DB-02', 96], ['JS-01', 93], ['JS-02', 89], ['WD-01', 84]].map(x => `<div style="margin-bottom:16px"><div class="between"><strong class="small">${x[0]}</strong><strong class="small">${x[1]}%</strong></div><div class="progress" style="margin-top:7px"><span style="width:${x[1]}%"></span></div></div>`).join('')}</div></div><div class="muted tiny" style="margin-top:18px">Analytics figures are illustrative placeholders, not live Academy measurements. Retention Radar remains a separate Core Engine integration.</div></div>` }
function settingsPage() { return `<div class="content">${heading('Settings', 'Configure Smart Check-in rules and integrations.', `<button class="btn btn-primary" onclick="saveSettings()">${ic('check', 15)} Save configuration</button>`)}<div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div class="card"><div class="card-title-row"><h2 class="h2">QR configuration</h2>${ic('qr', 18)}</div><p class="muted small">Token display and rotation settings.</p><label class="field-label">Refresh interval</label><select class="select" id="setting-qr" style="width:100%"><option>10 seconds (proposed)</option><option>5 seconds</option><option>15 seconds</option></select><label class="field-label">Token type</label><select class="select" style="width:100%"><option>Short-lived signed token</option><option>TOTP-compatible token</option></select></div><div class="card"><div class="card-title-row"><h2 class="h2">Attendance rules</h2>${ic('clock', 18)}</div><p class="muted small">Default late-arrival and absence policy.</p><label class="field-label">Allowed late time</label><select class="select" id="setting-late" style="width:100%"><option>15 minutes (example)</option><option>10 minutes</option><option>20 minutes</option></select><label class="field-label">Follow-up threshold</label><select class="select" style="width:100%"><option>3 missed classes (PRD)</option></select></div><div class="card"><div class="card-title-row"><h2 class="h2">Network verification</h2>${ic('wifi', 18)}</div><p class="muted small">Trusted Academy network configuration.</p><div class="flow-box"><div class="row">${ic('shield', 16)}<strong class="small">Backend configuration required</strong></div><p class="muted small" style="margin:6px 0 0">Trusted IP ranges and proxy headers must be configured on the server.</p></div></div><div class="card"><div class="card-title-row"><h2 class="h2">Integrations</h2>${ic('globe', 18)}</div>${[['Slack', 'Lecturer overrides'], ['Core Engine', 'Attendance event delivery'], ['Retention Radar', 'Missed-class follow-up']].map(x => `<div class="health-row"><div><strong class="small">${x[0]}</strong><div class="muted tiny">${x[1]}</div></div>${badge('Not connected')}</div>`).join('')}</div></div><div class="muted tiny" style="margin-top:16px">These settings are UI examples. Saving only shows local preview feedback and does not change Academy configuration.</div></div>` }
function render() {  
clearInterval(qrTimer); let html = ''; if (role === 'student') { if (page === 'home') html = studentHome(); else if (page === 'history') html = studentHistory(); else if (page === 'profile') html = studentProfile(); else if (page === 'checkin') html = studentCheckin(); else if (page === 'success') html = studentSuccess(); else if (page === 'network-error') html = networkError(); else html = studentHome(); document.getElementById('app').innerHTML = `<div class="app-shell"><main class="main">${html}</main></div>`; return }
  if (role === 'lecturer') { if (page === 'overview') html = lecturerOverview(); else if (page === 'attendance') html = attendancePage(); else if (page === 'qr') html = qrPage(); else if (page === 'classes') html = classesPage(); else if (page === 'audit') html = auditPage(); else if (page === 'settings') html = settingsPage(); else html = lecturerOverview(); }
  if (role === 'admin') { if (page === 'overview') html = adminOverview(); else if (['students', 'lecturers', 'groups', 'classes'].includes(page)) html = adminTable(page); else if (page === 'attendance') html = attendancePage(); else if (page === 'analytics') html = analyticsPage(); else if (page === 'audit') html = auditPage(); else if (page === 'settings') html = settingsPage(); else html = adminOverview(); }
  if (page === 'qr' && role === 'lecturer') { document.getElementById('app').innerHTML = `<main class="main">${html}</main>`; startQrTimer(); } else document.getElementById('app').innerHTML = shell(html);
}
function closeModal() { document.getElementById('modal').classList.remove('open'); modalState = null }
function toast(msg) { let el = document.getElementById('toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2700) }
function saveSettings() { audit.unshift({ name: 'Admin User', student: 'System settings', from: 'Previous configuration', to: 'Updated', reason: 'Settings save simulated in the UI preview.', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' · Nov 27', source: 'Admin Dashboard' }); toast('Settings saved in local preview only.') }
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (document.getElementById('modal').classList.contains('open')) closeModal(); if (page === 'qr') exitQr() } });
document.addEventListener('fullscreenchange', () => { document.getElementById('qr-screen')?.classList.toggle('fullscreen-active', !!document.fullscreenElement) });
render();
