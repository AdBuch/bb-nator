-- Daily Prompt: freiwillig geteilte Browser-Ergebnisse im synthetischen Tagesrückblick.
ALTER TABLE demo_activity_event DROP CONSTRAINT demo_activity_event_source_check;
ALTER TABLE demo_activity_event ADD CONSTRAINT demo_activity_event_source_check
  CHECK (source IN ('BBNATOR','JIRA','GITLAB','CI','GIT_GAME','SQL_GAME','PROMPT_GAME'));
