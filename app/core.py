import math, time, secrets, hashlib
from sqlalchemy import update
from .db import Session, User, Restaurant, Dish, Cart, Confirmation, Order

class Rule(Exception): pass
STAGES = ["PLACED","ACCEPTED","PREPARING","OUT_FOR_DELIVERY","DELIVERED"]
sha = lambda t: hashlib.sha256(t.encode()).hexdigest()

def user_for(token):
    with Session() as s:
        u = s.query(User).filter_by(token_hash=sha(token)).first()
    if not u: raise Rule("Invalid token")
    return u

def diet_ok(profile, d):
    raw = str(d["diet"]).lower()
    kind = "veg" if raw in ("true","veg","vegetarian","1") else "egg" if raw in ("egg","eggetarian") else "nonveg"
    want = profile.get("diet", "veg")
    if want == "nonveg": return True
    if want == "eggetarian": return kind in ("veg","egg")
    if want == "jain": return kind == "veg" and str(d["jain"]).lower() in ("true","yes","1")
    return kind == "veg"

def allergens(value):
    if isinstance(value, str): value = value.split(",")
    out = set()
    for a in value or []:
        a = a.strip().lower().replace(" ", "_").replace("-", "_").rstrip("s")
        if a == "nut": out |= {"peanut", "tree_nut"}
        elif a in ("milk", "lactose"): out.add("dairy")
        elif a: out.add(a)
    return out

def check_safe(profile, d):
    has = allergens(d["allergens"]) | ({"egg"} if d["diet"] == "egg" else set())
    bad = has & allergens(profile.get("allergens"))
    if bad: raise Rule(f"Blocked: {d['name']} contains {', '.join(bad)}")
    if not diet_ok(profile, d): raise Rule(f"Blocked: {d['name']} breaks your {profile.get('diet')} diet")

def is_open(r): return str(r["is_open"]).lower() in ("true","yes","1")

def eta(s, profile, r, prep):
    loc = profile.get("location")
    if not loc:  # no address coordinates: use the city centre
        rows = s.query(Restaurant).filter_by(city=r["city"].lower()).all()
        loc = [sum(float(x.data[k]) for x in rows)/len(rows) for k in ("lat","lng")]
    km = math.dist(loc, [float(r["lat"]), float(r["lng"])]) * 111
    return round(float(prep) + km * 3)

def search(u, query="", cuisine="", max_price=None, min_rating=0, max_eta=None, veg_only=False, min_spice=0, max_restaurants=10, max_dishes=5):
    p, out = u.profile, []
    with Session() as s:
        for row in s.query(Restaurant).filter_by(city=p["city"].lower()):
            r = row.data
            if not is_open(r) or float(r["rating"]) < min_rating: continue
            if cuisine.lower() not in str(r["cuisine"]).lower(): continue
            matches = []
            for x in s.query(Dish).filter_by(restaurant_id=row.id):
                d = x.data
                try: check_safe(p, d)
                except Rule: continue
                if query.lower() not in d["name"].lower(): continue
                if (veg_only and d["diet"] != "veg") or int(d["spice"]) < min_spice: continue
                if max_price is not None and float(d["price"]) > max_price: continue
                mins = eta(s, p, r, d["prep"])
                if max_eta is None or mins <= max_eta:
                    matches.append({"dish_id":x.id,"name":d["name"],"price":float(d["price"]),"spice":str(d["spice"]),"eta_min":mins})
            if matches:  # descriptions are never returned, so injected text never reaches the model
                out.append({"restaurant_id":row.id,"name":r["name"],"rating":float(r["rating"]),"dishes":matches if max_dishes is None else matches[:max_dishes]})
    ordered = sorted(out, key=lambda r: -r["rating"])
    return ordered if max_restaurants is None else ordered[:max_restaurants]

def menu(u, restaurant_id):
    with Session() as s:
        out = []
        for x in s.query(Dish).filter_by(restaurant_id=restaurant_id):
            try: check_safe(u.profile, x.data)
            except Rule: continue
            out.append({"dish_id":x.id,"name":x.data["name"],"price":float(x.data["price"]),"spice":str(x.data["spice"])})
        return out

