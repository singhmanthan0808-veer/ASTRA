require("dotenv").config({ path: ".env" });

const crypto = require("crypto");
const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");

const api = "http://127.0.0.1:3001/api/v1/ai/rag";
const secret = process.env.JWT_ACCESS_SECRET;
const dbUrl = process.env.DATABASE_URL;

if (!secret || !dbUrl) {
  throw new Error("JWT_ACCESS_SECRET or DATABASE_URL is missing.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: dbUrl })
});

function b64(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function makeToken(user) {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = [
    b64({ alg: "HS256", typ: "JWT" }),
    b64({
      sub: user.id,
      role: user.role,
      tokenType: "access",
      iat: now,
      exp: now + 300
    })
  ].join(".");

  const signature = crypto
    .createHmac("sha256", secret)
    .update(unsigned)
    .digest("base64url");

  return `${unsigned}.${signature}`;
}

async function request(path, token, method = "GET") {
  const response = await fetch(api + path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json"
    }
  });

  const raw = await response.text();
  let data;

  try { data = JSON.parse(raw); }
  catch { data = raw; }

  return { status: response.status, data };
}

(async () => {
  const [user, admin] = await Promise.all([
    prisma.user.findFirst({
      where: {
        status: "ACTIVE",
        deletedAt: null,
        role: { not: "SUPER_ADMIN" }
      },
      select: { id: true, role: true }
    }),
    prisma.user.findFirst({
      where: {
        status: "ACTIVE",
        deletedAt: null,
        role: "SUPER_ADMIN"
      },
      select: { id: true, role: true }
    })
  ]);

  if (!user) throw new Error("No active non-admin user exists.");
  if (!admin) throw new Error("No active SUPER_ADMIN exists.");

  console.log("Active test accounts found:", true);

  const userToken = makeToken(user);
  const adminToken = makeToken(admin);

  // Normal user must be forbidden from aggregate admin metrics.
  const denied = await request("/metrics", userToken);
  console.log("Non-admin metrics access:", denied.status, "(expected 403)");

  if (denied.status !== 403) {
    throw new Error("Role authorization test failed.");
  }

  // Super Admin metrics must pass through NestJS to FastAPI.
  const allowed = await request("/metrics", adminToken);
  console.log("Super Admin metrics access:", allowed.status, "(expected 200)");

  if (allowed.status !== 200) {
    console.log("Gateway response:", allowed.data);
    throw new Error("NestJS-to-FastAPI metrics proxy failed.");
  }

  const metrics = allowed.data;
  for (const field of [
    "window_days",
    "total_queries",
    "abstained_queries",
    "feedback_count"
  ]) {
    if (!(field in metrics)) {
      throw new Error(`Metrics response missing field: ${field}`);
    }
  }

  console.log("Metrics response shape: PASSED");
  console.log("Metrics:", metrics);
  console.log("\nAUTHENTICATED GATEWAY TESTS PASSED.");
})()
.catch(error => {
  console.error(error.message);
  process.exitCode = 1;
})
.finally(async () => {
  await prisma.$disconnect();
});
