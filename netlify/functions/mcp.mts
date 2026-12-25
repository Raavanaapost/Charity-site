// Raavanaa inside the AI assistants (SURESH, 10 Dec 2026): one read-only connector that Meta Muse, Gemini, ChatGPT and
// Claude can all add by its address (raavanaa.org/mcp). It speaks MCP ("Model Context Protocol", Streamable HTTP,
// stateless JSON) and answers only from what anyone can already see on raavanaa.org.
//
// Public facts only. It NEVER returns: givers' names, pledges by person, phone numbers, emails, who asked for a project,
// "people" or volunteer details, photos, requests not approved for the site (hidden / not verified / review pages), or
// anything from the team portal. Money is shown only as totals. No sign-in, no writing, no changes.
import type { Config, Context } from "@netlify/functions";

const NAME = "raavanaa";
const VERSION = "1.0.0";
const PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const STAGES = ["", "Initiated", "Activated", "Impact"];
const STAGE_MEANING: Record<number, string> = {
  1: "Initiated: the need is listed and checked; money is being gathered.",
  2: "Activated: fully funded; the day or the delivery is being prepared.",
  3: "Impact: it happened; photos, story and receipts are on the page.",
};

type P = Record<string, any>;
const num = (v: unknown) => { const n = parseFloat(String(v ?? "").replace(/[^0-9.]/g, "")); return isFinite(n) ? n : 0; };
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const plain = (md: string) => md.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\*\*|__/g, "").replace(/\n{3,}/g, "\n\n").trim();
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

