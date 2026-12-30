"""Generate the public German product overview from the About dialog content."""
from pathlib import Path
import argparse
import html
import json
import re
import unicodedata
import fitz

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("--preview-directory", type=Path)
args = parser.parse_args()
catalog = (root / "src/shared/i18n/translations.ts").read_text()
dialog = (root / "src/workspace/components/HelpDialog.tsx").read_text()
section_source = dialog.split("const sections = [", 1)[1].split("] as const;", 1)[0]
groups = re.findall(r"\[messages\.(\w+), \[(.*?)\]\]", section_source)
assert len(groups) == 7
def translation(key):
    match = re.search(r"^  " + re.escape(key) + r": (\{[^\n]*\}),$", catalog, re.M)
    if not match:
        raise ValueError(f"Missing overview translation: {key}")
    return json.loads(match.group(1))["de"]
sections = [(translation(heading), [translation(k) for k in re.findall(r"messages\.(\w+)", keys)]) for heading, keys in groups]
assert all(items for _, items in sections)
quality = json.loads((root / "docs/user-guide/verified-quality.json").read_text())
version = quality["version"]
assert str(quality["tests"]) in sections[-1][1][0]
assert str(quality["testFiles"]) in sections[-1][1][0]
fontdir = "/usr/share/fonts/truetype/noto"
archive = fitz.Archive(fontdir)
css = """@font-face {font-family:Noto;src:url(NotoSans-Regular.ttf);}
@font-face {font-family:Noto;src:url(NotoSans-Bold.ttf);font-weight:bold;}
body {font-family:Noto,sans-serif;font-size:10.4pt;line-height:1.43;color:#25332e;}
h2 {font-weight:bold;color:#1b624b;font-size:13.6pt;line-height:1.30;margin:10pt 0 5pt;page-break-after:avoid;}
ul {margin:0 0 5pt;padding-left:17pt;}
li {margin:0 0 3.2pt;}
strong {font-weight:bold;}
"""
def block(group):
    title, items = group
    return "<h2>"+html.escape(title)+"</h2><ul>"+"".join("<li>"+("<strong>"+html.escape(key_advantage_label)+"</strong> "+html.escape(i) if i == key_advantage else html.escape(i))+"</li>" for i in items)+"</ul>"
# The company-facing handout describes the product, not the author's opinion.
key_advantage = translation("aboutKeyAdvantage")
key_advantage_label = translation("aboutKeyAdvantageLabel")
assert "Meiner Meinung nach" not in key_advantage
# Keep the longer security and engineering chapters together.
pages = ["".join(map(block, sections[:4])), "".join(map(block, sections[4:]))]
d = fitz.open()
for frag in pages:
    story = fitz.Story(html=frag, user_css=css, archive=archive)
    def rectfn(n, filled):
        return (fitz.Rect(0,0,595,842),fitz.Rect(42,103,553,791),None)
    part = story.write_with_links(rectfn)
    d.insert_pdf(part)
    part.close()
for i,p in enumerate(d):
    p.insert_image(fitz.Rect(42,33,82,73), filename=str(root/"public/icons/aghsan-192.png"))
    p.insert_htmlbox(fitz.Rect(96,30,553,74), '<div style="font-family:Noto;font-weight:bold;color:#214b3d;font-size:21pt;">Aghsan · Funktionsübersicht</div>',css=css,archive=archive,scale_low=1)
    p.draw_line(fitz.Point(42,84),fitz.Point(553,84),color=(0.61,0.75,0.67),width=0.8)
    p.draw_line(fitz.Point(42,805),fitz.Point(553,805),color=(0.61,0.75,0.67),width=0.5)
    p.insert_text(fitz.Point(42,821),f"{i+1} / {len(d)}",fontname="helv",fontsize=9,color=(0.27,0.36,0.31))
    p.insert_text(fitz.Point(445,821),f"Aghsan  {version}",fontname="helv",fontsize=9,color=(0.27,0.36,0.31))
d.set_metadata({"title":"Aghsan – Funktionsübersicht","subject":f"Funktionsübersicht, Version {version}","author":"Aghsan"})
out = root / "public/guides/Aghsan-Funktionsuebersicht.pdf"
out.parent.mkdir(parents=True,exist_ok=True)
d.save(out,garbage=4,deflate=True)
d.close()
d=fitz.open(out)
def normalized(s):
    return " ".join(unicodedata.normalize("NFKC",s).split())
actual=normalized(" ".join(page.get_text() for page in d))
for heading, items in sections:
    assert normalized(heading) in actual, heading
    for item in items:
        assert normalized(item) in actual, item
assert normalized(key_advantage) in actual
assert "Meiner Meinung nach" not in actual
if args.preview_directory:
    args.preview_directory.mkdir(parents=True,exist_ok=True)
    for i,p in enumerate(d):
        p.get_pixmap(matrix=fitz.Matrix(1.35,1.35)).save(str(args.preview_directory/f"page-{i+1}.png"))
print("German feature overview:",len(d),"pages;",sum(len(items) for _,items in sections),"features;",version)
