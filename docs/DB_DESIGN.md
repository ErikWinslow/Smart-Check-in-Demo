# Smart Check-In — տվյալների բազայի նախագիծ (PostgreSQL)

Ընթացիկ սխեմայի նկարագրություն `db/schema.sql`-ից՝ աղյուսակներ, դաշտեր, տվյալների տիպեր, կապեր և նորմալիզացիա։

## 1. ER դիագրամ

```mermaid
erDiagram
    courses ||--o{ groups : "course_id"
    lecturers ||--o{ groups : "lecturer_id"
    groups ||--o{ students : "group_id"
    groups ||--o{ attendance_sessions : "group_id"
    lecturers ||--o{ attendance_sessions : "lecturer_id"
    attendance_sessions ||--o{ attendance_records : "session_id"
    students ||--o{ attendance_records : "student_id"
    attendance_sessions ||--o{ attendance_session_checkins : "session_id"
    app_users ||--o{ attendance_session_checkins : "user_id"
    students |o--o| app_users : "student_id"
    lecturers |o--o| app_users : "lecturer_id"
    students ||--o{ retention_followups : "student_id"
    app_users ||--o{ audit_events : "actor_user_id"
    app_users ||--o{ account_role_changes : "user_id"
    app_users ||--o{ rooms : "created_by (admin)"
    app_users ||--o{ attendance_sessions : "created_by (admin)"
    app_users ||--o{ retention_followups : "resolved_by"
    app_users ||--o{ account_role_changes : "changed_by (admin)"

    lecturers {
        BIGINT id PK
        VARCHAR full_name
        VARCHAR email UK
        VARCHAR status
    }
    courses {
        BIGINT id PK
        VARCHAR course_code UK
        VARCHAR name UK
        TEXT description
        VARCHAR status
    }
    groups {
        BIGINT id PK
        VARCHAR group_code UK
        BIGINT course_id FK
        BIGINT lecturer_id FK
        VARCHAR status
    }
    students {
        BIGINT id PK
        VARCHAR full_name
        VARCHAR student_code UK
        VARCHAR email UK
        BIGINT group_id FK
        VARCHAR status
    }
    app_users {
        BIGINT id PK
        VARCHAR email UK
        TEXT password_hash
        VARCHAR role
        BIGINT student_id FK
        BIGINT lecturer_id FK
    }
    attendance_sessions {
        BIGINT id PK
        BIGINT group_id FK
        BIGINT lecturer_id FK
        TIMESTAMPTZ starts_at
        TIMESTAMPTZ ends_at
        VARCHAR status
    }
    attendance_records {
        BIGINT id PK
        BIGINT session_id FK
        BIGINT student_id FK
        VARCHAR status
        TIMESTAMPTZ checked_in_at
        TIMESTAMPTZ checked_out_at
        VARCHAR source
    }
    attendance_session_checkins {
        BIGINT id PK
        BIGINT session_id FK
        BIGINT user_id FK
        VARCHAR status
        TIMESTAMPTZ checked_in_at
        TIMESTAMPTZ checked_out_at
    }
    rooms {
        BIGINT id PK
        VARCHAR room_code UK
        VARCHAR name
        TIME expected_start_time
    }
    retention_followups {
        BIGINT id PK
        BIGINT student_id FK
        SMALLINT consecutive_absences
        VARCHAR status
    }
    audit_events {
        BIGINT id PK
        BIGINT actor_user_id FK
        VARCHAR entity_type
        JSONB before_data
        JSONB after_data
    }
    account_role_changes {
        BIGINT id PK
        BIGINT user_id FK
        VARCHAR from_role
        VARCHAR to_role
    }
```

## 2. Աղյուսակներ և դաշտեր

Բոլոր հիմնական աղյուսակներում կան նաև `status` (`Active` / `Inactive`), `created_at` և `updated_at` (`TIMESTAMPTZ`) դաշտերը։

### Մարդիկ, խմբեր, դասընթացներ

