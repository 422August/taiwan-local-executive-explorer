#!/usr/bin/env python3
"""
Strict audit script for Taiwan Local Executive Explorer generated JSON data (2014–2026).
"""

import json
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "public" / "data"
ALLOWED_TIERS = {"official", "official_bulletin", "third_party", "unavailable"}
ALLOWED_CATEGORIES = {"交通", "教育", "經濟與產業", "社會福利", "環境", "都市發展", "文化", "治安", "其他"}
FORBIDDEN_CLAIMS = ["已完成", "已履行", "已成功", "100%達成", "政見兌現率"]
FORBIDDEN_NOISE = ["選舉票顏色", "在場喧嚷", "星期三", "投票進行期間", "選舉人領得"]


def fail(msg: str) -> None:
    print(f"[FAIL] {msg}")
    sys.exit(1)


def main() -> None:
    meta_path = DATA_DIR / "meta.json"
    by_year_path = DATA_DIR / "elections-by-year.json"
    if not meta_path.exists() or not by_year_path.exists():
        fail("meta.json or elections-by-year.json missing")

    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    by_year = json.loads(by_year_path.read_text(encoding="utf-8"))

    for yr in ("2026", "2022", "2018", "2014"):
        if yr not in by_year or len(by_year[yr]) != 22:
            fail(f"Year {yr} missing or != 22 entries")

    checked_profiles = set()
    for yr, entries in by_year.items():
        for entry in entries:
            pslug = entry["profileSlug"]
            if pslug in checked_profiles:
                continue
            checked_profiles.add(pslug)
            prof_path = DATA_DIR / "executives" / f"{pslug}.json"
            if not prof_path.exists():
                fail(f"Missing profile file: {prof_path}")
            prof = json.loads(prof_path.read_text(encoding="utf-8"))

            if not prof.get("name") or not prof.get("cityName"):
                fail(f"{pslug}: missing name or cityName")
            if not str(prof.get("partyColor", "")).startswith("#"):
                fail(f"{pslug}: invalid partyColor {prof.get('partyColor')}")

            # Zero-tolerance social link & identity checks
            for s in prof.get("socialLinks", []):
                if s.get("platform") == "x" or "x.com/" in s.get("url", "") or "twitter.com/" in s.get("url", ""):
                    fail(f"{pslug}: unverified X/Twitter link found: {s}")

            elections = prof.get("elections", [])
            if not elections:
                fail(f"{pslug}: empty elections list")
            for el in elections:
                if el.get("subjectId") in ("T1", "T2") and el.get("office") == "區域立法委員":
                    fail(f"{pslug}: councilor race mislabeled as 區域立法委員")
                src_url = el.get("source", {}).get("url", "")
                if not (src_url.startswith("https://db.cec.gov.tw/") or src_url.startswith("https://vote.cec.gov.tw/")):
                    fail(f"{pslug}: invalid election source URL: {src_url}")
                cands = el.get("candidates", [])
                if not cands:
                    fail(f"{pslug} {el['electionName']}: empty candidates")
                if len(cands) > 1:
                    total_pct = sum(c["votePercent"] for c in cands)
                    if not (98.0 <= total_pct <= 102.0):
                        fail(f"{pslug} {el['electionName']}: candidate votePercent sum={total_pct:.2f}")

                crop = el.get("bulletinCropImage")
                if crop and not (ROOT_DIR / "public" / crop).exists():
                    fail(f"{pslug} {el['electionYear']}: missing bulletinCropImage {crop}")

                for p in el.get("policies", []):
                    if p.get("category") not in ALLOWED_CATEGORIES:
                        fail(f"{pslug}: invalid policy category {p.get('category')}")
                    if not p.get("sourceUrl", "").startswith("https://bulletin.cec.gov.tw/"):
                        fail(f"{pslug}: invalid policy sourceUrl {p.get('sourceUrl')}")
                    if not p.get("title") or not p.get("content"):
                        fail(f"{pslug}: empty policy title/content")
                    for noise in FORBIDDEN_NOISE:
                        if noise in p.get("title", "") or noise in p.get("content", ""):
                            fail(f"{pslug}: noisy boilerplate '{noise}' leaked")
                    for g in p.get("governanceLinks", []):
                        if not g.get("datasetUrl", "").startswith("https://data.gov.tw/dataset/"):
                            fail(f"{pslug}: invalid governance datasetUrl")
                        for fc in FORBIDDEN_CLAIMS:
                            if fc in g.get("matchMethod", ""):
                                fail(f"{pslug}: forbidden claim '{fc}' in matchMethod")

    # Critical spot-check invariants
    tpe = json.loads((DATA_DIR / "executives" / "taipei.json").read_text(encoding="utf-8"))
    if any(s.get("platform") == "x" for s in tpe.get("socialLinks", [])):
        fail("taipei: X link must not exist")
    ntp = json.loads((DATA_DIR / "executives" / "new-taipei.json").read_text(encoding="utf-8"))
    if ntp.get("birthYear") != "1958" or ntp.get("wikidataId") != "Q19849473":
        fail(f"new-taipei identity mismatch: birthYear={ntp.get('birthYear')} wd={ntp.get('wikidataId')}")
    nan = json.loads((DATA_DIR / "executives" / "nantou.json").read_text(encoding="utf-8"))
    if nan.get("wikidataId") != "Q18659220":
        fail(f"nantou identity mismatch: wd={nan.get('wikidataId')} (expected Q18659220)")
    hua = json.loads((DATA_DIR / "executives" / "hualien.json").read_text(encoding="utf-8"))
    if any("嘉義" in r.get("constituency", "") for r in hua.get("elections", [])):
        fail("hualien: namesake 嘉義縣 race leaked into 游淑貞")

    print(f"PASS: Validated {len(checked_profiles)} unique profiles across years {meta['availableYears']}.")


if __name__ == "__main__":
    main()
