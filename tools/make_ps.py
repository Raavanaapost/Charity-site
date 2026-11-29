#!/usr/bin/env python3
"""Builds the PractySync face of the app from the Gurushishya files.

Run from the project folder after changing styles.css, index.html or the manifest:
    python3 tools/make_ps.py
It writes styles-ps.css, index-ps.html and manifest-ps.webmanifest. Do not edit those by hand.

styles-ps.css is styles.css with every warm colour (maroon, gold, cream, brown) moved to the
PractySync logo's navy, teal and cool whites, followed by a few PractySync-only rules.
"""
import colorsys, json, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent


def shift(r, g, b):
    """One Gurushishya colour in, the matching PractySync colour out (0-255 each)."""
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    hue = h * 360
    if s < 0.12 or l > 0.985 or l < 0.02:          # greys, white, black
        return r, g, b
    if 80 <= hue <= 175:                           # greens (WhatsApp, "done") stay
        return r, g, b
    warm = 18 <= hue <= 70
    red = hue < 18 or hue > 335
    if warm:
        if l >= 0.86:                              # cream tints -> cool, near-white blue
            h2, l2, s2 = 212, l, min(s, 0.9) * 0.55
        elif l >= 0.62:                            # pale gold (borders, soft fills) -> pale teal-blue
            h2, l2, s2 = 200, l, s * 0.6
        elif l >= 0.40:                            # gold accent -> teal
            h2, l2, s2 = 187, l * 0.80, min(1.0, s * 1.25)
        else:                                      # brown text -> deep teal-navy
            h2, l2, s2 = 205, l * 0.95, min(1.0, s * 0.95)
    elif red:
        if l <= 0.31:                              # maroon -> navy
            h2, l2, s2 = 216, l * 0.78, min(1.0, s * 1.2)
        else:                                      # warning reds and their soft backgrounds stay
            return r, g, b
    else:
        return r, g, b
    r2, g2, b2 = colorsys.hls_to_rgb(h2 / 360, max(0, min(1, l2)), max(0, min(1, s2)))
    return round(r2 * 255), round(g2 * 255), round(b2 * 255)


def hex_sub(m):
    h = m.group(1)
    if len(h) not in (3, 6):
        return m.group(0)
    full = "".join(c * 2 for c in h) if len(h) == 3 else h
    r, g, b = (int(full[i:i + 2], 16) for i in (0, 2, 4))
    return "#%02x%02x%02x" % shift(r, g, b)


def rgb_sub(m):
    parts = [p.strip() for p in m.group(2).split(",")]
    try:
        r, g, b = (int(float(p)) for p in parts[:3])
    except ValueError:
        return m.group(0)
    r, g, b = shift(r, g, b)
    return "%s(%s)" % (m.group(1), ",".join([str(r), str(g), str(b)] + parts[3:]))


EXTRA = """
/* ---------- PractySync only (added by tools/make_ps.py) ---------- */
:root{
  --bg:#F7FAFD; --card:#FFFFFF; --ink:#0B1F44; --muted:#4B5A75; --line:#DEE6F0; --line-2:#C3CEDD;
  --maroon:#012658; --maroon-d:#001A40; --gold:#00889A; --gold-d:#006878; --gold-l:#7FD3DB;
  --accent:#00889A; --accent-soft:#E1F3F5; --teal:#00889A; --done:#006878; --done-soft:#DDF3F4;
  --display:"Nunito", system-ui, -apple-system, sans-serif;
  --body:"Nunito", system-ui, -apple-system, sans-serif;
  --amber:#FEB814; --sweep:linear-gradient(90deg,#02B2BC,#0284BF 30%,#7A4DE8 55%,#D431EA 72%,#FE8A1E 88%,#FEB814);
}
.b-gs{display:none!important}
body{background:var(--bg) radial-gradient(60vw 40vh at 0% 0%,rgba(2,178,188,.09),transparent 70%),radial-gradient(60vw 40vh at 100% 100%,rgba(212,49,234,.06),transparent 70%);background-attachment:fixed}
body::before{display:none!important}
h1,h2,h3{font-weight:800;letter-spacing:-.01em}
.top{position:relative}
.top::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:4px;background:var(--sweep)}
/* header: logo mark and name, lined up with the page content on wide screens */
.top{padding-left:max(16px,env(safe-area-inset-left,0px),calc((100% - 960px)/2 + 16px));padding-right:max(16px,env(safe-area-inset-right,0px),calc((100% - 960px)/2 + 16px))}
.brand{gap:10px}
.brand .brand-mark{height:46px}
.brand .brand-word{height:34px}
#topnav{align-items:center}
@media (min-width:700px){#topnav{flex-wrap:nowrap}}
@media (max-width:520px){.brand .brand-mark{display:none}.brand .brand-word{height:30px}}
.foot-brand img{height:26px}
.btn:not(.ghost):not(.wa):not(.small){background-image:linear-gradient(100deg,#012658 0%,#02629B 60%,#008598 100%);color:#fff}
.hint{color:var(--muted)}
body.home .top{display:none}
.ps-mark{width:84px!important;height:auto}
.reg-mark.ps-mark{width:76px!important}
@media (max-width:520px){.ps-mark{width:62px!important}}

/* front page: logo, one line, two buttons */
.ps-home{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;min-height:calc(100vh - 200px);min-height:calc(100dvh - 200px);padding:24px 0 32px}
.ps-logo{margin:0}
.ps-logo img{display:block;width:min(86vw,380px);height:auto}
.ps-lead{margin:0;font-size:1.2rem;font-weight:700;color:#2A3B5C;max-width:340px}
.ps-ctas{display:flex;flex-direction:column;gap:12px;width:100%;max-width:420px;margin-top:8px}
.ps-btn{display:flex;align-items:center;justify-content:center;gap:10px;min-height:58px;padding:0 22px;border-radius:16px;font-weight:800;font-size:1.15rem;text-decoration:none;transition:transform .12s ease,box-shadow .2s ease}
.ps-btn:active{transform:scale(.98)}
.ps-btn.primary{color:#fff;background:linear-gradient(100deg,#012658 0%,#02629B 60%,#008598 100%);box-shadow:0 10px 24px rgba(1,38,88,.28)}
.ps-btn.primary::after{content:"";width:22px;height:22px;flex:none;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23FEB814' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 19 19 5M9 5h10v10'/%3E%3C/svg%3E") center/contain no-repeat}
.ps-btn.plain{color:var(--ink);background:#fff;border:1.5px solid var(--line-2)}
.ps-btn:focus-visible{outline:3px solid var(--amber);outline-offset:2px}
.ps-hint{max-width:340px;color:var(--muted)!important}
body.home .foot{display:none}

/* sign in: titles in the logo's upright rounded style, no slanted serif */
.si-card .si-t,.si-card.teacher .si-t,.si-card.student .si-t,.setup-h{font-family:var(--display)!important;font-style:normal!important;font-weight:800!important;text-shadow:none!important}
.si-card.teacher .si-t{color:#012658}
.si-card.student .si-t{color:#006878}
.si-card.student{--si:#00889A;--si-ink:#fff}
.si-card::before{content:"";display:block;height:5px;margin:-1px -1px 6px;background:var(--sweep);border-radius:6px}
"""


