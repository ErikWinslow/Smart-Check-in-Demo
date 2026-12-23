const { test, expect } = require("@playwright/test");

const ROLE_WORKSPACES = [
  {
    role: "admin",
    pages: [
      "overview", "rooms", "my-attendance", "students", "groups", "courses",
      "lecturers", "users", "sessions", "attendance-history", "team-accounts", "profile",
    ],
    forbidden: ["checkin", "break-monitor", "notifications"],
  },
  {
    role: "administration",
    pages: ["overview", "performance", "checkin", "my-attendance", "profile"],
    forbidden: [
      "rooms", "students", "groups", "courses", "lecturers", "users", "sessions",
      "break-monitor", "attendance-history", "team-accounts", "notifications",
    ],
  },
  {
    role: "staff",
    pages: ["overview", "checkin", "my-attendance", "profile"],
    forbidden: [
      "rooms", "performance", "students", "groups", "courses", "lecturers", "users",
      "sessions", "break-monitor", "attendance-history", "team-accounts", "notifications",
    ],
  },
  {
    role: "lecturer",
    pages: ["overview", "groups", "checkin", "my-attendance", "profile"],
    forbidden: [
      "rooms", "performance", "students", "courses", "lecturers", "users", "sessions",
      "break-monitor", "attendance-history", "team-accounts", "notifications",
    ],
  },
  {
    role: "mentor",
    pages: ["overview", "checkin", "my-attendance", "profile"],
    forbidden: [
      "rooms", "performance", "students", "groups", "courses", "lecturers", "users",
      "sessions", "break-monitor", "attendance-history", "team-accounts", "notifications",
    ],
  },
  {
    role: "intern",
    pages: ["overview", "checkin", "my-attendance", "profile"],
    forbidden: [
      "rooms", "performance", "students", "groups", "courses", "lecturers", "users",
      "sessions", "break-monitor", "attendance-history", "team-accounts", "notifications",
    ],
  },
  {
    role: "student",
    pages: ["overview", "checkin", "my-attendance", "profile"],
    forbidden: [
      "rooms", "performance", "students", "groups", "courses", "lecturers", "users",
      "sessions", "break-monitor", "attendance-history", "team-accounts", "notifications",
    ],
  },
];

