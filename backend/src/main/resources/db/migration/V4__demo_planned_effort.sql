-- Optional effort estimate, not attendance, actual time, or competency grade.
ALTER TABLE demo_task ADD COLUMN planned_minutes INTEGER
    CHECK (planned_minutes BETWEEN 15 AND 2400 AND planned_minutes % 15 = 0);
