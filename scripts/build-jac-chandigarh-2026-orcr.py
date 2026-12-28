"""Rebuild complete pinned JAC Chandigarh 2026 aggregate OR-CR table."""
import hashlib
import json
import re
import sys
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from lxml import html

SHA = "51312e65e23c27b5232a6ed71a5778f7e1113b07998bc595e35f0e7db8399378"
SOURCE = "https://admissions.nic.in/JACCHD/applicant/report/orcrreport.aspx?boardid=113012621"
data = Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(data).hexdigest() == SHA
source = html.fromstring(data)
table = source.xpath('//table[@id="ORCRGridView"]')
assert len(table) == 1
norm = lambda s: " ".join(s.split())
rows = [[norm(c.text_content()) for c in r.xpath('./td|./th')] for r in table[0].xpath('.//tr')]

class Independent(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.active = False
        self.in_cell = False
        self.rows = []
        self.row = []
        self.buffer = []
    def handle_starttag(self, tag, attrs):
        if tag == 'table' and dict(attrs).get('id') == 'ORCRGridView':
            self.active = True
        if not self.active:
            return
        if tag == 'tr':
            self.row = []
        if tag in ('td','th'):
            self.in_cell = True
            self.buffer = []
    def handle_data(self, data):
        if self.active and self.in_cell:
            self.buffer.append(data)
    def handle_endtag(self, tag):
        if not self.active:
            return
        if tag in ('td','th'):
            self.row.append(norm(''.join(self.buffer)))
            self.in_cell = False
        if tag == 'tr':
            self.rows.append(self.row)
        if tag == 'table':
            self.active = False

p = Independent()
p.feed(data.decode('utf-8-sig'))
assert p.rows == rows and len(rows) == 788 and all(len(r) == 8 for r in rows)
assert rows[0] == ["Sr.No", "Round", "Institute", "Program", "Quota", "Category", "Opening Rank", "Closing Rank"]
records = rows[1:]
assert [r[0] for r in records] == [str(i) for i in range(1,788)]
assert len(set(tuple(r[1:6]) for r in records)) == 787
assert Counter(r[1] for r in records) == {"Round 1":230,"Round 2":177,"Round 3":122,"Special Round":149,"SPOT Round":109}
assert all(re.fullmatch(r'\d+(?:\.\d+)?',v) for r in records for v in r[-2:])
assert all(float(r[-2])<=float(r[-1]) for r in records)
# Explicit compact dictionary representation preserves literal source strings.
dims = [list(dict.fromkeys(r[i] for r in records)) for i in range(1,6)]
manifest = {"source":SOURCE,"sourceSha256":SHA,"sourceIndex":"https://jacchd.admissions.nic.in/or-cr/","rounds":dims[0],"institutes":dims[1],"programs":dims[2],"quotas":dims[3],"categories":dims[4],"records":[[int(r[0]),*[dims[i].index(r[i+1]) for i in range(5)],r[-2],r[-1]] for r in records]}
Path(sys.argv[2]).write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+"\n")
