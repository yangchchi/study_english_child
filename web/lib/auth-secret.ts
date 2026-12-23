const WEAK_SECRETS = new Set([
  "word-catch-dev-secret-change-me",
  "change-me-in-production",
  "secret",
  "changeme",
]);

export function isStrongAuthSecret(secret: string | undefined): secret is string {
  if (!secret) return false;
  if (secret.length < 32) return false;
  if (WEAK_SECRETS.has(secret)) return false;
  return true;
}

export function assertAuthSecretForRuntime(): void {
  if (process.env.NODE_ENV !== "production") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.npm_lifecycle_event === "build") return;
  if (!isStrongAuthSecret(process.env.NEXTAUTH_SECRET)) {
    throw new Error(
      "NEXTAUTH_SECRET must be a random string of at least 32 characters in production",
    );
  }
}
