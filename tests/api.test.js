const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const app = require("../server");

let server;
let baseUrl;
let adminCookie = "";
let staffCookie = "";

async function req(path, options = {}, cookie = "") {
    const res = await fetch(`${baseUrl}${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(cookie ? { Cookie: cookie } : {}),
            ...(options.headers || {})
        }
    });
    const setCookie = res.headers.get("set-cookie");
    const ct = res.headers.get("content-type") || "";
    const body = ct.includes("application/json") ? await res.json() : await res.text();
    return { status: res.status, body, setCookie };
}

test.before(async () => {
    await new Promise((resolve) => {
        server = http.createServer(app);
        server.listen(0, () => {
            const { port } = server.address();
            baseUrl = `http://127.0.0.1:${port}`;
            resolve();
        });
    });
});

test.after(async () => {
    await new Promise((resolve) => server.close(resolve));
});

test("1. Unauthenticated requests are rejected with 401", async () => {
    const res = await req("/api/dashboard");
    assert.equal(res.status, 401);
});

test("2. Admin and Staff login succeeds", async () => {
    const a = await req("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: "admin", password: "Admin@123" })
    });
    assert.equal(a.status, 200);
    assert.equal(a.body.user.role, "admin");
    adminCookie = a.setCookie.split(";")[0];

    const s = await req("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: "staff", password: "Staff@123" })
    });
    assert.equal(s.status, 200);
    assert.equal(s.body.user.role, "staff");
    staffCookie = s.setCookie.split(";")[0];
});

test("3. RBAC: Staff cannot mutate assets and sees masked license keys", async () => {
    const createRes = await req("/api/assets", {
        method: "POST",
        body: JSON.stringify({ name: "Unauthorized", category: "Laptop", brand: "Dell" })
    }, staffCookie);
    assert.equal(createRes.status, 403);

    const licRes = await req("/api/licenses", {}, staffCookie);
    assert.equal(licRes.status, 200);
    assert.ok(licRes.body.licenses[0].license_key.startsWith("****-****-"));
});

test("4. Dashboard returns real database counts", async () => {
    const res = await req("/api/dashboard", {}, adminCookie);
    assert.equal(res.status, 200);
    assert.ok(res.body.assets.total >= 6);
    assert.ok(res.body.employees.total >= 5);
    assert.ok(res.body.licenses.total >= 3);
});

test("5. Bulk creation of 20 Dell laptops in one transaction", async () => {
    const res = await req("/api/assets/bulk", {
        method: "POST",
        body: JSON.stringify({
            quantity: 20,
            name: "Dell Latitude 5540 Bulk",
            category: "Laptop",
            brand: "Dell",
            model: "5540",
            serial_prefix: "QA-DL"
        })
    }, adminCookie);
    assert.equal(res.status, 201);
    assert.equal(res.body.count, 20);
    assert.equal(res.body.ids.length, 20);
});

test("6. Employee CRUD with Asset Returnable field", async () => {
    const createRes = await req("/api/employees", {
        method: "POST",
        body: JSON.stringify({
            name: "QA Test User",
            email: `qa.${Date.now()}@company.com`,
            department: "QA",
            asset_returnable: "No"
        })
    }, adminCookie);
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.employee.asset_returnable, "No");
    const empId = createRes.body.employee.id;

    const delRes = await req(`/api/employees/${empId}`, { method: "DELETE" }, adminCookie);
    assert.equal(delRes.status, 200);
});

test("7. Assignment, duplicate prevention, and return workflow", async () => {
    // Create an available asset
    const assetRes = await req("/api/assets", {
        method: "POST",
        body: JSON.stringify({ name: "QA Laptop", category: "Laptop", brand: "Lenovo", status: "Available" })
    }, adminCookie);
    assert.equal(assetRes.status, 201);
    const assetId = assetRes.body.asset.id;

    // Assign to EMP-001
    const assignRes = await req("/api/assignments", {
        method: "POST",
        body: JSON.stringify({ asset_id: assetId, employee_id: "EMP-001", assigned_date: "2026-12-04" })
    }, adminCookie);
    assert.equal(assignRes.status, 201);
    const assignId = assignRes.body.assignment.id;

    // Duplicate assignment must fail
    const dupRes = await req("/api/assignments", {
        method: "POST",
        body: JSON.stringify({ asset_id: assetId, employee_id: "EMP-002", assigned_date: "2026-12-04" })
    }, adminCookie);
    assert.equal(dupRes.status, 400);

    // Return asset
    const retRes = await req(`/api/assignments/${assignId}/return`, {
        method: "POST",
        body: JSON.stringify({ actual_return_date: "2026-12-04", condition: "Good" })
    }, adminCookie);
    assert.equal(retRes.status, 200);
    assert.equal(retRes.body.assetStatus, "Available");
});

test("8. Reports JSON and CSV export", async () => {
    const jsonRes = await req("/api/reports/inventory", {}, adminCookie);
    assert.equal(jsonRes.status, 200);
    assert.ok(jsonRes.body.count > 0);

    const csvRes = await req("/api/reports/inventory/export", {}, adminCookie);
    assert.equal(csvRes.status, 200);
    assert.ok(csvRes.body.includes("id,name,category"));
});
