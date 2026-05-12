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
    const url = String(body.url || "").trim();
    if (!url) {
      response.status(400).json({ error: "Missing url" });
      return;
    }
    if (!/^https?:\/\//i.test(url)) {
      response.status(400).json({ error: "Only http/https URLs are supported" });
      return;
    }

    const fetchResponse = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; SusuBot/1.0)"
      },
      redirect: "follow"
    });

    const contentType = fetchResponse.headers.get("content-type") || "";
    if (!fetchResponse.ok) {
      response.status(502).json({ error: `Target returned ${fetchResponse.status}` });
      return;
    }

    const raw = await fetchResponse.text();
    const maxLen = 50000;
    let content = raw.slice(0, maxLen);

    if (contentType.includes("text/html") || contentType.includes("application/xhtml")) {
      content = extractText(content);
    }

    const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(raw);
    const title = titleMatch ? stripHtml(titleMatch[1]).trim() : "";

    response.status(200).json({ title, content: content.slice(0, 8000) });
  } catch (error) {
    response.status(500).json({ error: error.message || "Fetch failed" });
  }
};

function extractText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]*>/g, "\n")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function stripHtml(str) {
  return str.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

function setCorsHeaders(response) {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

async function readJSONBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  try { return JSON.parse(Buffer.concat(chunks).toString("utf-8")); } catch { return {}; }
}
