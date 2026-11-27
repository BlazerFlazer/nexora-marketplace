-- Prisma stores DateTime as UTC in `timestamp(3)` columns. Pin the database session time zone to UTC so raw
-- queries that pass JS Dates (analytics series, rate limiting) are never shifted by a server's local zone.
-- (Neon already defaults to UTC; local/embedded Postgres may inherit the OS zone.)
DO $$ BEGIN
  EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'UTC');
END $$;

-- Windows computed under the old zone may be hours off; start clean.
DELETE FROM "RateLimit";
