# Smart Check-In — UI Sketch

**Product:** Picsart Academy Smart Check-In  
**Branch:** `feature/timed-break-notifications`  
**Status:** Active product UI specification  
**Visual direction:** Dark, minimal, black / charcoal surfaces with restrained violet accents

This document describes the screens and user journeys for the current Smart Check-In implementation. It is the UI source of truth for the permanent **Group QR** workflow. It does not describe a separate application.

---

## 1. Product model

Smart Check-In uses **one permanent QR code per Academy group**.

1. **Admin creates the group's QR poster.** Admin opens Groups, generates the group's permanent QR code, and prints the poster for the classroom or group area.
2. **Lecturer starts the attendance session.** The Lecturer selects one of their assigned groups, chooses the session duration, and scans that group's poster. A successful scan creates and starts the live session automatically.
3. **Students check in.** After the Lecturer has started the session, Students scan the same permanent group QR poster. Their attendance is recorded for that session.
4. **Other non-Admin roles check in.** Administration, Staff, Mentor and Intern can scan the same group poster while the session is live to record their own attendance.
5. **Admin reviews the session.** Admin can review the roster, close the session, and finalize attendance from the administrative workspace.

The QR identifies the **group**, not a particular session or person. The signed-in account identifies the person.

### Non-negotiable product rules

- Admin can create, reissue and print group QR posters, but **must never see a QR scanner or scan a QR code**.
- There is one permanent QR poster per active group. The poster is reused for every class session of that group.
- Lecturer selects an assigned group and scans its permanent poster to start a new session.
- Student scans that same poster only after the Lecturer has started the session.
- There is no rotating session QR and no separate QR generated for each attendance session.
- There is no room/classroom QR check-in flow. Classrooms remain an administrative directory resource.
- Break Monitor, Break & Return, break countdowns and attendance break notifications are not part of the active product UI.

### QR and session rules shown in the UI

- Only Admin can generate or replace a group's permanent QR.
- Reissuing a QR invalidates the previous poster. The UI must make this consequence clear before confirmation.
- The raw QR token is only available at generation/reissue time so the poster can be printed. It must not be exposed as a reusable token in ordinary group details.
- The Lecturer can choose **60, 90, 120, 180 or 240 minutes** for a session. The default is **90 minutes**.
- The Lecturer can start a session only for a group assigned to that Lecturer.
- A participant scan is accepted only for the matching active group while its session is live. A Student must have a linked active Student profile in that group.
- A Student can be checked in only once per session.

---

## 2. Roles and navigation

Navigation is role-scoped. Hiding a link is not a security boundary; every restricted action must also be denied by the server.

| Role | Main navigation | Main actions |
|---|---|---|
| Admin | Overview, Students, Groups, Courses, Classrooms, Lecturers, Accounts, Sessions, Attendance | Manage Academy data and accounts; generate / reissue / print group QR posters; review, close and finalize sessions |
| Administration | Overview, Scan group QR, My attendance | View attendance and punctuality oversight; scan a group QR during a live session; view own attendance |
| Staff | Overview, Scan group QR, My attendance | Scan a group QR during a live session; view own attendance |
| Lecturer | Overview, My groups, Scan group QR, My attendance | View assigned groups; select a group and scan its poster to start a session; view own attendance |
| Mentor | Overview, Scan group QR, My attendance | Scan a group QR during a live session; view own attendance |
| Intern | Overview, Scan group QR, My attendance | Scan a group QR during a live session; view own attendance |
| Student | Overview, Scan group QR, My attendance | Scan the group's poster after the Lecturer starts the session; view own attendance |

**Explicit navigation exclusions:** Admin has no Scan group QR item. No role has a Break Monitor or Student Notifications page in the active product.

---

## 3. Visual system

### Look and feel

The interface should feel like a focused Academy operations tool: dark, calm, structured and information-dense without feeling crowded.

| Token | Suggested value | Usage |
|---|---|---|
| App background | `#09090D` | Overall canvas |
| Sidebar / elevated surface | `#111118` | Navigation and primary panels |
| Card surface | `#171720` | Cards, tables and dialogs |
| Raised surface | `#20202B` | Inputs, hover surfaces and nested panels |
| Primary text | `#F4F2FA` | Headings and important values |
| Secondary text | `#A4A1B2` | Descriptions and metadata |
| Muted text | `#777486` | Timestamps and supporting labels |
| Primary accent | `#8B5CF6` | Main actions, selected navigation and focus |
| Accent hover | `#A78BFA` | Hover and active accent states |
| Success | `#34D399` | Live / checked-in / successful states |
| Warning | `#FBBF24` | Attention and pending states |
| Danger | `#F87171` | Errors, destructive actions and inactive QR warnings |
| Borders | `#2A2935` | Dividers and card outlines |

