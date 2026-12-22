// Raavanaa tools for AI assistants in the browser (WebMCP), SURESH 22 Dec 2026: "Just go ahead and add it".
// When a person's assistant (for example Gemini in Chrome) is on a raavanaa.org page, these tools let it find projects
// and fill in the "Be the smile" form for the person. Nothing is ever sent by the assistant: the person checks the form
// and presses the button themselves. Public facts only, the same as the /mcp connector (netlify/functions/mcp.mts).
// Loaded by site.js and org-site.html only when the browser has WebMCP (document.modelContext / navigator.modelContext).
// Chrome needs the WebMCP origin trial token for raavanaa.org (ORIGIN_TRIAL below), or chrome://flags/#enable-webmcp-testing.
(function () {
  "use strict";
  const mc = document.modelContext || navigator.modelContext;
  if (!mc || typeof mc.registerTool !== "function" || window.__raavAgentTools) return;
  window.__raavAgentTools = true;

  const FILL_KEY = "raav-agent-fill";
  const str = (v, n) => String(v == null ? "" : v).trim().slice(0, n || 200);
  const slugOf = (v) => str(v).toLowerCase().replace(/^.*\/projects\//, "").replace(/[?#].*$/, "").replace(/\/+$/, "");

  // Ask the site's own MCP connector, so the assistant gets exactly what the connector gives (one set of rules).
  async function ask(name, args, signal) {
    const r = await fetch("/mcp", {
      method: "POST", signal,
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args || {} } }),
    });
    const d = await r.json();
    if (d.error) throw new Error(d.error.message || "Raavanaa could not answer");
    return d.result && (d.result.structuredContent || d.result);
  }

  // Put what the assistant gave into the Be the smile form on this project page. Never presses the button.
  function fillForm(x) {
    const f = document.querySelector(`.pledge-form[data-slug="${CSS.escape(x.slug)}"]`) || document.querySelector(".pledge-form");
    if (!f) { const open = document.querySelector("[data-donate]"); if (open && !x._opened) { x._opened = true; open.click(); } return false; }
    const set = (sel, v) => {
      const el = f.querySelector(sel);
      if (!el || v === "" || v == null) return;
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    };
    const cur = str(x.currency, 3).toUpperCase();
    if (cur) { const c = f.querySelector('select[name="cur"]'); if (c && [...c.options].some((o) => o.value === cur)) set('select[name="cur"]', cur); }
    if (x.amount > 0) set('[name="own"]', Math.round(x.amount * 100) / 100);
    set('[name="name"]', x.name);
    set('[name="contact"]', x.contact);
    if (x.in_name_of) {
      const d = f.querySelector(".pl-tribute"); if (d) d.open = true;
      set('[name="tribute_name"]', x.in_name_of);
    }
    f.scrollIntoView({ behavior: "smooth", block: "start" });
    const b = f.querySelector('button[type="submit"]');
    if (b) setTimeout(() => b.focus({ preventScroll: true }), 600);
    f.classList.add("agent-filled");
    return true;
  }

  // The form opens when its "Be the smile" button is pressed, so wait a moment for it to draw.
  async function fillSoon(x) {
    for (let i = 0; i < 16; i++) { if (fillForm(x)) return true; await new Promise((r) => setTimeout(r, 250)); }
    return false;
  }

  // After the assistant opened a project page, finish the filling once the page has drawn its form.
  try {
    const saved = JSON.parse(sessionStorage.getItem(FILL_KEY) || "null");
    if (saved && location.pathname.replace(/\/+$/, "") === "/projects/" + saved.slug) {
      sessionStorage.removeItem(FILL_KEY);
      const go = () => fillForm(saved) || setTimeout(() => { if (!fillForm(saved)) fillSoon(saved); }, 250);
      let tries = 0;
      const t = setInterval(() => { if (document.querySelector(".pledge-form, [data-donate]") || ++tries > 40) { clearInterval(t); go(); } }, 250);
    }
  } catch (e) {}

  const tools = [
    {
      name: "find_projects",
      description: "Find Raavanaa projects: community needs for children in Sri Lanka and beyond (school trips, meals, uniforms, books, festivals), funded by people together with open books. Returns each project's id, title, stage, place, short summary, budget, % funded and link. Projects in the Initiated stage need help now.",
      inputSchema: { type: "object", properties: {
        words: { type: "string", description: "One or two words to look for, for example trip, uniforms, Pongal, pre-school." },
        place: { type: "string", description: "Town, district or village, for example Kandy, Mullaitivu, Ampara." },
        stage: { type: "string", enum: ["any", "Initiated", "Activated", "Impact"], description: "Initiated = needs help now; Activated = fully funded; Impact = done." },
        limit: { type: "number", description: "How many to return, 1 to 30 (default 10)." },
      } },
      annotations: { readOnlyHint: true },
      execute: async (a, o) => JSON.stringify(await ask("find_projects", {
        words: str(a && a.words, 80) || undefined, place: str(a && a.place, 80) || undefined,
        stage: str(a && a.stage, 12) || undefined, limit: a && a.limit,
      }, o && o.signal)),
    },
    {
      name: "get_project",
      description: "Full public details of one Raavanaa project: story, budget items, % funded, hoped results and latest updates. Give the id from find_projects, the page link or the title.",
      inputSchema: { type: "object", properties: { id: { type: "string", description: "Project id, page link or title." } }, required: ["id"] },
      annotations: { readOnlyHint: true },
      execute: async (a, o) => JSON.stringify(await ask("get_project", { id: str(a && a.id) }, o && o.signal)),
    },
    {
      name: "offer_help",
      description: "Open a Raavanaa project's 'Be the smile' form and fill it in for the person: amount, their name, their email or WhatsApp, and optionally a loved one's name the gift is given in. It does NOT send anything: the person checks the form and presses the button themselves. Only use details the person gave you.",
      inputSchema: { type: "object", properties: {
        project: { type: "string", description: "Project id from find_projects, or its page link." },
        amount: { type: "number", description: "How much the person would like to give." },
        currency: { type: "string", description: "Currency code of the amount, for example LKR, CAD, GBP, USD, EUR, AUD." },
        name: { type: "string", description: "The person's name." },
        contact: { type: "string", description: "The person's email or WhatsApp number, so a volunteer can reply." },
        in_name_of: { type: "string", description: "Optional: the name of someone the gift is given in (for example in loving memory)." },
      }, required: ["project"] },
      annotations: { readOnlyHint: false, consequentialHint: false },
      execute: async (a) => {
        const x = {
          slug: slugOf(a && a.project), amount: Number(a && a.amount) || 0, currency: str(a && a.currency, 3),
          name: str(a && a.name, 80), contact: str(a && a.contact, 120), in_name_of: str(a && a.in_name_of, 60),
        };
        if (!/^[a-z0-9-]{2,120}$/.test(x.slug)) return "Please give the project id from find_projects.";
        const here = location.pathname.replace(/\/+$/, "") === "/projects/" + x.slug;
        if (here) return (await fillSoon(x))
          ? "The form on this page is filled in. Ask the person to check it and press 'Create the moment' themselves. Nothing has been sent."
          : "This project is not taking gifts on its page right now (it may be fully funded or done). The person can follow or share it, or write to info@raavanaa.org.";
        try { sessionStorage.setItem(FILL_KEY, JSON.stringify(x)); } catch (e) {}
        setTimeout(() => { location.href = "/projects/" + x.slug + "?from=ai"; }, 50);
        return "Opening the project page; its form will be filled in there. Ask the person to check it and press 'Create the moment' themselves. Nothing is sent until they do.";
      },
    },
  ];

  const reg = Promise.allSettled(tools.map((t) => mc.registerTool(t)));
  if (typeof mc.waitForToolsUntil === "function") { try { mc.waitForToolsUntil(reg); } catch (e) {} }
})();
