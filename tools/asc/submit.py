"""Add Crystalien's Game Center leaderboards and in-app purchases to the 1.0 version's draft review submission
(adapted from BLOQ's tools/gamecenter/submit.py).

App Store Connect reviews first-time Game Center items and in-app purchases together with an app version, but the
version page doesn't always offer a way to add them. This finds the draft submission (made with "Add for Review"
on the version page, without submitting) and adds every leaderboard version that isn't live or in review, and
every in-app purchase that is READY_TO_SUBMIT.

Dry run by default: it lists what it would add. --apply adds them (it never presses Submit for Review).
Usage: python submit.py <AuthKey.p8> <key id> <issuer id> [--apply]
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "gamecenter"))
from setup import BUNDLE_ID, Asc, rel  # noqa: E402

V2 = "https://api.appstoreconnect.apple.com/v2"
DONE = ("LIVE", "WAITING_FOR_REVIEW", "IN_REVIEW", "ACCEPTED", "APPROVED")


def first_ok(asc, paths):
    errors = []
    for p in paths:
        try:
            return p, asc.all(p)
        except RuntimeError as e:
            errors.append(f"{p}: {str(e)[:200]}")
    return None, errors


def main() -> int:
    asc = Asc(*sys.argv[1:4])
    apply = "--apply" in sys.argv
    print("APPLYING" if apply else "Dry run (add --apply to add the items)")
    app_id = asc.call("GET", f"/apps?filter[bundleId]={BUNDLE_ID}")["data"][0]["id"]

    versions = asc.all(f"/apps/{app_id}/appStoreVersions?limit=10")
    for v in versions:
        a = v["attributes"]
        try:
            b = (asc.call("GET", f"/appStoreVersions/{v['id']}/build") or {}).get("data")
        except RuntimeError:
            b = None
        print(f"Version {a.get('versionString')} state={a.get('appStoreState') or a.get('appVersionState')} build={(b or {}).get('attributes', {}).get('version', 'none')}")

    subs = asc.all(f"/reviewSubmissions?filter[app]={app_id}&limit=20")
    for s in subs:
        print(f"Submission {s['id']} state={s['attributes'].get('state')} platform={s['attributes'].get('platform')}")
    draft = next((s for s in subs if s["attributes"].get("state") == "READY_FOR_REVIEW"), None)
    if draft:
        for it in asc.all(f"/reviewSubmissions/{draft['id']}/items"):
            rels = [k for k, v in (it.get("relationships") or {}).items() if isinstance(v, dict) and v.get("data")]
            print(f"  already in it: {it['id']} {it['attributes'].get('state')} {rels}")

    # Leaderboards: each is reviewed as a "version"
    detail = asc.call("GET", f"/apps/{app_id}/gameCenterDetail")["data"]
    lb_todo = []
    for x in asc.all(f"/gameCenterDetails/{detail['id']}/gameCenterLeaderboards?limit=200"):
        vid = x["attributes"].get("vendorIdentifier")
        where, vs = first_ok(asc, [f"/gameCenterLeaderboards/{x['id']}/versions", f"{V2}/gameCenterLeaderboards/{x['id']}/versions"])
        if where is None or not vs:
            print(f"  ! leaderboard {vid}: no version found {vs if where is None else ''}")
            continue
        v = vs[-1]
        state = v["attributes"].get("state") or v["attributes"].get("status")
        print(f"  {'=' if state in DONE else '+'} leaderboard {vid}  version {v['id']} ({v['type']}, {state})")
        if state not in DONE:
            lb_todo.append((vid, v))

    iap_todo = []
    for p in asc.all(f"/apps/{app_id}/inAppPurchasesV2?limit=200"):
        st = p["attributes"].get("state")
        print(f"  {'+' if st == 'READY_TO_SUBMIT' else '='} IAP {p['attributes'].get('productId')} ({st})")
        if st == "READY_TO_SUBMIT":
            iap_todo.append(p)
        elif st == "MISSING_METADATA":
            print(f"    ::warning:: {p['attributes'].get('productId')} is still missing metadata and can't be added yet")

    if not draft:
        print("::error::No draft submission. Select the build on the 1.0 version page, click 'Add for Review' (don't submit), then run this again.")
        return 1
    if not apply:
        print("Dry run done. Nothing was changed.")
        return 0
    failed = 0
    for vid, v in lb_todo:
        try:
            asc.call("POST", "/reviewSubmissionItems", {"data": {"type": "reviewSubmissionItems", "relationships": {
                "reviewSubmission": rel("reviewSubmissions", draft["id"]), "gameCenterLeaderboardVersion": rel(v["type"], v["id"])}}})
            print(f"  added leaderboard {vid}")
        except RuntimeError as e:
            failed += 1
            print(f"::warning::{vid}: {str(e)[:600]}")
    for p in iap_todo:
        pid = p["attributes"].get("productId")
        try:
            asc.call("POST", "/inAppPurchaseSubmissions", {"data": {"type": "inAppPurchaseSubmissions", "relationships": {
                "inAppPurchaseV2": rel("inAppPurchases", p["id"])}}})
            print(f"  added IAP {pid}")
        except RuntimeError as e:
            failed += 1
            print(f"::warning::{pid}: {str(e)[:600]}")
    print(f"{failed} problem(s).")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