def build_css():
    css = (ROOT / "styles.css").read_text()
    css = re.sub(r"#([0-9a-fA-F]{3,8})\b", hex_sub, css)
    css = re.sub(r"\b(rgba?)\(([^)]*)\)", rgb_sub, css)
    # one typeface family everywhere, like the logo's rounded lettering
    for serif in ('"Playfair Display",Georgia,serif', '"Playfair Display", Georgia, serif',
                  '"Cormorant Garamond",Georgia,serif', '"Cormorant Garamond", Georgia, serif',
                  '"Lora", Georgia, serif', '"Lora",Georgia,serif'):
        css = css.replace(serif, '"Nunito",system-ui,sans-serif')
    css = re.sub(r'font-family:[^;}]*(?:Lora|Playfair Display|Cormorant Garamond)[^;}]*', 'font-family:"Nunito",system-ui,sans-serif', css)
    css = re.sub(r'font:([^;}]*?)(?:"Lora"|"Playfair Display"|"Cormorant Garamond")[^;}]*', r'font:\1"Nunito",system-ui,sans-serif', css)
    css = css.replace(".b-ps{display:none!important}", "")
    head = "/* PractySync styles. Made by tools/make_ps.py from styles.css. Do not edit by hand. */\n"
    (ROOT / "styles-ps.css").write_text(head + css + EXTRA)


def build_index():
    s = (ROOT / "index.html").read_text()
    swaps = {
        "<title>Gurushishya</title>": "<title>PractySync</title>",
        '<meta name="description" content="Gurushishya: a simple way to learn, practise and improve. One platform for teachers and students.">':
            '<meta name="description" content="PractySync: practice makes perfect. Teachers set the practice, students tap Start.">',
        '<meta name="theme-color" content="#fffaf2">': '<meta name="theme-color" content="#F7FAFD">',
        '<link rel="manifest" href="/manifest.webmanifest">': '<link rel="manifest" href="/manifest-ps.webmanifest">',
        'href="/icon-32.png"': 'href="/assets/ps/icon-32.png"',
        'href="/icon-48.png"': 'href="/assets/ps/icon-48.png"',
        'href="/icon-180.png"': 'href="/assets/ps/icon-180.png"',
        '<meta property="og:title" content="Gurushishya">': '<meta property="og:title" content="PractySync">',
        '<meta property="og:description" content="A simple way to learn, practise and improve.">':
            '<meta property="og:description" content="Practice makes perfect. Teachers set the practice, students tap Start.">',
        '<meta property="og:image" content="/assets/og-image.jpg">': '<meta property="og:image" content="https://practysync.raavanaa.org/assets/ps/og.jpg">',
        '<script src="/brand.js"></script>': '<script>window.BRAND = { id: "ps", name: "PractySync" };</script>\n<script src="/brand.js"></script>',
        '<noscript><link rel="stylesheet" href="/styles.css"></noscript>': '<noscript><link rel="stylesheet" href="/styles-ps.css"></noscript>',
    }
    for a, b in swaps.items():
        assert s.count(a) == 1, a
        s = s.replace(a, b)
    (ROOT / "index-ps.html").write_text(s)


def build_manifest():
    m = json.loads((ROOT / "manifest.webmanifest").read_text())
    m.update(name="PractySync", short_name="PractySync", description="Practice makes perfect.",
             background_color="#F7FAFD", theme_color="#012658",
             icons=[{"src": "/assets/ps/icon-192.png", "sizes": "192x192", "type": "image/png"},
                    {"src": "/assets/ps/icon-512.png", "sizes": "512x512", "type": "image/png"},
                    {"src": "/assets/ps/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}])
    (ROOT / "manifest-ps.webmanifest").write_text(json.dumps(m, separators=(",", ":")))


if __name__ == "__main__":
    build_css(); build_index(); build_manifest()
    print("made styles-ps.css, index-ps.html, manifest-ps.webmanifest")
