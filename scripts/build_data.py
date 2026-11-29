#!/usr/bin/env python3
"""
Automated ETL pipeline for Taiwan Local Executive Explorer.
Fetches official data across 4 four-year local election cycles (2026, 2022, 2018, 2014) from:
  1. CEC 2026 Election Portal (https://vote.cec.gov.tw) & CEC Election Database (https://db.cec.gov.tw)
  2. CEC Official Election Bulletins (https://bulletin.cec.gov.tw)
  3. Taiwan Government Open Data Platform (https://data.gov.tw)
  4. Wikidata SPARQL & Wikimedia Commons (https://query.wikidata.org/sparql)

Outputs static JSON files to public/data/ for pure-frontend hosting.
"""

import argparse
import csv
import json
import re
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pymupdf

ROOT_DIR = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT_DIR / "public"
DATA_DIR = PUBLIC_DIR / "data"
EXEC_DIR = DATA_DIR / "executives"
BULLETIN_IMG_DIR = PUBLIC_DIR / "bulletins"
VERIFIED_BULLETINS_PATH = Path(__file__).resolve().parent / "verified-bulletins.json"
PDF_CACHE_DIR = Path("/tmp/bul-cache")

USER_AGENT = "TaiwanLocalExecutiveExplorer/2.0 (+https://github.com/tw-local-executive-explorer)"

CITY_CONFIG = [
    {"slug": "taipei", "cityName": "臺北市", "cityType": "直轄市", "title": "市長", "c2026": "63000", "govUrl": "https://www.gov.taipei/"},
    {"slug": "new-taipei", "cityName": "新北市", "cityType": "直轄市", "title": "市長", "c2026": "65000", "govUrl": "https://www.ntpc.gov.tw/"},
    {"slug": "taoyuan", "cityName": "桃園市", "cityType": "直轄市", "title": "市長", "c2026": "68000", "govUrl": "https://www.tycg.gov.tw/"},
    {"slug": "taichung", "cityName": "臺中市", "cityType": "直轄市", "title": "市長", "c2026": "66000", "govUrl": "https://www.taichung.gov.tw/"},
    {"slug": "tainan", "cityName": "臺南市", "cityType": "直轄市", "title": "市長", "c2026": "67000", "govUrl": "https://www.tainan.gov.tw/"},
    {"slug": "kaohsiung", "cityName": "高雄市", "cityType": "直轄市", "title": "市長", "c2026": "64000", "govUrl": "https://www.kcg.gov.tw/"},
    {"slug": "keelung", "cityName": "基隆市", "cityType": "縣市", "title": "市長", "c2026": "10017", "govUrl": "https://www.klcg.gov.tw/"},
    {"slug": "hsinchu-city", "cityName": "新竹市", "cityType": "縣市", "title": "市長", "c2026": "10018", "govUrl": "https://www.hccg.gov.tw/"},
    {"slug": "hsinchu-county", "cityName": "新竹縣", "cityType": "縣市", "title": "縣長", "c2026": "10004", "govUrl": "https://www.hsinchu.gov.tw/"},
    {"slug": "miaoli", "cityName": "苗栗縣", "cityType": "縣市", "title": "縣長", "c2026": "10005", "govUrl": "https://www.miaoli.gov.tw/"},
    {"slug": "changhua", "cityName": "彰化縣", "cityType": "縣市", "title": "縣長", "c2026": "10007", "govUrl": "https://www.chcg.gov.tw/"},
    {"slug": "nantou", "cityName": "南投縣", "cityType": "縣市", "title": "縣長", "c2026": "10008", "govUrl": "https://www.nantou.gov.tw/"},
    {"slug": "yunlin", "cityName": "雲林縣", "cityType": "縣市", "title": "縣長", "c2026": "10009", "govUrl": "https://www.yunlin.gov.tw/"},
    {"slug": "chiayi-city", "cityName": "嘉義市", "cityType": "縣市", "title": "市長", "c2026": "10020", "govUrl": "https://www.chiayi.gov.tw/"},
    {"slug": "chiayi-county", "cityName": "嘉義縣", "cityType": "縣市", "title": "縣長", "c2026": "10010", "govUrl": "https://www.cyhg.gov.tw/"},
    {"slug": "pingtung", "cityName": "屏東縣", "cityType": "縣市", "title": "縣長", "c2026": "10013", "govUrl": "https://www.pthg.gov.tw/"},
    {"slug": "yilan", "cityName": "宜蘭縣", "cityType": "縣市", "title": "縣長", "c2026": "10002", "govUrl": "https://www.e-land.gov.tw/"},
    {"slug": "hualien", "cityName": "花蓮縣", "cityType": "縣市", "title": "縣長", "c2026": "10015", "govUrl": "https://www.hl.gov.tw/"},
    {"slug": "taitung", "cityName": "臺東縣", "cityType": "縣市", "title": "縣長", "c2026": "10014", "govUrl": "https://www.taitung.gov.tw/"},
    {"slug": "penghu", "cityName": "澎湖縣", "cityType": "縣市", "title": "縣長", "c2026": "10016", "govUrl": "https://www.penghu.gov.tw/"},
    {"slug": "kinmen", "cityName": "金門縣", "cityType": "縣市", "title": "縣長", "c2026": "09020", "govUrl": "https://www.kinmen.gov.tw/"},
    {"slug": "lienchiang", "cityName": "連江縣", "cityType": "縣市", "title": "縣長", "c2026": "09007", "govUrl": "https://www.matsu.gov.tw/"},
]

CITY_BY_NAME = {c["cityName"]: c for c in CITY_CONFIG}
CITY_BY_SLUG = {c["slug"]: c for c in CITY_CONFIG}

def discover_cec_local_cycles() -> dict[int, dict[str, Any]]:
    """Dynamically discover all >=2014 local executive election cycles from db.cec.gov.tw."""
    cycles: dict[int, dict[str, Any]] = {}
    for subj in ("C1", "C2"):
        try:
            data = fetch_json(f"https://db.cec.gov.tw/static/elections/list/ELC_{subj}.json")
        except Exception:
            continue
        for area_block in data:
            for item in area_block.get("theme_items", []):
                vote_date = item.get("vote_date", "")
                if len(vote_date) < 4 or not vote_date[:4].isdigit():
                    continue
                yr = int(vote_date[:4])
                if yr < 2014:
                    continue
                c = cycles.setdefault(yr, {
                    "termStart": f"{yr}-12-25",
                    "termEnd": f"{yr+4}-12-25",
                    "themes": [],
                })
                c["themes"].append((subj, item["theme_id"], item["theme_name"], vote_date))
    return cycles

PARTY_NAME_COLORS = {
    "中國國民黨": "#6B6BE4",
    "民主進步黨": "#53A66F",
    "台灣民眾黨": "#28C8C8",
    "時代力量": "#F5B800",
    "親民黨": "#F37021",
    "無黨籍及未經政黨推薦": "#9D9D9D",
    "無": "#9D9D9D",
}