Use Inter or a system sans-serif fallback. Headings should be compact and clear. Use tabular numerals for counts, timers and timestamps. Reserve violet for primary actions and selected states; do not turn every icon or card purple.

### Components

- **App shell:** left navigation on desktop, compact menu on narrow screens, top bar with page title and account menu.
- **Page heading:** title, short explanatory subtitle, and one primary action aligned to the right when appropriate.
- **Metric card:** label, prominent value, optional trend or context.
- **Data table:** clear column labels, consistent row height, search / filters where useful, empty state and pagination where needed.
- **Status chip:** Live, Closed, Active, Inactive, Checked in, Not checked in.
- **Primary button:** violet filled. Secondary actions use a neutral outline or surface.
- **Destructive action:** red treatment and a confirmation dialog.
- **QR poster preview:** high-contrast black-on-white QR area with group name and print instructions. The printed QR must remain black on white even though the app itself is dark.
- **Scanner frame:** camera preview with a high-contrast framing guide and concise scan guidance.
- **Feedback banner:** success, warning or error message placed near the affected action.

### Layout and spacing

- Desktop workspace: fixed-width sidebar, flexible content area, consistent page gutters.
- Use a simple 12-column content grid for overview pages; keep forms and detail panels narrower for readability.
- Group related controls inside cards, but avoid nesting cards several levels deep.
- On mobile, tables become stacked rows or horizontally scrollable data regions. Forms become one column.
- The scanner should use the full available mobile viewport; keep the camera preview and scan status as the visual priority.

---

## 4. Screen sketches

The wireframes below describe hierarchy and content placement, not final pixel measurements.

### 4.1 Sign in

**Purpose:** One clear entry point for provisioned Academy accounts.

```text
┌──────────────────────────────────────────────────────────────┐
│                                                              │
│                    SMART CHECK-IN                            │
│                Picsart Academy workspace                     │
│                                                              │
│                 ┌──────────────────────┐                     │
│                 │ Email                │                     │
│                 ├──────────────────────┤                     │
│                 │ Password             │                     │
│                 └──────────────────────┘                     │
│                 [       Sign in        ]                     │
│                                                              │
│                 Secure Academy access                        │
└──────────────────────────────────────────────────────────────┘
```

- No public self-registration action.
- Show field-level validation and a general authentication error without revealing whether an email exists.
- Password visibility control must be keyboard accessible.

### 4.2 Shared app shell

```text
┌──────────────────┬───────────────────────────────────────────┐
│ SMART CHECK-IN   │ Page title              Account / Profile │
│                  ├───────────────────────────────────────────┤
│ Overview         │                                           │
│ Groups           │              Page content                 │
│ Students         │                                           │
│ ...              │                                           │
│                  │                                           │
│                  │                                           │
│ Profile          │                                           │
│ Sign out         │                                           │
└──────────────────┴───────────────────────────────────────────┘
```

The sidebar displays only the current role's permitted destinations. Do not show disabled Admin-only links to other roles as if they were available features.

### 4.3 Admin — Overview

**Purpose:** Give Admin a concise operational snapshot and shortcuts to the main administrative tasks.

Suggested hierarchy:

- Page heading: **Overview** with the current Academy context.
- Metric row: active Students, active Groups, live sessions and attendance summary. Values must come from the actual API; never label sample data as live.
- Main content: recent attendance sessions and recent administrative activity.
- Quick actions: **Manage groups**, **Manage Students**, **Review sessions**.
- No QR camera, scanner panel or scan action anywhere on this page.

```text
┌──────────────────────────────────────────────────────────────┐
│ Overview                                      Admin account   │
│ Academy attendance at a glance                               │
├──────────────┬──────────────┬──────────────┬─────────────────┤
│ Students     │ Groups       │ Live sessions│ Attendance      │
│      84      │      12      │       2      │      91%        │
├─────────────────────────────┬────────────────────────────────┤
│ Recent sessions             │ Quick actions                  │
│ Group / Lecturer / Status   │ [Manage groups]                │
│ ...                         │ [Manage Students]              │
│                             │ [Review sessions]              │
├─────────────────────────────┴────────────────────────────────┤
│ Recent activity                                               │
└──────────────────────────────────────────────────────────────┘
```