| Աղյուսակ | Դաշտ | Տիպ | Սահմանափակումներ |
|---|---|---|---|
| **lecturers** (դասախոսներ) | `id` | BIGINT IDENTITY | PK |
| | `full_name` | VARCHAR(120) | NOT NULL, դատարկ չէ |
| | `email` | VARCHAR(254) | UNIQUE (առանց մեծատառ/փոքրատառ տարբերության), ֆորմատի ստուգում |
| **courses** (դասընթացների կատալոգ) | `id` | BIGINT IDENTITY | PK |
| | `course_code` | VARCHAR(32) | UNIQUE |
| | `name` | VARCHAR(160) | UNIQUE |
| | `description` | TEXT | լռելյայն `''` |
| **groups** (ուսումնական խմբեր) | `id` | BIGINT IDENTITY | PK |
| | `group_code` | VARCHAR(30) | UNIQUE |
| | `course_id` | BIGINT | FK → courses, ON DELETE SET NULL |
| | `lecturer_id` | BIGINT | FK → lecturers, ON DELETE SET NULL |
| **students** (ուսանողներ) | `id` | BIGINT IDENTITY | PK |
| | `full_name` | VARCHAR(120) | NOT NULL |
| | `student_code` | VARCHAR(30) | UNIQUE |
| | `email` | VARCHAR(254) | UNIQUE |
| | `group_id` | BIGINT | FK → groups, ON DELETE RESTRICT |
| **rooms** (լսարաններ) | `id` | BIGINT IDENTITY | PK |
| | `room_code` | VARCHAR(20) | UNIQUE |
| | `name` | VARCHAR(120) | NOT NULL |
| | `location` | VARCHAR(160) | |
| | `expected_start_time` | TIME | լռելյայն 09:00 |
| | `created_by` | BIGINT | FK → app_users |

### Հաշիվներ

| Աղյուսակ | Դաշտ | Տիպ | Սահմանափակումներ |
|---|---|---|---|
| **app_users** (մուտքի հաշիվներ) | `id` | BIGINT IDENTITY | PK |
| | `email` | VARCHAR(254) | UNIQUE |
| | `password_hash` | TEXT | NOT NULL |
| | `role` | VARCHAR(16) | admin / administration / staff / lecturer / mentor / intern / student |
| | `full_name`, `bio`, `theme`, `avatar_url` | VARCHAR / TEXT | `theme`՝ dark կամ light |
| | `student_id` | BIGINT | FK → students, UNIQUE (1:1) |
| | `lecturer_id` | BIGINT | FK → lecturers, UNIQUE (1:1) |
| **account_role_changes** (դերերի փոփոխության պատմություն) | `id`, `user_id` | BIGINT | FK → app_users |
| | `from_role`, `to_role` | VARCHAR(16) | `to_role <> from_role` |
| | `from/to_student_id`, `from/to_lecturer_id` | BIGINT | FK |
| | `reason` | VARCHAR(500) | դատարկ չէ |
| | `changed_by`, `changed_at` | BIGINT / TIMESTAMPTZ | |
| **user_sessions** (մուտքի սեսիաներ) | `sid` | VARCHAR(128) | PK |
| | `sess` | JSON | |
| | `expire` | TIMESTAMP | ինդեքս |

CHECK `app_users`-ում՝ student դերի դեպքում լրացված է միայն `student_id`-ն, lecturer-ի դեպքում՝ միայն `lecturer_id`-ն, մնացած դերերի դեպքում երկուսն էլ NULL են։

### Դերերը և որտեղ է պահվում Admin-ը

Առանձին `admins` աղյուսակ չկա, և պետք էլ չէ։ Admin-ը `app_users`-ի տող է՝ `role = 'admin'`-ով։ Նույն կերպ են պահվում administration, staff, mentor և intern դերերը. նրանք հաշվի տվյալներից բացի այլ տվյալներ չունեն։ Սեփական պրոֆիլի աղյուսակ ունեն միայն Student-ը և Lecturer-ը, որովհետև նրանք կապված են խմբերի և դասերի հետ։

| Դեր | Որտեղ է պահվում | Պրոֆիլ |
|---|---|---|
| admin | `app_users` (`role = 'admin'`) | չկա |
| administration, staff, mentor, intern | `app_users` | չկա |
| lecturer | `app_users` + `lecturers` | `app_users.lecturer_id` (1:1) |
| student | `app_users` + `students` | `app_users.student_id` (1:1) |

Եթե անուն և email ունեցող առանձին `admins` աղյուսակ սարքենք, դա կկրկնի `app_users`-ը, այսինքն՝ կխախտի նորմալիզացիան։

Admin-ի գործողությունները գրանցվում են `app_users.id`-ին հղվող արտաքին բանալիներով.

