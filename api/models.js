module.exports = async function handler(request, response) {
  setCorsHeaders(response);

  if (request.method === "OPTIONS") {
    response.status(204).end();
    return;
  }

  if (request.method !== "POST") {
    response.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    const body = await readJSONBody(request);
    const endpoint = resolveModelsEndpoint(body.endpoint);
    const apiKey = body.apiKey || process.env.OPENAI_API_KEY || "";

    if (!endpoint) {
      response.status(400).json({
        error: "Missing endpoint. Fill it in settings or set OPENAI_BASE_URL on Vercel."
      });
      return;
    }

    const headers = {
      ...sanitizeHeaders(body.customHeaders)
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    const upstream = await fetch(endpoint, {
      method: "GET",
      headers
    });

    const text = await upstream.text();
    response.status(upstream.status);
    response.setHeader(
      "Content-Type",
      upstream.headers.get("content-type") || "application/json; charset=utf-8"
    );
    response.end(text);
  } catch (error) {
    response.status(500).json({
      error: error.message || "Model proxy request failed"
    });
  }
};

function setCorsHeaders(response) {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function resolveModelsEndpoint(endpoint) {
  const base = (endpoint || process.env.OPENAI_BASE_URL || "").trim().replace(/\/+$/, "");
  if (!base) return "";
  if (base.endsWith("/chat/completions")) return base.replace(/\/chat\/completions$/, "/models");
  if (base.endsWith("/responses")) return base.replace(/\/responses$/, "/models");
  return `${base}/models`;
}

function sanitizeHeaders(headers) {
  if (!headers || typeof headers !== "object" || Array.isArray(headers)) return {};
  const blocked = new Set(["host", "content-length", "connection", "authorization"]);
  return Object.fromEntries(
    Object.entries(headers)
      .filter(([key]) => key && !blocked.has(key.toLowerCase()))
      .map(([key, value]) => [key, String(value)])
  );
}

function readJSONBody(request) {
  return new Promise((resolve, reject) => {
    let raw = "";
    request.on("data", (chunk) => {
      raw += chunk;
    });
    request.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    request.on("error", reject);
  });
}
