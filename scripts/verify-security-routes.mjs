import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import {
    classifyRouteProtection,
    inspectAndNormalizePath,
} from "../lib/security-paths.ts";

// 1. Unit tests for path normalization, double-encoding, and route matcher classification
const unitCases = [
    { path: "/admin/dashboard", valid: true, expectedLower: "/admin/dashboard", kind: "page", roles: ["ADMIN"] },
    { path: "/Admin/Dashboard/", valid: true, expectedLower: "/admin/dashboard", kind: "page", roles: ["ADMIN"] },
    { path: "/admin//dashboard", valid: true, expectedLower: "/admin/dashboard", kind: "page", roles: ["ADMIN"] },
    { path: "/%61dmin/dashboard", valid: true, expectedLower: "/admin/dashboard", kind: "page", roles: ["ADMIN"] },
    { path: "/owner/dashboard/bookings", valid: true, expectedLower: "/owner/dashboard/bookings", kind: "page", roles: ["OWNER", "SERVICE_OWNER", "ADMIN"] },
    { path: "/messages", valid: true, expectedLower: "/messages", kind: "page" },
    { path: "/onboarding", valid: true, expectedLower: "/onboarding", kind: "page" },
    { path: "/bookings/abc/review", valid: true, expectedLower: "/bookings/abc/review", kind: "page" },
    { path: "/api/admin/stats", valid: true, expectedLower: "/api/admin/stats", kind: "api", roles: ["ADMIN"] },
    { path: "/API/Admin/Stats/", valid: true, expectedLower: "/api/admin/stats", kind: "api", roles: ["ADMIN"] },
    { path: "/api/owner/spaces", valid: true, expectedLower: "/api/owner/spaces", kind: "api", roles: ["OWNER", "SERVICE_OWNER", "ADMIN"] },
    { path: "/api/chat/conversations", valid: true, expectedLower: "/api/chat/conversations", kind: "api" },
    { path: "/api/auth/oauth-providers", valid: true, expectedLower: "/api/auth/oauth-providers", kind: "public" },
    { path: "/explore", valid: true, expectedLower: "/explore", kind: "public" },
    // Malicious / bypass attempts
    { path: "/%2561dmin/dashboard", valid: false },
    { path: "/api/%2561dmin/stats", valid: false },
    { path: "/admin/%2e%2e/dashboard", valid: false },
    { path: "/./admin/dashboard", valid: false },
    { path: "/owner/../admin/dashboard", valid: false },
    { path: "/admin%00/dashboard", valid: false },
    { path: "/admin\\dashboard", valid: false },
    { path: "/admin%5cdashboard", valid: false },
    { path: "/admin/%zz", valid: false },
];

for (const c of unitCases) {
    const res = inspectAndNormalizePath(c.path);
    assert.equal(res.valid, c.valid, `Expected valid=${c.valid} for ${c.path}, got ${JSON.stringify(res)}`);
    if (c.valid) {
        assert.equal(res.lowerPath, c.expectedLower, `Normalized path mismatch for ${c.path}`);
        const rule = classifyRouteProtection(res.lowerPath, "GET");
        assert.equal(rule.kind, c.kind, `Rule kind mismatch for ${c.path}`);
        if (c.roles) {
            assert.deepEqual(rule.roles, c.roles, `Rule roles mismatch for ${c.path}`);
        }
    }
}
console.log(`Unit checks passed (${unitCases.length} path/encoding cases).`);

function getFreePort() {
    return new Promise((resolve, reject) => {
        const srv = net.createServer();
        srv.listen(0, "127.0.0.1", () => {
            const addr = srv.address();
            srv.close(() => resolve(addr.port));
        });
        srv.on("error", reject);
    });
}

async function waitForServer(baseUrl, timeoutMs = 20000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const res = await fetch(`${baseUrl}/api/auth/oauth-providers`);
            if (res.ok) return;
        } catch {}
        await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error("Timed out waiting for next start");
}

const port = await getFreePort();
const baseUrl = `http://127.0.0.1:${port}`;
const nextBin = process.platform === "win32" ? "node_modules\\.bin\\next.cmd" : "node_modules/.bin/next";

const child = spawn(nextBin, ["start", "-p", String(port), "-H", "127.0.0.1"], {
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
});

try {
    await waitForServer(baseUrl);

    const httpChecks = [
        // Public routes should return 200
        { path: "/", expectStatus: [200] },
        { path: "/explore", expectStatus: [200] },
        { path: "/login", expectStatus: [200] },
        { path: "/api/auth/oauth-providers", expectStatus: [200] },
        // Protected pages (and path variations) must redirect (307/308), NEVER 200
        { path: "/admin/dashboard", expectStatus: [307, 308] },
        { path: "/Admin/dashboard", expectStatus: [307, 308] },
        { path: "/admin/dashboard/", expectStatus: [307, 308] },
        { path: "/admin//dashboard", expectStatus: [307, 308] },
        { path: "/%61dmin/dashboard", expectStatus: [307, 308] },
        { path: "/owner/dashboard/bookings", expectStatus: [307, 308] },
        { path: "/dashboard", expectStatus: [307, 308] },
        { path: "/portal", expectStatus: [307, 308] },
        { path: "/messages", expectStatus: [307, 308] },
        { path: "/onboarding", expectStatus: [307, 308] },
        { path: "/bookings/test-id/review", expectStatus: [307, 308] },
        // Protected APIs (and variations) must return 401
        { path: "/api/admin/stats", expectStatus: [401] },
        { path: "/api/admin/stats/", expectStatus: [308, 401] },
        { path: "/API/Admin/Stats", expectStatus: [401] },
        { path: "/api/owner/spaces", expectStatus: [401] },
        { path: "/api/renter/bookings", expectStatus: [401] },
        { path: "/api/chat/conversations", expectStatus: [401] },
        { path: "/api/user/delete-profile", method: "POST", expectStatus: [401] },
        // Double-encoded / traversal variations must return 400 or redirect to /login, NEVER 200
        { path: "/%2561dmin/dashboard", expectStatus: [400] },
        { path: "/api/%2561dmin/stats", expectStatus: [400] },
        { path: "/admin/%2e%2e/admin/dashboard", expectStatus: [400, 307, 308] },
        // Simulated middleware-bypass header: server-side checks still block!
        {
            path: "/admin/dashboard",
            headers: { "x-middleware-subrequest": "middleware:middleware:middleware:middleware:middleware" },
            expectStatus: [307, 308],
        },
        {
            path: "/api/admin/stats",
            headers: { "x-middleware-subrequest": "middleware:middleware:middleware:middleware:middleware" },
            expectStatus: [401],
        },
    ];

    for (const test of httpChecks) {
        const res = await fetch(`${baseUrl}${test.path}`, {
            method: test.method || "GET",
            redirect: "manual",
            headers: test.headers || {},
        });
        assert.ok(
            test.expectStatus.includes(res.status),
            `Path ${test.path} (${test.method || "GET"}) returned ${res.status}, expected one of [${test.expectStatus.join(",")}]`
        );
    }

    console.log(`Live HTTP route/bypass checks passed (${httpChecks.length} requests).`);
} finally {
    if (process.platform === "win32") {
        spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
    } else {
        child.kill("SIGTERM");
    }
}