CATEGORY_KEYWORDS: dict[str, list[str]] = {
    "交通": ["交通", "捷運", "公車", "輕軌", "鐵路", "高鐵", "公路", "道路", "橋樑", "停車", "轉運", "自行車", "人行", "通勤", "機場", "港口", "海運", "空運", "客運", "軌道", "交流道"],
    "教育": ["教育", "學校", "校園", "幼兒園", "雙語", "數位學習", "營養午餐", "國中", "國小", "高中", "大學", "教師", "學童", "閱讀", "課後"],
    "經濟與產業": ["產業", "經濟", "新創", "創業", "就業", "觀光", "旅遊", "商圈", "招商", "農業", "漁業", "科技園區", "工廠", "企業", "投資", "青創", "市場", "AI", "半導體", "農業科技"],
    "社會福利": ["社福", "社會福利", "長照", "長輩", "老人", "敬老", "托育", "托嬰", "育兒", "生育", "孕婦", "婦女", "弱勢", "身障", "補助", "津貼", "健保", "醫療", "衛生", "親子", "凍卵", "婚育"],
    "環境": ["環境", "環保", "淨零", "碳排", "綠能", "再生能源", "空氣", "空汙", "垃圾", "回收", "污水", "河川", "生態", "公園", "動物", "毛孩", "水資源", "氣候", "寵物"],
    "都市發展": ["都更", "都市更新", "社會住宅", "社宅", "包租代管", "居住", "住宅", "危老", "重劃", "公共工程", "建設", "城鄉", "區域發展", "下水道", "智慧城市", "生活圈", "科學城"],
    "文化": ["文化", "藝文", "藝術", "文學", "歷史", "古蹟", "博物館", "圖書館", "客家", "原住民族", "原民", "母語", "展演", "表演", "節慶", "體育", "運動", "觀光軸"],
    "治安": ["治安", "警政", "警察", "消防", "防災", "救災", "監視器", "毒品", "詐騙", "公安", "安全網", "婦幼安全", "交通執法", "鑑識", "降溫"],
}

TERM_NOTES: dict[str, str] = {
    "yilan-2022": "2024年12月31日起依法停職，由副縣長林茂盛代理縣長職務。",
    "hsinchu-city": "2022–2026任期曾因案停職並由副市長邱臣遠代理，2026年連任當選。",
}


def encode_url(url: str) -> str:
    p = urllib.parse.urlsplit(url)
    path = urllib.parse.quote(urllib.parse.unquote(p.path), safe="/")
    return urllib.parse.urlunsplit((p.scheme, p.netloc, path, p.query, p.fragment))


def fetch_bytes(url: str, timeout: int = 30, headers: dict[str, str] | None = None) -> bytes:
    req_headers = {"User-Agent": USER_AGENT}
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(encode_url(url), headers=req_headers)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def fetch_json(url: str, timeout: int = 25) -> Any:
    return json.loads(fetch_bytes(url, timeout=timeout).decode("utf-8"))


def normalize_tai(text: str) -> str:
    return text.replace("台", "臺")


def fetch_party_colors() -> dict[int, str]:
    try:
        data = fetch_json("https://db.cec.gov.tw/static/webs/configs/party_colors.json")
        out: dict[int, str] = {}
        for item in data:
            if "party_code" in item and item.get("color_code"):
                c = str(item["color_code"]).strip().lstrip("#")
                out[int(item["party_code"])] = f"#{c}"
        return out
    except Exception:
        return {}


def color_for_party(party_name: str, party_code: int | None, party_colors: dict[int, str]) -> str:
    if party_code is not None and party_code in party_colors:
        return party_colors[party_code]
    return PARTY_NAME_COLORS.get(party_name, "#6B7280")


def fetch_recall_records() -> list[dict[str, Any]]:
    records = []
    for subj in ("C1", "C2"):
        try:
            data = fetch_json(f"https://db.cec.gov.tw/static/elections/list/RCL_{subj}.json")
            for year_block in data:
                for area_block in year_block.get("time_items", []):
                    for item in area_block.get("theme_items", []):
                        records.append({
                            "themeId": item["theme_id"],
                            "title": item["theme_name"],
                            "voteDate": item["vote_date"],
                            "result": "通過" if item.get("vote_result") == "Y" else "未通過",
                            "sourceUrl": f"https://db.cec.gov.tw/ElecTable/Recall?dataType=tickets&typeId=RCL&subjectId={subj}&legisId=00&themeId={item['theme_id']}&dataLevel={item['data_level']}&prvCode={item['prv_code']}&cityCode={item['city_code']}&areaCode=00&deptCode=000&liCode=0000",
                        })
        except Exception:
            pass
    return records


def crawl_bulletin_urls() -> dict[tuple[int, str], str]:
    """Dynamically discover and map (electionYear, citySlug) to official CEC bulletin PDFs for all >=103年 cycles."""
    mapping: dict[tuple[int, str], str] = {}

    def scan_dir(dir_path: str, year: int, depth: int = 0) -> None:
        try:
            html_text = fetch_bytes(
                f"https://bulletin.cec.gov.tw/?dir={urllib.parse.quote(dir_path)}",
                timeout=15,
            ).decode("utf-8", errors="replace")
        except Exception:
            return

        for m in re.finditer(r'href="(01[^"]+\.pdf)"', html_text):
            raw_path = urllib.parse.unquote(m.group(1))
            if "罷免" in raw_path or "有聲" in raw_path:
                continue
            fname = normalize_tai(raw_path.split("/")[-1])
            for c in CITY_CONFIG:
                cname = c["cityName"]
                if cname in fname or cname in normalize_tai(raw_path):
                    key = (year, c["slug"])
                    if key not in mapping or "重行" in fname:
                        mapping[key] = encode_url(f"https://bulletin.cec.gov.tw/{raw_path}")
                    break

        if depth < 1:
            for m in re.finditer(r'href="\?dir=([^"]+)"', html_text):
                sub = urllib.parse.unquote(m.group(1))
                if sub.startswith(dir_path + "/") and "有聲" not in sub and "議員" not in sub:
                    scan_dir(sub, year, depth + 1)

    for base_dir in ("01選舉公報/03直轄市長", "01選舉公報/04縣市長"):
        try:
            html_text = fetch_bytes(
                f"https://bulletin.cec.gov.tw/?dir={urllib.parse.quote(base_dir)}",
                timeout=15,
            ).decode("utf-8", errors="replace")
            for m in re.finditer(r'href="\?dir=([^"]+)"', html_text):
                sub = urllib.parse.unquote(m.group(1))
                ym = re.search(r"/(\d{3})年$", sub)
                if ym:
                    roc_yr = int(ym.group(1))
                    if roc_yr >= 103:
                        scan_dir(sub, roc_yr + 1911, 0)
        except Exception:
            pass
    return mapping