function jsonResponse(route, body, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

async function installMockApi(page, role, options = {}) {
  const scanRequests = [];
  const groupQrRequests = [];
  const roleUser = {
    id: 100,
    role,
    fullName: "Browser Test " + role,
    email: "browser-test-" + role + "@example.test",
    bio: "",
    theme: "dark",
    avatarUrl: null,
    status: "Active",
    studentId: role === "student" ? 21 : null,
    studentCode: role === "student" ? "ST-TEST" : null,
    groupCode: role === "student" ? "TEST-GROUP" : "Unassigned",
    lecturerId: role === "lecturer" ? 17 : null,
    assignedGroups: role === "lecturer" ? "TEST-GROUP" : "",
  };
  let failedInitialPageLoad = false;

  await page.addInitScript(() => {
    window.__qrHarness = { token: null };
  });

  await page.route(
    "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js",
    (route) => route.fulfill({
      status: 200,
      contentType: "application/javascript",
      body: "window.QRCode = function () {}; window.QRCode.CorrectLevel = { H: 2 };",
    }),
  );

  await page.route(
    "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js",
    (route) => route.fulfill({
      status: 200,
      contentType: "application/javascript",
      body: "window.jsQR = function () { return window.__qrHarness && window.__qrHarness.token ? { data: window.__qrHarness.token } : null; };",
    }),
  );

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    const method = request.method();

    if (pathname === "/api/auth/me") {
      return jsonResponse(route, { message: "No test session yet." }, 401);
    }
    if (pathname === "/api/auth/login" && method === "POST") {
      return jsonResponse(route, { user: roleUser });
    }
    if (pathname === "/api/auth/logout" && method === "POST") {
      return jsonResponse(route, { message: "Signed out." });
    }

    if (pathname === "/api/groups" && method === "GET") {
      if (options.failGroupsOnce && !failedInitialPageLoad) {
        failedInitialPageLoad = true;
        return jsonResponse(route, { message: "Temporary database connection failure." }, 503);
      }
      return jsonResponse(route, [{
        id: 1,
        groupId: "TEST-GROUP",
        program: "Web Development",
        studentCount: 12,
        lecturer: "Test Lecturer",
        lecturerId: 17,
        status: "Active",
        qrActive: false,
      }]);
    }

    if (pathname === "/api/groups/1/qr" && method === "POST") {
      groupQrRequests.push(pathname);
      return jsonResponse(route, {
        message: "Permanent group QR generated.",
        group: {
          id: 1,
          groupId: "TEST-GROUP",
          program: "Web Development",
          lecturer: "Test Lecturer",
        },
        qr: { token: "gqr_AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" },
      }, 201);
    }

    if (pathname === "/api/rooms" && method === "GET") {
      return jsonResponse(route, { rooms: [] });
    }

    if (pathname === "/api/attendance/mine") {
      return jsonResponse(route, { records: options.attendance || [] });
    }

    if (pathname === "/api/performance/overview") {
      if (options.failPerformanceOnce && !failedInitialPageLoad) {
        failedInitialPageLoad = true;
        return jsonResponse(route, { message: "Temporary performance service failure." }, 503);
      }
      return jsonResponse(route, {
        totals: { activeUsers: 0, checkIns: 0, onTimeCheckIns: 0, lateCheckIns: 0 },
        byRole: [],
        recentCheckIns: [],
      });
    }

    if (pathname === "/api/attendance/sessions") {
      return jsonResponse(route, { sessions: [] });
    }

    if (pathname === "/api/students" ||
        pathname === "/api/courses" ||
        pathname === "/api/lecturers" ||
        pathname === "/api/users") {
      return jsonResponse(route, []);
    }

    if (pathname === "/api/admin/accounts") {
      return jsonResponse(route, { accounts: [] });
    }
    if (pathname === "/api/admin/attendance") {
      return jsonResponse(route, { records: [] });
    }
    if (pathname === "/api/admin/attendance/options") {
      return jsonResponse(route, { people: [], rooms: [] });
    }

    if (pathname === "/api/profile") {
      return jsonResponse(route, { profile: roleUser });
    }

    if (pathname === "/api/group-attendance/scan" && method === "POST") {
      const payload = request.postDataJSON();
      scanRequests.push(payload);
      const session = {
        id: 501,
        title: "TEST-GROUP · Web Development",
        groupCode: "TEST-GROUP",
        startsAt: "2026-12-04T09:00:00+04:00",
        endsAt: "2026-12-04T10:30:00+04:00",
      };
      if (role === "lecturer") {
        return jsonResponse(route, {
          message: "Session started. Your Lecturer attendance has been recorded.",
          sessionStarted: true,
          session,
          attendance: {
            role: "lecturer",
            status: "Present",
            checkedInAt: "2026-12-04T09:00:00+04:00",
            groupCode: "TEST-GROUP",
          },
        }, 201);
      }
      return jsonResponse(route, {
        message: "Your attendance has been recorded.",
        sessionStarted: false,
        session,
        attendance: {
          status: "Present",
          checkedInAt: "2026-12-04T09:05:00+04:00",
          groupCode: "TEST-GROUP",
        },
      }, 201);
    }

    return jsonResponse(route, {});
  });

  return { scanRequests, groupQrRequests };
}

async function signIn(page, role) {
  await page.goto("/");
  await expect(page.locator("#login-email")).toBeVisible();
  await page.getByLabel("Email address").fill("browser-test-" + role + "@example.test");
  await page.getByLabel("Password").fill("fake-test-password");
  await page.getByRole("button", { name: /Continue/ }).click();
  await expect(page.locator("#sidebar")).toBeVisible();
}

async function navigateMobile(page, pageKey) {
  const sidebar = page.locator("#sidebar");
  const menuButton = page.locator('[data-action="toggle-menu"]');

  if (await menuButton.isVisible() && !(await sidebar.evaluate((element) => element.classList.contains("open")))) {
    await menuButton.click();
  }

  const pageButton = sidebar.locator('button[data-page="' + pageKey + '"]');
  await expect(pageButton).toBeVisible();
  await pageButton.click();
}

async function scanWithToken(page, role, requests, expectedMessage) {
  await page.evaluate((value) => {
    window.__qrHarness.token = value;
  }, "gqr_AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");

  if (role === "lecturer") {
    await page.locator("#scan-group-select").selectOption("1");
    await page.locator("#scan-duration-select").selectOption("90");
  }

  await page.getByRole("button", { name: /Enable camera/ }).click();
  await expect(page.locator(".checkin-success-card")).toContainText(expectedMessage, {
    timeout: 15_000,
  });
  await expect(page.locator("#checkin-video")).toBeHidden();
  expect(requests).toHaveLength(1);
  expect(requests[0].token).toMatch(/^gqr_/);

  if (role === "lecturer") {
    expect(requests[0].selectedGroupId).toBe(1);
    expect(requests[0].durationMinutes).toBe(90);
  } else {
    expect(requests[0].selectedGroupId).toBeUndefined();
  }
}

