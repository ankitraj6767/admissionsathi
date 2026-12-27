"""Hash-pinned aggregate extraction from MCC UG 2026 second special stray MBBS final result.

The official table contains RollNo and candidate category columns. Their cells
are ignored; serial/rank pairs exist transiently only to reconcile all rows
against Poppler. Never emit candidate identifiers, individual records or
secondary ranks. Fails closed if the reviewed source changes.
"""
import argparse
import hashlib
import json
import re
import subprocess
from collections import Counter
from pathlib import Path
import fitz

SOURCE = 'https://cdnbbsr.s3waas.gov.in/s3e0f7a4d0ef9b84b83b693bbf3feb8e6e/uploads/2026/12/20261215976763153.pdf'
INDEX = 'https://mcc.nic.in/document/final-allotment-result-for-second-stray-vacancy-round-of-ug-counselling-2026-for-mbbs/'
SOURCE_HASH = '0b9f4df224e0b689f49ea5f464a9762668d3a3f6d4749dd1ea7cc11c93f84b58'
TITLE = 'NEET-UG Counselling Seats Allotment -2026 Second Special Stray Vacancy Round For MBBS'
EDGES = [0, 41.07, 102.68, 174.56, 256.71, 564.76, 667.44, 708.51, 759.85, 842]
# The two private/sensitive source cells (RollNo and applicant category)
# are not populated or normalized.
SKIP = {2, 7}
PAGE_COUNTS = [21, 19, 19, 22, 21, 22, 21, 21, 20, 21, 20, 19, 20, 9]
EXPECTED_QUOTA = {'Self-Financed Merit Seat': 270, 'All India': 5}
EXPECTED_SEAT_CATEGORY = {'Open': 270, 'SC': 2, 'Open PwD': 2, 'OBC': 1}


def require(test, reason):
    if not test:
        raise ValueError(reason)


def normalize(words):
    return ' '.join(w[4] for w in sorted(words, key=lambda w: (round(w[1], 1), w[0])))


def extract(pdf_path):
    require(hashlib.sha256(pdf_path.read_bytes()).hexdigest() == SOURCE_HASH, 'Unreviewed source digest')
    groups, pairs, pages = {}, [], []
    remarks, quotas, seat_categories = Counter(), Counter(), Counter()
    with fitz.open(pdf_path) as pdf:
        require(len(pdf) == 16, 'Unexpected source page count')
        require(TITLE in ' '.join(pdf[0].get_text().split()), 'Wrong round or programme title')
        for index, page in enumerate(pdf):
            if index < 2:
                continue
            page_num = index + 1
            matrix = page.rotation_matrix
            words = [tuple(fitz.Rect(w[:4]) * matrix) + tuple(w[4:]) for w in page.get_text('words')]
            rects = [d['rect'] * matrix for d in page.get_drawings()]
            bounds = sorted(set((round(r.y0, 2), round(r.y1, 2)) for r in rects
                                if abs(r.x0) < .05 and abs(r.x1 - EDGES[1]) < .05 and r.y1 > r.y0))
            require(bool(bounds), f'Page {page_num}: no reviewed grid')
            count, headers = 0, 0
            for y0, y1 in bounds:
                cells = [[] for _ in range(9)]
                for word in words:
                    xc, yc = (word[0] + word[2]) / 2, (word[1] + word[3]) / 2
                    if y0 <= yc < y1:
                        matches = [k for k in range(9) if EDGES[k] <= xc < EDGES[k + 1]]
                        require(len(matches) == 1, f'Page {page_num}: word outside grid')
                        if matches[0] not in SKIP:
                            cells[matches[0]].append(word)
                serial, rank, _, quota, institution, programme, category, _, remark = map(normalize, cells)
                if serial == 'SNo':
                    headers += 1
                    continue
                require(serial.isdigit() and rank.isdigit(), f'Page {page_num}: bad numeric cells')
                n, r = int(serial), int(rank)
                require(n == len(pairs) + 1 and r > (pairs[-1][1] if pairs else 0),
                        f'Page {page_num}: serial/rank ordering mismatch')
                pairs.append((n, r))
                count += 1
                # Every reviewed source row says plain Allotted. No guessing new remarks.
                require(remark == 'Allotted', f'Page {page_num}: unreviewed remark; no inference')
                require(quota in EXPECTED_QUOTA and bool(institution) and programme == 'MBBS'
                        and category in EXPECTED_SEAT_CATEGORY, f'Page {page_num}: incomplete or unreviewed aggregate key')
                quotas[quota] += 1
                seat_categories[category] += 1
                remarks['plainAllotted'] += 1
                key = (quota, institution, programme, category)
                if key not in groups:
                    groups[key] = dict(firstRank=r, lastRank=r, firstPage=page_num, lastPage=page_num, allotmentCount=1)
                else:
                    group = groups[key]
                    group['lastRank'] = r
                    group['lastPage'] = page_num
                    group['allotmentCount'] += 1
            require(headers == (1 if page_num == 3 else 0), f'Page {page_num}: reviewed table header count changed')
            pages.append(count)
    require(pages == PAGE_COUNTS and len(pairs) == 275, 'Reviewed page or serial count drift')
    require(dict(quotas) == EXPECTED_QUOTA and dict(seat_categories) == EXPECTED_SEAT_CATEGORY, 'Reviewed dimensions drift')
    # Independent text extraction, only capture serial and rank. No candidate
    # identifiers are extracted into a row structure, written or logged.
    layout = subprocess.run(['pdftotext', '-layout', str(pdf_path), '-'], check=True,
                            stdout=subprocess.PIPE, text=True).stdout
    independent = []
    for page in layout.split('\f')[2:]:
        for line in page.splitlines():
            match = re.match(r'^\s*(\d+)\s+(\d+)\s+\d+\s+', line)
            if match and match.start(1) <= 5 and match.start(2) <= 15:
                independent.append((int(match.group(1)), int(match.group(2))))
    require(independent == pairs, 'Independent Poppler serial/rank reconciliation failed')
    rows = [dict(quota=key[0], institution=key[1], programme=key[2], allottedCategory=key[3], **group)
            for key, group in sorted(groups.items())]
    require(len(rows) == 26 and len({r['institution'] for r in rows}) == 26, 'Reviewed group count drift')
    require(sum(r['allotmentCount'] for r in rows) == 275, 'Group tally mismatch')
    return dict(schemaVersion=1, reviewedOn='2026-12-28', exam='NEET UG 2026',
                round='MCC final second special stray vacancy round for MBBS', sourceUrl=SOURCE, sourceIndex=INDEX,
                sourceSha256=SOURCE_HASH, sourcePages=16, sourceRecordCount=275,
                dataPageRecordCounts=pages, remarks=dict(remarks), rows=rows)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--pdf', required=True, type=Path)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    data = extract(args.pdf)
    args.output.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')
    print('Verified source records:', data['sourceRecordCount'], 'aggregate groups:', len(data['rows']),
          'remarks:', data['remarks'], 'per-data-page counts:', data['dataPageRecordCounts'])


if __name__ == '__main__':
    main()