The numbers above are layout examples only, not product data.

### 4.4 Admin — Groups and permanent QR management

**Purpose:** Manage groups and their permanent QR posters in one place.

Page heading: **Groups** — “Manage Academy groups and their permanent check-in posters.”

Table columns:

- Group name / code
- Course or program
- Assigned Lecturer
- Student count
- QR status: Not generated / Active
- QR created or last reissued date
- Actions

Available actions:

- **Generate QR** when a group has no active poster.
- **View / Print QR** when a poster exists.
- **Reissue QR** when Admin deliberately replaces the existing poster.
- Existing group CRUD actions remain available to Admin.

Reissue confirmation must explain that the previous printed code will stop working and the replacement poster must be printed and put in place.

```text
┌──────────────────────────────────────────────────────────────┐
│ Groups                                      [ + Add group ]  │
│ Manage groups and permanent QR posters                       │
├──────────────────────────────────────────────────────────────┤
│ Search groups...                                Course ▾      │
├──────────────────────────────────────────────────────────────┤
│ Group       Lecturer       Students   QR status     Actions  │
│ Frontend A  A. Lecturer       18      Active        [Print]  │
│ Backend B   B. Lecturer       16      Not generated [Generate]│
│ UX/UI C     C. Lecturer       14      Active        [Print]  │
└──────────────────────────────────────────────────────────────┘
```

**Generate / reissue dialog**

- Identify the group prominently.
- Explain that this QR is permanent for the group and reused for each session.
- On reissue, explicitly state that the previous QR becomes invalid.
- After successful generation, open the printable poster view. Do not silently rotate or regenerate the code.

### 4.5 Admin — Printable group QR poster

**Purpose:** Produce a simple physical poster that can be placed in the group's classroom or meeting area.

```text
┌─────────────────────────────────────────────┐
│              PIC SART ACADEMY               │
│                                             │
│              SMART CHECK-IN                 │
│                                             │
│                FRONTEND A                   │
│                GROUP QR                     │
│                                             │
│             ┌─────────────────┐             │
│             │                 │             │
│             │      QR         │             │
│             │                 │             │
│             └─────────────────┘             │
│                                             │
│  Wait until your Lecturer starts the        │
│  attendance session, then scan this code.   │
│                                             │
│  This poster is reused for every session.  │
└─────────────────────────────────────────────┘
```

Poster requirements:

- White background, black QR modules, generous quiet zone around the QR.
- Group name must be large and unmistakable.
- Include a short instruction that Students scan only after the Lecturer starts the session.
- Do not print a session ID, session timer or rotating QR.
- Print view should hide the application sidebar, buttons and browser-only controls.
- Provide **Print poster** and **Close** actions outside the printable area.

### 4.6 Lecturer — My groups

**Purpose:** Let the Lecturer quickly identify the group they are about to teach.

- Show only groups assigned to the signed-in Lecturer.
- Each group card or row displays group name, course, Student count and QR readiness.
- The primary action is **Start attendance** / **Scan group QR**.
- Do not provide controls to generate or reissue QR codes; those belong to Admin.

```text
┌──────────────────────────────────────────────────────────────┐
│ My groups                                                     │
│ Select the group for today's attendance                      │
├───────────────────────────────┬──────────────────────────────┤
│ Frontend A                    │ Backend B                    │
│ Web Development               │ Backend Development           │
│ 18 Students                   │ 16 Students                  │
│ [Start attendance]            │ [Start attendance]           │
└───────────────────────────────┴──────────────────────────────┘
```

### 4.7 Lecturer — Start session by scanning the group QR

**Purpose:** The Lecturer's scan of the permanent group poster starts the session automatically.

Before camera activation:

1. Select an assigned group.
2. Select session duration: 60 / 90 / 120 / 180 / 240 minutes. Default: 90 minutes.
3. Tap **Open camera**.

Scanner state:

