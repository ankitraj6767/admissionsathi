#!/usr/bin/env python3
"""Offline validation against reviewed JoSAA HTML saves. No network or database writes."""
import argparse
import hashlib
import json
from pathlib import Path
from lxml import html


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def clean(text):
    return ' '.join(text.split())


def verify(source_dir, manifest):
    data = json.loads(manifest.read_text())
    directory = source_dir / 'directory.html'
    assert sha(directory) == data['directorySha256'], 'Directory HTML fingerprint differs'
    directory_tree = html.parse(str(directory))
    assert directory_tree.xpath('//*[@id="ctl00_lblCounsellingBoardHeader"]/text()') == ['Joint Seat Allocation Authority 2026']
    for g in data['institutions']:
        code = g['josaaInstituteCode']
        hits = directory_tree.xpath(f'//a[@href="InstProfile.aspx?instcd={code}"]/ancestor::tr[1]')
        assert len(hits) == 1
        issuer_name = clean(hits[0].xpath('.//span[contains(@id,"_lblinstcd")]')[0].text_content())
        assert issuer_name == code + ' ' + g['reportedInstituteName']
        source_path = source_dir / f'profile-{code}.html'
        assert sha(source_path) == g['sourceSha256']
        tree = html.parse(str(source_path))
        assert tree.xpath('//*[@id="ctl00_lblCounsellingBoardHeader"]/text()') == ['Joint Seat Allocation Authority 2026']
        assert clean(tree.xpath('//h3')[1].text_content()) == g['reportedInstituteName']
        programmes = {}
        for cell in tree.xpath('//span[contains(@id,"_lblAcademicProgram") and not(contains(@id,"Code"))]'):
            assert cell.xpath('../preceding-sibling::td[2]/span')[0].text_content().strip() == code
            pcode = cell.xpath('../preceding-sibling::td[1]/span')[0].text_content().strip()
            title = clean(cell.text_content())
            assert programmes.setdefault(pcode, title) == title
        assert len(programmes) == g['totalDistinctProgrammeCodes']
        rows = {k: v for k, v in programmes.items() if v.endswith(' (4 Years, Bachelor of Technology)')}
        assert rows == {p['programmeCode']: p['reportedTitle'] for p in g['programmes']}
    print(f"Verified {len(data['institutions'])} issuer profile pages and {sum(len(g['programmes']) for g in data['institutions'])} exact programme references.")


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sources', type=Path, help='Directory with reviewed directory.html/profile-<code>.html saves')
    parser.add_argument('--manifest', type=Path, default=Path('data/verified/josaa-2026-btech-programme-membership.json'))
    args = parser.parse_args()
    verify(args.sources, args.manifest)
