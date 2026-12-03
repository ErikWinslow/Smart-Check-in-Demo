const { test, expect } = require("@playwright/test");

const ROLE_WORKSPACES = [
  {
    role: "admin",
    pages: [
      "overview", "rooms", "checkin", "my-attendance", "students", "groups",
      "courses", "lecturers", "users", "sessions", "break-monitor",
      "attendance-history", "team-accounts", "profile",
    ],
    forbidden: [],
  },
  {
    role: "administration",
    pages: ["overview", "performance", "break-monitor", "checkin", "my-attendance", "profile"],
    forbidden: [
      "rooms", "students", "groups", "courses", "lecturers", "users",
      "sessions", "attendance-history", "team-accounts",
    ],
  },
  {
    role: "staff",
    pages: ["overview", "checkin", "my-attendance", "profile"],
    forbidden: [
      "rooms", "performance", "students", "groups", "courses", "lecturers",
      "users", "sessions", "break-monitor", "attendance-history",
      "team-accounts", "notifications",
    ],
  },
  {
    role: "lecturer",
    pages: ["overview", "checkin", "my-attendance", "break-monitor", "profile"],
    forbidden: [
      "rooms", "performance", "students", "groups", "courses", "lecturers",
      "users", "sessions", "attendance-history", "team-accounts", "notifications",
    ],
  },
  {
    role: "mentor",
    pages: ["overview", "checkin", "my-attendance", "profile"],
    forbidden: [
      "rooms", "performance", "students", "groups", "courses", "lecturers",
      "users", "sessions", "break-monitor", "attendance-history",
      "team-accounts", "notifications",
    ],
  },
  {
    role: "intern",
    pages: ["overview", "checkin", "my-attendance", "profile"],
    forbidden: [
      "rooms", "performance", "students", "groups", "courses", "lecturers",
      "users", "sessions", "break-monitor", "attendance-history",
      "team-accounts", "notifications",
    ],
  },
  {
    role: "student",
    pages: ["overview", "checkin", "my-attendance", "notifications", "profile"],
    forbidden: [
      "rooms", "performance", "students", "groups", "courses", "lecturers",
      "users", "sessions", "break-monitor", "attendance-history",
      "team-accounts",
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
  const scanEndpoints = [];
  const roleUser = {
    id: 100,
    role,
    fullName: `Browser Test ${role}`,
    email: `browser-test-${role}@example.test`,
    bio: "",
    theme: "dark",
    avatarUrl: null,
    status: "Active",
    studentCode: role === "student" ? "ST-TEST" : null,
    groupCode: role === "student" ? "TEST-GROUP" : "Unassigned",
    assignedGroups: role === "lecturer" ? "TEST-GROUP" : "",
  };
  let failedInitialPageLoad = false;

  await page.addInitScript(() => {
    window.__qrHarness = { token: null };
  });

  // Return controlled decode results so the scanner can be exercised without
  // relying on QR image quality or an attached physical camera.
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

    if (pathname === "/api/rooms" && method === "GET") {
      if (options.failRoomsOnce && !failedInitialPageLoad) {
        failedInitialPageLoad = true;
        return jsonResponse(route, { message: "Temporary database connection failure." }, 503);
      }
      return jsonResponse(route, { rooms: [] });
    }

    if (pathname === "/api/room-attendance/mine") {
      return jsonResponse(route, { records: [] });
    }

    if (pathname === "/api/attendance/mine") {
      return jsonResponse(route, { records: [] });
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
        pathname === "/api/groups" ||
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

    if (pathname === "/api/breaks/active") {
      const breaks = options.includeBreak
        ? [{
            breakId: 7,
            studentName: "Test Student",
            groupCode: "TEST-GROUP",
            sessionTitle: "Browser Test Session",
            startedAt: "2026-12-04T09:00:00+04:00",
            expectedReturnAt: "2026-12-04T09:10:00+04:00",
            status: "Overdue",
            overdueSeconds: 120,
          }]
        : [];
      return jsonResponse(route, { breaks });
    }

    if (pathname === "/api/notifications") {
      return jsonResponse(route, { notifications: [], unreadCount: 0 });
    }

    if (pathname === "/api/profile") {
      return jsonResponse(route, { profile: roleUser });
    }

    if (pathname === "/api/room-attendance/check-in" && method === "POST") {
      scanEndpoints.push(pathname);
      return jsonResponse(route, {
        message: "Mock room QR check-in accepted.",
        attendance: {
          roomName: "Browser Test Room",
          roomCode: "TEST-ROOM",
          checkedInAt: "2026-12-04T09:00:00+04:00",
          status: "Present",
        },
      });
    }

    if (pathname === "/api/attendance/check-in" && method === "POST") {
      scanEndpoints.push(pathname);
      return jsonResponse(route, {
        message: "Mock session QR check-in accepted.",
        attendance: {
          sessionTitle: "Browser Test Session",
          groupCode: "TEST-GROUP",
          checkedInAt: "2026-12-04T09:00:00+04:00",
          status: "Present",
        },
      });
    }

    return jsonResponse(route, {});
  });

  return { scanEndpoints };
}

async function signIn(page, role) {
  await page.goto("/");
  await expect(page.locator("#login-email")).toBeVisible();
  await page.getByLabel("Email address").fill(`browser-test-${role}@example.test`);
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

  const pageButton = sidebar.locator(`button[data-page="${pageKey}"]`);
  await expect(pageButton).toBeVisible();
  await pageButton.click();
}

async function scanWithToken(page, token, expectedMessage) {
  await page.evaluate((value) => {
    window.__qrHarness.token = value;
  }, token);

  await page.getByRole("button", { name: /Enable camera/ }).click();
  await expect(page.locator(".checkin-success-card")).toContainText(expectedMessage, {
    timeout: 15_000,
  });
  await expect(page.locator("#checkin-video")).toBeHidden();
}

for (const workspace of ROLE_WORKSPACES) {
  test(`${workspace.role}: workspace and both QR check-in paths work at mobile width`, async ({ page, context }) => {
    const { scanEndpoints } = await installMockApi(page, workspace.role);

    await signIn(page, workspace.role);

    const visiblePages = await page.locator("#sidebar button[data-page]").evaluateAll((buttons) =>
      buttons.map((button) => button.dataset.page),
    );

    for (const pageKey of workspace.pages) {
      expect(visiblePages, `Expected ${workspace.role} to see ${pageKey}`).toContain(pageKey);
    }
    for (const pageKey of workspace.forbidden) {
      expect(visiblePages, `Expected ${workspace.role} not to see ${pageKey}`).not.toContain(pageKey);
    }

    const mobileWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(mobileWidth).toBeLessThanOrEqual(390);

    await context.grantPermissions(["camera"]);
    await navigateMobile(page, "checkin");
    await expect(page.locator(".checkin-camera-card")).toBeVisible();
    await expect.poll(() => page.evaluate(() => typeof window.jsQR)).toBe("function");

    await scanWithToken(page, "test-room-token", "Mock room QR check-in accepted.");
    expect(scanEndpoints).toContain("/api/room-attendance/check-in");

    await navigateMobile(page, "checkin");
    await scanWithToken(page, "signed-session.payload", "Mock session QR check-in accepted.");
    expect(scanEndpoints).toContain("/api/attendance/check-in");
    expect(scanEndpoints).toHaveLength(2);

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
    ["groups", "Groups"],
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

test("only Admin can confirm a break return; Administration and Lecturer are read-only", async ({ page, context }) => {
  await installMockApi(page, "admin", { includeBreak: true });
  await signIn(page, "admin");

  const adminBreakResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/breaks/active",
  );
  await navigateMobile(page, "break-monitor");
  await expect(page.locator(".page-heading h1")).toContainText("Break monitor");
  const adminBreakPayload = await (await adminBreakResponse).json();
  expect(adminBreakPayload.breaks).toHaveLength(1);
  await expect(page.getByText("Test Student")).toBeVisible();
  await expect(page.locator('[data-action="confirm-break-return"]')).toHaveCount(1);

  const administrationPage = await context.newPage();
  await installMockApi(administrationPage, "administration", { includeBreak: true });
  await signIn(administrationPage, "administration");

  await navigateMobile(administrationPage, "performance");
  await expect(administrationPage.locator(".page-heading h1")).toContainText("Attendance review");
  await expect(administrationPage.getByText("READ ONLY")).toBeVisible();
  await expect(administrationPage.locator('[data-action^="create"]')).toHaveCount(0);

  await navigateMobile(administrationPage, "break-monitor");
  await expect(administrationPage.locator(".page-heading h1")).toContainText("Break monitor");
  await expect(administrationPage.getByText("Read only")).toBeVisible();
  await expect(administrationPage.locator('[data-action="confirm-break-return"]')).toHaveCount(0);

  const lecturerPage = await context.newPage();
  await installMockApi(lecturerPage, "lecturer", { includeBreak: true });
  await signIn(lecturerPage, "lecturer");
  await navigateMobile(lecturerPage, "break-monitor");
  await expect(lecturerPage.getByText("Read only")).toBeVisible();
  await expect(lecturerPage.locator('[data-action="confirm-break-return"]')).toHaveCount(0);
});

test("page load errors stay visible and can be retried", async ({ page }) => {
  await installMockApi(page, "admin", { failRoomsOnce: true });
  await signIn(page, "admin");

  await expect(page.locator(".empty-state strong")).toContainText("Unable to load data");
  await expect(page.getByText("Temporary database connection failure.")).toBeVisible();

  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".page-heading h1")).toContainText("Classroom QR management");
});
