// Integration tests run against a separate database so they never touch development data.
// Default: the `nexora_test` database created by `pnpm db:local`.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://nexora:nexora@localhost:5433/nexora_test";
process.env.DIRECT_URL = process.env.DATABASE_URL;
