"""Real photos of real places (Wikimedia Commons, free licences only) for trip projects.
SURESH 10 Dec 2026: "for places that kids or anyone goes, get the actual pictures of the place."
Searches Commons, keeps landscape photos with a free licence (CC0, public domain, CC BY, CC BY-SA),
downloads 1600px copies to tools/pictures/place-candidates/<key>/ with credits.json (author, licence, source page).
A person then picks one (no identifiable people, never children) and copies it to img/places/.
Usage: fetch_place_photos.py   (queries from place-run.txt lines: key|search words)"""
import json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "tools", "pictures", "place-candidates")
UA = {"User-Agent": "RaavanaaCharitySite/1.0 (https://raavanaa.org) picture-research"}
FREE = re.compile(r"^(CC0|Public domain|PD|CC BY(-SA)? [0-9.]+)", re.I)


def get(url, tries=4):
    for t in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except Exception as e:
            print("  wait:", e, flush=True); time.sleep(5 * (t + 1))
    return b""


def main():
    lines = [l.strip() for l in open(os.path.join(ROOT, "tools", "pictures", "place-run.txt")) if "|" in l]
    for line in lines:
        key, q = [x.strip() for x in line.split("|", 1)]
        d = os.path.join(OUT, key); os.makedirs(d, exist_ok=True)
        api = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query", "format": "json", "generator": "search", "gsrnamespace": 6, "gsrlimit": 30,
            "gsrsearch": q + " filetype:bitmap", "prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiurlwidth": 1600,
            "iiextmetadatafilter": "LicenseShortName|Artist|ImageDescription"})
        pages = json.loads(get(api) or b"{}").get("query", {}).get("pages", {})
        pages = sorted(pages.values(), key=lambda p: p.get("index", 99))
        credits, n = [], 0
        for p in pages:
            ii = p["imageinfo"][0]; m = ii.get("extmetadata", {})
            lic = m.get("LicenseShortName", {}).get("value", "")
            if not FREE.match(lic) or ii["width"] < 1600 or ii["width"] < ii["height"] * 1.2: continue
            data = get(ii.get("thumburl") or ii["url"])
            if not data: continue
            n += 1
            fn = f"{n:02d}.jpg"; open(os.path.join(d, fn), "wb").write(data)
            credits.append({"file": fn, "title": p["title"], "author": re.sub("<[^>]+>", "", m.get("Artist", {}).get("value", "")).strip(),
                            "licence": lic, "source": ii.get("descriptionurl", ""),
                            "description": re.sub("<[^>]+>", "", m.get("ImageDescription", {}).get("value", "")).strip()[:200]})
            time.sleep(1.5)
            if n >= 8: break
        json.dump(credits, open(os.path.join(d, "credits.json"), "w"), indent=1, ensure_ascii=False)
        print(key, n, "photos", flush=True)


if __name__ == "__main__":
    main()
