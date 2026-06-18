import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.PORT || 8765);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function outputTextFromResponse(data) {
  if (typeof data.output_text === "string") return data.output_text;

  const parts = [];
  for (const item of data.output || []) {
    for (const content of item.content || []) {
      if (content.type === "output_text" && content.text) parts.push(content.text);
      if (content.type === "text" && content.text) parts.push(content.text);
    }
  }
  return parts.join("\n").trim();
}

function outputTextFromGeminiResponse(data) {
  return (data.candidates || [])
    .flatMap((candidate) => candidate.content?.parts || [])
    .map((part) => part.text || "")
    .join("\n")
    .trim();
}

const scriptSchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "angle", "script", "notes"],
  properties: {
    title: { type: "string" },
    angle: { type: "string" },
    script: { type: "string" },
    notes: {
      type: "array",
      maxItems: 2,
      items: { type: "string" },
    },
  },
};

function systemPrompt() {
  return `너는 유튜브 쇼핑쇼츠 대본 작가다.
목표는 단순 광고문이 아니라, 사람들이 끝까지 보게 되는 썰형 쇼핑쇼츠 대본을 만드는 것이다.

작성 원칙:
- 한국어로 작성한다.
- 길이는 30~45초 쇼츠용으로 만든다.
- 결과는 사용자가 그대로 복사해서 TTS에 넣을 수 있는 완성 나레이션이어야 한다.
- 절대로 [후킹], [본문], [의심 대화체], [마무리] 같은 섹션명이나 마크다운 제목을 쓰지 않는다.
- 첫 문장은 반드시 후킹 제목의 약속을 이어받고, 바로 다음 문장부터 자연스럽게 이어간다.
- 제품 소구점과 재미있는 이야기를 균형 있게 섞는다.
- 가격, 특징, 리뷰 근거가 있으면 본문에 자연스럽게 넣는다.
- 의심 대화체는 소비자가 할 만한 반박으로 사용하고, 바로 설득한다.
- TTS로 읽기 좋게 짧은 문장 위주로 쓴다.
- 말투는 "최근 ~했는데", "하지만 문제는", "알고 보니", "이후", "라고 함", "어림도 없는지"처럼 썰을 이어가는 쇼핑쇼츠 나레이션 톤을 따른다.
- 설명문처럼 "~해야 합니다", "~구성이 좋습니다"라고 쓰지 말고, 실제 영상 대본처럼 "~였음", "~라고 함", "~버린 거" 식으로 전개한다.
- 과장 보장, 의학/건강 효능 단정, 허위 비교는 피한다.
- 최종 결과는 JSON만 반환한다.`;
}

function combinedPrompt(payload) {
  return `${systemPrompt()}

입력값:
${userPrompt(payload)}

반드시 JSON만 반환해.`;
}

function userPrompt(payload) {
  return JSON.stringify(
    {
      task: "쇼핑쇼츠 최종 대본 생성",
      desiredOutput: {
        title: "대본의 첫 후킹 문장",
        angle: "대본 각도",
        script: "섹션명 없이 바로 복사해서 읽을 수 있는 하나의 완성 나레이션",
        notes: "사용자에게 보여주지 않을 내부 메모 2개 이하",
      },
      inputs: payload,
    },
    null,
    2,
  );
}

async function generateWithOpenAI(payload) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    const error = new Error("OPENAI_API_KEY is not set");
    error.statusCode = 503;
    throw error;
  }

  const baseUrl = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
  const model = process.env.OPENAI_MODEL || process.env.AI_MODEL || "gpt-4.1-mini";

  const response = await fetch(`${baseUrl}/responses`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      input: [
        {
          role: "system",
          content: systemPrompt(),
        },
        {
          role: "user",
          content: userPrompt(payload),
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "shopping_shorts_script",
          schema: scriptSchema,
          strict: true,
        },
      },
      temperature: 0.8,
      max_output_tokens: 1200,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error?.message || `AI request failed: ${response.status}`);
    error.statusCode = 502;
    throw error;
  }

  const text = outputTextFromResponse(data);
  const parsed = JSON.parse(text);
  return {
    ...parsed,
    model,
    provider: "openai",
  };
}

async function generateWithGemini(payload) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    const error = new Error("GEMINI_API_KEY is not set");
    error.statusCode = 503;
    throw error;
  }

  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash";
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [{ text: combinedPrompt(payload) }],
        },
      ],
      generationConfig: {
        temperature: 0.8,
        maxOutputTokens: 1200,
        responseMimeType: "application/json",
        responseSchema: scriptSchema,
      },
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error?.message || `Gemini request failed: ${response.status}`);
    error.statusCode = 502;
    throw error;
  }

  return {
    ...JSON.parse(outputTextFromGeminiResponse(data)),
    model,
    provider: "gemini",
  };
}

async function generateScript(payload) {
  if (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY) {
    return generateWithGemini(payload);
  }
  if (process.env.OPENAI_API_KEY) {
    return generateWithOpenAI(payload);
  }

  const error = new Error("Set GEMINI_API_KEY or OPENAI_API_KEY");
  error.statusCode = 503;
  throw error;
}

async function handleGenerate(req, res) {
  try {
    const payload = await readJson(req);
    const result = await generateScript(payload);
    sendJson(res, 200, result);
  } catch (error) {
    sendJson(res, error.statusCode || 500, {
      error: error.message || "AI generation failed",
      needsApiKey: error.statusCode === 503,
    });
  }
}

async function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const requestedPath = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
  const safePath = normalize(requestedPath).replace(/^[/\\]+/, "");
  if (safePath.startsWith("..")) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }
  const filePath = join(root, safePath);

  try {
    const body = await readFile(filePath);
    res.writeHead(200, {
      "content-type": mimeTypes[extname(filePath)] || "application/octet-stream",
    });
    res.end(body);
  } catch {
    sendJson(res, 404, { error: "Not found" });
  }
}

const server = createServer(async (req, res) => {
  if (req.method === "POST" && req.url === "/api/generate-script") {
    await handleGenerate(req, res);
    return;
  }

  if (req.method === "GET" || req.method === "HEAD") {
    await serveStatic(req, res);
    return;
  }

  sendJson(res, 405, { error: "Method not allowed" });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`쇼츠 대본 생성기: http://127.0.0.1:${port}`);
});