| Admin-ի գործողություն | Աղյուսակ և դաշտ |
|---|---|
| Ստեղծել է լսարան | `rooms.created_by` |
| Ստեղծել է դաս | `attendance_sessions.created_by` |
| Ձեռքով ուղղել է նշումը | `attendance_records.updated_by`, `attendance_session_checkins.updated_by` |
| Փակել է բացակայությունների դեպքը | `retention_followups.resolved_by` |
| Փոխել է հաշվի դերը | `account_role_changes.changed_by` |
| Ցանկացած գործողություն (մատյան) | `audit_events.actor_user_id` |

Դերերի իրավունքները (ինչ կարող է Admin-ը և ինչ՝ ոչ) պահվում են ոչ թե բազայում, այլ կոդում՝ `ROLE_PERMISSIONS`-ը `src/middleware/auth.js`-ում։

### Հաճախումներ

| Աղյուսակ | Դաշտ | Տիպ | Սահմանափակումներ |
|---|---|---|---|
| **attendance_sessions** (խմբի դաս) | `id` | BIGINT IDENTITY | PK |
| | `group_id` | BIGINT | FK → groups, NOT NULL, RESTRICT |
| | `lecturer_id` | BIGINT | FK → lecturers |
| | `title` | VARCHAR(160) | |
| | `starts_at`, `ends_at` | TIMESTAMPTZ | `ends_at > starts_at` |
| | `status` | VARCHAR(16) | Scheduled / Live / Closed |
| | `created_by`, `closed_at`, `finalized_at` | | |
| **attendance_records** (ուսանողի նշում) | `id` | BIGINT IDENTITY | PK |
| | `session_id` | BIGINT | FK → attendance_sessions, CASCADE |
| | `student_id` | BIGINT | FK → students, CASCADE |
| | `status` | VARCHAR(20) | Present / Late / Absent / Excused / Not checked-in |
| | `checked_in_at` | TIMESTAMPTZ | |
| | `checked_out_at` | TIMESTAMPTZ | ելքի ժամը. `checked_out_at >= checked_in_at` |
| | `source` | VARCHAR(16) | QR / Manual / System |
| | `updated_by`, `updated_at` | | |
| | | | UNIQUE (`session_id`, `student_id`) |
| **attendance_session_checkins** (մնացած դերերի նշումները) | `id`, `session_id`, `user_id` | BIGINT | FK |
| | `participant_role`, `participant_name`, `participant_email` | VARCHAR | |
| | `status` | VARCHAR(20) | Present / Late |
| | `checked_out_at` | TIMESTAMPTZ | միայն Lecturer-ի համար. `checked_out_at >= checked_in_at` |
| | `checked_in_at`, `source`, `updated_by` | | UNIQUE (`session_id`, `user_id`) |
| **retention_followups** (3 անընդմեջ բացակայություն) | `id`, `student_id`, `group_id` | BIGINT | FK |
| | `consecutive_absences` | SMALLINT | ≥ 3 |
| | `status` | VARCHAR(16) | Open / Resolved / Dismissed |
| | `summary` | VARCHAR(300) | |
| | `resolved_by`, `resolved_at` | | |
| **audit_events** (գործողությունների մատյան) | `id`, `actor_user_id` | BIGINT | FK |
| | `entity_type`, `entity_id`, `action` | VARCHAR / BIGINT | |
| | `before_data`, `after_data` | JSONB | |
| | `reason`, `created_at` | | միայն ավելացում. տրիգերն արգելում է UPDATE/DELETE |

Հին `room_qr_codes`, `room_attendance` և `attendance_breaks` աղյուսակները պահում են միայն պատմությունը. այդ ֆունկցիաները հավելվածից հանված են։

## 3. Կապեր

```
courses             1 ──< N  groups               (groups.course_id)
lecturers           1 ──< N  groups               (groups.lecturer_id)
groups              1 ──< N  students             (students.group_id)
groups              1 ──< N  attendance_sessions  (attendance_sessions.group_id)
lecturers           1 ──< N  attendance_sessions  (ով է անցկացրել դասը)
attendance_sessions 1 ──< N  attendance_records   >── N students
                    → ուսանողներն ու դասերը կապված են N:M attendance_records-ի միջոցով
attendance_sessions 1 ──< N  attendance_session_checkins >── 1 app_users
students            1 ── 1   app_users            (app_users.student_id UNIQUE)
lecturers           1 ── 1   app_users            (app_users.lecturer_id UNIQUE)
students            1 ──< N  retention_followups
app_users           1 ──< N  audit_events, account_role_changes
app_users (admin)   1 ──< N  rooms, attendance_sessions   (created_by)
app_users (admin)   1 ──< N  account_role_changes         (changed_by)
```

