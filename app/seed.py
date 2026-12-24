import json, pathlib
from .db import Base, engine, Session, Restaurant, Dish

# our name -> dataset column (see data/README.md)
R = {"id":"id","name":"name","city":"city","lat":"lat","lng":"lng","rating":"rating","cuisine":"cuisine","is_open":"is_open"}
D = {"id":"id","restaurant_id":"restaurant_id","name":"name","price":"price","diet":"veg_type","jain":"jain_friendly",
     "allergens":"allergens","spice":"spice_level","prep":"prep_minutes"}

def pick(row, mapping):
    missing = [v for v in mapping.values() if v not in row]
    if missing:  # fail loudly: a wrong allergen column must never pass silently
        raise SystemExit(f"Missing columns {missing}. Dataset has: {list(row)}")
    return {k: row[v] for k, v in mapping.items()}

def seed():
    Base.metadata.create_all(engine)
    with Session.begin() as s:
        if s.query(Dish).first(): return
        load = lambda n: json.loads(pathlib.Path(f"data/{n}.json").read_text(encoding="utf-8"))
        for row in load("restaurants"):
            r = pick(row, R)
            s.add(Restaurant(id=str(r["id"]), city=r["city"].lower(), data=r))
        for row in load("dishes"):
            d = pick(row, D)
            s.add(Dish(id=str(d["id"]), restaurant_id=str(d["restaurant_id"]), data=d))
