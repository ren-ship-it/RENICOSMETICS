const apiKey = process.env.RESEND_API_KEY;

if (!apiKey) {
  console.log(JSON.stringify({ configured: false, authenticated: false }));
  process.exit(0);
}

try {
  const response = await fetch("https://api.resend.com/domains", {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  console.log(JSON.stringify({
    configured: true,
    authenticated: response.ok,
    status: response.status,
  }));
  if (!response.ok) process.exitCode = 1;
} catch {
  console.log(JSON.stringify({ configured: true, authenticated: false, status: "network_error" }));
  process.exitCode = 1;
}
