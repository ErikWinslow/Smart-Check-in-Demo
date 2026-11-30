-- Starter records for local development.
-- ON CONFLICT DO NOTHING keeps this file safe to run more than once.

INSERT INTO lecturers (full_name, email)
VALUES
  ('John Doe', 'john@academy.edu'),
  ('Anna Smith', 'anna@academy.edu'),
  ('David Brown', 'david@academy.edu')
ON CONFLICT DO NOTHING;

INSERT INTO groups (group_code, program, lecturer_id)
SELECT seed.group_code, seed.program, lecturer.id
FROM (
  VALUES
    ('JS-02', 'JavaScript Fundamentals', 'john@academy.edu'),
    ('DB-01', 'Database Development', 'anna@academy.edu'),
    ('JS-03', 'JavaScript Advanced', 'david@academy.edu')
) AS seed(group_code, program, lecturer_email)
LEFT JOIN lecturers AS lecturer
  ON LOWER(lecturer.email) = LOWER(seed.lecturer_email)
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