def fetch_2026_cycle() -> dict[str, dict[str, Any]]:
    """Fetch all 22 2026 local executive results from vote.cec.gov.tw."""
    out: dict[str, dict[str, Any]] = {}
    for cfg in CITY_CONFIG:
        slug = cfg["slug"]
        cname = cfg["cityName"]
        c_code = cfg["c2026"]
        tc_url = f"https://vote.cec.gov.tw/2026-local/zh-TW/TC/{c_code}000000000000.html"
        sc_url = f"https://vote.cec.gov.tw/2026-local/zh-TW/SC/{c_code}000000000000.html"

        tc_html = fetch_bytes(tc_url, timeout=20).decode("utf-8", errors="replace")
        sc_html = fetch_bytes(sc_url, timeout=20).decode("utf-8", errors="replace")

        # Parse TC candidate table
        cands = []
        victor = None
        for tr in re.findall(r"<tr>(.*?)</tr>", tc_html, re.S):
            tds = [re.sub(r"<[^>]+>", "", td).strip() for td in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)]
            if len(tds) < 7 or not tds[1].isdigit():
                continue
            is_elected = "◎" in tds[0]
            cand_no = int(tds[1])
            cand_name = tds[2]
            votes = int(tds[4].replace(",", ""))
            pct = float(tds[5].replace(",", ""))
            party_name = tds[6]
            cand_obj = {
                "candNo": cand_no,
                "name": cand_name,
                "partyName": party_name,
                "partyColor": color_for_party(party_name, None, {}),
                "votes": votes,
                "votePercent": pct,
                "isElected": is_elected,
            }
            cands.append(cand_obj)
            if is_elected:
                victor = cand_obj

        if not victor:
            raise RuntimeError(f"2026 winner not found for {cname}")

        cands.sort(key=lambda x: x["votes"], reverse=True)

        # Parse SC summary row (總計)
        electorate = total_cast = valid_votes = invalid_votes = None
        turnout = None
        for tr in re.findall(r"<tr>(.*?)</tr>", sc_html, re.S):
            tds = [re.sub(r"<[^>]+>", "", td).strip() for td in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)]
            if len(tds) >= 6 and tds[0] == "總計":
                electorate = int(tds[1].replace(",", ""))
                total_cast = int(tds[2].replace(",", ""))
                valid_votes = int(tds[3].replace(",", ""))
                invalid_votes = int(tds[4].replace(",", ""))
                turnout = float(tds[5].replace(",", ""))
                break

        subj = "C1" if cfg["cityType"] == "直轄市" else "C2"
        race = {
            "themeId": f"2026-{c_code}",
            "typeId": "ELC",
            "subjectId": subj,
            "legislatorTypeId": "00",
            "electionName": f"115年{'直轄市長' if subj == 'C1' else '縣市長'}選舉",
            "electionYear": 2026,
            "voteDate": "2026-11-28",
            "office": f"{cname}{cfg['title']}",
            "constituency": cname,
            "isElected": True,
            "votes": victor["votes"],
            "votePercent": victor["votePercent"],
            "turnoutPercent": turnout,
            "validVotes": valid_votes,
            "invalidVotes": invalid_votes,
            "totalVotesCast": total_cast,
            "electorate": electorate,
            "candidates": cands,
            "bulletinUrl": None,
            "bulletinCropImage": None,
            "bulletinLabel": None,
            "policies": [],
            "source": {
                "label": f"中央選舉委員會 115 年選舉計票資訊（{cname}）",
                "url": tc_url,
                "tier": "official",
            },
        }
        out[slug] = {
            "year": 2026,
            "config": cfg,
            "termStart": "2026-12-25",
            "termEnd": "2030-12-25",
            "victorName": victor["name"],
            "partyName": victor["partyName"],
            "partyColor": victor["partyColor"],
            "birthYear": None,
            "education": None,
            "prvCode": c_code[:2],
            "cityCode": c_code[2:],
            "race": race,
        }
    return out


def fetch_cec_cycle(year: int, meta: dict[str, Any], party_colors: dict[int, str]) -> dict[str, dict[str, Any]]:
    """Fetch a local election cycle's winners from db.cec.gov.tw."""
    out: dict[str, dict[str, Any]] = {}
    for subj, tid, tname, vote_date in meta["themes"]:
        t_url = f"https://db.cec.gov.tw/static/elections/data/tickets/ELC/{subj}/00/{tid}/C/00_000_00_000_0000.json"
        p_url = f"https://db.cec.gov.tw/static/elections/data/profiles/ELC/{subj}/00/{tid}/C/00_000_00_000_0000.json"
        tickets = fetch_json(t_url)["00_000_00_000_0000"]
        profiles = fetch_json(p_url)["00_000_00_000_0000"]

        prof_by_area = {p["area_name"]: p for p in profiles}
        cands_by_area: dict[str, list[dict[str, Any]]] = {}
        for t in tickets:
            cands_by_area.setdefault(t["area_name"], []).append(t)

        for area_name, cands in cands_by_area.items():
            if area_name not in CITY_BY_NAME:
                continue
            victors = [c for c in cands if c.get("is_victor") == "*"]
            if not victors:
                continue
            v = victors[0]
            prof = prof_by_area.get(area_name, {})
            cfg = CITY_BY_NAME[area_name]
            formatted_cands = sorted(
                [
                    {
                        "candNo": int(c["cand_no"]),
                        "candId": c.get("cand_id"),
                        "name": c["cand_name"],
                        "partyName": c["party_name"],
                        "partyCode": c.get("party_code"),
                        "partyColor": color_for_party(c["party_name"], int(c["party_code"]) if c.get("party_code") is not None else None, party_colors),
                        "votes": int(c["ticket_num"]),
                        "votePercent": float(c["ticket_percent"]),
                        "isElected": c.get("is_victor") == "*",
                        "birthYear": c.get("cand_birthyear"),
                        "education": c.get("cand_edu"),
                    }
                    for c in cands
                ],
                key=lambda x: x["votes"],
                reverse=True,
            )
            race = {
                "themeId": tid,
                "typeId": "ELC",
                "subjectId": subj,
                "legislatorTypeId": "00",
                "electionName": tname,
                "electionYear": year,
                "voteDate": vote_date,
                "office": f"{area_name}{cfg['title']}",
                "constituency": area_name,
                "isElected": True,
                "votes": int(v["ticket_num"]),
                "votePercent": float(v["ticket_percent"]),
                "turnoutPercent": float(prof["vote_to_elect"]) if prof.get("vote_to_elect") is not None else None,
                "validVotes": int(prof["valid_ticket"]) if prof.get("valid_ticket") is not None else None,
                "invalidVotes": int(prof["invalid_ticket"]) if prof.get("invalid_ticket") is not None else None,
                "totalVotesCast": int(prof["vote_ticket"]) if prof.get("vote_ticket") is not None else None,
                "electorate": int(prof["votable_population"]) if prof.get("votable_population") is not None else None,
                "candidates": formatted_cands,
                "bulletinUrl": None,
                "bulletinCropImage": None,
                "bulletinLabel": None,
                "policies": [],
                "source": {
                    "label": f"中央選舉委員會選舉資料庫 — {tname}（{area_name}）",
                    "url": t_url,
                    "tier": "official",
                },
            }
            out[cfg["slug"]] = {
                "year": year,
                "config": cfg,
                "termStart": meta["termStart"],
                "termEnd": meta["termEnd"],
                "victorName": v["cand_name"],
                "partyName": v["party_name"],
                "partyColor": color_for_party(v["party_name"], int(v["party_code"]) if v.get("party_code") is not None else None, party_colors),
                "birthYear": v.get("cand_birthyear"),
                "education": v.get("cand_edu"),
                "prvCode": v["prv_code"],
                "cityCode": v["city_code"],
                "race": race,
            }
    return out


