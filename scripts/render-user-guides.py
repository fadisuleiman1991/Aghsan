from pathlib import Path
import argparse
import fitz, subprocess
from lxml import html as lhtml, etree
parser=argparse.ArgumentParser(description="Render the three localized Markdown guides as linked PDFs.")
parser.add_argument("--preview-directory", type=Path)
args=parser.parse_args()
root=Path(__file__).resolve().parents[1]/"docs/user-guide"
if args.preview_directory: args.preview_directory.mkdir(parents=True,exist_ok=True)
fontdir='/usr/share/fonts/truetype/noto'; archive=fitz.Archive(fontdir)
css="""@font-face {font-family:NotoArabic;src:url(NotoSansArabic-Regular.ttf);}
@font-face {font-family:NotoArabic;src:url(NotoSansArabic-Bold.ttf);font-weight:bold;}
@font-face {font-family:NotoLatin;src:url(NotoSans-Regular.ttf);}
@font-face {font-family:NotoLatin;src:url(NotoSans-Bold.ttf);font-weight:bold;}
@font-face {font-family:NotoLatin;src:url(NotoSans-Italic.ttf);font-style:italic;}
body {font-family:NotoLatin,sans-serif;font-size:10pt;line-height:1.43;color:#25332e;}
h1 {color:#214b3d;font-size:20pt;margin:0 0 12pt;page-break-after:avoid;}
h2 {color:#245e48;font-size:15pt;margin:14pt 0 6pt;page-break-after:avoid;}
h3 {color:#245e48;font-size:12pt;margin:10pt 0 4pt;page-break-after:avoid;}
h4 {color:#245e48;font-size:11pt;margin:9pt 0 4pt;page-break-after:avoid;}
p {margin:0 0 6pt;} ul,ol {margin:0 0 7pt;padding-left:17pt;} li {margin:0 0 3pt;}
blockquote {padding:5pt 8pt;margin:7pt 0;background-color:#f0f5f2;color:#23483b;}
code{font-family:monospace;font-size:9pt;color:#274f40;} a {color:#245e48;text-decoration:underline;}
.ar {font-family:NotoArabic,sans-serif;font-size:10.1pt;direction:rtl;text-align:left;line-height:1.55;}
.ar h1,.ar h2,.ar h3,.ar h4 {font-family:NotoArabic;text-align:left;}
.ar ul,.ar ol {padding-left:0;padding-right:17pt;} .ar code {direction:ltr;}
"""
for lang in ['AR','EN','DE']:
 path=root/f'Aghsan-User-Guide-{lang}.md'
 frag=subprocess.check_output(['pandoc','--from=markdown','--to=html5','--wrap=none',str(path)],text=True)
 # MuPDF reverses the alignment keyword for dir=rtl. Explicit paragraph
 # direction preserves Arabic shaping and right alignment; keep code runs LTR.
 if lang=='AR':
  doc=lhtml.fragment_fromstring(frag,create_parent='div')
  for group in list(doc.xpath('.//ul|.//ol')):
   ordered=group.tag=='ol'
   for i,li in enumerate(list(group)):
    prefix=(f'{i+1}. ' if ordered else '• ')
    # Pandoc loose lists wrap each item in a paragraph; don't nest paragraphs
    # or put their marker on an otherwise empty line.
    parts=list(li)
    if parts and parts[0].tag=='p' and not (li.text or '').strip():
     parts[0].text=prefix+(parts[0].text or '')
     for part in parts:
      part.set('style','margin:0 0 3pt;')
      group.addprevious(part)
    else:
     li.tag='p'; li.set('style','margin:0 0 3pt;')
     li.text=prefix+(li.text or '')
     group.addprevious(li)
   group.getparent().remove(group)
  for el in doc.xpath('.//h1|.//h2|.//h3|.//h4|.//p|.//blockquote'):
   el.set('dir','rtl')
   el.set('style', ((el.get('style') or '').rstrip(';')+';' if el.get('style') else '')+'text-align:left; direction:rtl; font-family:NotoArabic;')
  frag=''.join(etree.tostring(el,encoding='unicode',method='html') for el in doc)
 body=f'<div class="{"ar" if lang=="AR" else "latin"}" dir="{"rtl" if lang=="AR" else "ltr"}">{frag}</div>'
 story=fitz.Story(html=body,user_css=css,archive=archive)
 def rectfn(rect_num,filled): return (fitz.Rect(0,0,595,842),fitz.Rect(44,40,551,797),None)
 d=story.write_with_links(rectfn)
 for i,p in enumerate(d):
  p.draw_line(fitz.Point(44,813),fitz.Point(551,813),color=(0.65,0.76,0.70),width=0.5)
  p.insert_text(fitz.Point(44,826),str(i+1),fontname='helv',fontsize=8,color=(0.35,0.43,0.39))
 d.set_metadata({'title': {'AR':'دليل مستخدم أغصان','DE':'Aghsan Benutzerhandbuch','EN':'Aghsan User Guide'}[lang],'subject':'Aghsan – integrated user guide','author':'Aghsan'})
 out=path.with_suffix('.pdf');tmp=out.with_suffix('.new.pdf');d.save(tmp,garbage=4,deflate=True);d.close();tmp.replace(out)
 d=fitz.open(out); assert len(d)>4
 # Verify link + text markers in the regenerated guide.
 txt='\n'.join(p.get_text() for p in d)
 assert 'PBKDF2' in txt and 'SHA-256' in txt
 assert 'example.com' in txt
 assert sum(len(p.get_links()) for p in d)>0
 print(lang,'pages',len(d),'chars',len(txt),'links',sum(len(p.get_links()) for p in d),'bytes',out.stat().st_size)
 if args.preview_directory:
  for i,p in enumerate(d): p.get_pixmap(matrix=fitz.Matrix(.65,.65)).save(str(args.preview_directory/f'{lang}-{i+1:02}.png'))
 d.close()
