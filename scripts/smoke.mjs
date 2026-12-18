#!/usr/bin/env node
/**
 * Smoke test for the production build. Targets Node.js on any OS.
 *
 *   pnpm build
 *   pnpm smoke
 *
 * Starts `next start` on a free port, requests the public surface, and exits
 * non-zero if any response differs from what is expected. It needs no
 * credentials: with none set the app runs in its degraded mode (no Clerk, no
 * database), which is exactly what CI has.
 *
 * Every expectation below encodes behaviour that was verified against the
 * live site. Do not add a row that asserts what the code "should" do without
 * checking it first, or the test will ship the bug green.
 */
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { get as httpGet } from "node:http";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const nextBin = require.resolve("next/dist/bin/next");

const BLOB = ".blob.vercel-storage.com";
const img = (target) => `/api/image?url=${encodeURIComponent(target)}`;

/** @type {{ path: string, status: number, type?: string, why: string, headers?: Record<string, string> }[]} */
const CHECKS = [
  // Public pages
  { path: "/", status: 200, type: "text/html", why: "home page renders" },
  { path: "/faq", status: 200, type: "text/html", why: "FAQ renders" },
  { path: "/terms", status: 200, type: "text/html", why: "terms render" },
  {
    path: "/privacy",
    status: 200,
    type: "text/html",
    why: "privacy policy renders",
  },
  {
    path: "/species-guide",
    status: 200,
    type: "text/html",
    why: "species guide renders",
  },
  {
    path: "/observations",
    status: 200,
    type: "text/html",
    why: "gallery renders with no database",
  },
  {
    path: "/sign-in",
    status: 200,
    type: "text/html",
    why: "sign-in page renders",
  },

  // Machine-readable surface
  {
    path: "/api/health",
    status: 200,
    type: "application/json",
    why: "health endpoint",
  },
  {
    path: "/sitemap.xml",
    status: 200,
    type: "application/xml",
    why: "sitemap",
  },
  { path: "/robots.txt", status: 200, type: "text/plain", why: "robots.txt" },
  { path: "/site.webmanifest", status: 200, why: "PWA manifest" },
  { path: "/sw.js", status: 200, why: "service worker" },
  {
    path: "/opengraph-image",
    status: 200,
    type: "image/png",
    why: "social preview image is generated",
  },

  // Not-found handling. A malformed observation id used to reach Postgres and
  // return 500.
  { path: "/does-not-exist", status: 404, why: "unknown route is a 404" },
  {
    path: "/observations/not-a-uuid",
    status: 404,
    why: "malformed observation id is a 404, not a 500",
  },
  {
    path: "/observations/00000000-0000-4000-8000-000000000000",
    status: 404,
    why: "unknown observation id is a 404",
  },

  // Image proxy allowlist. This route is public by design, so these are the
  // only thing standing between it and an open proxy. The first row is the
  // regression test for the stored-XSS fix of 2026-12-18.
  {
    path: img(`https://attacker.public${BLOB}/x.svg`),
    status: 400,
    why: "image proxy refuses PUBLIC blob stores",
  },
  {
    path: img("https://example.com/x.jpg"),
    status: 400,
    why: "image proxy refuses non-blob hosts",
  },
  {
    path: img(`https://evil.com/.private${BLOB}`),
    status: 400,
    why: "image proxy refuses a lookalike path",
  },
  {
    path: img(`https://a.private${BLOB}.evil.com/x.jpg`),
    status: 400,
    why: "image proxy refuses a lookalike suffix",
  },
  {
    path: img(`https://a.private${BLOB}@evil.com/x.jpg`),
    status: 400,
    why: "image proxy refuses userinfo tricks",
  },
  {
    path: img(`https://a.private${BLOB}:8443/x.jpg`),
    status: 400,
    why: "image proxy refuses explicit ports",
  },
  {
    path: img(`http://a.private${BLOB}/x.jpg`),
    status: 400,
    why: "image proxy refuses plain http",
  },
  { path: "/api/image", status: 400, why: "image proxy requires a url" },

  // Canonical host. Requests that arrive on the old Vercel alias must be
  // redirected, path intact, to the one public address.
  {
    path: "/faq?x=1",
    status: 308,
    why: "legacy host redirects to the canonical host",
    headers: { Host: "biojalisco-species-id.vercel.app" },
    location: "https://biojalisco.cushlabs.ai/faq?x=1",
  },
];

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitUntilReady(base, child, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode != null)
      throw new Error(`next start exited early with code ${child.exitCode}`);
    try {
      const res = await fetch(`${base}/api/health`, {
        signal: AbortSignal.timeout(2000),
      });
      if (res.ok) return;
    } catch {
      // not listening yet
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`server did not become ready within ${timeoutMs} ms`);
}

