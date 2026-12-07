/**
 * Preview deployments must stay out of search indexes. The switch is explicit
 * (SITE_NOINDEX=1) and also trips automatically on Vercel non-production
 * environments, so a preview can never be indexed by accident.
 */
export function isNoindexDeployment(environment: Record<string, string | undefined> = process.env) {
  if (environment.SITE_NOINDEX === "1" || environment.SITE_NOINDEX === "true") return true;
  const vercelEnvironment = environment.VERCEL_ENV;
  return Boolean(vercelEnvironment && vercelEnvironment !== "production");
}
