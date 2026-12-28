-- Rows are only marked deleted, and a hard delete leaves no trace for a phone to pull. The revokes so far
-- cover today's tables; a table postgres makes later would still give authenticated DELETE by the
-- project's default privileges. Take it away for those too.
alter default privileges for role postgres in schema public revoke delete on tables from authenticated;