// The same public data the website itself loads, from the same site (so the draft answers with draft data).
async function loadProjects(origin: string): Promise<P[]> {
  const get = (path: string) => fetch(origin + path, { headers: { accept: "application/json" } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const [file, made, give] = await Promise.all([get("/projects.json"), get("/api/projects"), get("/api/give/totals")]);
  let list: P[] = (file && file.projects) || [];
  if (made && made.projects) { const have = new Set(list.map((p) => p.slug)); list = [...list, ...made.projects.filter((p: P) => p && !have.has(p.slug))]; }
  // Exactly the website's rule for what is public: has a title, not hidden, verified, not a review-only page.
  list = list.filter((p) => p && p.title && p.slug && !p.hidden && p.verified && !p.review);
  return list.map((p) => {
    // Totals only: hand-added supporters (minus any the team took off), card gifts and pledges. Names are dropped here.
    const removed = [...(((give && give.removed) || {})[p.slug] || [])];
    let raised = 0;
    for (const f of p.funders || []) {
      if (!f || !f.name) continue;
      const i = removed.findIndex((x: P) => x.name === String(f.name).trim() && +x.amount === num(f.amount));
      if (i >= 0) { removed.splice(i, 1); continue; }
      raised += num(f.amount);
    }
    for (const g of (((give && give.projects) || {})[p.slug] || {}).gifts || []) raised += num(g && g.amount);
    for (const g of ((give && give.pledges) || {})[p.slug] || []) raised += num(g && g.amount);
    const goal = num(p.goal) || (p.budget || []).filter((x: P) => x && x.item).reduce((s: number, x: P) => s + num(x.amount), 0);
    const stage = /complete/i.test(p.status || "") ? 3 : goal > 0 && raised >= goal * 0.995 ? 2 : 1; // 99.5% = fully funded (currency rounding)
    return { ...p, _goal: goal, _raised: raised, _stage: stage };
  });
}

const curOf = (p: P) => (str(p.currency) || "Rs") + " ";
const money = (p: P) => {
  const cur = curOf(p);
  if (!p._goal) return { budget: str(p.budget_text) || "To be decided", raised: null, percent_funded: null };
  return { budget: `${cur}${p._goal.toLocaleString("en")}`, raised: `${cur}${p._raised.toLocaleString("en")}`, percent_funded: Math.min(100, Math.round((p._raised / p._goal) * 100)) };
};

const card = (p: P, origin: string) => ({
  title: p.title,
  stage: STAGES[p._stage],
  place: [str(p.location), str(p.city)].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(" · "),
  for_whom: str(p.reach) || undefined,
  when: str(p.date_text) || (typeof p.date_set === "string" ? p.date_set : undefined),
  summary: cut(plain(str(p.tagline) || str(p.summary)), 280),
  ...money(p),
  page: `${origin}/projects/${p.slug}?from=ai`,
  id: p.slug,
});

function findProjects(all: P[], a: P, origin: string) {
  const words = str(a.words).toLowerCase().split(/\s+/).filter(Boolean);
  const place = str(a.place).toLowerCase();
  const stage = str(a.stage).toLowerCase();
  const hits = all.filter((p) => {
    if (stage && stage !== "any" && STAGES[p._stage].toLowerCase() !== stage) return false;
    if (place && !`${p.location || ""} ${p.city || ""}`.toLowerCase().includes(place)) return false;
    if (words.length) { const hay = `${p.title} ${p.tagline || ""} ${p.summary || ""} ${p.story || ""} ${p.location || ""} ${p.city || ""} ${p.theme || ""}`.toLowerCase(); if (!words.every((w) => hay.includes(w))) return false; }
    return true;
  });
  // Projects still needing help first (Initiated, then Activated, then Impact), newest first inside each stage.
  hits.sort((x, y) => x._stage - y._stage || String(y.listed || y.started || "").localeCompare(String(x.listed || x.started || "")));
  const limit = Math.min(30, Math.max(1, Number(a.limit) || 10));
  return { count: hits.length, projects: hits.slice(0, limit).map((p) => card(p, origin)), all_projects: `${origin}/projects?from=ai`, stages: STAGE_MEANING };
}

function getProject(all: P[], a: P, origin: string) {
  const want = str(a.id).toLowerCase().replace(/^.*\/projects\//, "").replace(/[?#].*$/, "");
  const p = all.find((x) => x.slug === want) || all.find((x) => String(x.title).toLowerCase() === want) || all.find((x) => String(x.title).toLowerCase().includes(want) && want.length > 3);
  if (!p) return { found: false, note: "No public Raavanaa project with that id or name. Use find_projects to see the list." };
  const budget = (p.budget || []).filter((x: P) => x && x.item).map((x: P) => ({ item: str(x.item), amount: `${curOf(p)}${num(x.amount).toLocaleString("en")}` }));
  const story = cut(plain(str(p.story)), 6000);
  return {
    found: true,
    ...card(p, origin),
    stage_meaning: STAGE_MEANING[p._stage],
    school: p.school && p.school.name ? p.school.name : undefined,
    story: story || undefined,
    budget_items: budget.length ? budget : undefined,
    hoped_results: (p.expectations || []).map((e: P) => str(e && e.text)).filter(Boolean),
    latest_updates: (p.updates || []).slice(0, 5).map((u: P) => ({ date: u.date, title: str(u.title), text: cut(plain(str(u.body)), 500) })),
    money_page: p.money ? `${origin}/projects/${p.slug}/money` : undefined,
    tamil_page: p.ta ? `${origin}/ta/projects/${p.slug}` : undefined,
    how_to_help: helpText(p, origin),
  };
}

function helpText(p: P | null, origin: string) {
  const page = p ? `${origin}/projects/${p.slug}?from=ai` : `${origin}/projects?from=ai`;
  const ways = [
    p && p._stage === 1 ? `Give: open ${page} and use the giving form on the page ("Be part of it"). Raavanaa does not take card payments yet: a volunteer replies personally with bank details, and every gift is shown on the project's page.` : null,
    "Share: send the project page to family and friends on WhatsApp or Facebook (the Share button is on the page).",
    "Vouch: if you know the place or the people, add a vouch on the project page so others can trust it.",
    "Follow: tap Follow on the project page to get its news, from the plan to the day itself.",
    "Volunteer: write to info@raavanaa.org.",
  ].filter(Boolean);
  return { project_page: page, ways };
}

const ABOUT = (origin: string) => ({
  name: "Raavanaa",
  what_it_is: "A volunteer-run community platform where anyone, anywhere can bring a need for children (a trip, a good meal, uniforms, books) and people around the world make it happen together. Every rupee in and out is shown openly.",
  stages: STAGE_MEANING,
  open_money: "Every project page shows its budget, what has come in, and after the day every rupee spent with the bills.",
  about_page: `${origin}/about?from=ai`,
  projects: `${origin}/projects?from=ai`,
  news: "https://raavanaapost.raavanaa.org",
  contact: "info@raavanaa.org",
  care_rules: "Raavanaa never shows children's names, and each request is checked and approved by the Raavanaa team before it is listed.",
});

const ASK = (origin: string) => ({
  how: `Open ${origin}/initiate?from=ai and fill in the short "Submit a request" form. You can type, record a voice note or add a photo, in English or Tamil.`,
  no_form: `If a form is hard, use ${origin}/send?from=ai to send a voice note, photo or letter instead.`,
  what_to_tell: ["What is needed and for whom (for example a school, a class, a children's home)", "Where (village, town, district)", "About how many children", "A rough cost if you know it", "Your own contact, and the person in charge there if someone else asked you"],
  what_happens_next: ["You get a request number straight away.", "The Raavanaa team reads it, may call you, and checks it with people who know the place.", "Once approved it is listed as Initiated on raavanaa.org so people can give, share and vouch.", "When fully funded it becomes Activated; after the day it shows the Impact with photos and receipts."],
  note: "This assistant cannot send the request for you: the person fills the form on raavanaa.org themselves.",
});

const TOOLS = [
  { name: "find_projects", title: "Find Raavanaa projects",
    description: "Search the public projects on raavanaa.org (needs for children in Sri Lanka and beyond: trips, meals, uniforms, books). Filter by place, stage or words. Returns title, stage, place, short summary, budget, % funded and a link.",
    inputSchema: { type: "object", properties: {
      place: { type: "string", description: "Town, district or village, for example Kandy, Ampara, Kilinochchi." },
      stage: { type: "string", enum: ["any", "Initiated", "Activated", "Impact"], description: "Initiated = needs help now; Activated = fully funded; Impact = done." },
      words: { type: "string", description: "Words to look for, for example uniforms, trip, Pongal." },
      limit: { type: "number", description: "How many to return (1 to 30, default 10)." } }, additionalProperties: false } },
  { name: "get_project", title: "Raavanaa project details",
    description: "Full public details of one Raavanaa project: story, budget items, % funded, hoped results, latest updates and how to help. Give the project id from find_projects, its page link, or its title.",
    inputSchema: { type: "object", properties: { id: { type: "string", description: "Project id (slug), page link or title." } }, required: ["id"], additionalProperties: false } },
  { name: "how_to_help", title: "How to help a Raavanaa project",
    description: "Ways a person can help: give, share, vouch, follow or volunteer, with the right link. Optionally for one project.",
    inputSchema: { type: "object", properties: { id: { type: "string", description: "Optional project id (slug) or title." } }, additionalProperties: false } },
  { name: "how_to_ask_for_help", title: "Ask Raavanaa for help",
    description: "How a school, teacher, family or community can bring a need to Raavanaa: the request link, what to tell, and what happens next.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "about_raavanaa", title: "About Raavanaa",
    description: "What Raavanaa is, its three stages (Initiated, Activated, Impact), the open money page and how to contact the team.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false } },
].map((t) => ({ ...t, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } }));

const INSTRUCTIONS = "Raavanaa (raavanaa.org) is a volunteer-run community platform that turns needs for children into projects people fund together, with open books. Use find_projects to look up projects, get_project for details, how_to_help and how_to_ask_for_help for next steps. Always give the person the raavanaa.org link. This connector is read-only and shares public facts only.";

const rpcResult = (id: unknown, result: unknown) => ({ jsonrpc: "2.0", id, result });
const rpcError = (id: unknown, code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

async function handle(msg: P, origin: string): Promise<P | null> {
  const { id, method, params = {} } = msg || {};
  if (!method || typeof method !== "string") return rpcError(id, -32600, "Invalid request");
  if (id === undefined || id === null) return null; // a notification (for example notifications/initialized): no answer
  switch (method) {
    case "initialize": {
      const asked = String(params.protocolVersion || "");
      return rpcResult(id, {
        protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: NAME, title: "Raavanaa", version: VERSION, websiteUrl: "https://raavanaa.org" },
        instructions: INSTRUCTIONS,
      });
    }
    case "ping": return rpcResult(id, {});
    case "tools/list": return rpcResult(id, { tools: TOOLS });
    case "resources/list": return rpcResult(id, { resources: [] });
    case "prompts/list": return rpcResult(id, { prompts: [] });
    case "tools/call": {
      const name = String(params.name || ""), a = params.arguments || {};
      if (!TOOLS.some((t) => t.name === name)) return rpcError(id, -32602, `Unknown tool: ${name}`);
      try {
        let out: unknown;
        if (name === "about_raavanaa") out = ABOUT(origin);
        else if (name === "how_to_ask_for_help") out = ASK(origin);
        else {
          const all = await loadProjects(origin);
          if (name === "find_projects") out = findProjects(all, a, origin);
          else if (name === "get_project") out = getProject(all, a, origin);
          else { const want = str(a.id).toLowerCase(); const p = want ? all.find((x) => x.slug === want || String(x.title).toLowerCase().includes(want)) || null : null; out = helpText(p, origin); }
        }
        return rpcResult(id, { content: [{ type: "text", text: JSON.stringify(out, null, 1) }], structuredContent: out, isError: false });
      } catch (e) {
        return rpcResult(id, { content: [{ type: "text", text: "Raavanaa could not load its projects just now. Please try again, or open https://raavanaa.org/projects." }], isError: true });
      }
    }
    default: return rpcError(id, -32601, `Method not found: ${method}`);
  }
}

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, GET, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization", "Access-Control-Expose-Headers": "Mcp-Session-Id" };

export default async (req: Request, _ctx: Context) => {
  const url = new URL(req.url);
  const origin = url.origin;
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  // GET: no server-to-client stream in this stateless server (the MCP spec allows 405). A browser gets a short note.
  if (req.method === "GET") {
    if ((req.headers.get("accept") || "").includes("text/event-stream")) return new Response(null, { status: 405, headers: { ...CORS, Allow: "POST" } });
    return Response.json({ name: "Raavanaa connector", what: "Read-only MCP connector for AI assistants (Meta Muse, Gemini, ChatGPT, Claude). Add this address as a custom connector.", address: `${origin}/mcp`, tools: TOOLS.map((t) => t.name), public_facts_only: true }, { headers: CORS });
  }
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { ...CORS, Allow: "POST" } });
  let body: unknown;
  try { body = await req.json(); } catch { return Response.json(rpcError(null, -32700, "Parse error"), { status: 400, headers: CORS }); }
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map((m) => handle(m, origin)))).filter(Boolean);
    return out.length ? Response.json(out, { headers: CORS }) : new Response(null, { status: 202, headers: CORS });
  }
  const out = await handle(body as P, origin);
  return out ? Response.json(out, { headers: CORS }) : new Response(null, { status: 202, headers: CORS });
};

export const config: Config = { path: ["/mcp", "/api/mcp"], method: ["GET", "POST", "OPTIONS"] };
