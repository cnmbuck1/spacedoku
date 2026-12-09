"""Replace review screenshots that never finished processing (state other than COMPLETE) on Crystalien's in-app
purchases with the JPGs in tools/asc/iap-screens/ (matched by product: starter, value, mega, noads).

Usage: python iap_screens.py <AuthKey.p8> <key id> <issuer id> [--apply]   (dry run without --apply)
"""
import hashlib
import os
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "gamecenter"))
from setup import Asc, BUNDLE_ID, rel  # noqa: E402

V2 = "https://api.appstoreconnect.apple.com/v2"
FILES = {"noads": "1-remove-ads.jpg", "bundle.starter": "2-starter-bundle.jpg",
         "bundle.value": "3-value-bundle.jpg", "bundle.mega": "4-mega-bundle.jpg"}


def upload(asc: Asc, iap_id: str, path: str):
    blob = open(path, "rb").read()
    res = asc.call("POST", "/inAppPurchaseAppStoreReviewScreenshots", {"data": {
        "type": "inAppPurchaseAppStoreReviewScreenshots",
        "attributes": {"fileName": os.path.basename(path), "fileSize": len(blob)},
        "relationships": {"inAppPurchaseV2": rel("inAppPurchases", iap_id)}}})["data"]
    for op in res["attributes"].get("uploadOperations") or []:
        part = blob[op["offset"]:op["offset"] + op["length"]]
        headers = {h["name"]: h["value"] for h in op.get("requestHeaders") or []}
        urllib.request.urlopen(urllib.request.Request(op["url"], data=part, method=op["method"], headers=headers), timeout=120).read()
    asc.call("PATCH", f"/inAppPurchaseAppStoreReviewScreenshots/{res['id']}", {"data": {
        "type": "inAppPurchaseAppStoreReviewScreenshots", "id": res["id"],
        "attributes": {"uploaded": True, "sourceFileChecksum": hashlib.md5(blob).hexdigest()}}})
    for _ in range(12):
        time.sleep(5)
        st = asc.call("GET", f"/inAppPurchaseAppStoreReviewScreenshots/{res['id']}")["data"]["attributes"]["assetDeliveryState"]
        print(f"    processing: {st.get('state')} {st.get('errors') or ''}")
        if st.get("state") in ("COMPLETE", "FAILED"):
            return st.get("state") == "COMPLETE"
    return False


def main() -> int:
    asc = Asc(*sys.argv[1:4])
    apply = "--apply" in sys.argv
    app_id = asc.call("GET", f"/apps?filter[bundleId]={BUNDLE_ID}")["data"][0]["id"]
    bad = 0
    for p in asc.all(f"/apps/{app_id}/inAppPurchasesV2?limit=200"):
        pid, product = p["id"], p["attributes"]["productId"]
        key = product.removeprefix("com.cnmbuckstudios.crystalien.")
        try:
            sc = asc.call("GET", f"{V2}/inAppPurchases/{pid}/appStoreReviewScreenshot").get("data")
        except RuntimeError:
            sc = None
        state = (sc or {}).get("attributes", {}).get("assetDeliveryState", {}).get("state")
        if state == "COMPLETE":
            print(f"= {product}: screenshot OK")
            continue
        if state == "UPLOAD_COMPLETE" and "--force" not in sys.argv:
            # Uploaded and still processing on Apple's side; this can take several minutes. Replace only with --force.
            print(f"~ {product}: screenshot still processing at Apple (run with --force to replace it)")
            continue
        path = os.path.join(HERE, "iap-screens", FILES.get(key, ""))
        print(f"+ {product}: screenshot {state or 'missing'} -> replace with {os.path.basename(path)}")
        if not apply:
            continue
        if sc:
            asc.call("DELETE", f"/inAppPurchaseAppStoreReviewScreenshots/{sc['id']}")
        if not upload(asc, pid, path):
            bad += 1
            print(f"::warning::{product}: new screenshot did not finish processing")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
