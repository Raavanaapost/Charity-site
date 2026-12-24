"""Draw a project's picture in a chosen art style ("draw <slug> in coloured pencil").
SURESH 15 Dec 2026: the Maha Arivagam pre-school trip should get a coloured-pencil drawing made with ChatGPT.
Any project can get one: edit tools/pictures/drawing-run.json and push the project-drawings branch.

Engine: "openai" (ChatGPT's image model, needs the OPENAI_API_KEY repository secret),
        "gemini" (needs GEMINI_API_KEY), or "auto" = OpenAI when its key is there, else Gemini.
Only words go to the image model, never real photos. Faces stay simple (no likeness of a real child),
and every picture is checked by a vision model: no realistic face, no text, not photo-like. Up to 3 tries each.

drawing-run.json: {"slug": "...", "style": "coloured-pencil", "engine": "auto", "versions": 2,
                   "aspect": "landscape" | "portrait" | "square" | "wide" (thin banner, Gemini 21:9), "prompt": "what to draw (optional)"}
Without a prompt, the scene is written from the project's title, tagline and place in projects.json.
Writes img/projects/<slug>/drawing-<style>-v<N>.jpg and drawing-log.json. Pictures are not put on any page here:
Claude (or a person) picks one and sets it as "cover" in projects.json on the draft."""
import base64, io, json, os, sys, time, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

STYLES = {
    "coloured-pencil": ("A hand-drawn coloured-pencil drawing on warm cream textured drawing paper, like a page from a children's picture book. "
                        "Visible soft pencil strokes and cross-hatching, gentle layered colour, slightly loose outlines, paper grain showing through. "
                        "Warm, joyful and bright: sunny yellows, leaf greens, sky blues, marigold orange, soft reds."),
    "watercolour": "A soft hand-painted watercolour and gouache illustration, like a children's picture book, loose brushwork.",
    "crayon": "A cheerful wax-crayon drawing on cream paper, bold waxy strokes and bright colours, like a lovely children's book.",
}
RULES = ("People are drawn simply, as in a picture book: faces are soft simple shapes with at most dots for eyes and a small smile, "
         "never a realistic portrait or the likeness of any real person. Children are seen in groups, from the side or the back, or small in the scene. "
         "Absolutely no text, no letters, no numbers, no logos, no signature, no watermark, no frame or border.")
CHECK = ('Look at this picture and answer only with JSON: {"realistic_face": true/false, "any_text_or_logo": true/false, '
         '"looks_like_photo": true/false, "note": "one short sentence"}. realistic_face is true only if any face has detailed, '
         'photo-like or portrait-like features.')
SIZES = {"landscape": ("1536x1024", "4:3"), "portrait": ("1024x1536", "3:4"), "square": ("1024x1024", "1:1"), "wide": ("1536x1024", "21:9"),
         "poster": ("1024x1536", "4:5")}


def http(url, body=None, headers=None, tries=5):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json", **(headers or {})})
    for t in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            msg = e.read().decode()[:600]
            if e.code in (429, 500, 502, 503) and "insufficient_quota" not in msg and t < tries - 1:
                print(f"  (busy {e.code}, waiting)", flush=True); time.sleep(min(10 * 2 ** t, 120)); continue
            sys.exit(f"{url.split('/')[2]} said {e.code}: {msg}")
        except (urllib.error.URLError, TimeoutError, OSError):
            if t < tries - 1: time.sleep(min(10 * 2 ** t, 120)); continue
            raise


# ---------- OpenAI (ChatGPT's image model) ----------
def openai_models(key):
    ids = [m["id"] for m in http("https://api.openai.com/v1/models", headers={"Authorization": "Bearer " + key}).get("data", [])]
    img = os.environ.get("OPENAI_IMAGE_MODEL") or next((m for m in sorted([i for i in ids if i.startswith("gpt-image") and "mini" not in i], reverse=True)), "gpt-image-1")
    vis = os.environ.get("OPENAI_CHECK_MODEL") or ("gpt-4o-mini" if "gpt-4o-mini" in ids else "gpt-4o")
    return img, vis


def openai_draw(key, model, prompt, aspect):
    body = {"model": model, "prompt": prompt, "size": SIZES[aspect][0], "n": 1, "quality": "high"}
    d = http("https://api.openai.com/v1/images/generations", body, {"Authorization": "Bearer " + key})
    b = (d.get("data") or [{}])[0].get("b64_json")
    return (base64.b64decode(b), "image/png") if b else (None, None)


def openai_check(key, model, img, mime):
    body = {"model": model, "response_format": {"type": "json_object"}, "temperature": 0, "messages": [{"role": "user", "content": [
        {"type": "text", "text": CHECK},
        {"type": "image_url", "image_url": {"url": f"data:{mime};base64," + base64.b64encode(img).decode()}}]}]}
    d = http("https://api.openai.com/v1/chat/completions", body, {"Authorization": "Bearer " + key})
    return json.loads(d["choices"][0]["message"]["content"])


# ---------- Gemini ----------
def gemini_models(key):
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import make_moment_pictures as mm
    mm.pick_models(key)
    return mm


