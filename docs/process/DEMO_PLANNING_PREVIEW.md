# Synthetic planning preview

This demo increment adds an optional effort estimate in 15-minute steps (15–2400 minutes) to learning tasks, with a nullable Flyway migration. Existing demo tasks remain explicitly unestimated. The learner view shows the selected fictional person's semester, an eight-semester internal example roadmap and outstanding estimated effort. No official BiVo goals, verified competences, capacity calendar, dates, actual time recordings, real learner data or Jira synchronization are represented. The authenticated shell still denies real learning CRUD. Next: real tenant-scoped learning goals and assignments after privacy and authorization gates, then a Jira link/read-only adapter.

Test: create a fictional task with 3.5 h, verify 3.5 h in both views, submit for review, reload, and ensure the estimate survives. Verify empty estimate remains unestimated, invalid quarter-hours fail, and completed tasks are excluded from outstanding effort.