def fetch_cec_history(
    name: str,
    birth_year: str | None,
    city_name: str,
    party_colors: dict[int, str],
    existing_theme_ids: set[str],
) -> tuple[list[dict[str, Any]], str | None, str | None]:
    """Query CEC candidate search API with strict birth_year/constituency matching to prevent namesake collisions."""
    q_url = f"https://db.cec.gov.tw/query/api/v1/elections/candidates/query?cand_name={urllib.parse.quote(name)}&page=1&limit_val=50"
    try:
        data = fetch_json(q_url, timeout=20)
    except Exception:
        return [], birth_year, None

    found_birth = birth_year
    found_edu = None
    races: list[dict[str, Any]] = []
    city_root = normalize_tai(city_name)[:2]

    for item in data.get("cand_data_list", []):
        if item.get("cand_name") != name:
            continue
        item_by = str(item["cand_birthyear"]) if item.get("cand_birthyear") else None
        area_data = item.get("area_data", {})
        cur = area_data.get("current_area", {})
        cur_name = cur.get("area_name") or ""
        subj = item["subject_id"]

        # Strict identity guard: prevent namesake collisions
        if birth_year:
            if not item_by or item_by != str(birth_year):
                continue
        else:
            # Without known birth_year, require matching city/county constituency (and skip national P0)
            if subj == "P0" or city_root not in normalize_tai(cur_name):
                continue

        if not found_birth and item_by:
            found_birth = item_by

        tid = item["theme_id"]
        if tid in existing_theme_ids:
            continue

        type_id = item["type_id"]
        legis = item.get("legislator_type_id") or "00"
        loc = area_data.get("file_location", {})
        dl = loc.get("data_level") or item.get("data_level") or "C"
        file_code = f"{loc.get('prv_code','00')}_{loc.get('city_code','000')}_{loc.get('area_code','00')}_{loc.get('dept_code','000')}_{loc.get('li_code','0000')}"

        t_url = f"https://db.cec.gov.tw/static/elections/data/tickets/{type_id}/{subj}/{legis}/{tid}/{dl}/{file_code}.json"
        p_url = f"https://db.cec.gov.tw/static/elections/data/profiles/{type_id}/{subj}/{legis}/{tid}/{dl}/{file_code}.json"

        try:
            t_raw = fetch_json(t_url, timeout=20)
            t_key = next(iter(t_raw.keys()))
            all_cands = t_raw[t_key]
        except Exception:
            continue

        cur_prv = cur.get("prv_code")
        cur_city = cur.get("city_code")
        cur_area = cur.get("area_code", "00")
        cur_dept = cur.get("dept_code", "000")

        filtered = [
            c for c in all_cands
            if (cur_name and c.get("area_name") == cur_name)
            or (
                c.get("prv_code") == cur_prv
                and c.get("city_code") == cur_city
                and (cur_area == "00" or c.get("area_code") == cur_area)
                and (cur_dept == "000" or c.get("dept_code") == cur_dept)
            )
        ]
        if not filtered:
            filtered = all_cands

        if subj == "P0":
            grouped: dict[int, dict[str, Any]] = {}
            for c in filtered:
                cno = int(c.get("cand_no", 0))
                if cno not in grouped:
                    grouped[cno] = dict(c)
                else:
                    grouped[cno]["cand_name"] = f"{grouped[cno]['cand_name']} / {c['cand_name']}"
            filtered = list(grouped.values())
        else:
            best_by_cand: dict[tuple[int, str], dict[str, Any]] = {}
            for c in filtered:
                ck = (int(c.get("cand_no", 0)), c.get("cand_name", ""))
                if ck not in best_by_cand or int(c.get("ticket_num", 0)) > int(best_by_cand[ck].get("ticket_num", 0)):
                    best_by_cand[ck] = c
            filtered = list(best_by_cand.values())

        target_rows = [c for c in filtered if name in c.get("cand_name", "")]
        if not target_rows:
            continue
        target = target_rows[0]
        if not found_edu and target.get("cand_edu"):
            found_edu = target.get("cand_edu")

        prof = {}
        try:
            p_raw = fetch_json(p_url, timeout=20)
            p_key = next(iter(p_raw.keys()))
            p_list = p_raw[p_key]
            matched_p = [
                p for p in p_list
                if (cur_name and p.get("area_name") == cur_name)
                or (
                    p.get("prv_code") == cur_prv
                    and p.get("city_code") == cur_city
                    and (cur_area == "00" or p.get("area_code") == cur_area)
                    and (cur_dept == "000" or p.get("dept_code") == cur_dept)
                )
            ]
            prof = matched_p[0] if matched_p else (p_list[0] if p_list else {})
        except Exception:
            prof = {}

        vote_date = item.get("vote_date", "")
        year = int(vote_date[:4]) if len(vote_date) >= 4 and vote_date[:4].isdigit() else 0

        if subj == "P0":
            office = "總統、副總統"
        elif subj == "C1":
            office = f"{cur_name}市長"
        elif subj == "C2":
            office = f"{cur_name}{'市長' if cur_name.endswith('市') else '縣長'}"
        elif subj == "L0":
            if legis == "L1":
                office = "區域立法委員"
            elif legis in ("L2", "L3"):
                office = "原住民立法委員"
            else:
                office = "立法委員"
        elif subj == "T1":
            office = "直轄市議員"
        elif subj == "T2":
            office = "縣市議員"
        elif subj in ("D1", "D2"):
            office = "直轄市山地原住民區長" if "原住民" in item.get("theme_name", "") else "鄉鎮市長"
        else:
            office = item.get("theme_name", "").replace("選舉", "").strip()

        formatted_cands = sorted(
            [
                {
                    "candNo": int(c.get("cand_no", 0)),
                    "candId": c.get("cand_id"),
                    "name": c.get("cand_name", ""),
                    "partyName": c.get("party_name", "無黨籍"),
                    "partyCode": c.get("party_code"),
                    "partyColor": color_for_party(c.get("party_name", ""), int(c["party_code"]) if c.get("party_code") is not None else None, party_colors),
                    "votes": int(c.get("ticket_num", 0)),
                    "votePercent": float(c.get("ticket_percent", 0)),
                    "isElected": c.get("is_victor") == "*",
                    "birthYear": c.get("cand_birthyear"),
                    "education": c.get("cand_edu"),
                }
                for c in filtered
            ],
            key=lambda x: x["votes"],
            reverse=True,
        )

        existing_theme_ids.add(tid)
        races.append({
            "themeId": tid,
            "typeId": type_id,
            "subjectId": subj,
            "legislatorTypeId": legis,
            "electionName": item.get("theme_name", ""),
            "electionYear": year,
            "voteDate": vote_date,
            "office": office,
            "constituency": cur_name or "",
            "isElected": target.get("is_victor") == "*",
            "votes": int(target.get("ticket_num", 0)),
            "votePercent": float(target.get("ticket_percent", 0)),
            "turnoutPercent": float(prof["vote_to_elect"]) if prof.get("vote_to_elect") is not None else None,
            "validVotes": int(prof["valid_ticket"]) if prof.get("valid_ticket") is not None else None,
            "invalidVotes": int(prof["invalid_ticket"]) if prof.get("invalid_ticket") is not None else None,
            "totalVotesCast": int(prof["vote_ticket"]) if prof.get("vote_ticket") is not None else None,
            "electorate": int(prof["votable_population"]) if prof.get("votable_population") is not None else None,
            "candidates": formatted_cands,
            "bulletinUrl": None,
            "bulletinCropImage": None,
            "bulletinLabel": None,
            "policies": [],
            "source": {
                "label": f"中央選舉委員會選舉資料庫 — {item.get('theme_name','')}（{cur_name or ''}）",
                "url": t_url,
                "tier": "official",
            },
        })
    return races, found_birth, found_edu


