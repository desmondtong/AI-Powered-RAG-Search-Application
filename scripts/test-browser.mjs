// Builds the app, serves it on a loopback port, runs every browser script
// against it in order, and always stops the server. Exit code is the first
// failing script's. With EXPERIENCE_PREVIEW_URL set, only the scripts run.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const nextBin = path.join(root, "node_modules", ".bin", "next");
const scripts = [
  "app/lib/experience/retryConflicts.browser.mjs",
  "app/lib/experience/shell.browser.mjs",
  "app/lib/experience/review.browser.mjs",
  "app/lib/experience/fitCheck.browser.mjs",
  "app/lib/gapInterview/interview.browser.mjs",
  "app/lib/resumeTailor/bullets.browser.mjs",
  "app/lib/pipelineExplainer/explainer.browser.mjs",
  "app/lib/experience/demo.browser.mjs",
].map((name) => path.join(root, name));
const port = Number(process.env.EXPERIENCE_PREVIEW_PORT || 3033);
// The demo checks also need a second server in demo mode (PUBLIC_DEMO=true). Its empty publishable key keeps the proxy
// from reaching Supabase, so the pages render the demo UI with every API request mocked.
const demoPort = port + 1;
const DEMO_SERVER_ENV = { PUBLIC_DEMO: "true", SUPABASE_PUBLISHABLE_KEY: "", GAP_INTERVIEWER: "off", RESUME_TAILOR: "off" };
// Interviews and resume bullets are on for the owner server and off for the demo one, so both are checked whatever the default is.
const OWNER_SERVER_ENV = { GAP_INTERVIEWER: "on", RESUME_TAILOR: "on" };
const previewUrl = process.env.EXPERIENCE_PREVIEW_URL;
const READY_TIMEOUT_MS = 60_000;

function run(command, args, label, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, stdio: "inherit", env: { ...process.env, ...extraEnv } });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${label} exited with ${signal ?? code}`));
    });
  });
}

async function waitForServer(url, server) {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`next start exited with ${server.exitCode} before answering`);
    try {
      const response = await fetch(url, { redirect: "manual" });
      if (response.status < 500) return;
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Server at ${url} did not answer within ${READY_TIMEOUT_MS / 1000}s`);
}

async function stop(server) {
  if (!server || server.exitCode !== null) return;
  server.kill("SIGTERM");
  const timer = setTimeout(() => server.kill("SIGKILL"), 5_000);
  await once(server, "exit");
  clearTimeout(timer);
}

async function main() {
  for (const script of scripts) {
    if (!existsSync(script)) throw new Error(`Browser script not found: ${script}`);
  }
  const runScripts = async (extraEnv = {}) => {
    for (const script of scripts) {
      console.log(`Running ${path.basename(script)}...`);
      await run(process.execPath, [script], path.basename(script), extraEnv);
    }
  };

  if (previewUrl) {
    console.log(`Using running preview at ${previewUrl}`);
    await runScripts();
    return;
  }

  if (!existsSync(nextBin)) throw new Error("next is not installed; run npm ci first");
  const url = `http://127.0.0.1:${port}`;

  console.log("Building with next build (Turbopack)...");
  await run(nextBin, ["build"], "next build");

  console.log(`Starting next start on ${url}...`);
  const server = spawn(nextBin, ["start", "-p", String(port)], { cwd: root, stdio: "inherit", env: { ...process.env, ...OWNER_SERVER_ENV } });
  const demoUrl = `http://127.0.0.1:${demoPort}`;
  console.log(`Starting the demo-mode server on ${demoUrl}...`);
  const demoServer = spawn(nextBin, ["start", "-p", String(demoPort)], { cwd: root, stdio: "inherit", env: { ...process.env, ...DEMO_SERVER_ENV } });
  const onSignal = () => {
    Promise.all([stop(server), stop(demoServer)]).finally(() => process.exit(130));
  };
  process.on("SIGINT", onSignal);
  process.on("SIGTERM", onSignal);

  try {
    await waitForServer(url, server);
    await waitForServer(demoUrl, demoServer);
    await runScripts({ EXPERIENCE_PREVIEW_URL: url, DEMO_PREVIEW_URL: demoUrl });
  } finally {
    process.off("SIGINT", onSignal);
    process.off("SIGTERM", onSignal);
    await Promise.all([stop(server), stop(demoServer)]);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
