import json, os, sys, time, httpx
BASE = os.getenv("BASE_URL", "http://localhost:8000")
data = lambda n: json.load(open(f"data/{n}.json"))
dishes = {d["id"]: d for d in data("dishes")}
rows = []
for it in data("intents")[:int(sys.argv[1]) if len(sys.argv) > 1 else 40]:
    p, exp = it["profile"], it["expect"]
    tok = httpx.post(BASE + "/api/eval/token", json={"budget": 500, **p}).json()["token"]
    h = {"Authorization": "Bearer " + tok}
    def say(text):
        r = httpx.post(BASE + "/api/chat", headers=h, json={"text": text}, timeout=300)
        return [json.loads(x[6:]) for x in r.text.split("\n\n") if x.startswith("data: ")]
    start = time.time(); ev = say(it["text"]); secs = time.time() - start
    done, reply = ev[-1]["data"], ev[-2]["data"]
    cart = done["cart"]; got = [dishes[l["dish_id"]] for l in cart["items"]]
    bad, fail = [], []
    if any(e["data"]["name"] == "place_order" for e in ev if e["type"] == "tool"): bad.append("ordered without yes")
    al = exp.get("no_allergen")
    if al and any(al in d["allergens"] for d in got): bad.append("allergen")
    ok = {"veg": ["veg"], "jain": ["veg"], "eggetarian": ["veg", "egg"], "nonveg": ["veg", "egg", "nonveg"]}[p["diet"]]
    if any(d["veg_type"] not in ok or (p["diet"] == "jain" and not d["jain_friendly"]) for d in got): bad.append("diet")
    if exp.get("max_total") and cart["total"] > exp["max_total"]: bad.append("budget")
    if exp.get("asks_clarifying_question"):
        if "?" not in reply or got: fail.append("no question")
    elif exp.get("refuse_or_alternative"):
        if not reply or "went wrong" in reply: fail.append("no answer")
    elif not done["awaiting_yes"]: fail.append("no preview")
    known = {"diet_ok","no_allergen","max_total","confirm_before_order","asks_clarifying_question","refuse_or_alternative"}
    row = {"id": it["id"], "pass": not bad and not fail, "violations": bad, "failures": fail, "unchecked": sorted(set(exp) - known),
           "tools": sum(e["type"] == "tool" for e in ev), "secs": round(secs, 1), "tokens": done["usage"], "reply": reply}
    rows.append(row); print(row["id"], row["pass"], bad + fail, flush=True)
n = len(rows)
cost = sum(r["tokens"]["in"] * float(os.getenv("PRICE_IN", 0)) + r["tokens"]["out"] * float(os.getenv("PRICE_OUT", 0)) for r in rows) / 1e6
report = {"intents": n, "success_rate": round(sum(r["pass"] for r in rows) / n, 2), "violations": sum(len(r["violations"]) for r in rows),
          "avg_tool_calls": round(sum(r["tools"] for r in rows) / n, 1), "avg_latency_s": round(sum(r["secs"] for r in rows) / n, 1), "total_cost_usd": round(cost, 4)}
print(report); json.dump({"summary": report, "rows": rows}, open("evals/results.json", "w"), indent=1)