def ensure_county_crop(year: int, city_slug: str, cand_name: str, bulletin_url: str) -> str | None:
    """Create a clean cropped official bulletin preview JPEG for non-verified counties (2026 & 2022)."""
    if year not in (2026, 2022):
        return None
    PDF_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    BULLETIN_IMG_DIR.mkdir(parents=True, exist_ok=True)
    out_jpg = BULLETIN_IMG_DIR / f"{year}-{city_slug}-platform.jpg"
    if out_jpg.exists():
        return f"bulletins/{year}-{city_slug}-platform.jpg"

    pdf_file = PDF_CACHE_DIR / f"{year}_{city_slug}.pdf"
    if year == 2022 and (PDF_CACHE_DIR / f"{city_slug}_2022.pdf").exists():
        pdf_file = PDF_CACHE_DIR / f"{city_slug}_2022.pdf"
    if not pdf_file.exists():
        try:
            pdf_file.write_bytes(fetch_bytes(bulletin_url, timeout=45))
        except Exception:
            return None

    try:
        doc = pymupdf.open(str(pdf_file))
        spaced_name = " ".join(list(cand_name))
        found_page = 0
        name_rect = None
        for pno, page in enumerate(doc):
            hits = page.search_for(cand_name) or page.search_for(spaced_name)
            if hits:
                found_page = pno
                name_rect = max(hits, key=lambda r: r.width * r.height)
                break
        page = doc[found_page]
        pw, ph = page.rect.width, page.rect.height
        if name_rect is not None:
            col_x0 = 0 if name_rect.x0 < pw * 0.45 else pw * 0.45
            col_x1 = pw * 0.52 if name_rect.x0 < pw * 0.45 else pw
            y_top = max(0, name_rect.y0 - 110)
            clip = pymupdf.Rect(col_x0, y_top, col_x1, min(ph, y_top + 520))
            pix = page.get_pixmap(clip=clip, dpi=140)
        else:
            pix = page.get_pixmap(dpi=100)
        if pix.alpha:
            pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
        pix.save(str(out_jpg), jpg_quality=80)
        return f"bulletins/{year}-{city_slug}-platform.jpg"
    except Exception:
        return None


def sparql_post(query: str, timeout: int = 25) -> list[dict[str, Any]]:
    data = urllib.parse.urlencode({"query": query}).encode("utf-8")
    for attempt in range(3):
        try:
            req = urllib.request.Request(
                "https://query.wikidata.org/sparql",
                data=data,
                headers={
                    "User-Agent": USER_AGENT,
                    "Accept": "application/sparql-results+json",
                    "Content-Type": "application/x-www-form-urlencoded",
                },
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))["results"]["bindings"]
        except Exception as e:
            if attempt == 2:
                print(f"  [warn] Wikidata SPARQL skipped batch: {e}")
                return []
            time.sleep(1.5 * (attempt + 1))
    return []


def fetch_wikidata_profiles(names: list[str]) -> dict[str, list[dict[str, Any]]]:
    """Query Wikidata in two fast split queries; store ALL candidate QIDs per name for strict matching."""
    by_name: dict[str, list[dict[str, Any]]] = {}
    by_qid: dict[str, dict[str, Any]] = {}

    # Query A: Basic info & social links (WITHOUT P2002 X/Twitter and WITHOUT heavy P39 join)
    batch_size = 5
    for i in range(0, len(names), batch_size):
        chunk = names[i : i + batch_size]
        values_clause = " ".join(f'"{n}"@zh-tw "{n}"@zh' for n in chunk)
        query = f"""
SELECT DISTINCT ?person ?label ?dob ?desc ?img ?site ?fb ?ig ?yt WHERE {{
  VALUES ?nameLabel {{ {values_clause} }}
  ?person rdfs:label ?nameLabel ;
          wdt:P31 wd:Q5 ;
          wdt:P106 wd:Q82955 .
  OPTIONAL {{ ?person wdt:P569 ?dob . }}
  OPTIONAL {{ ?person schema:description ?desc . FILTER(LANG(?desc) IN ("zh-tw","zh","en")) }}
  OPTIONAL {{ ?person wdt:P18 ?img . }}
  OPTIONAL {{ ?person wdt:P856 ?site . }}
  OPTIONAL {{ ?person wdt:P2013 ?fb . }}
  OPTIONAL {{ ?person wdt:P2003 ?ig . }}
  OPTIONAL {{ ?person wdt:P2397 ?yt . }}
  BIND(?nameLabel AS ?label)
}}
"""
        for row in sparql_post(query):
            name = row["label"]["value"]
            qid = row["person"]["value"].split("/")[-1]
            dob = row.get("dob", {}).get("value", "")
            birth_year = dob[:4] if len(dob) >= 4 and dob[:4].isdigit() else None
            if qid not in by_qid:
                entry = {
                    "qid": qid,
                    "birthYear": birth_year,
                    "descs": [],
                    "img": None,
                    "site": None,
                    "fb": None,
                    "ig": None,
                    "yt": None,
                    "positions": [],
                }
                by_qid[qid] = entry
                by_name.setdefault(name, []).append(entry)
            entry = by_qid[qid]
            if birth_year and not entry["birthYear"]:
                entry["birthYear"] = birth_year
            if row.get("desc") and row["desc"]["value"] not in entry["descs"]:
                entry["descs"].append(row["desc"]["value"])
            for k in ("img", "site", "fb", "ig", "yt"):
                if not entry[k] and row.get(k):
                    entry[k] = row[k]["value"]
        time.sleep(0.3)

    # Query B: P39 public office timeline by matched QIDs only
    qids = list(by_qid.keys())
    for i in range(0, len(qids), 10):
        chunk = qids[i : i + 10]
        q_vals = " ".join(f"wd:{q}" for q in chunk)
        query_p39 = f"""
SELECT DISTINCT ?person ?posLabel ?start ?end ?orgLabel ?refUrl WHERE {{
  VALUES ?person {{ {q_vals} }}
  ?person p:P39 ?st .
  ?st ps:P39 ?pos .
  OPTIONAL {{ ?st pq:P580 ?start . }}
  OPTIONAL {{ ?st pq:P582 ?end . }}
  OPTIONAL {{ ?pos wdt:P361|wdt:P1001 ?org . }}
  OPTIONAL {{ ?st prov:wasDerivedFrom/pr:P854 ?refUrl . }}
  SERVICE wikibase:label {{ bd:serviceParam wikibase:language "zh-tw,zh,en". }}
}}
"""
        for row in sparql_post(query_p39):
            qid = row["person"]["value"].split("/")[-1]
            if qid in by_qid and row.get("posLabel"):
                by_qid[qid]["positions"].append({
                    "role": row["posLabel"]["value"],
                    "organization": row.get("orgLabel", {}).get("value", "") or "公職機關（詳見 Wikidata 來源）",
                    "startDate": row.get("start", {}).get("value", "")[:10],
                    "endDate": row.get("end", {}).get("value", "")[:10],
                    "refUrl": row.get("refUrl", {}).get("value", ""),
                    "qid": qid,
                })
        time.sleep(0.3)

    return by_name


def select_wikidata_match(
    candidates: list[dict[str, Any]],
    birth_year: str | None,
    city_name: str,
) -> dict[str, Any] | None:
    """Strictly select the right Wikidata entity, preventing same-name collisions (e.g. 南投許淑華 vs 台北許淑華)."""
    if not candidates:
        return None
    if birth_year:
        exact = [c for c in candidates if c.get("birthYear") == str(birth_year)]
        if exact:
            return exact[0]
        # If none match the known birth_year, do NOT fall back to a wrong person!
        if any(c.get("birthYear") for c in candidates):
            return None

    # No birth_year yet: filter by Taiwan / city description or office positions
    city_root = normalize_tai(city_name)[:2]
    city_matches = [
        c for c in candidates
        if any(city_root in normalize_tai(d) for d in c.get("descs", []))
        or any(city_root in normalize_tai(p.get("role", "")) for p in c.get("positions", []))
    ]
    if len(city_matches) == 1:
        return city_matches[0]
    if len(candidates) == 1:
        # Check it's plausibly Taiwanese
        c = candidates[0]
        all_txt = " ".join(c.get("descs", []))
        if "臺灣" in normalize_tai(all_txt) or "Taiwan" in all_txt or "中華民國" in all_txt or not all_txt:
            return c
    return None