```text
┌──────────────────────────────────────────────────────────────┐
│ Start attendance                                              │
│ Group: Frontend A                           Duration: 90 min  │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│                 ┌────────────────────┐                       │
│                 │                    │                       │
│                 │    CAMERA VIEW     │                       │
│                 │    ┌──────────┐    │                       │
│                 │    │  SCAN    │    │                       │
│                 │    │  FRAME   │    │                       │
│                 │    └──────────┘    │                       │
│                 │                    │                       │
│                 └────────────────────┘                       │
│                                                              │
│          Point the camera at the group's QR poster           │
│                         [Cancel]                              │
└──────────────────────────────────────────────────────────────┘
```

After a valid scan:

- Show a clear success state: **Session started**.
- Display group name, start time, selected duration and session end time.
- Confirm that the Lecturer has been checked in.
- Provide a link to the Lecturer's attendance page or assigned group.
- Do not show another session QR; Students use the same permanent group poster.

The UI must explain why a scan failed: wrong selected group, QR inactive, Lecturer not assigned to that group, network restriction, camera permission denied, or another session already active.

### 4.8 Student — Scan group QR and check in

**Purpose:** Students scan the same fixed poster after the Lecturer has started the session.

Student flow:

1. Open **Scan group QR**.
2. Allow camera access.
3. Scan the permanent QR poster for their group.
4. Receive a success or actionable error state.

```text
┌──────────────────────────────────────────────────────────────┐
│ Scan group QR                                                 │
│ Scan your group's poster after the Lecturer starts the class │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│                 ┌────────────────────┐                       │
│                 │                    │                       │
│                 │    CAMERA VIEW     │                       │
│                 │                    │                       │
│                 └────────────────────┘                       │
│                                                              │
│                    [Open camera]                              │
└──────────────────────────────────────────────────────────────┘
```

Success state:

- **Check-in successful**
- Group name
- Session start time
- Student check-in time
- Confirmation that attendance has been recorded

Important error states:

- **Session not started yet:** “Your Lecturer has not started attendance for this group. Please wait and scan again.”
- **Wrong group:** “This QR belongs to a different group.”
- **Already checked in:** “Your attendance is already recorded for this session.”
- **Inactive QR:** “This group QR is no longer active. Ask Academy staff for the current poster.”
- **Camera unavailable:** show browser permission guidance and a retry action.

The Student UI must not offer a break-start, break-return or repeated-scan toggle. A successful Student check-in is a single attendance action for that session.

### 4.9 Other non-Admin roles — Personal check-in

Administration, Staff, Mentor and Intern use the shared group scanner while the relevant session is live.

- Keep the same scanner layout and feedback language.
- Do not show Lecturer-only group selection or session-duration controls.
- A successful scan confirms the person's own check-in.
- If there is no live session for the QR's group, explain that the Lecturer must start the session first.

### 4.10 Admin — Sessions

**Purpose:** Review and control session records without scanning QR codes.

Session list columns:

- Group
- Lecturer
- Started at
- Expected end
- Status: Live / Closed
- Attendance count
- Actions: View records; Close session when Live

Session details:

- Session summary at the top.
- Attendance roster with Student name, check-in state and timestamp.
- Clear distinction between checked-in and not-yet-checked-in Students.
- Close-session confirmation with a concise explanation of what closing does.
- Finalization state and audit feedback where applicable.

Admin starts no session from this page. Session creation and start happen through the assigned Lecturer scanning the permanent group poster.

### 4.11 Administration — Attendance overview

**Purpose:** Provide read-only Academy-level attendance and punctuality oversight.

- Summary metrics and attendance trends sourced from the performance API.
- Clear filters for the available time period and group dimensions.
- Read-only presentation; do not show Admin CRUD actions.
- A **Scan group QR** action may be present in the role navigation, but only for the Administration user's own check-in during a live session.
- No Break Monitor or break analytics.

### 4.12 My attendance — All roles

**Purpose:** Show only the signed-in user's attendance history.

- Summary: total sessions and attendance rate when available from the API.
- History table/list: date, group, session time, check-in time and attendance status.
- Useful empty state when there are no records.
- On mobile, render records as readable stacked cards.
- Do not display break duration, break count, break countdown or return status.

### 4.13 Profile

- Current account name, email and role.
- Editable profile fields only where supported by the existing profile API.
- Avatar and appearance controls only when enabled by the current implementation.
- Sign out action.
- Never expose account administration controls on a non-Admin profile page.

---

## 5. Interaction states and feedback

