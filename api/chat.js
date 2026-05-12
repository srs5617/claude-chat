const { Readable } = require("node:stream");

const MAX_BODY_SIZE = 5_000_000;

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
    const endpoint = resolveEndpoint(body.endpoint);
    const apiKey = body.apiKey || process.env.OPENAI_API_KEY || "";
    const payload = body.payload;

    if (!endpoint) {
      response.status(400).json({
        error: "Missing endpoint. Fill it in settings or set OPENAI_BASE_URL on Vercel."
      });
      return;
    }

    if (!payload || typeof payload !== "object") {
      response.status(400).json({ error: "Missing payload" });
      return;
    }

    const upstreamHeaders = {
      "Content-Type": "application/json",
      ...sanitizeHeaders(body.customHeaders)
    };
    if (apiKey) {
      upstreamHeaders.Authorization = `Bearer ${apiKey}`;
    }

    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: upstreamHeaders,
      body: JSON.stringify(payload)
    });

    response.status(upstream.status);
    response.setHeader(
      "Content-Type",
      upstream.headers.get("content-type") || "application/json; charset=utf-8"
    );

    if (!upstream.body) {
      response.end(await upstream.text());
      return;
    }

    Readable.fromWeb(upstream.body).pipe(response);
  } catch (error) {
    response.status(500).json({
      error: error.message || "Proxy request failed"
    });
  }
};

function setCorsHeaders(response) {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function resolveEndpoint(endpoint) {
  const base = (endpoint || process.env.OPENAI_BASE_URL || "").trim();
  if (!base) return "";
  return base.endsWith("/chat/completions")
    ? base
    : `${base.replace(/\/+$/, "")}/chat/completions`;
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
    let size = 0;
    let raw = "";

    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_SIZE) {
        reject(new Error("Request body is too large"));
        request.destroy();
        return;
      }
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