/**
 * One GET that never follows redirects. Uses node:http instead of fetch
 * because fetch silently drops a caller-supplied Host header, and the
 * canonical-host check depends on sending one.
 */
function request(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = httpGet(url, { headers, timeout: 30_000 }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () =>
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks).toString("utf8"),
        }),
      );
    });
    req.on("timeout", () => req.destroy(new Error("timed out after 30 s")));
    req.on("error", reject);
  });
}

/**
 * What is wrong with a page's script policy, if anything.
 *
 * The policy allows inline script by per-request nonce only. Three ways that
 * can quietly rot, each of which this catches:
 *   - 'unsafe-inline' or 'unsafe-eval' creeping back into script-src
 *   - a second Content-Security-Policy header (both would be enforced, and the
 *     one without the nonce would stop the page hydrating)
 *   - an inline script in the HTML without the nonce: a page that was
 *     prerendered, or a new inline script nobody stamped. It would be blocked
 *     in the browser and the page would be dead, with a 200 status.
 */
function scriptPolicyProblems(res) {
  const header = res.headers["content-security-policy"];
  if (!header) return ["no Content-Security-Policy header"];
  if (Array.isArray(header) || header.includes(", default-src")) {
    return ["more than one Content-Security-Policy is being sent"];
  }

  const scriptSrc =
    header.split(";").find((d) => d.trim().startsWith("script-src")) || "";
  const nonce = /'nonce-([^']+)'/.exec(scriptSrc)?.[1];
  const problems = [];
  if (!nonce) problems.push("script-src has no nonce");
  if (scriptSrc.includes("'unsafe-inline'"))
    problems.push("script-src allows 'unsafe-inline'");
  if (scriptSrc.includes("'unsafe-eval'"))
    problems.push("script-src allows 'unsafe-eval'");

  if (nonce) {
    const inline = [...res.body.matchAll(/<script\b([^>]*)>/g)]
      .map((m) => m[1])
      .filter((attrs) => !/\bsrc=/.test(attrs))
      // JSON-LD is data, not script: the browser never executes it.
      .filter((attrs) => !attrs.includes("application/ld+json"));
    const unstamped = inline.filter(
      (attrs) => !attrs.includes(`nonce="${nonce}"`),
    );
    if (inline.length === 0)
      problems.push(
        "page has no inline scripts at all, which is not a Next page",
      );
    if (unstamped.length)
      problems.push(
        `${unstamped.length} of ${inline.length} inline scripts lack the nonce`,
      );
  }
  return problems;
}

async function main() {
  const port = await freePort();
  // Default bind address and "localhost", deliberately. Starting with
  // `-H 127.0.0.1` made every request hang on this build (seen 2026-12-18).
  const base = `http://localhost:${port}`;
  let log = "";

  const child = spawn(
    process.execPath,
    [nextBin, "start", "-p", String(port)],
    {
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));

  let failures = 0;
  let passed = 0;
  let started = false;
  try {
    await waitUntilReady(base, child, 60_000);
    started = true;

    for (const check of CHECKS) {
      const problems = [];
      try {
        const res = await request(base + check.path, check.headers);
        if (res.status !== check.status)
          problems.push(`status ${res.status}, expected ${check.status}`);
        const type = res.headers["content-type"] || "";
        if (check.type && !type.startsWith(check.type))
          problems.push(`content-type "${type}", expected ${check.type}`);
        if (check.location && res.headers.location !== check.location) {
          problems.push(
            `location "${res.headers.location}", expected ${check.location}`,
          );
        }
        // Every page that renders must carry the nonce policy (lib/csp.ts).
        if (check.status === 200 && check.type === "text/html") {
          problems.push(...scriptPolicyProblems(res));
        }
      } catch (error) {
        problems.push(
          `request failed: ${error instanceof Error ? error.message : error}`,
        );
      }

      const label = check.headers?.Host
        ? `${check.path} (Host: ${check.headers.Host})`
        : check.path;
      if (problems.length) {
        failures += 1;
        console.log(
          `FAIL  ${label}\n      ${check.why}\n      ${problems.join("; ")}`,
        );
      } else {
        passed += 1;
        console.log(
          `ok    ${String(check.status)}  ${label.length > 78 ? label.slice(0, 75) + "..." : label}`,
        );
      }
    }
  } catch (error) {
    failures += 1;
    console.log(`FAIL  ${error instanceof Error ? error.message : error}`);
  } finally {
    child.kill();
  }

  console.log(
    started
      ? `\n${passed}/${CHECKS.length} checks passed`
      : "\nThe server never started, so no checks ran.",
  );
  if (failures) {
    console.log("\n--- server output ---\n" + log.slice(-3000));
    process.exit(1);
  }
}

main();