def summary(s, u, items):
    lines, restaurant_map = [], {}
    for dish_id, qty in items.items():
        d = s.get(Dish, dish_id)
        if not d:
            continue
        r = s.get(Restaurant, d.restaurant_id)
        check_safe(u.profile, d.data)
        restaurant_map[r.id] = r.data.get("name", r.id)
        lines.append({
            "dish_id": dish_id,
            "name": d.data["name"],
            "restaurant_id": r.id,
            "restaurant_name": r.data.get("name", r.id),
            "quantity": qty,
            "amount": float(d.data["price"]) * qty,
        })
    total = sum(line["amount"] for line in lines)
    budget = u.profile.get("budget")
    return {
        # Kept for backward compatibility. Multiple restaurants => null.
        "restaurant_id": next(iter(restaurant_map)) if len(restaurant_map) == 1 else None,
        "restaurants": [{"restaurant_id": rid, "name": name} for rid, name in restaurant_map.items()],
        "items": lines,
        "total": total,
        "over_budget": bool(budget and total > budget),
    }


def set_item(u, dish_id, quantity):
    with Session.begin() as s:
        d = s.get(Dish, dish_id)
        if not d:
            raise Rule("No such dish")
        cart = s.get(Cart, u.id) or Cart(user_id=u.id, items={})
        items = dict(cart.items or {})
        if quantity <= 0:
            items.pop(dish_id, None)
        else:
            r = s.get(Restaurant, d.restaurant_id)
            if r.city != u.profile["city"].lower():
                raise Rule("Restaurant is not in your city")
            if not is_open(r.data):
                raise Rule("Restaurant is closed")
            check_safe(u.profile, d.data)
            items[dish_id] = min(quantity, 50)
        cart.items = items
        s.add(cart)
        return summary(s, u, items)


