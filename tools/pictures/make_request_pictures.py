"""Drawn (illustrated) pictures for a new project request, made with Gemini from a written description
of the school's photos. The real photos never leave Claude's machine; only words go to Gemini.
Faces are kept as soft simple shapes (no portraits), and each picture is checked: no realistic face, no text.
Reads tools/pictures/request-run.json: {"folder": "img/requests/<key>", "pictures": {"name": {"aspect": "4:3", "prompt": "..."}}}
Run by .github/workflows/request-pictures.yml on a push to the request-pictures branch (needs GEMINI_API_KEY)."""
import io, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_moment_pictures as mm

ROOT = mm.ROOT
STYLE = ("A warm, dignified illustration in a soft hand-painted gouache and watercolour style, like a children's picture book, "
         "for a Sri Lankan Tamil charity. Loose brushwork. People are painted simply: faces are soft plain shapes with at most a hint of features, "
         "never a realistic portrait or likeness of a real person. Earthy greens of tea hills, misty grey-blue sky, warm cream highlights. "
         "Absolutely no text, no letters, no numbers, no logos, no watermark, no frame or border.")
CHECK = """Look at this picture and answer only with JSON:
{"realistic_face": true/false, "any_text_or_logo": true/false, "looks_like_photo": true/false, "note": "one short sentence"}
realistic_face is true only if any face is drawn with detailed, photo-like or portrait-like features."""


def make(prompt, aspect, key):
    body = {"contents": [{"role": "user", "parts": [{"text": STYLE + "\n\nThe picture: " + prompt}]}],
            "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": aspect}}}
    for c in mm.call(mm.IMAGE_MODEL, body, key).get("candidates", []):
        for p in c.get("content", {}).get("parts", []):
            d = p.get("inlineData") or p.get("inline_data")
            if d and d.get("data"):
                import base64
                return base64.b64decode(d["data"]), d.get("mimeType") or d.get("mime_type") or "image/png"
    return None, None


def check(img, mime, key):
    import base64
    body = {"contents": [{"role": "user", "parts": [{"inlineData": {"mimeType": mime, "data": base64.b64encode(img).decode()}}, {"text": CHECK}]}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0}}
    try:
        r = json.loads(mm.text_of(mm.call(mm.TEXT_MODEL, body, key)))
    except Exception:
        return False, {"note": "check did not answer"}
    return not (r.get("realistic_face", True) or r.get("any_text_or_logo", True) or r.get("looks_like_photo", True)), r


def main():
    key = os.environ.get("GEMINI_API_KEY", "")
    if not key: sys.exit("GEMINI_API_KEY is not set.")
    from PIL import Image
    run = json.load(open(os.path.join(ROOT, "tools", "pictures", "request-run.json")))
    out = os.path.join(ROOT, run["folder"])
    os.makedirs(out, exist_ok=True)
    mm.pick_models(key)
    log = {}
    for name, p in run["pictures"].items():
        for v in range(1, p.get("versions", 2) + 1):
            print(f"{name} v{v}:", flush=True)
            for attempt in range(1, 4):
                img, mime = make(p["prompt"], p.get("aspect", "4:3"), key)
                if not img:
                    print(f"  try {attempt}: no picture came back", flush=True); continue
                ok, r = check(img, mime, key)
                print(f"  try {attempt}: {'ok' if ok else 'rejected'} ({r.get('note', '')})", flush=True)
                if ok:
                    im = Image.open(io.BytesIO(img)).convert("RGB")
                    if im.width > 1400: im = im.resize((1400, round(im.height * 1400 / im.width)))
                    im.save(os.path.join(out, f"{name}-v{v}.jpg"), "JPEG", quality=85, optimize=True)
                    log[f"{name}-v{v}"] = {"model": mm.IMAGE_MODEL, "tries": attempt, "check": r, "made": time.strftime("%Y-%m-%d")}
                    break
    json.dump(log, open(os.path.join(out, "pictures.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
