"""Gemini pictures for project pages (cover pictures), wide 16:9.
SURESH asked on 10 Dec 2026 for beautiful themed pictures for Seenui's festival/trip projects and Pradeep's Thunukkai project.
Each picture is made with Gemini's image model, then checked by Gemini: no faces, no people, no text. Up to 4 tries.
Writes img/project-ai/<slug>-<n>.jpg (two choices each; the chosen one is renamed to <slug>.jpg by hand) and pictures.json.
Run by .github/workflows/project-pictures.yml (needs GEMINI_API_KEY). Usage: make_project_pictures.py [slug ...]"""
import io, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_moment_pictures as mm

ROOT = mm.ROOT
OUT = os.path.join(ROOT, "img", "project-ai")
STYLE = ("A beautiful, warm, dignified painting in a rich hand-painted gouache and watercolour style, for a Sri Lankan Tamil children's charity. "
         "A wide landscape scene full of light and hope, golden-hour colours: marigold orange, gold, deep leaf green, warm cream, soft sky blue. "
         "Absolutely no people, no faces, no human figures, no silhouettes, no hands, no text, no letters, no numbers, no logos, no watermark, no frame or border. "
         "Wide 16:9 landscape format.")
PICTURES = {
    "alaiyadivembu-thai-pongal": "Thai Pongal morning in a Tamil village in eastern Sri Lanka: a decorated clay Pongal pot boiling over with white milk rice on a small wood fire between three stones, "
        "turmeric plants tied around its neck, tall sugarcane stalks standing on either side, a large colourful rice-flour kolam drawn on the swept sandy ground in front, "
        "bananas and coconuts on a banana leaf, mango-leaf thoranam hanging over a palm-thatched house, paddy fields and a big golden sun rising behind.",
    "kannaki-christmas-new-year-pongal": "Christmas and New Year night in a small Tamil village in eastern Sri Lanka: a simple whitewashed village church with a palm-thatched hall beside it, "
        "a large glowing paper Christmas star lantern hanging from a coconut palm, strings of warm fairy lights between the palms, a small decorated Christmas tree, wrapped gifts and a table with treats under the lights, "
        "and bright New Year fireworks bursting in gold, red and green over the paddy fields under a deep blue starry sky.",
    "kannaki-sigiriya-polonnaruwa-trip": "The great Sigiriya rock fortress in Sri Lanka rising from green jungle at sunrise, seen across the ancient water gardens with their still pools, stone steps and flowering frangipani trees, "
        "the giant lion paws at the foot of the rock, an ancient white stupa and Polonnaruwa stone ruins softly in the far distance, "
        "white egrets flying across a glowing golden sky, a sense of wonder and adventure. No vehicles.",
    "thunukkai-learning-help": "A quiet study corner in a simple village house in northern Sri Lanka at dusk: a small wooden table by an open window, neat stacks of school exercise books and textbooks, "
        "an open notebook with a pen, a glowing kerosene study lamp, a school bag hanging on a chair, a small potted plant, "
        "and through the window palmyra palm trees and a bright evening star over the fields, a feeling of hope and ambition.",
}


def main():
    key = os.environ.get("GEMINI_API_KEY", "")
    if not key: sys.exit("GEMINI_API_KEY is not set.")
    from PIL import Image
    mm.pick_models(key)
    os.makedirs(OUT, exist_ok=True)
    want = sys.argv[1:] or list(PICTURES)
    log_path = os.path.join(OUT, "pictures.json")
    log = json.load(open(log_path)) if os.path.exists(log_path) else {}
    for k in want:
        print(f"{k}:", flush=True)
        made = 0
        for attempt in range(1, 6):
            if made >= 2: break
            body = {"contents": [{"role": "user", "parts": [{"text": STYLE + "\n\nThe picture: " + PICTURES[k]}]}],
                    "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": "16:9"}}}
            img = mime = None
            for c in mm.call(mm.IMAGE_MODEL, body, key).get("candidates", []):
                for p in c.get("content", {}).get("parts", []):
                    d = p.get("inlineData") or p.get("inline_data")
                    if d and d.get("data"):
                        import base64
                        img, mime = base64.b64decode(d["data"]), d.get("mimeType") or d.get("mime_type") or "image/png"
            if not img:
                print(f"  try {attempt}: no picture came back", flush=True); continue
            ok, r = mm.check(img, mime, key)
            print(f"  try {attempt}: {'ok' if ok else 'rejected'} ({r.get('note', '')})", flush=True)
            if ok:
                made += 1
                im = Image.open(io.BytesIO(img)).convert("RGB")
                if im.width > 1600: im = im.resize((1600, round(im.height * 1600 / im.width)))
                im.save(os.path.join(OUT, f"{k}-{made}.jpg"), "JPEG", quality=84, optimize=True)
                log[f"{k}-{made}"] = {"prompt": PICTURES[k], "model": mm.IMAGE_MODEL, "tries": attempt, "check": r, "made": time.strftime("%Y-%m-%d")}
        if not made: print(f"  {k}: no picture passed the check", flush=True)
    json.dump(log, open(log_path, "w"), indent=1)


if __name__ == "__main__":
    main()
