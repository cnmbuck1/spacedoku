"""Read-only report on Crystalien's in-app purchases in App Store Connect: state, localizations, price schedule,
availability and review screenshot for each, so whatever keeps one out of "Ready to Submit" is named.

Usage: python iap_check.py <AuthKey.p8> <key id> <issuer id>
"""
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "gamecenter"))
from setup import Asc, BUNDLE_ID  # noqa: E402

V2 = "https://api.appstoreconnect.apple.com/v2"


def get(asc, url):
    try:
        return asc.call("GET", url)
    except RuntimeError as e:
        return {"_error": str(e)[:400]}


def main() -> int:
    asc = Asc(*sys.argv[1:4])
    app = asc.call("GET", f"/apps?filter[bundleId]={BUNDLE_ID}")["data"][0]
    app_id = app["id"]
    print(f"App {app['attributes'].get('name')} ({app_id}) bundle={app['attributes'].get('bundleId')}")
    iaps = asc.all(f"/apps/{app_id}/inAppPurchasesV2?limit=200")
    print(f"{len(iaps)} in-app purchases")
    for p in iaps:
        a = p["attributes"]
        pid = p["id"]
        print(f"\n=== {a.get('productId')}  [{a.get('inAppPurchaseType')}]  state={a.get('state')}")
        print(f"    name={a.get('name')!r} reviewNote={'yes' if a.get('reviewNote') else 'NO'} familySharable={a.get('familySharable')}")
        locs = get(asc, f"{V2}/inAppPurchases/{pid}/inAppPurchaseLocalizations")
        for l in locs.get("data", []):
            la = l["attributes"]
            print(f"    localization {la.get('locale')}: name={la.get('name')!r} desc={la.get('description')!r} state={la.get('state')}")
        if "_error" in locs or not locs.get("data"):
            print(f"    localization: NONE {locs.get('_error', '')}")
        ps = get(asc, f"{V2}/inAppPurchases/{pid}/iapPriceSchedule?include=manualPrices,baseTerritory")
        if "_error" in ps:
            print(f"    price schedule: NONE ({ps['_error'][:120]})")
        else:
            inc = ps.get("included", [])
            base = [i["id"] for i in inc if i["type"] == "territories"]
            print(f"    price schedule: base={base} manualPrices={sum(1 for i in inc if i['type'] == 'inAppPurchasePrices')}")
        av = get(asc, f"{V2}/inAppPurchases/{pid}/inAppPurchaseAvailability")
        if "_error" in av:
            print(f"    availability: NONE ({av['_error'][:120]})")
        else:
            avid = av["data"]["id"]
            terr = asc.all(f"/inAppPurchaseAvailabilities/{avid}/availableTerritories?limit=200")
            print(f"    availability: {len(terr)} territories, newTerritories={av['data']['attributes'].get('availableInNewTerritories')}")
        sc = get(asc, f"{V2}/inAppPurchases/{pid}/appStoreReviewScreenshot")
        if "_error" in sc or not sc.get("data"):
            print(f"    review screenshot: NONE {sc.get('_error', '')[:120]}")
        else:
            sa = sc["data"]["attributes"]
            print(f"    review screenshot: {sa.get('fileName')} {sa.get('fileSize')} bytes, delivery={json.dumps(sa.get('assetDeliveryState'))}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
