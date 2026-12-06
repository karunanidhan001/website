#!/usr/bin/env node
// Approve (or reject) companies waiting for WarAunty enterprise approval.
//
// Usage (from apps/seller/):   node scripts/approve-company.mjs
//
// Signs in as a WarAunty admin (a Cognito user in the EnterpriseAdmin group, or
// listed in the Lambda's ENTERPRISE_ADMIN_EMAILS) through the normal API, lists
// PENDING_APPROVAL companies, and approves/rejects the one you choose. No AWS
// CLI or AWS credentials needed. The admin password is read from the
// WARRAUNTY_ADMIN_PASSWORD env var if set, otherwise prompted (hidden).
//
// Talks to NEXT_PUBLIC_API_BASE_URL from .env.local, i.e. PRODUCTION.

import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

function apiBase() {
  if (process.env.NEXT_PUBLIC_API_BASE_URL) return process.env.NEXT_PUBLIC_API_BASE_URL;
  try {
    const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
    const match = env.match(/^NEXT_PUBLIC_API_BASE_URL=(.+)$/m);
    if (match) return match[1].trim();
  } catch {}
  throw new Error("Set NEXT_PUBLIC_API_BASE_URL (or create apps/seller/.env.local).");
}

const BASE = apiBase().replace(/\/+$/, "");
const rl = createInterface({ input: stdin, output: stdout });

async function askHidden(question) {
  if (!stdin.isTTY) return rl.question(question);
  stdout.write(question);
  return new Promise((resolve) => {
    let value = "";
    const wasRaw = stdin.isRaw;
    rl.pause();
    stdin.setRawMode(true);
    stdin.resume();
    const onData = (buffer) => {
      for (const ch of buffer.toString("utf8")) {
        if (ch === "\r" || ch === "\n") {
          stdin.setRawMode(wasRaw);
          stdin.removeListener("data", onData);
          stdout.write("\n");
          rl.resume();
          return resolve(value);
        }
        if (ch === "\u0003") process.exit(130); // Ctrl+C
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data.error || data.message || res.statusText;
    const err = new Error(`HTTP ${res.status} on ${method} ${path}: ${message}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function main() {
  console.log(`API: ${BASE}  (production)\n`);
  const email = (await rl.question("Admin email: ")).trim();
  const password = process.env.WARRAUNTY_ADMIN_PASSWORD || (await askHidden("Admin password: "));

  const auth = await call("POST", "/auth/login", { body: { email, password } });
  const token = auth.accessToken;
  if (!token) throw new Error("Login returned no access token (MFA or new-password challenge?).");
  console.log("Signed in.\n");

  let pending;
  try {
    pending = await call("GET", "/enterprise/admin/companies/pending", { token });
  } catch (err) {
    if (err.status === 403) {
      throw new Error(
        "This account is not an enterprise admin. Add it to the Cognito 'EnterpriseAdmin' group " +
          "(or ENTERPRISE_ADMIN_EMAILS on the Lambda), then sign in again.",
      );
    }
    throw err;
  }

  const items = pending.items ?? [];
  if (items.length === 0) {
    console.log("No companies are waiting for approval.");
    console.log("(A company only shows up here after its email is verified.)");
    return;
  }

  console.log("Waiting for approval:\n");
  items.forEach((c, i) => {
    console.log(`  ${i + 1}. ${c.companyName}  <${c.companyEmail}>`);
    console.log(`     GST ${c.gstNumber || "-"} · ${c.phoneNumber || "-"} · registered ${c.createdAt?.slice(0, 10) || "-"}`);
  });

  const pick = Number((await rl.question(`\nWhich one? (1-${items.length}, Enter to cancel): `)).trim());
  const company = items[pick - 1];
  if (!company) return console.log("Cancelled.");

  const action = (await rl.question(`Approve or reject "${company.companyName}"? (a/r): `)).trim().toLowerCase();
  const id = encodeURIComponent(company.companyId);
  if (action === "a") {
    const result = await call("POST", `/enterprise/admin/companies/${id}/approve`, { token, body: {} });
    console.log(`\nAPPROVED: ${result.enterpriseProfile?.companyName} -> ${result.enterpriseProfile?.approvalStatus}`);
    console.log("The owner can now click 'Check status' (or sign in) to reach the dashboard.");
  } else if (action === "r") {
    const reason = (await rl.question("Reason (shown to the company): ")).trim();
    if (!reason) return console.log("A reason is required. Cancelled.");
    const result = await call("POST", `/enterprise/admin/companies/${id}/reject`, { token, body: { reason } });
    console.log(`\nREJECTED: ${result.enterpriseProfile?.companyName}`);
  } else {
    console.log("Cancelled.");
  }
}

main()
  .catch((err) => {
    console.error(`\nError: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => rl.close());
