const base = `http://127.0.0.1:3001/api/v1/ai/rag`;

const tests = [
  ["POST", "/documents", {}],
  ["DELETE", "/documents/NOTE/phase08-auth-probe"],
  ["POST", "/search", {}],
  ["POST", "/answer", {}],
  ["POST", "/feedback", {}],
  ["GET", "/metrics"]
];

(async () => {
  let failed = false;

  for (const [method, path, body] of tests) {
    const options = { method, headers: { Accept: "application/json" } };

    if (body !== undefined) {
      options.headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(body);
    }

    const response = await fetch(base + path, options);
    console.log(`${method} ${path}: HTTP ${response.status}`);

    if (response.status !== 401) {
      failed = true;
      console.log((await response.text()).slice(0, 500));
    }
  }

  if (failed) {
    console.error("\nJWT ROUTE VERIFICATION FAILED.");
    process.exitCode = 1;
  } else {
    console.log("\nALL SIX JWT ROUTE TESTS PASSED.");
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
