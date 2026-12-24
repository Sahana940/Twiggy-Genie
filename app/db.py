import os
from sqlalchemy import create_engine, Column, Integer, String, JSON, Float, Boolean
from sqlalchemy.orm import declarative_base, sessionmaker

url = os.getenv("DATABASE_URL", "sqlite:///genie.db").replace("postgresql://", "postgresql+psycopg://")
engine = create_engine(url, pool_pre_ping=True)
Session = sessionmaker(engine, expire_on_commit=False)
Base = declarative_base()

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    email = Column(String, unique=True)
    password = Column(String)
    token_hash = Column(String, index=True)
    profile = Column(JSON)

class Restaurant(Base):
    __tablename__ = "restaurants"
    id = Column(String, primary_key=True)
    city = Column(String, index=True)
    data = Column(JSON)

class Dish(Base):
    __tablename__ = "dishes"
    id = Column(String, primary_key=True)
    restaurant_id = Column(String, index=True)
    data = Column(JSON)

class Cart(Base):
    __tablename__ = "carts"
    user_id = Column(Integer, primary_key=True)
    items = Column(JSON)  # {dish_id: quantity}

class Confirmation(Base):
    __tablename__ = "confirmations"
    id = Column(String, primary_key=True)
    user_id = Column(Integer)
    snapshot = Column(JSON)
    expires = Column(Float)
    used = Column(Boolean, default=False)

class Chat(Base):
    __tablename__ = "chats"
    user_id = Column(Integer, primary_key=True)
    messages = Column(JSON)
    pending = Column(JSON)

class Order(Base):
    __tablename__ = "orders"
    id = Column(String, primary_key=True)
    user_id = Column(Integer, index=True)
    details = Column(JSON)
    created = Column(Float)
    cancelled = Column(Boolean, default=False)