for (const workspace of ROLE_WORKSPACES) {
  test(workspace.role + ": role workspace and permanent group QR flow at mobile width", async ({ page, context }) => {
    const { scanRequests } = await installMockApi(page, workspace.role);
    await signIn(page, workspace.role);

    const visiblePages = await page.locator("#sidebar button[data-page]").evaluateAll((buttons) =>
      buttons.map((button) => button.dataset.page),
    );

    for (const pageKey of workspace.pages) {
      expect(visiblePages, "Expected " + workspace.role + " to see " + pageKey).toContain(pageKey);
    }
    for (const pageKey of workspace.forbidden) {
      expect(visiblePages, "Expected " + workspace.role + " not to see " + pageKey).not.toContain(pageKey);
    }

    const mobileWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(mobileWidth).toBeLessThanOrEqual(390);

    // No role receives the retired Break Monitor or Student Notifications pages.
    expect(visiblePages).not.toContain("break-monitor");
    expect(visiblePages).not.toContain("notifications");

    if (workspace.role === "admin") {
      await navigateMobile(page, "groups");
      await expect(page.locator(".page-heading h1")).toContainText("Groups & QR posters");
      await page.getByRole("button", { name: "Generate QR" }).click();
      await expect(page.locator("#modal")).toContainText("PERMANENT GROUP QR");
      await expect(page.locator("#modal")).toContainText("Lecturer: Test Lecturer");
      expect(scanRequests).toHaveLength(0);
      return;
    }

    await context.grantPermissions(["camera"]);
    await navigateMobile(page, "checkin");
    await expect(page.locator(".checkin-camera-card")).toBeVisible();
    await expect.poll(() => page.evaluate(() => typeof window.jsQR)).toBe("function");

    const expectedMessage = workspace.role === "lecturer"
      ? "Session started. Your Lecturer attendance has been recorded."
      : "Your attendance has been recorded.";
    await scanWithToken(page, workspace.role, scanRequests, expectedMessage);

    const scannerWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scannerWidth).toBeLessThanOrEqual(390);
  });
}

test("Admin CRUD pages load and the Student create form opens", async ({ page }) => {
  await installMockApi(page, "admin");
  await signIn(page, "admin");

  const adminPages = [
    ["rooms", "Classroom management"],
    ["students", "Students"],
    ["groups", "Groups & QR posters"],
    ["courses", "Courses"],
    ["lecturers", "Lecturers"],
    ["users", "User accounts"],
    ["sessions", "Sessions"],
    ["attendance-history", "Attendance History"],
    ["team-accounts", "Team accounts"],
  ];

  for (const [pageKey, expectedTitle] of adminPages) {
    await navigateMobile(page, pageKey);
    await expect(page.locator(".page-heading h1")).toContainText(expectedTitle);
  }

  await navigateMobile(page, "students");
  await page.getByRole("button", { name: /Add student/ }).click();
  await expect(page.locator('#modal form[data-form="entity"]')).toBeVisible();
  await expect(page.locator('#modal input[name="name"]')).toBeVisible();
});

test("Break Monitor and Student Notifications are not exposed to any role", async ({ page }) => {
  const roles = ["admin", "administration", "staff", "lecturer", "mentor", "intern", "student"];
  for (const role of roles) {
    const rolePage = role === "admin" ? page : await page.context().newPage();
    await installMockApi(rolePage, role);
    await signIn(rolePage, role);
    await expect(rolePage.locator('#sidebar button[data-page="break-monitor"]')).toHaveCount(0);
    await expect(rolePage.locator('#sidebar button[data-page="notifications"]')).toHaveCount(0);
    if (rolePage !== page) await rolePage.close();
  }
});

test("page load errors stay visible and can be retried", async ({ page }) => {
  await installMockApi(page, "admin", { failGroupsOnce: true });
  await signIn(page, "admin");

  await expect(page.locator(".empty-state strong")).toContainText("Unable to load data");
  await expect(page.getByText("Temporary database connection failure.")).toBeVisible();

  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".page-heading h1")).toContainText("Group QR management");
});