Every data-driven screen should account for the following states:

| State | UI treatment |
|---|---|
| Loading | Skeleton rows/cards or a compact spinner near the affected content |
| Empty | Explain what is missing and provide the permitted next action |
| Success | Short confirmation close to the action; update the affected content |
| Validation error | Field-level message with the invalid value retained |
| Permission denied | Explain that the action is unavailable to this role; do not reveal restricted data |
| Network / server error | Keep the user’s context and provide a retry action |
| Inactive group QR | Warning with instruction to contact Admin for a replacement poster |
| Camera permission denied | Explain how to grant browser camera permission and provide Retry |
| QR not recognized | Keep scanner open and show a brief retry hint |
| No live session | Tell the user to wait for the Lecturer to start the session |
| Duplicate check-in | Confirm that attendance is already recorded; do not create another record |
| Session already active | Explain that the group already has a live session and prevent a second start |

Avoid success messages that imply attendance was saved before the server confirms it.

---

## 6. Core user journeys

### Journey A — Admin prepares a group poster

```text
Admin signs in
    → Groups
    → Select a group
    → Generate QR
    → Preview poster
    → Print poster
    → Place poster with the group
```

Replacement path:

```text
Groups
    → Reissue QR
    → Confirm old poster will stop working
    → Generate replacement
    → Print and replace the physical poster
```

### Journey B — Lecturer starts a class

```text
Lecturer signs in
    → My groups
    → Select assigned group
    → Choose duration
    → Open camera
    → Scan permanent group poster
    → Server validates group and Lecturer assignment
    → Live session starts
    → Lecturer sees success confirmation
```

### Journey C — Student checks in

```text
Student signs in
    → Scan group QR
    → Scan the same permanent poster
    → Server verifies active session and Student group
    → Attendance is recorded once
    → Student sees confirmation
```

### Journey D — Admin closes and reviews a session

```text
Admin signs in
    → Sessions
    → Open Live session
    → Review attendance roster
    → Close session
    → Review finalization state
```

---

## 7. Responsive behavior and accessibility

- Desktop: persistent sidebar and wide tables where useful.
- Tablet: collapsible sidebar and reduced metric-card columns.
- Mobile: compact navigation, one-column forms, stacked records and full-width primary actions.
- Scanner: prioritize camera preview; keep group context and status readable without covering the scan area.
- Poster: preserve a print-specific high-contrast layout independent of the app theme.
- Every action must be keyboard reachable with a visible focus indicator.
- Inputs need persistent labels; placeholders are not labels.
- Use meaningful status text in addition to color.
- Maintain readable contrast for muted text, borders and disabled states.
- Camera permission errors and scan results must be announced in an accessible status region.
- Do not rely on color alone to distinguish Live, Closed, Checked in or error states.

---

## 8. Scope checklist

### Included in the active UI

- [x] Role-based navigation for Admin, Administration, Staff, Lecturer, Mentor, Intern and Student
- [x] Admin group management and permanent QR generation / reissue / printing
- [x] Lecturer assigned-group selection and session start by scanning the permanent group QR
- [x] Student check-in using the same permanent group QR
- [x] Personal check-in for other permitted non-Admin roles during a live session
- [x] Admin session review, close and finalization
- [x] Personal attendance history
- [x] Responsive scanner, loading, empty, success and error states

### Explicitly excluded from the active UI

- [x] Admin QR scanner
- [x] Rotating or per-session QR codes
- [x] Room / classroom QR check-in
- [x] Break Monitor
- [x] Break & Return workflow, timers and notifications
- [x] Student break toggling by repeated QR scan

---

## 9. Acceptance criteria

The UI sketch is aligned with the product when all of the following are true:

1. Admin can generate and print a permanent QR poster for a group, and cannot access a QR scanner.
2. A poster clearly identifies its group and explains that the same code is reused for every session.
3. Lecturer can select only an assigned group, choose a duration, and start the session by scanning that group's poster.
4. Student can scan that same poster only after a session is live and receives an unambiguous check-in result.
5. Other permitted non-Admin roles can check in to a live session without seeing Lecturer-only controls.
6. Admin can review and close sessions without creating them or scanning QR codes.
7. No active screen exposes a rotating session QR, room QR flow, Break Monitor or break notification workflow.
8. Success states appear only after the server confirms the operation.
9. Role-specific navigation and server authorization agree.