def gemini_draw(mm, key, prompt, aspect):
    body = {"contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": SIZES[aspect][1]}}}
    for c in mm.call(mm.IMAGE_MODEL, body, key).get("candidates", []):
        for p in c.get("content", {}).get("parts", []):
            d = p.get("inlineData") or p.get("inline_data")
            if d and d.get("data"):
                return base64.b64decode(d["data"]), d.get("mimeType") or d.get("mime_type") or "image/png"
    return None, None


def gemini_check(mm, key, img, mime):
    body = {"contents": [{"role": "user", "parts": [{"inlineData": {"mimeType": mime, "data": base64.b64encode(img).decode()}}, {"text": CHECK}]}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0}}
    return json.loads(mm.text_of(mm.call(mm.TEXT_MODEL, body, key)))


def scene_from_project(slug):
    projects = json.load(open(os.path.join(ROOT, "projects.json")))
    projects = projects if isinstance(projects, list) else projects.get("projects", [])
    p = next((x for x in projects if x.get("slug") == slug), None)
    if not p: sys.exit(f"No project with slug {slug} in projects.json")
    return (f"A happy scene for a community project in Sri Lanka called \"{p.get('title', '')}\". {p.get('tagline', '')} "
            f"Place: {p.get('location', '')}, Sri Lanka. Tamil people, local landscape and everyday life of that place.")


def main():
    cfg = json.load(open(os.path.join(ROOT, "tools", "pictures", "drawing-run.json")))
    # Several projects in one push (17 Dec 2026): {"defaults": {...}, "runs": [{slug, folder, name, prompt}, ...]}
    if "runs" in cfg:
        for r in cfg["runs"]:
            draw_one({**cfg.get("defaults", {}), **r})
    else:
        draw_one(cfg)


def draw_one(run):
    slug, style = run["slug"], run.get("style", "coloured-pencil")
    aspect = run.get("aspect", "landscape")
    prompt = STYLES.get(style, style) + "\n\n" + RULES + "\n\nThe picture: " + (run.get("prompt") or scene_from_project(slug))
    # A poster WITH words (SURESH 24 Dec 2026: "make the same 100% card with Gemini, let's see"): the run's own prompt,
    # the simple-faces rule kept, and the no-text check skipped because the words are the point.
    poster = bool(run.get("poster"))
    if poster:
        prompt = RULES.split("Absolutely no text")[0] + "\n\n" + run["prompt"]
    okey, gkey = os.environ.get("OPENAI_API_KEY", ""), os.environ.get("GEMINI_API_KEY", "")
    engine = run.get("engine", "auto")
    if engine == "auto": engine = "openai" if okey else "gemini"
    if engine == "openai" and not okey: sys.exit("engine is openai but the OPENAI_API_KEY secret is not set.")
    if engine == "gemini" and not gkey: sys.exit("engine is gemini but the GEMINI_API_KEY secret is not set.")
    if engine == "openai":
        img_model, chk_model = openai_models(okey)
        draw = lambda: openai_draw(okey, img_model, prompt, aspect)
        check = lambda i, m: openai_check(okey, chk_model, i, m)
    else:
        mm = gemini_models(gkey); img_model = mm.IMAGE_MODEL
        draw = lambda: gemini_draw(mm, gkey, prompt, aspect)
        check = lambda i, m: gemini_check(mm, gkey, i, m)
    print(f"Drawing {slug} in {style} with {engine} ({img_model})", flush=True)
    from PIL import Image
    out = os.path.join(ROOT, "img", "projects", run.get("folder") or slug)
    os.makedirs(out, exist_ok=True)
    logf = os.path.join(out, "drawing-log.json")
    log = json.load(open(logf)) if os.path.exists(logf) else {}
    for v in range(1, run.get("versions", 2) + 1):
        for attempt in range(1, 4):
            img, mime = draw()
            if not img:
                print(f"v{v} try {attempt}: no picture came back", flush=True); continue
            try:
                r = check(img, mime)
            except Exception as e:
                r = {"note": f"check failed: {e}", "realistic_face": True}
            ok = not (r.get("realistic_face", True) or (not poster and r.get("any_text_or_logo", True)) or r.get("looks_like_photo", True))
            print(f"v{v} try {attempt}: {'ok' if ok else 'rejected'} ({r.get('note', '')})", flush=True)
            if ok:
                im = Image.open(io.BytesIO(img)).convert("RGB")
                if im.width > 1600: im = im.resize((1600, round(im.height * 1600 / im.width)))
                name = (f"{run['name']}-v{v}.jpg" if run.get("name") else f"drawing-{style}-{engine}-v{v}.jpg")
                im.save(os.path.join(out, name), "JPEG", quality=86, optimize=True)
                log[name] = {"engine": engine, "model": img_model, "style": style, "tries": attempt, "check": r,
                             "made": time.strftime("%Y-%m-%d %H:%M"), "scene": run.get("prompt") or "from projects.json"}
                break
    json.dump(log, open(logf, "w"), indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main()
