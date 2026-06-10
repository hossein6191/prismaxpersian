// Loads .env using Node's built-in loader (no dotenv dependency).
// Must be the FIRST import of any entrypoint so env vars exist before
// db.js / jobs.js read them at module-load time.
try {
  process.loadEnvFile();
} catch {
  /* no .env file (e.g. production with real env vars) — fine */
}
