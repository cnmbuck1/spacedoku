"""Create Crystalien's Game Center leaderboards in App Store Connect (adapted from Rack & Roll's tools/gamecenter/setup.py).

Reads tools/gamecenter/catalog.json and creates whatever App Store Connect doesn't have yet, matched by ID
(vendorIdentifier), each with an English (U.S.) name and score suffix. The ids must match LEADERBOARDS in
src/platform/gameCenter.ts. Anything that already exists is left alone (a missing English name is added), so
running it again is safe. Game Center is turned on for the app if it isn't yet.

Dry run by default: it only prints what it would create. Add --apply to create it.

Usage: python setup.py <AuthKey.p8> <key id> <issuer id> [--apply]
Run from GitHub: Actions -> "Set up Game Center" (uses the same App Store Connect key as TestFlight).
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

import jwt  # PyJWT, with cryptography for ES256

API = "https://api.appstoreconnect.apple.com/v1"
BUNDLE_ID = "com.cnmbuckstudios.crystalien"
LOCALE = "en-US"
HERE = os.path.dirname(os.path.abspath(__file__))


class Asc:
    def __init__(self, key_path: str, key_id: str, issuer: str):
        with open(key_path) as f:
            self.key = f.read()
        self.key_id, self.issuer = key_id, issuer
        self.tok, self.tok_at = "", 0.0

    def token(self) -> str:
        if time.time() - self.tok_at > 900:
            now = int(time.time())
            self.tok = jwt.encode({"iss": self.issuer, "iat": now, "exp": now + 1200, "aud": "appstoreconnect-v1"},
                                  self.key, algorithm="ES256", headers={"kid": self.key_id, "typ": "JWT"})
            self.tok_at = time.time()
        return self.tok

    def call(self, method: str, path: str, body=None):
        url = path if path.startswith("http") else API + path
        data = json.dumps(body).encode() if body is not None else None
        for attempt in range(4):
            req = urllib.request.Request(url, data=data, method=method, headers={
                "Authorization": f"Bearer {self.token()}", "Content-Type": "application/json"})
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    raw = r.read()
                    return json.loads(raw) if raw else None
            except urllib.error.HTTPError as e:
                text = e.read().decode(errors="replace")
                if e.code in (429, 500, 502, 503) and attempt < 3:
                    time.sleep(2 ** attempt * 3)
                    continue
                raise RuntimeError(f"{method} {path}: HTTP {e.code} {text[:800]}") from None

    def all(self, path: str):
        out, url = [], path
        while url:
            page = self.call("GET", url)
            out += page.get("data", [])
            url = page.get("links", {}).get("next")
        return out


def rel(kind: str, id_: str):
    return {"data": {"type": kind, "id": id_}}


def loc_attrs(b: dict) -> dict:
    a = {"locale": LOCALE, "name": b["name"][:30]}
    if b.get("suffix"):
        a["formatterSuffix"] = b["suffix"]
    if b.get("suffixOne"):
        a["formatterSuffixSingular"] = b["suffixOne"]
    return a


def add_localization(asc: Asc, lb_id: str, b: dict):
    try:
        asc.call("POST", "/gameCenterLeaderboardLocalizations", {"data": {
            "type": "gameCenterLeaderboardLocalizations", "attributes": loc_attrs(b),
            "relationships": {"gameCenterLeaderboard": rel("gameCenterLeaderboards", lb_id)}}})
    except RuntimeError as e:
        if "formatterSuffix" not in str(e):
            raise
        # Suffixes refused: the name alone is enough to submit, and the suffix can be typed in App Store Connect.
        print(f"    suffix refused, adding the name only ({str(e)[:160]})")
        asc.call("POST", "/gameCenterLeaderboardLocalizations", {"data": {
            "type": "gameCenterLeaderboardLocalizations", "attributes": {"locale": LOCALE, "name": b["name"][:30]},
            "relationships": {"gameCenterLeaderboard": rel("gameCenterLeaderboards", lb_id)}}})


def main() -> int:
    key_path, key_id, issuer = sys.argv[1:4]
    apply = "--apply" in sys.argv
    with open(os.path.join(HERE, "catalog.json")) as f:
        catalog = json.load(f)
    asc = Asc(key_path, key_id, issuer)
    print("APPLYING CHANGES" if apply else "Dry run (add --apply to create)")

    apps = asc.call("GET", f"/apps?filter[bundleId]={BUNDLE_ID}")["data"]
    if not apps:
        print(f"::error::No App Store Connect app with bundle ID {BUNDLE_ID}")
        return 1
    app_id = apps[0]["id"]
    print(f"App: {apps[0]['attributes'].get('name')} ({app_id})")
    try:
        detail = asc.call("GET", f"/apps/{app_id}/gameCenterDetail")["data"]
    except RuntimeError as e:
        if "404" not in str(e):
            raise
        detail = None
    if not detail:
        print("Turning on Game Center for the app")
        if not apply:
            for b in catalog["boards"]:
                print(f"  + {b['id']}  {b['name']}")
            print(f"Would create {len(catalog['boards'])} leaderboards. Dry run done. Nothing was changed.")
            return 0
        detail = asc.call("POST", "/gameCenterDetails", {"data": {
            "type": "gameCenterDetails", "relationships": {"app": rel("apps", app_id)}}})["data"]
    detail_id = detail["id"]

    have = {x["attributes"]["vendorIdentifier"]: x["id"]
            for x in asc.all(f"/gameCenterDetails/{detail_id}/gameCenterLeaderboards?limit=200")}
    failures = 0

    todo = [b for b in catalog["boards"] if b["id"] not in have]
    print(f"Leaderboards: {len(have)} exist, {len(todo)} to create")
    for b in todo:
        print(f"  + {b['id']}  {b['name']}  ({b['format']}, {'high' if b['sort'] == 'DESC' else 'low'} score wins, best score kept)")
        if not apply:
            continue
        try:
            lb = asc.call("POST", "/gameCenterLeaderboards", {"data": {
                "type": "gameCenterLeaderboards",
                "attributes": {"referenceName": b["name"][:64], "vendorIdentifier": b["id"], "defaultFormatter": b["format"],
                               "submissionType": "BEST_SCORE", "scoreSortType": b["sort"]},
                "relationships": {"gameCenterDetail": rel("gameCenterDetails", detail_id)}}})["data"]
            have[b["id"]] = lb["id"]
            add_localization(asc, lb["id"], b)
        except RuntimeError as e:
            failures += 1
            print(f"::warning::{b['id']}: {e}")

    # Leaderboards made earlier (by hand or a run that stopped): each needs an English name before it can be submitted.
    for b in catalog["boards"]:
        lb_id = have.get(b["id"])
        if not lb_id or b in todo:
            continue
        try:
            locs = asc.all(f"/gameCenterLeaderboards/{lb_id}/localizations?limit=50")
            if any(l["attributes"].get("locale") == LOCALE for l in locs):
                print(f"  = {b['id']}: exists with an English name")
                continue
            print(f"  + {b['id']}: English name \"{b['name']}\" (missing)")
            if apply:
                add_localization(asc, lb_id, b)
        except RuntimeError as e:
            failures += 1
            print(f"::warning::{b['id']} check: {e}")

    if failures:
        print(f"::error::{failures} item(s) failed (see warnings above). Fix and run again: existing items are skipped.")
        return 1
    print("Done. Next: on the 1.0 version page, turn on Game Center and add the leaderboards." if apply
          else "Dry run done. Nothing was changed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
