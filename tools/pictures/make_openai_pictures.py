"""ChatGPT (OpenAI GPT Image) versions of the project cover pictures, to compare with Gemini's.
SURESH asked on 10 Dec 2026. Same prompts as make_project_pictures.py. Each picture is checked by Gemini (no faces, no people, no text).
Writes img/project-ai/openai/<slug>.jpg. Needs OPENAI_API_KEY (and GEMINI_API_KEY for the check).
Run by .github/workflows/openai-pictures.yml. Usage: make_openai_pictures.py [slug ...]"""
import base64, io, json, os, re, sys, time, urllib.error, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_moment_pictures as mm
import make_project_pictures as pp

OUT = os.path.join(mm.ROOT, "img", "project-ai", "openai")
MODEL = os.environ.get("OPENAI_IMAGE_MODEL", "")


def api(path, key, body=None):
    req = urllib.request.Request("https://api.openai.com/v1/" + path, data=json.dumps(body).encode() if body else None,
                                 headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    for t in range(5):
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            msg = e.read().decode()[:600]
            if e.code in (429, 500, 503) and "insufficient_quota" not in msg and t < 4:
                print(f"  (OpenAI busy {e.code}; waiting)", flush=True); time.sleep(15 * 2 ** t); continue
            sys.exit(f"OpenAI said {e.code}: {msg}")


def pick_model(key):
    global MODEL
    if MODEL: return
    names = [m["id"] for m in api("models", key).get("data", []) if m["id"].startswith("gpt-image")]
    def ver(n):
        m = re.search(r"gpt-image-(\d+(?:\.\d+)?)", n); return float(m.group(1)) if m else 0.0
    plain = [n for n in names if not re.search(r"\d{4}-\d{2}-\d{2}|mini", n)] or names
    MODEL = sorted(plain, key=ver)[-1] if plain else "gpt-image-1"
    print("OpenAI image models:", ", ".join(sorted(names)), "-> using", MODEL, flush=True)


def main():
    key = os.environ.get("OPENAI_API_KEY", "")
    if not key: sys.exit("OPENAI_API_KEY is not set.")
    gkey = os.environ.get("GEMINI_API_KEY", "")
    from PIL import Image
    pick_model(key)
    if gkey: mm.pick_models(gkey)
    os.makedirs(OUT, exist_ok=True)
    log_path = os.path.join(OUT, "pictures.json")
    log = json.load(open(log_path)) if os.path.exists(log_path) else {}
    for k in sys.argv[1:] or list(pp.PICTURES):
        print(f"{k}:", flush=True)
        for attempt in range(1, 4):
            d = api("images/generations", key, {"model": MODEL, "prompt": pp.STYLE + "\n\nThe picture: " + pp.PICTURES[k], "size": "1536x1024", "n": 1})
            b64 = (d.get("data") or [{}])[0].get("b64_json")
            if not b64:
                url = (d.get("data") or [{}])[0].get("url")
                if not url: print(f"  try {attempt}: no picture came back", flush=True); continue
                b64 = base64.b64encode(urllib.request.urlopen(url, timeout=120).read()).decode()
            img = base64.b64decode(b64)
            ok, r = mm.check(img, "image/png", gkey) if gkey else (True, {"note": "not checked"})
            print(f"  try {attempt}: {'ok' if ok else 'rejected'} ({r.get('note', '')})", flush=True)
            if ok:
                im = Image.open(io.BytesIO(img)).convert("RGB")
                im.save(os.path.join(OUT, k + ".jpg"), "JPEG", quality=84, optimize=True)
                log[k] = {"model": MODEL, "tries": attempt, "check": r, "made": time.strftime("%Y-%m-%d")}
                break
    json.dump(log, open(log_path, "w"), indent=1)


if __name__ == "__main__":
    main()
