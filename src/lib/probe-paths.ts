// Cheap, allocation-light classifier for unmistakable vulnerability-scanner
// probe paths (secret/config files and server-side script extensions this Next
// site never serves). Used by middleware to reject such requests before any
// routing, catalog/Shopify calls, artwork work, or React 404 rendering — which
// on the Workers Free plan can exceed the 10ms CPU limit (503 exceededCpu).
//
// Safety: only paths that CANNOT be a legitimate route or asset are matched.
// - Real JS/CSS/font assets live only under /_next/ (excluded by the middleware
//   matcher), so any such extension reaching here is not a real asset.
// - Public files are webp/svg/png/md only (verified); Shopify product handles
//   and category slugs are [a-z0-9-] with no dot extension.
// String operations only — no regex — so there is no ReDoS surface.

// Terminal-segment file extensions this app never serves dynamically or as assets.
const BLOCKED_EXTENSIONS = new Set([
  "php", "php5", "php7", "phtml",
  "cgi", "asp", "aspx", "jsp", "jspx",
  "yml", "yaml",
  "js", "mjs", "cjs", // only reachable here because /_next/ is excluded upstream
  "sh", "bak", "old", "sql", "ini", "env",
]);

// Whole path segments that only appear in credential/VCS/config probes.
const BLOCKED_SEGMENTS = new Set([
  ".git", ".svn", ".hg", ".bzr",
  ".aws", ".ssh", ".gnupg",
  ".env", ".netrc", ".htaccess", ".htpasswd", ".npmrc", ".dockercfg",
  ".ds_store", "wp-config.php", "wp-admin", "wp-login.php",
]);

/** Normalizes a pathname: lowercased, collapsed slashes, decoded segments. */
function segmentsOf(pathname: string): string[] {
  let decoded = pathname;
  try { decoded = decodeURIComponent(pathname); } catch { /* keep raw on malformed input */ }
  return decoded.toLowerCase().split("/").filter(Boolean);
}

/** True when the path is an unmistakable scanner probe that must be cheaply rejected. */
export function isProbePath(pathname: string): boolean {
  const segments = segmentsOf(pathname);
  if (segments.length === 0) return false; // "/" is never a probe

  for (const segment of segments) {
    if (BLOCKED_SEGMENTS.has(segment)) return true;
    // Dot-prefixed env files with a suffix, e.g. ".env.local", ".env.production".
    if (segment.startsWith(".env.")) return true;
  }

  const last = segments[segments.length - 1];
  const dot = last.lastIndexOf(".");
  if (dot > 0) {
    const extension = last.slice(dot + 1);
    if (BLOCKED_EXTENSIONS.has(extension)) return true;
  }
  // Bare dotfile terminal like "/.env" or "/.netrc" (no suffix).
  if (last.startsWith(".") && (last === ".env" || last === ".netrc")) return true;

  return false;
}
