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
    const query = String(body.query || "").trim();
    if (!query) {
      response.status(400).json({ error: "Missing query" });
      return;
    }

    const ddgUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    const ddgResponse = await fetch(ddgUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "zh-CN,zh;q=0.9"
      },
      redirect: "follow"
    });

    if (!ddgResponse.ok) {
      response.status(502).json({ error: `Search engine returned status ${ddgResponse.status}` });
      return;
    }

    const html = await ddgResponse.text();
    const results = extractDdgResults(html);
    response.status(200).json({ results });
  } catch (error) {
    response.status(500).json({ error: error.message || "Search failed" });
  }
};

function extractDdgResults(html) {
  const results = [];

  const linkBlocks = html.split(/class="result__body"/i).slice(1);
  for (const block of linkBlocks) {
    if (results.length >= 8) break;

    const urlMatch = block.match(/<a[^>]*class="result__a"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i);
    const snippetMatch = block.match(/<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/i);

    if (urlMatch && urlMatch[1]) {
      results.push({
        url: cleanUrl(urlMatch[1]),
        title: stripHtml(urlMatch[2] || "").trim(),
        snippet: snippetMatch ? stripHtml(snippetMatch[1]).trim() : ""
      });
    }
  }

  if (!results.length) {
    const altBlocks = html.split(/class="result/i).slice(1);
    for (const block of altBlocks) {
      if (results.length >= 8) break;
      const linkMatch = block.match(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i);
      if (linkMatch && linkMatch[1] && !linkMatch[1].includes("duckduckgo.com")) {
        results.push({
          url: cleanUrl(linkMatch[1]),
          title: stripHtml(linkMatch[2] || "").trim().slice(0, 80),
          snippet: ""
        });
      }
    }
  }

  return results;
}

function cleanUrl(url) {
  const decoded = url.replace(/&amp;/g, "&");
  if (decoded.startsWith("//")) return "https:" + decoded;
  return decoded;
}

function stripHtml(str) {
  return str.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ");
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