test("Admin changes a Student's role with a reason and reads the account history", async ({ page }) => {
  await installMockApi(page, "admin");
  const roleRequests = [];
  const student = {
    id: 42, fullName: "Ani Student", email: "ani@example.test", role: "student",
    status: "Active", groupCode: "TEST-GROUP", assignedGroups: "Unassigned",
  };
  await page.route("**/api/users**", (route) => {
    const { pathname } = new URL(route.request().url());
    const method = route.request().method();
    if (pathname === "/api/users" && method === "GET") return jsonResponse(route, [student]);
    if (pathname === "/api/users/42/role" && method === "POST") {
      roleRequests.push(route.request().postDataJSON());
      return jsonResponse(route, { user: { ...student, role: "mentor" } });
    }
    if (pathname === "/api/users/42/history") {
      return jsonResponse(route, {
        account: { ...student, role: "mentor" },
        roleChanges: [{ id: 1, fromRole: "student", toRole: "mentor", reason: "Teaching assistant", changedAt: "2026-12-07T10:00:00+04:00", changedBy: "Test Admin" }],
        attendance: [{ asRole: "student", title: "TEST-GROUP · Web Development", groupCode: "TEST-GROUP", startsAt: "2026-12-04T09:00:00+04:00", status: "Present", checkedInAt: "2026-12-04T09:03:00+04:00", source: "QR" }],
        limit: 300,
      });
    }
    return route.fallback();
  });
  await signIn(page, "admin");
  await navigateMobile(page, "users");

  await page.locator('[data-action="change-role"][data-id="42"]').click();
  const form = page.locator('#modal form[data-form="role-change"]');
  await expect(form).toBeVisible();
  await expect(form.locator('select[name="role"] option[value="student"]')).toBeDisabled();
  await expect(form.locator('select[name="role"] option[value="student"]')).toHaveText("Student (current)");
  await expect(form.locator('select[name="role"] option')).toHaveCount(7);

  await form.locator('select[name="role"]').selectOption("admin");
  await expect(form.locator('input[name="currentPassword"]')).toBeVisible();
  await form.locator('select[name="role"]').selectOption("lecturer");
  await expect(form.locator('input[name="currentPassword"]')).toBeHidden();

  await form.locator('select[name="role"]').selectOption("mentor");
  await expect(form.locator("#role-change-note")).toContainText("attendance history is kept");
  await form.locator('textarea[name="reason"]').fill("Teaching assistant");
  await form.getByRole("button", { name: "Change role" }).click();
  await expect(form).toBeHidden();
  expect(roleRequests).toEqual([{ role: "mentor", reason: "Teaching assistant" }]);

  await page.locator('[data-action="user-history"][data-id="42"]').click();
  await expect(page.locator("#modal")).toContainText("Teaching assistant");
  await expect(page.locator("#modal")).toContainText("TEST-GROUP · Web Development");
});

for (const role of ["student", "lecturer"]) {
  test(role + " checks out with the button and sees the check-out in the history", async ({ page }) => {
    const record = {
      id: 7, role, title: "TEST-GROUP · Web Development", groupCode: "TEST-GROUP", status: "Present",
      startsAt: "2026-12-04T09:00:00+04:00", endsAt: "2026-12-04T10:30:00+04:00",
      checkedInAt: "2026-12-04T09:05:00+04:00", checkedOutAt: null,
      presenceState: "In class", canCheckOut: true, presentSeconds: 1800,
    };
    const checkedOut = { ...record, checkedOutAt: "2026-12-04T09:35:00+04:00", presenceState: "Checked out", canCheckOut: false };
    const attendance = [record];
    let checkOutRequests = 0;
    await installMockApi(page, role, { attendance });
    await page.route("**/api/group-attendance/check-out", (route) => {
      checkOutRequests += 1;
      attendance[0] = checkedOut;
      return jsonResponse(route, {
        message: "You have checked out. See you next time!", action: "check_out", sessionStarted: false,
        session: { id: 501, title: record.title, groupCode: record.groupCode }, attendance: checkedOut,
      });
    });
    await signIn(page, role);
    await expect(page.locator(".check-out-card")).toBeVisible();

    await navigateMobile(page, "checkin");
    const card = page.locator(".check-out-card");
    await expect(card).toContainText("YOU ARE CHECKED IN");
    page.once("dialog", (dialog) => dialog.dismiss());
    await card.getByRole("button", { name: "Check out" }).click();
    expect(checkOutRequests).toBe(0);

    page.once("dialog", (dialog) => dialog.accept());
    await card.getByRole("button", { name: "Check out" }).click();
    await expect(page.locator(".checkin-success-card")).toContainText("CHECKED OUT");
    await expect(page.locator(".checkin-success-card")).toContainText("Time in session 30m 00s");
    await expect(card).toHaveCount(0);
    expect(checkOutRequests).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    await navigateMobile(page, "my-attendance");
    await expect(page.locator("th", { hasText: "CHECKED OUT" })).toBeVisible();
    await expect(page.locator(".check-out-card")).toHaveCount(0);
  });
}

test("Mentor has no check-out action", async ({ page }) => {
  await installMockApi(page, "mentor", {
    attendance: [{ id: 8, title: "TEST-GROUP", groupCode: "TEST-GROUP", status: "Present", checkedInAt: "2026-12-04T09:05:00+04:00", presenceState: "In class", canCheckOut: false, presentSeconds: 60 }],
  });
  await signIn(page, "mentor");
  await navigateMobile(page, "my-attendance");
  await expect(page.locator(".check-out-card")).toHaveCount(0);
  await expect(page.locator("th", { hasText: "CHECKED OUT" })).toHaveCount(0);
});
