-- Starter records for local development.
-- No teacher accounts or lecturer profiles are seeded in the Admin Command Center.
-- ON CONFLICT DO NOTHING keeps this file safe to run more than once.

INSERT INTO groups (group_code, program)
VALUES
  ('JS-02', 'JavaScript Fundamentals'),
  ('DB-01', 'Database Development'),
  ('JS-03', 'JavaScript Advanced')
ON CONFLICT DO NOTHING;

INSERT INTO students (full_name, student_code, group_id, email)
SELECT seed.full_name, seed.student_code, groups.id, seed.email
FROM (
  VALUES
    ('Alex Morgan', 'ST-102', 'JS-02', 'alex@student.academy'),
    ('Emily Carter', 'ST-108', 'JS-02', 'emily@student.academy'),
    ('Daniel Smith', 'ST-115', 'JS-02', 'daniel@student.academy'),
    ('Sarah Wilson', 'ST-121', 'JS-02', 'sarah@student.academy'),
    ('Michael Brown', 'ST-126', 'JS-02', 'michael@student.academy')
) AS seed(full_name, student_code, group_code, email)
LEFT JOIN groups
  ON UPPER(groups.group_code) = UPPER(seed.group_code)
ON CONFLICT DO NOTHING;
