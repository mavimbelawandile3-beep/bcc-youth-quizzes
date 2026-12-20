"""Builds the app's Bible data files from a KJV JSON source.
Usage: python3 build_data.py <kjv.json> <out_dir>"""
import json, codecs, re, sys, os, collections

src, out = sys.argv[1], sys.argv[2]
d = json.load(codecs.open(src, 'r', 'utf-8-sig'))
os.makedirs(os.path.join(out, 'books'), exist_ok=True)

NAMES = ["Genesis","Exodus","Leviticus","Numbers","Deuteronomy","Joshua","Judges","Ruth","1 Samuel","2 Samuel","1 Kings","2 Kings","1 Chronicles","2 Chronicles","Ezra","Nehemiah","Esther","Job","Psalms","Proverbs","Ecclesiastes","Song of Solomon","Isaiah","Jeremiah","Lamentations","Ezekiel","Daniel","Hosea","Joel","Amos","Obadiah","Jonah","Micah","Nahum","Habakkuk","Zephaniah","Haggai","Zechariah","Malachi","Matthew","Mark","Luke","John","Acts","Romans","1 Corinthians","2 Corinthians","Galatians","Ephesians","Philippians","Colossians","1 Thessalonians","2 Thessalonians","1 Timothy","2 Timothy","Titus","Philemon","Hebrews","James","1 Peter","2 Peter","1 John","2 John","3 John","Jude","Revelation"]
assert len(d) == 66

def clean(v):
    v = re.sub(r'\{[^}]*\}', '', v)
    v = v.replace('\u00e6', 'ae').replace('\u00c6', 'Ae').replace('\u2019', "'").replace('\u2018', "'")
    v = re.sub(r'\s+', ' ', v).strip()
    return re.sub(r'\s+([,;:.?!])', r'\1', v)

word_re = re.compile(r"[A-Za-z']+")
cap = collections.Counter(); low = collections.Counter(); allw = collections.Counter()
books = []
for i, b in enumerate(d):
    chapters = [[clean(v) for v in ch] for ch in b['chapters']]
    books.append(chapters)
    with open(os.path.join(out, 'books', f'{i+1}.json'), 'w') as f:
        json.dump(chapters, f, separators=(',', ':'))
    for ch in chapters:
        for v in ch:
            for w in word_re.findall(v):
                w = w.strip("'")
                if not w: continue
                if w.endswith("'s"): w = w[:-2]
                if w[0].isupper() and not w.isupper(): cap[w] += 1
                elif w.islower(): low[w.lower()] += 1
                allw[w.lower()] += 1

STOP_CAPS = set("""God Lord LORD I O Oh Lo Amen Selah Behold Let Thou Thy Thee Ye He She It They We Who What Why When Where How
And But For If Then So Now Yea Nay The A An In Of To Is Be Hallelujah Alleluia Sabbath Spirit Holy Ghost Father Son Christ Jesus
Almighty Highest Most High Me My Mine Our Us Your You His Him Her Them Their This That These Those All No Not Neither Nor Hear Go Come Woe""".split())
names = sorted([w for w, c in cap.items()
                if w not in STOP_CAPS and len(w) >= 3 and low.get(w.lower(), 0) <= max(1, c * 0.05)])

STOP = set("""the and of to that in he shall unto for i his a they be is him not them it with all thou thy was which my me but ye
their have thee from as are when this out were by you up there hath then had into on also an or so shall upon will what
said say saith before after we us our your her she who whom them these those over did do done let because one even were
there therefore came come go went also any every no nor yet now how why where very more most much many own such than
through until till while about again against among both each few other some only same out down off above below under
shall should would could might must may can being been has thereof wherefore hither thither whither whence lest neither
yea nay behold o oh art wilt shalt dost doth hast didst wast hadst ye thine mine its himself themselves myself thyself
ourselves yourselves herself itself""".split())
common = [w for w, c in allw.most_common() if w not in STOP and len(w) >= 4 and w.islower() and w.isalpha()
          and w not in {n.lower() for n in names}][:4000]

meta = {
    'books': [{'name': NAMES[i], 'chapters': len(books[i]), 't': 'OT' if i < 39 else 'NT'} for i in range(66)],
    'names': names, 'common': common, 'stop': sorted(STOP), 'stopCaps': sorted(STOP_CAPS)
}
with open(os.path.join(out, 'meta.json'), 'w') as f:
    json.dump(meta, f, separators=(',', ':'))
print('names', len(names), 'common', len(common), 'chapters', sum(len(b) for b in books))
print(names[:40])