def order_history(u):
    with Session() as s:
        rows = s.query(Order).filter_by(user_id=u.id).order_by(Order.created.desc()).all()
        results = []
        for o in rows:
            status = "CANCELLED" if o.cancelled else STAGES[min(int((time.time()-o.created)//30), 4)]
            results.append({"order_id": o.id, "status": status,
                            "total": o.details["total"], "items": o.details["items"],
                            "restaurants": o.details.get("restaurants", []),
                            "created": o.created})
        return results

def view(u):
    with Session() as s:
        cart = s.get(Cart, u.id)
        return summary(s, u, cart.items if cart else {})

def preview(u, confirm_high_value=False, max_total=None):
    cart = view(u)
    if not cart["items"]: raise Rule("Cart is empty")
    effective_budget = max_total if max_total is not None else u.profile.get("budget")
    if effective_budget is not None and cart["total"] > float(effective_budget):
        raise Rule(f"Cart total Rs {cart['total']} exceeds the requested budget Rs {effective_budget}. Adjust the cart before previewing.")
    if cart["total"] > 2000 and not confirm_high_value:
        raise Rule(f"Total is Rs {cart['total']}, above Rs 2000. Ask the user, then retry with confirm_high_value=true.")
    cid = secrets.token_urlsafe(16)
    with Session.begin() as s:
        s.add(Confirmation(id=cid, user_id=u.id, snapshot=cart, expires=time.time()+600))
    return {"confirmation_id": cid, **cart}

def place(u, confirmation_id):
    current = view(u)
    if not current["items"]:
        raise Rule("Cart is empty")
    with Session.begin() as s:
        c = s.get(Confirmation, confirmation_id)
        if not c or c.user_id != u.id or c.expires < time.time() or c.snapshot != current:
            raise Rule("Invalid, expired or outdated confirmation. Call preview_order again.")
        restaurant_ids = {line["restaurant_id"] for line in current["items"]}
        for rid in restaurant_ids:
            restaurant = s.get(Restaurant, rid)
            if not restaurant or not is_open(restaurant.data):
                raise Rule("A restaurant in this cart is now closed. Please update your cart and preview again.")
        used = s.execute(update(Confirmation).where(Confirmation.id == c.id, Confirmation.used == False).values(used=True))
        if used.rowcount != 1:
            raise Rule("Confirmation already used")
        oid = secrets.token_hex(6)
        s.add(Order(id=oid, user_id=u.id, details=current, created=time.time()))
        cart = s.get(Cart, u.id)
        if cart:
            cart.items = {}
    return track(u, oid)

def track(u, order_id):
    with Session() as s:
        o = s.get(Order, order_id)
    if not o or o.user_id != u.id: raise Rule("Order not found")
    status = "CANCELLED" if o.cancelled else STAGES[min(int((time.time()-o.created)//30), 4)]  # simulator
    return {"order_id": o.id, "status": status, "total": o.details["total"], "items": o.details["items"], "restaurants": o.details.get("restaurants", [])}

def cancel(u, order_id):
    if track(u, order_id)["status"] not in STAGES[:2]: raise Rule("Too late to cancel")
    with Session.begin() as s: s.get(Order, order_id).cancelled = True
    return track(u, order_id)


def smart_meal_plan(u, budget=None, people=1, cuisine="", max_eta=None, max_items=3):
    """Create a safe, budget-bounded shortlist. It never adds items to the cart."""
    budget = float(budget if budget is not None else u.profile.get("budget", 500))
    people = max(1, min(int(people), 8))
    max_items = max(1, min(int(max_items), 5))
    candidates = []
    with Session() as s:
        for row in s.query(Restaurant).filter_by(city=u.profile["city"].lower()):
            r = row.data
            if not is_open(r) or (cuisine and cuisine.lower() not in str(r.get("cuisine", "")).lower()):
                continue
            for dish in s.query(Dish).filter_by(restaurant_id=row.id):
                d = dish.data
                try:
                    check_safe(u.profile, d)
                except Rule:
                    continue
                mins = eta(s, u.profile, r, d.get("prep", 0))
                if max_eta is not None and mins > int(max_eta):
                    continue
                candidates.append({"dish_id": dish.id, "name": d["name"], "price": float(d["price"]),
                    "restaurant_id": row.id, "restaurant_name": r["name"], "rating": float(r["rating"]),
                    "eta_min": mins, "cuisine": r.get("cuisine", "")})
    # Favor highly rated, quicker choices; keep the plan within the total budget.
    candidates.sort(key=lambda x: (-x["rating"], x["eta_min"], x["price"]))
    chosen, total, seen_restaurants = [], 0.0, set()
    for item in candidates:
        if len(chosen) >= max_items:
            break
        if item["dish_id"] in {x["dish_id"] for x in chosen}:
            continue
        if total + item["price"] > budget:
            continue
        # Prefer restaurant diversity but allow a second dish if the budget is tight.
        if item["restaurant_id"] in seen_restaurants and len(candidates) > max_items:
            continue
        chosen.append(item); total += item["price"]; seen_restaurants.add(item["restaurant_id"])
    return {"budget": budget, "people": people, "items": chosen, "total": round(total, 2),
            "remaining": round(budget-total, 2), "message": "Suggestions are based on your saved diet/allergen profile, open restaurants, ratings and ETA. No items were added to your cart." if chosen else "No safe dishes fit these constraints. Try increasing the budget or ETA."}

def budget_alternatives(u):
    """Return safe, lower-priced swaps for each current cart line."""
    cart = view(u)
    results = []
    with Session() as s:
        for line in cart["items"]:
            original = s.get(Dish, line["dish_id"])
            if not original:
                continue
            original_kind = str(original.data.get("diet", "veg")).lower()
            options = []
            for row in s.query(Restaurant).filter_by(city=u.profile["city"].lower()):
                if not is_open(row.data):
                    continue
                for candidate in s.query(Dish).filter_by(restaurant_id=row.id):
                    if candidate.id == original.id or float(candidate.data["price"]) >= float(original.data["price"]):
                        continue
                    if str(candidate.data.get("diet", "veg")).lower() != original_kind:
                        continue
                    try:
                        check_safe(u.profile, candidate.data)
                    except Rule:
                        continue
                    options.append({"dish_id": candidate.id, "name": candidate.data["name"],
                        "price": float(candidate.data["price"]), "restaurant_id": row.id,
                        "restaurant_name": row.data["name"],
                        "saving": round((float(original.data["price"])-float(candidate.data["price"]))*line["quantity"], 2)})
            options.sort(key=lambda x: (x["price"], x["restaurant_name"]))
            results.append({"current": line, "alternatives": options[:4]})
    return {"current_total": cart["total"], "budget": u.profile.get("budget"),
            "over_budget": cart["over_budget"], "suggestions": results,
            "note": "Alternatives preserve the original veg/egg/non-veg category and are revalidated for allergens and diet when added."}
