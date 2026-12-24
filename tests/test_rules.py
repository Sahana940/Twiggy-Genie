import os, tempfile
os.environ["DATABASE_URL"] = "sqlite:///" + tempfile.mktemp()
import json, pytest
from app import core
from app.seed import seed
from app.db import Session, User
seed()
D = json.load(open("data/dishes.json")); R = {r["id"]: r for r in json.load(open("data/restaurants.json"))}
def user(uid, city, **p): return User(id=uid, profile={"city": city, "diet": "nonveg", "allergens": [], **p})
def first(f): return next(d for d in D if R[d["restaurant_id"]]["is_open"] and f(d))
city = lambda d: R[d["restaurant_id"]]["city"]

def test_allergen_and_diet_blocked():
    d = first(lambda d: "peanut" in d["allergens"])
    with pytest.raises(core.Rule): core.set_item(user(1, city(d), allergens=["nuts"]), d["id"], 1)
    d = first(lambda d: d["veg_type"] == "nonveg")
    with pytest.raises(core.Rule): core.set_item(user(2, city(d), diet="veg"), d["id"], 1)

def test_closed_restaurant():
    d = next(d for d in D if not R[d["restaurant_id"]]["is_open"])
    with pytest.raises(core.Rule): core.set_item(user(3, city(d)), d["id"], 1)

def test_confirmation_required():
    d = first(lambda d: True); u = user(4, city(d))
    core.set_item(u, d["id"], 1)
    with pytest.raises(core.Rule): core.place(u, "made-up")
    cid = core.preview(u)["confirmation_id"]
    core.set_item(u, d["id"], 2)
    with pytest.raises(core.Rule): core.place(u, cid)  # cart changed

def test_cart_accepts_dishes_from_multiple_restaurants():
    open_dishes = [d for d in D if R[d["restaurant_id"]]["is_open"]]
    pair = None
    for a in open_dishes:
        for b in open_dishes:
            if a["restaurant_id"] != b["restaurant_id"] and city(a) == city(b):
                pair = (a, b)
                break
        if pair:
            break
    assert pair is not None
    a, b = pair
    u = user(5, city(a))
    core.set_item(u, a["id"], 1)
    cart = core.set_item(u, b["id"], 2)
    assert len(cart["restaurants"]) == 2
    assert len(cart["items"]) == 2
    assert cart["total"] == pytest.approx(float(a["price"]) + 2 * float(b["price"]))


def test_order_history_includes_multi_restaurant_order():
    open_dishes = [d for d in D if R[d["restaurant_id"]]["is_open"]]
    pair = next((a, b) for a in open_dishes for b in open_dishes
                if a["restaurant_id"] != b["restaurant_id"] and city(a) == city(b))
    a, b = pair
    u = user(6, city(a))
    core.set_item(u, a["id"], 1)
    core.set_item(u, b["id"], 1)
    confirmation = core.preview(u)["confirmation_id"]
    placed = core.place(u, confirmation)
    history = core.order_history(u)
    assert history[0]["order_id"] == placed["order_id"]
    assert len(history[0]["restaurants"]) == 2
    assert len(history[0]["items"]) == 2


def test_smart_meal_plan_respects_budget_and_profile():
    u = user(7, "bengaluru", diet="veg", allergens=[], budget=500)
    plan = core.smart_meal_plan(u, budget=500, people=2, max_items=3)
    assert plan["total"] <= 500
    assert len(plan["items"]) <= 3
    assert all(item["restaurant_id"] and item["dish_id"] for item in plan["items"])

def test_budget_alternatives_are_cheaper_and_safe():
    d = first(lambda d: d["veg_type"] == "veg")
    u = user(8, city(d), diet="veg", allergens=[], budget=500)
    core.set_item(u, d["id"], 1)
    result = core.budget_alternatives(u)
    group = next(x for x in result["suggestions"] if x["current"]["dish_id"] == d["id"])
    assert all(x["price"] < float(d["price"]) for x in group["alternatives"])
