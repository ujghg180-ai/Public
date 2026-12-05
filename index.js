const MODEL = "gemini-4-hydrogen";
const MAX_BODY = 180000;
const MAX_FILES = 24;
const MAX_FILE_CHARS = 70000;

function json(data, status=200, headers={}) {
  return new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8",...headers}});
}
function corsHeaders(origin, env) {
  const allowed = env.ALLOWED_ORIGIN || "";
  const accepted = allowed === "*" || (allowed && origin === allowed) || (!allowed && origin);
  return accepted ? {
    "Access-Control-Allow-Origin": allowed === "*" ? "*" : origin,
    "Access-Control-Allow-Methods":"POST, OPTIONS",
    "Access-Control-Allow-Headers":"Content-Type",
    "Vary":"Origin"
  } : {};
}
function safePath(path) {
  if (typeof path !== "string" || !path || path.length > 160) return false;
  if (path.startsWith("/") || path.includes("\\") || path.split("/").some(p => !p || p === "." || p === "..")) return false;
  return /^[a-zA-Z0-9_\-./]+$/.test(path);
}
function extractText(result) {
  if (typeof result.output_text === "string") return result.output_text;
  const parts = [];
  for (const step of (result.steps || [])) {
    for (const c of (step.content || [])) if (c.type === "text" && c.text) parts.push(c.text);
  }
  return parts.join("\n");
}
const schema = {
  type:"object",
  properties:{
    summary:{type:"string"},
    files:{type:"array",items:{type:"object",properties:{path:{type:"string"},content:{type:"string"}},required:["path","content"]}}
  },
  required:["summary","files"]
};
function buildPrompt(input) {
  const target = input.platform === "web" ? "Web only: produce a complete responsive static web application." :
    input.platform === "native" ? "Android and iOS: produce a complete Expo React Native source project." :
    "All three platforms: produce a responsive Web app plus a React Native Expo project for Android and iOS. Include both web files and native Expo files.";
  const existing = input.existingFiles && typeof input.existingFiles === "object" ? input.existingFiles : {};
  const context = Object.entries(existing).slice(0, MAX_FILES).map(([path, content]) =>
    `\n--- EXISTING FILE ${path} ---\n${String(content).slice(0, 12000)}`
  ).join("\n");
  return `You are the senior software engineer inside APP FORGE AI.
Create or modify a usable application project from the requirements below.
Return ONLY JSON matching the required schema: {"summary":"...","files":[{"path":"relative/file/path","content":"complete file content"}]}.
No markdown fences. Do not omit code with ellipses. Keep every path relative and safe.
Project name: ${String(input.name).slice(0,100)}
Category: ${String(input.type).slice(0,100)}
Target: ${target}
User requirements: ${String(input.idea).slice(0,9000)}
Mode: ${input.mode === "refine" ? "Modify the existing project. Return every changed or new file in full, and preserve unrelated files." : "Generate the complete initial project."}
Requested modification: ${String(input.changeRequest || "").slice(0,4000)}
Quality requirements:
- Use a coherent, polished, accessible interface and responsive layout.
- Use Arabic RTL as the default interface language unless the user explicitly asks otherwise.
- Implement real working interactions, validation, empty/loading/error states, and sensible sample data where appropriate.
- Include a README with exact run instructions and dependencies.
- For Web use plain HTML/CSS/JavaScript unless complexity requires otherwise; make index.html the entry point.
- For Expo use App.js, app.json, package.json, and required source files. Do not claim binaries are included.
- Do not include secrets, API keys, private credentials, or fake backend endpoints.
- Do not claim features that are only placeholders.
- Keep files concise enough to fit the response, but provide a coherent working MVP.
${context}`;
}
async function handleGenerate(request, env, cors) {
  if (!env.GEMINI_API_KEY) return json({error:"لم يتم ضبط GEMINI_API_KEY كـ Secret في Cloudflare Worker."},503,cors);
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({error:"حجم الطلب أكبر من الحد المسموح."},413,cors);
  let input;
  try { input = JSON.parse(raw); } catch { return json({error:"طلب JSON غير صالح."},400,cors); }
  if (!input || typeof input.name !== "string" || typeof input.idea !== "string" || !input.name.trim() || !input.idea.trim())
    return json({error:"اسم التطبيق والوصف مطلوبان."},400,cors);
  if (!["generate","refine"].includes(input.mode)) return json({error:"وضع الطلب غير معروف."},400,cors);

  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method:"POST",
    headers:{"Content-Type":"application/json","x-goog-api-key":env.GEMINI_API_KEY},
    body:JSON.stringify({
      model:env.GEMINI_MODEL || MODEL,
      input:buildPrompt(input),
      response_format:{type:"text",mime_type:"application/json",schema}
    })
  });
  const result = await response.json().catch(()=>({}));
  if (!response.ok) {
    const detail = result.error?.message || `Gemini API error ${response.status}`;
    return json({error:detail},502,cors);
  }
  let parsed;
  try { parsed = JSON.parse(extractText(result)); }
  catch { return json({error:"تعذر قراءة استجابة JSON من نموذج الذكاء الاصطناعي."},502,cors); }
  if (!Array.isArray(parsed.files)) return json({error:"استجابة النموذج لا تحتوي قائمة ملفات."},502,cors);
  const clean = [];
  let total = 0;
  for (const file of parsed.files.slice(0,MAX_FILES)) {
    if (!file || !safePath(file.path) || typeof file.content !== "string") continue;
    const content = file.content.slice(0,MAX_FILE_CHARS);
    total += content.length;
    if (total > 300000) break;
    clean.push({path:file.path,content});
  }
  if (!clean.length) return json({error:"لم ينتج النموذج ملفات صالحة."},502,cors);
  return json({summary:String(parsed.summary || "تم إنشاء ملفات المشروع.").slice(0,1500),files:clean},200,cors);
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const cors = corsHeaders(origin,env);
    if (request.method === "OPTIONS") {
      if (!Object.keys(cors).length) return new Response(null,{status:403});
      return new Response(null,{status:204,headers:cors});
    }
    const url = new URL(request.url);
    if (request.method !== "POST") return json({error:"استخدم POST."},405,cors);
    if (!Object.keys(cors).length) return json({error:"Origin غير مسموح."},403);
    if (url.pathname === "/api/health") return json({configured:!!env.GEMINI_API_KEY,message:env.GEMINI_API_KEY?"خادم AI جاهز.":"الخادم منشور لكن مفتاح Gemini غير مضبوط."},200,cors);
    if (url.pathname === "/api/generate") {
      try { return await handleGenerate(request,env,cors); }
      catch (error) { return json({error:"حدث خطأ داخلي أثناء التوليد: "+String(error?.message||error).slice(0,300)},500,cors); }
    }
    return json({error:"المسار غير موجود."},404,cors);
  }
};