Ինչ է կատարվում ջնջելիս (ON DELETE).

- **RESTRICT**՝ որտեղ պատմությունը կարևոր է։ Չի կարելի ջնջել խումբը, որն ունի ուսանողներ կամ դասեր։
- **CASCADE**՝ որտեղ զավակ գրառումն առանց ծնողի իմաստ չունի։ Դասը ջնջելիս ջնջվում են նրա նշումները։
- **SET NULL**՝ «ով է դա արել» դաշտերի համար։

## 4. Տվյալների տիպեր

| Տիպ | Որտեղ է օգտագործվում և ինչու |
|---|---|
| `BIGINT GENERATED BY DEFAULT AS IDENTITY` | Բոլոր առաջնային բանալիները. թիվն ինքն է աճում |
| `VARCHAR(n)` | Կարճ տեքստ՝ երկարության սահմանով. անուն մինչև 120, email մինչև 254 (ստանդարտի առավելագույնը), կոդեր մինչև 20–32 |
| `TEXT` | Անսահմանափակ տեքստ. գաղտնաբառի հեշ, նկարագրություն, ավատարի հղում |
| `TIMESTAMPTZ` | Ժամանակի պահ՝ ժամային գոտիով. նշումներ, գրառման ստեղծում |
| `DATE` / `TIME` | Միայն ամսաթիվ կամ միայն օրվա ժամ |
| `SMALLINT` | Փոքր թվեր. բացակայությունների քանակ |
| `BOOLEAN` | Այո կամ ոչ |
| `JSONB` | Կամայական տվյալներ «առաջ» և «հետո» մատյանում |
| `CHAR(64)` | Ֆիքսված երկարությամբ տող. QR տոկենի հեշ (SHA-256) |
| `VARCHAR` + `CHECK (status IN (...))` | Ստատուսներ. ավելի պարզ է, քան ENUM-ը. նոր արժեք ավելացնելն ավելի հեշտ է |

## 5. Նորմալիզացիա

- **1NF.** յուրաքանչյուր բջջում մեկ արժեք։ `groups`-ում ուսանողների ցուցակով դաշտ չկա, փոխարենը յուրաքանչյուր ուսանող ունի `group_id`։
- **2NF.** բաղադրյալ բանալու դեպքում յուրաքանչյուր դաշտ կախված է ամբողջ բանալուց։ `attendance_records`-ում նշման ստատուսն ու ժամը կախված են «դաս + ուսանող» զույգից. ուսանողի անունն այնտեղ չի պահվում, որովհետև այն կախված է միայն ուսանողից։
- **3NF.** չկան կախվածություններ մեկ այլ դաշտի միջոցով։ `students`-ում չկա դասընթացի անվանումը և դասախոսի անունը. դրանք ստանում ենք `group_id → groups → courses / lecturers` շղթայով։
- **Եզակիություն առանց մեծատառ/փոքրատառ տարբերության.** եզակի ինդեքսներ `LOWER(email)`-ի և `UPPER(group_code)`-ի վրա, այդ պատճառով «A@x.com»-ը և «a@x.com»-ը չեն կրկնվի։

### Որտեղ կա կրկնություն հիմա և ինչ անել դրա հետ

1. `groups.program`-ը կրկնում է `courses.name`-ը։ Թողնել միայն `course_id`-ն, իսկ `program`-ը ջնջել։ Հիմա դաշտը թողնված է հին API-ի համար։
2. `full_name`-ը և `email`-ը պահվում են և՛ `app_users`-ում, և՛ `students` / `lecturers`-ում։ Ավելի լավ է պահել մեկ տեղում։
3. `attendance_session_checkins`-ի `participant_name`, `participant_email` և `participant_role` դաշտերը պատճենում են `app_users`-ի տվյալները։ Կամ հանել, կամ հստակ համարել «նշման պահի լուսանկար», որպեսզի պատմությունը չփոխվի անունը փոխելիս։
4. `room_attendance.minutes_late`-ը ածանցյալ դաշտ է. այն կարելի է հաշվել հարցման մեջ որպես `checked_in_at − expected_at`։

Սա կրկնություն **չէ**. `lecturer_id`-ն կա և՛ `attendance_sessions`-ում, և՛ `groups`-ում։ Դասը կարող է անցկացնել մշտական դասախոսին փոխարինող դասախոսը։