def check_url_ok(url: str) -> bool:
    try:
        req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=6) as r:
            return r.status < 400
    except Exception:
        return False


def load_opendata_catalog(catalog_path: str | None) -> dict[str, list[dict[str, str]]]:
    if catalog_path and Path(catalog_path).exists():
        csv_path = Path(catalog_path)
    else:
        csv_path = Path("/tmp/dg_fresh.csv")
        if not csv_path.exists():
            print("Downloading data.gov.tw catalog CSV...")
            csv_path.write_bytes(fetch_bytes("https://data.gov.tw/datasets/export/csv", timeout=120))

    by_city: dict[str, list[dict[str, str]]] = {c["cityName"]: [] for c in CITY_CONFIG}
    with open(csv_path, encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            pub = normalize_tai(row.get("提供機關", ""))
            for cname in by_city:
                if pub.startswith(cname) or (cname == "連江縣" and "連江" in pub):
                    by_city[cname].append({
                        "id": row.get("資料集識別碼", "").strip(),
                        "title": row.get("資料集名稱", "").strip(),
                        "publisher": row.get("提供機關", "").strip(),
                        "format": row.get("檔案格式", "").strip().split(";")[0],
                        "downloadUrl": row.get("資料下載網址", "").strip().split(";")[0],
                        "description": row.get("資料集描述", "").strip()[:240],
                        "publishedDate": row.get("上架日期", "").strip()[:10],
                        "updatedDate": row.get("詮釋資料更新時間", "").strip()[:10],
                    })
                    break
    return by_city


GOV_PRIORITY_TERMS = ["施政計畫", "施政報告", "總預算", "歲出", "預算書", "施政", "重點"]


def select_city_official_docs(datasets: list[dict[str, str]], limit: int = 10) -> list[dict[str, Any]]:
    scored = []
    for d in datasets:
        score = sum(3 for t in GOV_PRIORITY_TERMS if t in d["title"])
        if score == 0:
            continue
        if any(y in d["updatedDate"] for y in ("2026", "2025", "2024")):
            score += 2
        scored.append((score, d["updatedDate"], d))
    scored.sort(key=lambda x: (x[0], x[1]), reverse=True)
    return [
        {
            "datasetId": d["id"],
            "title": d["title"],
            "publisher": d["publisher"],
            "publishedDate": d["publishedDate"],
            "updatedDate": d["updatedDate"],
            "format": d["format"],
            "datasetUrl": f"https://data.gov.tw/dataset/{d['id']}",
            "downloadUrl": d["downloadUrl"],
            "description": d["description"],
        }
        for _, _, d in scored[:limit]
    ]


def match_policy_to_datasets(policy: dict[str, Any], datasets: list[dict[str, str]]) -> list[dict[str, Any]]:
    cat = policy["category"]
    cat_kws = CATEGORY_KEYWORDS.get(cat, [])
    text = f"{policy['title']} {policy['content']}"
    specific_kws = [kw for kw in cat_kws if kw in text]
    search_kws = specific_kws if specific_kws else cat_kws[:6]

    scored = []
    for d in datasets:
        hay = f"{d['title']} {d['description']} {d['publisher']}"
        matched = [kw for kw in search_kws if kw in hay]
        if not matched:
            continue
        score = sum(3 if kw in d["title"] else 1 for kw in matched)
        if any(g in d["title"] for g in ("施政計畫", "預算", "統計", "進度", "補助", "計畫")):
            score += 2
        if score >= 3:
            scored.append((score, d["updatedDate"], matched, d))

    scored.sort(key=lambda x: (x[0], x[1]), reverse=True)
    links = []
    seen_ids = set()
    for _, _, matched, d in scored:
        if d["id"] in seen_ids:
            continue
        seen_ids.add(d["id"])
        links.append({
            "datasetId": d["id"],
            "title": d["title"],
            "publisher": d["publisher"],
            "publishedDate": d["publishedDate"],
            "updatedDate": d["updatedDate"],
            "format": d["format"],
            "datasetUrl": f"https://data.gov.tw/dataset/{d['id']}",
            "downloadUrl": d["downloadUrl"],
            "description": d["description"],
            "matchMethod": f"領域與關鍵字自動比對（領域：{cat}；比對關鍵字：{'、'.join(matched[:4])}）",
            "matchedKeywords": matched[:5],
            "tier": "official",
        })
        if len(links) >= 3:
            break
    return links


def main() -> None:
    parser = argparse.ArgumentParser(description="Build 2014-2026 Taiwan Local Executive Explorer dataset.")
    parser.add_argument("--catalog", type=str, default="/tmp/dg.csv", help="Path to cached data.gov.tw CSV")
    args = parser.parse_args()

    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    EXEC_DIR.mkdir(parents=True, exist_ok=True)

    verified_bulletins = {}
    if VERIFIED_BULLETINS_PATH.exists():
        verified_bulletins = json.loads(VERIFIED_BULLETINS_PATH.read_text(encoding="utf-8"))

    print("1/6 Discovering CEC local election cycles (>=2014)...")
    party_colors = fetch_party_colors()
    recalls_all = fetch_recall_records()
    discovered_meta = discover_cec_local_cycles()
    cycles: dict[int, dict[str, dict[str, Any]]] = {}
    for yr, meta in sorted(discovered_meta.items(), reverse=True):
        c_data = fetch_cec_cycle(yr, meta, party_colors)
        if len(c_data) == 22:
            cycles[yr] = c_data

    # Fallback to 2026 live portal only if 2026 isn't archived in db.cec.gov.tw yet
    if 2026 not in cycles:
        try:
            cycles[2026] = fetch_2026_cycle()
        except Exception as e:
            print(f"  [warn] 2026 live portal unavailable: {e}")

    sorted_years = sorted(cycles.keys(), reverse=True)
    latest_cycle_year = sorted_years[0]

    print("2/6 Crawling CEC official election bulletin PDFs across 2014–2026...")
    bulletin_urls = crawl_bulletin_urls()
    print(f"  Found {len(bulletin_urls)} official bulletin PDF links across 4 cycles.")

    # Deduplicate unique winners across all discovered cycles by (citySlug, victorName)
    person_records: dict[tuple[str, str], dict[str, Any]] = {}
    for yr in sorted_years:
        for slug, entry in cycles[yr].items():
            key = (slug, entry["victorName"])
            if key not in person_records:
                profile_slug = slug if yr == latest_cycle_year else f"{slug}-{yr}"
                person_records[key] = {
                    "profileSlug": profile_slug,
                    "citySlug": slug,
                    "config": entry["config"],
                    "name": entry["victorName"],
                    "latestWonYear": yr,
                    "partyName": entry["partyName"],
                    "partyColor": entry["partyColor"],
                    "termStart": entry["termStart"],
                    "termEnd": entry["termEnd"],
                    "prvCode": entry["prvCode"],
                    "cityCode": entry["cityCode"],
                    "birthYear": entry["birthYear"],
                    "education": entry["education"],
                    "wonRaces": [],
                }
            rec = person_records[key]
            if not rec["birthYear"] and entry["birthYear"]:
                rec["birthYear"] = entry["birthYear"]
            if not rec["education"] and entry["education"]:
                rec["education"] = entry["education"]
            rec["wonRaces"].append(entry["race"])

    all_names = sorted({p["name"] for p in person_records.values()})
    print(f"3/6 Querying Wikidata SPARQL for {len(all_names)} unique executives...")
    wd_map = fetch_wikidata_profiles(all_names)

    print("4/6 Indexing data.gov.tw official municipal datasets...")
    opendata_by_city = load_opendata_catalog(args.catalog)

    print(f"5/6 Building {len(person_records)} executive profiles...")
    profile_by_key: dict[tuple[str, str], dict[str, Any]] = {}

    for idx, (pkey, prec) in enumerate(person_records.items(), 1):
        city_slug = prec["citySlug"]
        cfg = prec["config"]
        city_name = cfg["cityName"]
        cand_name = prec["name"]
        profile_slug = prec["profileSlug"]
        city_datasets = opendata_by_city.get(city_name, [])
        official_docs = select_city_official_docs(city_datasets, limit=10)

        # Match Wikidata strictly by birthYear / city BEFORE CEC history lookup
        wd = select_wikidata_match(wd_map.get(cand_name, []), prec["birthYear"], city_name)
        resolved_birth_year = prec["birthYear"] or (wd.get("birthYear") if wd else None)

        # Merge won local races + CEC historical races (deduped by themeId)
        existing_ids = {r["themeId"] for r in prec["wonRaces"]}
        hist_races, found_birth, found_edu = fetch_cec_history(
            cand_name, resolved_birth_year, city_name, party_colors, existing_ids
        )
        birth_year = prec["birthYear"] or found_birth or (wd.get("birthYear") if wd else None)
        education = prec["education"] or found_edu

        # Re-verify Wikidata match if CEC history revealed birth_year
        if wd and birth_year and wd.get("birthYear") and wd["birthYear"] != birth_year:
            wd = select_wikidata_match(wd_map.get(cand_name, []), birth_year, city_name)
        elif not wd and birth_year:
            wd = select_wikidata_match(wd_map.get(cand_name, []), birth_year, city_name)

        all_races = sorted(prec["wonRaces"] + hist_races, key=lambda r: r["voteDate"], reverse=True)

        # Attach per-election bulletin & policies to EVERY matching local race
        total_gov_links = 0
        total_policies = 0
        bulletin_careers: list[tuple[int, str, str]] = []

        for race in all_races:
            yr = race["electionYear"]
            is_local_exec = race["subjectId"] in ("C1", "C2") and race["typeId"] == "ELC"
            if not is_local_exec:
                race.setdefault("policies", [])
                continue

            vkey = f"{yr}:{city_slug}"
            v_entry = verified_bulletins.get(vkey)
            b_url = (v_entry.get("bulletinUrl") if v_entry else None) or bulletin_urls.get((yr, city_slug))
            roc_yr = yr - 1911
            b_label = f"中選會 {roc_yr} 年{city_name}{cfg['title']}選舉公報"

            if v_entry:
                policies = []
                for pidx, pol in enumerate(v_entry.get("policies", []), 1):
                    p_obj = {
                        "id": f"{profile_slug}-{yr}-pol-{pidx}",
                        "title": pol["title"],
                        "content": pol["content"],
                        "category": pol["category"],
                        "proposedAt": v_entry.get("publishedDate", f"{yr}-11"),
                        "sourceLabel": b_label,
                        "sourceUrl": b_url or "",
                        "tier": "official_bulletin",
                        "governanceLinks": [],
                    }
                    p_obj["governanceLinks"] = match_policy_to_datasets(p_obj, city_datasets)
                    total_gov_links += len(p_obj["governanceLinks"])
                    policies.append(p_obj)
                total_policies += len(policies)
                race["bulletinUrl"] = b_url
                race["bulletinCropImage"] = v_entry.get("cropImage")
                race["bulletinLabel"] = b_label
                race["policies"] = policies
                for bc in v_entry.get("bulletinCareer", []):
                    bulletin_careers.append((yr, bc, b_url or ""))
            else:
                race["bulletinUrl"] = b_url
                race["bulletinCropImage"] = ensure_county_crop(yr, city_slug, cand_name, b_url) if b_url else None
                race["bulletinLabel"] = b_label if b_url else None
                race["policies"] = []

        # Official government website (for 2026 incumbents) + verified Wikidata social links (NO X/Twitter)
        photo_url = None
        photo_attr = None
        social_links = []
        if prec["latestWonYear"] == 2026 and cfg.get("govUrl"):
            social_links.append({
                "platform": "official_site",
                "label": f"{city_name}政府官網",
                "url": cfg["govUrl"],
                "tier": "official",
                "sourceUrl": cfg["govUrl"],
            })

        wikidata_id = wd["qid"] if wd else None
        if wd:
            if wd.get("img"):
                raw_img = wd["img"].replace("http://", "https://")
                photo_url = f"{raw_img}?width=480"
                photo_attr = f"https://commons.wikimedia.org/wiki/File:{raw_img.split('/')[-1]}"
            wd_url = f"https://www.wikidata.org/wiki/{wd['qid']}"
            if wd.get("site") and prec["latestWonYear"] != 2026 and check_url_ok(wd["site"]):
                social_links.append({"platform": "official_site", "label": "官方網站", "url": wd["site"], "tier": "third_party", "sourceUrl": wd_url})
            if wd.get("fb"):
                social_links.append({"platform": "facebook", "label": "Facebook 粉絲專頁", "url": f"https://www.facebook.com/{wd['fb']}", "tier": "third_party", "sourceUrl": wd_url})
            if wd.get("ig"):
                social_links.append({"platform": "instagram", "label": "Instagram", "url": f"https://www.instagram.com/{wd['ig']}/", "tier": "third_party", "sourceUrl": wd_url})
            if wd.get("yt"):
                yt_url = f"https://www.youtube.com/channel/{wd['yt']}"
                if check_url_ok(yt_url):
                    social_links.append({"platform": "youtube", "label": "YouTube", "url": yt_url, "tier": "third_party", "sourceUrl": wd_url})

        # Career timeline
        career: list[dict[str, Any]] = []
        for r in all_races:
            if r["isElected"]:
                yr = r["electionYear"]
                is_local = r["subjectId"] in ("C1", "C2")
                period = f"{yr}-12-25 ～ {yr+4}-12-25（法定任期）" if is_local else f"{yr}年當選（詳見選舉紀錄）"
                career.append({
                    "role": r["office"],
                    "organization": r["constituency"] + ("政府" if is_local else ""),
                    "periodText": period,
                    "startDate": f"{yr}-12-25" if is_local else r["voteDate"],
                    "endDate": f"{yr+4}-12-25" if is_local else None,
                    "tier": "official",
                    "source": r["source"],
                })

        if wd:
            wd_seen = set()
            for p in wd["positions"]:
                pk = (p["role"], p["startDate"])
                if pk in wd_seen:
                    continue
                wd_seen.add(pk)
                if p["role"] == f"{city_name}{cfg['title']}" and any(p["startDate"].startswith(str(w["electionYear"])) for w in prec["wonRaces"]):
                    continue
                career.append({
                    "role": p["role"],
                    "organization": p["organization"],
                    "periodText": f"{p['startDate'] or '起始日未載明'} ～ {p['endDate'] or '至今／未載明'}",
                    "startDate": p["startDate"] or None,
                    "endDate": p["endDate"] or None,
                    "tier": "third_party",
                    "source": {
                        "label": f"Wikidata ({p['qid']}) 公職紀錄",
                        "url": p["refUrl"] or f"https://www.wikidata.org/wiki/{p['qid']}",
                        "tier": "third_party",
                    },
                })

        seen_bc = set()
        for yr, b_role, b_url in bulletin_careers:
            if b_role in seen_bc or any(b_role[:6] in c["role"] for c in career):
                continue
            seen_bc.add(b_role)
            career.append({
                "role": b_role,
                "organization": "選舉公報刊載經歷",
                "periodText": "任職期間：公報未載明",
                "tier": "official_bulletin",
                "source": {
                    "label": f"中選會 {yr-1911} 年{city_name}選舉公報",
                    "url": b_url,
                    "tier": "official_bulletin",
                },
            })

        career.sort(key=lambda c: c.get("startDate") or "0000-00-00", reverse=True)

        recalls = [r for r in recalls_all if cand_name in r["title"]]
        election_years = sorted({r["electionYear"] for r in all_races if r["electionYear"] > 0}, reverse=True)
        latest_race = all_races[0]

        sources = [latest_race["source"]]
        for r in all_races:
            if r.get("bulletinUrl"):
                sources.append({"label": r.get("bulletinLabel") or "官方選舉公報", "url": r["bulletinUrl"], "tier": "official_bulletin"})
                break
        if official_docs or total_gov_links > 0:
            sources.append({
                "label": f"政府資料開放平台 — {city_name}政府開放資料集",
                "url": f"https://data.gov.tw/datasets/search?p=1&size=10&s=_score_desc&rft={urllib.parse.quote(city_name)}",
                "tier": "official",
            })
        if wikidata_id:
            sources.append({
                "label": f"Wikidata ({wikidata_id}) 與 Wikimedia Commons",
                "url": f"https://www.wikidata.org/wiki/{wikidata_id}",
                "tier": "third_party",
            })

        summary = {
            "slug": profile_slug,
            "citySlug": city_slug,
            "cityName": city_name,
            "cityType": cfg["cityType"],
            "prvCode": prec["prvCode"],
            "cityCode": prec["cityCode"],
            "name": cand_name,
            "title": f"{city_name}{cfg['title']}",
            "partyName": prec["partyName"],
            "partyColor": prec["partyColor"],
            "termStart": prec["termStart"],
            "termEnd": prec["termEnd"],
            "termNote": TERM_NOTES.get(profile_slug),
            "latestElectionYear": prec["latestWonYear"],
            "latestVotes": latest_race["votes"],
            "latestVotePercent": latest_race["votePercent"],
            "latestTurnoutPercent": latest_race["turnoutPercent"],
            "electionYears": election_years,
            "photoUrl": photo_url,
            "photoAttributionUrl": photo_attr,
            "birthYear": birth_year,
            "education": education,
            "policyCount": total_policies,
            "careerCount": len(career),
            "governanceLinkCount": total_gov_links,
            "officialDocCount": len(official_docs),
        }

        profile = {
            **summary,
            "wikidataId": wikidata_id,
            "socialLinks": social_links,
            "elections": all_races,
            "recalls": recalls,
            "career": career,
            "officialDocuments": official_docs,
            "sources": sources,
            "updatedAt": now_iso,
        }
        (EXEC_DIR / f"{profile_slug}.json").write_text(json.dumps(profile, ensure_ascii=False, indent=2), encoding="utf-8")
        profile_by_key[pkey] = profile
        if idx % 10 == 0 or idx == len(person_records):
            print(f"  Built {idx}/{len(person_records)} profiles...")
        time.sleep(0.05)

    print("6/6 Writing elections-by-year.json, executives-index.json, and meta.json...")
    elections_by_year: dict[str, list[dict[str, Any]]] = {}
    for yr in sorted_years:
        yr_list = []
        for cfg in CITY_CONFIG:
            slug = cfg["slug"]
            entry = cycles[yr][slug]
            prof = profile_by_key[(slug, entry["victorName"])]
            race = entry["race"]
            matched_race = next((r for r in prof["elections"] if r["electionYear"] == yr and r["subjectId"] in ("C1", "C2")), race)
            yr_list.append({
                "electionYear": yr,
                "citySlug": slug,
                "cityName": cfg["cityName"],
                "cityType": cfg["cityType"],
                "profileSlug": prof["slug"],
                "name": entry["victorName"],
                "title": f"{cfg['cityName']}{cfg['title']}",
                "partyName": entry["partyName"],
                "partyColor": entry["partyColor"],
                "termStart": entry["termStart"],
                "termEnd": entry["termEnd"],
                "termNote": TERM_NOTES.get(prof["slug"]),
                "votes": race["votes"],
                "votePercent": race["votePercent"],
                "turnoutPercent": race["turnoutPercent"],
                "photoUrl": prof["photoUrl"],
                "photoAttributionUrl": prof["photoAttributionUrl"],
                "electionCount": len(prof["elections"]),
                "policyCount": len(matched_race.get("policies", [])),
                "hasBulletin": bool(matched_race.get("bulletinUrl") or matched_race.get("bulletinCropImage")),
                "officialDocCount": prof["officialDocCount"],
            })
        elections_by_year[str(yr)] = yr_list

    (DATA_DIR / "elections-by-year.json").write_text(json.dumps(elections_by_year, ensure_ascii=False, indent=2), encoding="utf-8")
    index_latest = [profile_by_key[(c["slug"], cycles[latest_cycle_year][c["slug"]]["victorName"])] for c in CITY_CONFIG]
    index_summaries = [{k: v for k, v in p.items() if k not in ("wikidataId", "socialLinks", "elections", "recalls", "career", "officialDocuments", "sources", "updatedAt")} for p in index_latest]
    (DATA_DIR / "executives-index.json").write_text(json.dumps(index_summaries, ensure_ascii=False, indent=2), encoding="utf-8")

    meta = {
        "generatedAt": now_iso,
        "totalExecutives": len(person_records),
        "availableYears": sorted_years,
        "verifiedLiveEndpointC1": "https://db.cec.gov.tw/static/elections/data/tickets/ELC/C1/00/05cc7b904c7a30cc7c88d5b10898c98e/C/00_000_00_000_0000.json",
        "verifiedLiveEndpointC2": "https://db.cec.gov.tw/static/elections/data/tickets/ELC/C2/00/63615098f5afa8ec53159c4a86fc01d3/C/00_000_00_000_0000.json",
        "sources": [
            {"label": "中選會 115 年選舉計票網站", "url": "https://vote.cec.gov.tw/", "tier": "official"},
            {"label": "中央選舉委員會選舉資料庫", "url": "https://db.cec.gov.tw/", "tier": "official"},
            {"label": "中央選舉委員會選舉公報", "url": "https://bulletin.cec.gov.tw/", "tier": "official_bulletin"},
            {"label": "政府資料開放平台", "url": "https://data.gov.tw/", "tier": "official"},
            {"label": "Wikidata & Wikimedia Commons", "url": "https://query.wikidata.org/", "tier": "third_party"},
        ],
    }
    (DATA_DIR / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Done! Built {len(person_records)} unified profiles across 2014/2018/2022/2026.")


if __name__ == "__main__":
    main()
