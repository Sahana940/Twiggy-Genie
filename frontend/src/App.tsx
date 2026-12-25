import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Link, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight, Bot, Check, ChefHat, Clock3, Compass, Leaf, LogOut, MapPin,
  MessageCircle, Minus, Plus, Search, Send, ShieldCheck, ShoppingBag, Sparkles,
  Star, Trash2, UserRound, Utensils, X, SlidersHorizontal
} from "lucide-react";
import { clearToken, getToken, request, saveToken, streamChat } from "./services/api";

type Dish = { dish_id: string; name: string; price: number; spice: string; eta_min?: number };
type Restaurant = { restaurant_id: string; name: string; rating: number; dishes: Dish[] };
type CartLine = { dish_id:string; name:string; restaurant_id:string; restaurant_name:string; quantity:number; amount:number };
type Cart = { restaurant_id: string | null; restaurants?: {restaurant_id:string;name:string}[]; items: CartLine[]; total: number; over_budget: boolean };
type ChatMessage = { role: "user" | "assistant" | "tool"; text: string; tool?: string };

function Shell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const logout = () => { clearToken(); navigate("/login"); };
  return <div className="app-shell">
    <aside className="sidebar">
      <Link to="/" className="brand"><span className="brand-mark">t</span><span>twiggy<span className="brand-light">genie</span></span></Link>
      <div className="side-label">WORKSPACE</div>
      <Link to="/dashboard" className="nav-link"><MessageCircle size={18}/> Genie assistant</Link>
      <Link to="/discover" className="nav-link"><Compass size={18}/> Discover food</Link>
      <Link to="/orders" className="nav-link"><ShoppingBag size={18}/> Your orders</Link>
      <Link to="/profile" className="nav-link"><UserRound size={18}/> Profile & budget</Link>
      <Link to="/planner" className="nav-link"><ChefHat size={18}/> Smart meal planner</Link>
      <div className="side-spacer"/>
      <div className="safety-note"><ShieldCheck size={17}/><div><b>Safety first</b><span>Your food preferences are protected.</span></div></div>
      <button className="nav-link logout" onClick={logout}><LogOut size={18}/> Sign out</button>
      <div className="profile-mini"><div className="avatar">G</div><div><b>Guest foodie</b><span>Personal account</span></div></div>
    </aside>
    <main className="main-area">{children}</main>
  </div>;
}

function Landing() {
  return <div className="landing">
    <nav className="landing-nav"><Link to="/" className="brand"><span className="brand-mark">t</span><span>twiggy<span className="brand-light">genie</span></span></Link><div className="nav-actions"><a href="#how">How it works</a><Link to="/login" className="text-link">Log in</Link><Link to="/signup" className="button button-dark">Get started <ArrowRight size={16}/></Link></div></nav>
    <section className="hero">
      <div className="hero-copy">
        <div className="eyebrow"><Sparkles size={15}/> FOOD ORDERING, REIMAGINED</div>
        <h1>Your cravings.<br/><em>Our intelligence.</em></h1>
        <p>Tell Genie what you're in the mood for. We'll find food that fits your taste, budget and dietary needs — then let you stay in control.</p>
        <div className="hero-actions"><Link to="/signup" className="button button-dark button-large">Order with Genie <ArrowRight size={18}/></Link><a className="text-link" href="#how">See how it works <ArrowRight size={15}/></a></div>
        <div className="hero-proof"><div className="proof-avatars"><span>🥗</span><span>🍜</span><span>🥘</span></div><span><b>Thoughtful food choices</b><br/>Built around your preferences</span></div>
      </div>
      <div className="hero-art">
        <div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/>
        <div className="food-card food-card-main"><img src="https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=900&q=85" alt="Freshly prepared food"/><div className="food-card-bottom"><div><b>Made for your mood</b><span>Fresh picks, smartly matched</span></div><span className="rating-pill"><Star size={13} fill="currentColor"/> 4.9</span></div></div>
        <div className="floating-chip chip-top"><span className="chip-icon green"><Leaf size={17}/></span><div><b>Diet-aware</b><small>Your preferences matter</small></div></div>
        <div className="floating-chip chip-bottom"><span className="chip-icon orange"><Clock3 size={17}/></span><div><b>Smart delivery</b><small>ETA checked before you order</small></div></div>
      </div>
    </section>
    <section className="feature-strip"><div><ShieldCheck/><b>Safety built in</b><span>Allergen-aware ordering</span></div><div><Bot/><b>AI that listens</b><span>Natural conversations</span></div><div><ShoppingBag/><b>You stay in control</b><span>Confirm before every order</span></div></section>
    <section id="how" className="how-section"><div className="section-kicker">SIMPLE BY DESIGN</div><h2>Good food. Fewer steps.</h2><div className="how-grid"><article><span>01</span><h3>Tell Genie</h3><p>Share your cravings, dietary preferences and budget in plain language.</p></article><article><span>02</span><h3>Explore your picks</h3><p>Genie checks menus, ingredients, availability and estimated delivery time.</p></article><article><span>03</span><h3>Confirm & enjoy</h3><p>Review your cart and give a clear yes before your order is placed.</p></article></div></section>
    <footer className="footer"><Link to="/" className="brand"><span className="brand-mark">t</span><span>twiggy<span className="brand-light">genie</span></span></Link><span>Food that fits you. © 2026 Twiggy Genie.</span></footer>
  </div>;
}

function AuthPage({ mode }: { mode: "login" | "signup" }) {
  const nav = useNavigate();
  const [email,setEmail] = useState(""); const [password,setPassword] = useState("");
  const [city,setCity] = useState("Bengaluru"); const [diet,setDiet] = useState("veg");
  const [allergens,setAllergens] = useState(""); const [budget,setBudget] = useState("500");
  const [error,setError] = useState(""); const [busy,setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const data = mode === "signup"
        ? await request("/api/signup",{method:"POST",body:JSON.stringify({email,password,profile:{diet,allergens:allergens.split(",").map(x=>x.trim()).filter(Boolean),city,budget:Number(budget),address:""}})})
        : await request("/api/login",{method:"POST",body:JSON.stringify({email,password})});
      saveToken(data.token); nav("/dashboard");
    } catch(err:any) { setError(err.message); } finally { setBusy(false); }
  }
  return <div className="auth-page"><Link to="/" className="brand"><span className="brand-mark">t</span><span>twiggy<span className="brand-light">genie</span></span></Link><div className="auth-card"><div className="section-kicker">{mode === "signup" ? "A BETTER WAY TO ORDER" : "WELCOME BACK"}</div><h1>{mode === "signup" ? "Let's get to know you." : "Good to see you again."}</h1><p>{mode === "signup" ? "A few details help Genie make smarter, safer picks." : "Your next delicious decision is just a chat away."}</p>
    <form onSubmit={submit}><label>Email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
    {mode === "signup" && <><div className="form-row"><label>City<select value={city} onChange={e=>setCity(e.target.value)}>{["Bengaluru","Mumbai","Delhi","Hyderabad","Chennai","Pune"].map(c=><option key={c}>{c}</option>)}</select></label><label>Food preference<select value={diet} onChange={e=>setDiet(e.target.value)}><option value="veg">Vegetarian</option><option value="jain">Jain</option><option value="eggetarian">Eggetarian</option><option value="nonveg">Non-vegetarian</option></select></label></div><label>Allergens <span className="muted">(comma separated)</span><input value={allergens} onChange={e=>setAllergens(e.target.value)} placeholder="peanut, dairy"/></label><label>Default budget (₹)<input type="number" min="1" value={budget} onChange={e=>setBudget(e.target.value)}/></label></>}
    {error && <div className="error-box">{error}</div>}<button className="button button-dark button-full" disabled={busy}>{busy ? "Please wait..." : mode === "signup" ? "Create my account" : "Log in"} <ArrowRight size={17}/></button></form>
    <div className="auth-switch">{mode === "signup" ? "Already have an account?" : "New to Twiggy Genie?"} <Link to={mode === "signup" ? "/login" : "/signup"}>{mode === "signup" ? "Log in" : "Create an account"}</Link></div></div><div className="auth-foot"><ShieldCheck size={15}/> Your dietary preferences stay attached to your account.</div></div>;
}

function Dashboard() {
  const [cart,setCart] = useState<Cart>({restaurant_id:null,items:[],total:0,over_budget:false});
  const [messages,setMessages] = useState<ChatMessage[]>([{role:"assistant",text:"Hey there! I'm Genie, your personal food companion. Tell me what you're craving, and I'll find options that fit your preferences."}]);
  const [text,setText] = useState(""); const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const [previewData,setPreviewData] = useState<any>(null);
  const [checkoutBusy,setCheckoutBusy] = useState(false);
  const [budget,setBudget] = useState("500");
  const [budgetSaving,setBudgetSaving] = useState(false);
  async function refreshCart(){ try { setCart(await request<Cart>("/api/cart")); } catch {} }
  useEffect(()=>{ refreshCart(); request<any>("/api/profile").then(p=>setBudget(String(p.budget ?? 500))).catch(()=>{}); },[]);
  async function saveBudget() {
    const value=Number(budget);
    if (!Number.isFinite(value) || value <= 0) { setNotice("Enter a budget greater than ₹0."); return; }
    setBudgetSaving(true); setNotice("");
    try { await request("/api/profile/budget", {method:"PATCH", body:JSON.stringify({budget:value})}); await refreshCart(); setNotice(`Your spending budget is now ₹${value.toFixed(0)}.`); }
    catch(e:any) { setNotice(e.message || "Could not update budget."); }
    finally { setBudgetSaving(false); }
  }
  async function send(value=text) {
    if (!value.trim() || busy) return;
    setMessages(m=>[...m,{role:"user",text:value}]); setText(""); setBusy(true); setNotice("");
    let assistantText = "";
    try {
      await streamChat(value,(ev)=>{
        if(ev.type==="tool") setMessages(m=>[...m,{role:"tool",text:JSON.stringify(ev.data.result),tool:ev.data.name}]);
        if(ev.type==="text"){ assistantText=ev.data; setMessages(m=>[...m,{role:"assistant",text:ev.data}]); }
        if(ev.type==="done"){ setCart(ev.data.cart); }
      });
    } catch(e:any) { setNotice(e.message || "Something went wrong"); }
    finally { setBusy(false); await refreshCart(); }
  }
  async function setQuantity(id:string,quantity:number) {
    try { const c=await request<Cart>(`/api/cart/${id}?quantity=${quantity}`,{method:"PUT"}); setCart(c); }
    catch(e:any){setNotice(e.message);}
  }
  async function preview() {
    setNotice("");
    try {
      const data = await request<any>("/api/orders/preview", {method:"POST"});
      setPreviewData(data);
    } catch (e:any) { setNotice(e.message || "Could not prepare order preview"); }
  }
  async function placeOrder() {
    if (!previewData?.confirmation_id || checkoutBusy) return;
    setCheckoutBusy(true);
    try {
      const placed = await request<any>(`/api/orders?confirmation_id=${encodeURIComponent(previewData.confirmation_id)}`, {method:"POST"});
      setPreviewData(null);
      await refreshCart();
      setMessages(m=>[...m,{role:"assistant",text:`Your order ${placed.order_id} has been placed successfully! You can track it in Your orders.`}]);
      window.location.href = `/orders?order=${encodeURIComponent(placed.order_id)}`;
    } catch(e:any) { setNotice(e.message || "Could not place order"); }
    finally { setCheckoutBusy(false); }
  }
  return <Shell><header className="topbar"><div><span className="top-eyebrow">YOUR PERSONAL FOOD SPACE</span><h1>Good afternoon, foodie <span>✳</span></h1></div><div className="top-location"><MapPin size={16}/> Bengaluru <span className="online-dot"/></div></header>
    <div className="dashboard-grid"><section className="chat-card"><div className="chat-heading"><div className="genie-avatar"><Bot/></div><div><b>Genie assistant</b><span><i className="online-dot"/> Ready to help you decide</span></div><span className="ai-tag"><Sparkles size={13}/> AI POWERED</span></div>
      <div className="chat-body">{messages.map((m,i)=><div key={i} className={`message-row ${m.role}`}><div className="message-avatar">{m.role==="assistant"?<Bot size={16}/>:m.role==="tool"?<Check size={15}/>: "Y"}</div><div className="message-content">{m.role==="tool"?<details className="tool-event"><summary><span className="tool-dot"/> {m.tool} <span>completed</span></summary><pre>{m.text}</pre></details>:<div className="bubble">{m.text}</div>}</div></div>)}{busy&&<div className="typing"><span/><span/><span/> Genie is thinking</div>}</div>
      <div className="suggestions"><span>TRY ASKING</span>{["Spicy veg under ₹300","Jain food, mild spice","Something quick under 30 min"].map(s=><button key={s} onClick={()=>send(s)}>{s}</button>)}</div>
      {notice&&<div className="notice">{notice}</div>}<form className="chat-input" onSubmit={e=>{e.preventDefault();send();}}><input value={text} onChange={e=>setText(e.target.value)} placeholder="Tell Genie what you're craving..." disabled={busy}/><button className="send-button" disabled={busy||!text.trim()}><Send size={18}/></button></form>
    </section>
    <aside className="cart-card"><div className="cart-title"><div><span className="top-eyebrow">YOUR SELECTION</span><h2>Cart <span className="count-pill">{cart.items.reduce((sum,item)=>sum+item.quantity,0)}</span></h2></div><ShoppingBag size={21}/></div>
      <div className="budget-manager"><div><b>My spending budget</b><small>Set the maximum cart total you want to spend.</small></div><div className="budget-edit"><span>₹</span><input aria-label="Spending budget in rupees" type="number" min="1" max="100000" step="1" value={budget} onChange={e=>setBudget(e.target.value)}/><button onClick={saveBudget} disabled={budgetSaving}>{budgetSaving?"Saving…":"Save"}</button></div>{cart.total>Number(budget)&&<small className="budget-warning">Your cart is ₹{(cart.total-Number(budget)).toFixed(0)} over budget. Remove items or increase your budget.</small>}</div>
      {cart.items.length===0?<div className="empty-cart"><div className="empty-icon"><ShoppingBag size={25}/></div><b>Your cart is waiting</b><span>Ask Genie to find something delicious. Your picks will show up here.</span></div>:<><div className="cart-items">{cart.items.map(item=><div className="cart-line" key={item.dish_id}><div className="dish-thumb"><Utensils size={17}/></div><div className="cart-line-info"><b>{item.name}</b><span>{item.restaurant_name} · ₹{item.amount/item.quantity} each</span><div className="qty-control"><button onClick={()=>setQuantity(item.dish_id,item.quantity-1)}><Minus size={12}/></button><span>{item.quantity}</span><button onClick={()=>setQuantity(item.dish_id,item.quantity+1)}><Plus size={12}/></button></div></div><strong>₹{item.amount}</strong></div>)}</div><div className="cart-total"><span>Subtotal</span><b>₹{cart.total.toFixed(0)}</b></div><button className="button button-dark button-full" onClick={preview} disabled={cart.over_budget}>Review order <ArrowRight size={16}/></button></>}
      <div className="cart-safety"><ShieldCheck size={16}/><span>We'll check your dietary preferences again before checkout.</span></div>
    </aside></div>
    {previewData && <div className="modal-backdrop" role="presentation"><section className="checkout-modal" role="dialog" aria-modal="true" aria-labelledby="checkout-title"><button className="modal-close" onClick={()=>setPreviewData(null)} aria-label="Close"><X/></button><span className="top-eyebrow">FINAL CHECK</span><h2 id="checkout-title">Review your order</h2><p>Items from all selected restaurants are included below.</p><div className="checkout-items">{previewData.items.map((item:CartLine)=><div className="checkout-line" key={item.dish_id}><div><b>{item.name}</b><small>{item.restaurant_name} · Qty {item.quantity}</small></div><strong>₹{item.amount.toFixed(0)}</strong></div>)}</div><div className="checkout-total"><span>Total</span><b>₹{Number(previewData.total).toFixed(0)}</b></div><p className="checkout-consent">By selecting Place order, you confirm this exact order.</p><button className="button button-dark button-full" disabled={checkoutBusy} onClick={placeOrder}>{checkoutBusy?"Placing order...":"Confirm & place order"} <ArrowRight size={16}/></button></section></div>}
    <section className="bottom-prompt"><div><div className="prompt-icon"><Sparkles/></div><div><b>Not sure what to eat?</b><span>Let Genie surprise you with something that fits.</span></div></div><button onClick={()=>send("Surprise me with a popular dish that fits my profile and budget.")}>Surprise me <ArrowRight size={16}/></button></section>
  </Shell>;
}

function Discover() {
  const [query,setQuery]=useState(""); const [rows,setRows]=useState<Restaurant[]>([]); const [loading,setLoading]=useState(false); const [error,setError]=useState("");
  const [cart,setCart]=useState<Cart>({restaurant_id:null,items:[],total:0,over_budget:false});
  const [page,setPage]=useState(1); const [expanded,setExpanded]=useState<Record<string,boolean>>({});
  const pageSize=9;
  async function refreshCart(){try{setCart(await request<Cart>("/api/cart"));}catch{}}
  async function search(e?:FormEvent){e?.preventDefault();setLoading(true);setError("");try{const data=await request<Restaurant[]>(`/api/search?query=${encodeURIComponent(query)}`);setRows(data);setPage(1);setExpanded({});}catch(err:any){setError(err.message);}finally{setLoading(false);}}
  useEffect(()=>{search();refreshCart();},[]);
  async function add(id:string){
    try { const existing=cart.items.find(x=>x.dish_id===id); const updated=await request<Cart>(`/api/cart/${id}?quantity=${(existing?.quantity||0)+1}`,{method:"PUT"}); setCart(updated); setError("Added to your cart."); }
    catch(e:any){setError(e.message);}
  }
  async function changeQuantity(id:string,quantity:number){try{setCart(await request<Cart>(`/api/cart/${id}?quantity=${quantity}`,{method:"PUT"}));}catch(e:any){setError(e.message);}}
  const count=cart.items.reduce((sum,item)=>sum+item.quantity,0);
  const totalDishes=rows.reduce((total,r)=>total+r.dishes.length,0);
  const pageCount=Math.max(1,Math.ceil(rows.length/pageSize));
  const visibleRows=rows.slice((page-1)*pageSize,page*pageSize);
  return <Shell><header className="topbar"><div><span className="top-eyebrow">A LITTLE FOOD INSPIRATION</span><h1>Find your next favourite.</h1></div><Link to="/dashboard" className="button button-dark">Cart ({count}) <ShoppingBag size={16}/></Link></header>
    <div className="discover-head"><form className="search-bar" onSubmit={search}><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search dishes, cravings or ingredients"/><button className="button button-dark" disabled={loading}>{loading?"Searching…":"Search"}</button></form>
      <p>Browse every open restaurant and its full menu in your selected city. Your saved dietary and allergen preferences are applied automatically. You can mix dishes from different restaurants.</p>
      <div className="catalog-toolbar"><b>{rows.length} restaurants</b><span>{totalDishes} matching dishes</span><span>Showing {rows.length?((page-1)*pageSize+1):0}–{Math.min(page*pageSize,rows.length)} of {rows.length}</span></div>
    </div>
    {error&&<div className="notice">{error}</div>}
    {loading?<div className="loading">Finding all available restaurants and menus…</div>:rows.length===0?<div className="empty-cart"><b>No matching restaurants or dishes found.</b><span>Try another search or update your city and dietary preferences in Profile & budget.</span></div>:<>
      <div className="restaurant-grid">{visibleRows.map(r=>{const isExpanded=!!expanded[r.restaurant_id];const visibleDishes=isExpanded?r.dishes:r.dishes.slice(0,8);return <article className="restaurant-card" key={r.restaurant_id}>
        <div className="restaurant-photo"><img src="https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=700&q=80" alt={`Food from ${r.name}`}/><span className="rating-pill"><Star size={13} fill="currentColor"/> {r.rating}</span></div>
        <div className="restaurant-content"><span className="restaurant-id">{r.restaurant_id}</span><h3>{r.name}</h3><div className="menu-summary">{r.dishes.length} menu items available</div>
          <div className="dish-list">{visibleDishes.map(d=>{const qty=cart.items.find(x=>x.dish_id===d.dish_id)?.quantity||0;return <div className="dish-row" key={d.dish_id}><div><b>{d.name}</b><span>₹{d.price} · {d.eta_min??"—"} min</span></div>{qty===0?<button onClick={()=>add(d.dish_id)} aria-label={`Add ${d.name} from ${r.name}`} title="Add to cart"><Plus size={16}/></button>:<div className="qty-control"><button onClick={()=>changeQuantity(d.dish_id,qty-1)} aria-label={`Decrease ${d.name}`}><Minus size={12}/></button><b>{qty}</b><button onClick={()=>changeQuantity(d.dish_id,qty+1)} aria-label={`Increase ${d.name}`}><Plus size={12}/></button></div>}</div>})}</div>
          {r.dishes.length>8&&<button className="show-menu-button" onClick={()=>setExpanded(old=>({...old,[r.restaurant_id]:!isExpanded}))}>{isExpanded?"Show fewer dishes":"View full menu"} <span>{isExpanded?"−":"+"}</span></button>}
        </div></article>})}</div>
      {pageCount>1&&<nav className="catalog-pagination" aria-label="Restaurant pages"><button disabled={page===1} onClick={()=>{setPage(p=>p-1);window.scrollTo({top:0,behavior:"smooth"});}}>Previous</button><span>Page {page} of {pageCount}</span><button disabled={page===pageCount} onClick={()=>{setPage(p=>p+1);window.scrollTo({top:0,behavior:"smooth"});}}>Next</button></nav>}
    </>}
  </Shell>;
}

function Orders() {
  const [orderId,setOrderId]=useState(()=>new URLSearchParams(window.location.search).get("order")||"");
  const [order,setOrder]=useState<any>(null); const [orders,setOrders]=useState<any[]>([]); const [error,setError]=useState("");
  const stages=["PLACED","ACCEPTED","PREPARING","OUT_FOR_DELIVERY","DELIVERED"];
  async function loadOrders(){try{const data=await request<any[]>("/api/orders");setOrders(data);setOrder((previous: any)=>{const wanted=previous?.order_id||orderId||new URLSearchParams(window.location.search).get("order");return wanted?data.find(x=>x.order_id===wanted)||previous:previous;});}catch(e:any){setError(e.message);}}
  async function track(e?:FormEvent){e?.preventDefault();try{setOrder(await request(`/api/orders/${encodeURIComponent(orderId)}`));setError("");}catch(e:any){setError(e.message);setOrder(null);}}
  useEffect(()=>{loadOrders();const timer=window.setInterval(loadOrders,10000);return()=>window.clearInterval(timer);},[]);
  return <Shell><header className="topbar"><div><span className="top-eyebrow">THE GOOD STUFF IS ON ITS WAY</span><h1>Your orders.</h1></div></header><div className="orders-panel"><h2>Track an order</h2><p>Choose one of your recent orders or enter its order ID.</p><form className="search-bar" onSubmit={track}><input value={orderId} onChange={e=>setOrderId(e.target.value)} placeholder="Enter order ID" required/><button className="button button-dark">Track order</button></form>{error&&<div className="error-box">{error}</div>}{order&&<div className="order-status"><div className="order-status-head"><div><span className="top-eyebrow">ORDER #{order.order_id}</span><h3>{order.status.replaceAll("_"," ")}</h3></div><b>₹{order.total}</b></div>{order.items?.map((item:any)=><p key={item.dish_id}>{item.name} × {item.quantity} — {item.restaurant_name}</p>)}<div className="timeline">{stages.map((s,i)=><div className={`timeline-step ${stages.indexOf(order.status)>=i?"complete":""}`} key={s}><span>{stages.indexOf(order.status)>=i?<Check size={14}/>:i+1}</span><small>{s.replaceAll("_"," ")}</small></div>)}</div><small className="muted">Status refreshes automatically every 10 seconds.</small></div>}<h2 className="recent-orders-title">Recent orders</h2>{orders.length===0?<p>No orders yet. Your confirmed orders will appear here.</p>:orders.map(o=><button className="recent-order" key={o.order_id} onClick={()=>{setOrderId(o.order_id);setOrder(o);}}><span><b>#{o.order_id}</b><small>{o.items?.length||0} item(s) · ₹{o.total}</small></span><strong>{o.status.replaceAll("_"," ")}</strong></button>)}</div></Shell>;
}

function Profile() {
  const [profile,setProfile]=useState<any>(null); const [budget,setBudget]=useState("500"); const [error,setError]=useState(""); const [saved,setSaved]=useState(""); const [saving,setSaving]=useState(false);
  useEffect(()=>{request<any>("/api/profile").then(p=>{setProfile(p);setBudget(String(p.budget ?? 500));}).catch(e=>setError(e.message));},[]);
  async function save(){const value=Number(budget);if(!Number.isFinite(value)||value<=0){setError("Enter a budget greater than ₹0.");return;}setSaving(true);setError("");setSaved("");try{await request("/api/profile/budget",{method:"PATCH",body:JSON.stringify({budget:value})});setSaved(`Your budget has been updated to ₹${value.toFixed(0)}.`);setProfile((p:any)=>({...p,budget:value}));}catch(e:any){setError(e.message);}finally{setSaving(false);}}
  return <Shell><header className="topbar"><div><span className="top-eyebrow">YOUR PREFERENCES</span><h1>Your profile.</h1></div><UserRound/></header><div className="orders-panel profile-settings"><h2>Spending budget</h2><p>Change your default maximum cart total whenever you need. Genie and checkout will use this amount.</p><label className="budget-profile-label">Maximum cart budget (₹)<input type="number" min="1" max="100000" value={budget} onChange={e=>setBudget(e.target.value)}/></label><button className="button button-dark" onClick={save} disabled={saving}>{saving?"Saving…":"Save budget"}</button>{saved&&<div className="success-note">{saved}</div>}{error&&<div className="error-box">{error}</div>}{profile&&<p className="muted">Current diet: {profile.diet} · City: {profile.city}</p>}</div></Shell>;
}

function SmartPlanner() {
  const [budget,setBudget]=useState("500"); const [people,setPeople]=useState("2");
  const [cuisine,setCuisine]=useState(""); const [maxEta,setMaxEta]=useState("60");
  const [plan,setPlan]=useState<any>(null); const [alternatives,setAlternatives]=useState<any>(null);
  const [busy,setBusy]=useState(false); const [message,setMessage]=useState("");
  async function generate(e?:FormEvent){e?.preventDefault();setBusy(true);setMessage("");try{const p=await request<any>("/api/meal-plan",{method:"POST",body:JSON.stringify({budget:Number(budget),people:Number(people),cuisine,max_eta:maxEta?Number(maxEta):null,max_items:3})});setPlan(p);}catch(err:any){setMessage(err.message);}finally{setBusy(false);}}
  async function add(dishId:string){try{const current=await request<Cart>("/api/cart");const quantity=(current.items.find(x=>x.dish_id===dishId)?.quantity||0)+1;await request(`/api/cart/${dishId}?quantity=${quantity}`,{method:"PUT"});setMessage("Added to your cart. You can continue mixing dishes from other restaurants.");}catch(err:any){setMessage(err.message);}}
  async function loadAlternatives(){try{setAlternatives(await request<any>("/api/cart/alternatives"));}catch(err:any){setMessage(err.message);}}
  async function swap(oldId:string,option:any,qty:number){try{await request(`/api/cart/${option.dish_id}?quantity=${qty}`,{method:"PUT"});await request(`/api/cart/${oldId}?quantity=0`,{method:"PUT"});setMessage(`Replaced with ${option.name}. Your cart has been updated.`);await loadAlternatives();}catch(err:any){setMessage(err.message);}}
  return <Shell><header className="topbar"><div><span className="top-eyebrow">PERSONALIZED FOOD INTELLIGENCE</span><h1>Plan a meal that fits.</h1></div><span className="ai-tag"><Sparkles size={13}/> SMART PLANNER</span></header>
    <div className="planner-layout"><section className="planner-card"><div className="planner-intro"><div className="planner-icon"><ChefHat/></div><div><h2>Your meal, thoughtfully planned.</h2><p>Genie filters the live menu using your saved diet and allergen profile, then ranks open restaurants by rating and estimated delivery time. People is planning context; choose quantities in your cart for actual portions.</p></div></div>
      <form className="planner-form" onSubmit={generate}><label>Total budget (₹)<input type="number" min="1" max="100000" value={budget} onChange={e=>setBudget(e.target.value)}/></label><label>People<select value={people} onChange={e=>setPeople(e.target.value)}><option value="1">1 person</option><option value="2">2 people</option><option value="3">3 people</option><option value="4">4 people</option><option value="5">5 people</option><option value="6">6 people</option><option value="7">7 people</option><option value="8">8 people</option></select></label><label>Cuisine preference<select value={cuisine} onChange={e=>setCuisine(e.target.value)}><option value="">Any cuisine</option><option>South Indian</option><option>North Indian</option><option>Chinese</option><option>Italian</option><option>Continental</option></select></label><label>Maximum ETA (minutes)<input type="number" min="1" max="240" value={maxEta} onChange={e=>setMaxEta(e.target.value)}/></label><button className="button button-dark button-full" disabled={busy}>{busy?"Planning your meal…":"Generate my meal plan"} <ArrowRight size={16}/></button></form>
      {message&&<div className="notice">{message}</div>}{plan&&<div className="plan-results"><div className="plan-summary"><div><span className="top-eyebrow">YOUR SUGGESTED PLAN</span><h3>₹{Number(plan.total).toFixed(0)} <small>of ₹{Number(plan.budget).toFixed(0)}</small></h3></div><span className="remaining-pill">₹{Number(plan.remaining).toFixed(0)} remaining</span></div><p className="muted">{plan.message}</p>{plan.items?.map((item:any)=><div className="plan-item" key={item.dish_id}><div><b>{item.name}</b><small>{item.restaurant_name} · ★ {item.rating} · {item.eta_min} min</small></div><strong>₹{item.price}</strong><button className="small-add" onClick={()=>add(item.dish_id)}><Plus size={14}/> Add</button></div>)}</div>}
    </section><section className="planner-card optimizer-card"><div className="planner-intro"><div className="planner-icon orange-icon"><SlidersHorizontal/></div><div><h2>Make your cart go further.</h2><p>Find lower-priced alternatives that preserve the dish's veg/egg/non-veg category and pass your saved allergen checks.</p></div></div><button className="button button-outline button-full" onClick={loadAlternatives}>Find budget-friendly swaps <ArrowRight size={16}/></button>{alternatives&&<div className="plan-results"><div className="plan-summary"><b>Current cart: ₹{alternatives.current_total}</b><span className={alternatives.over_budget?"budget-warning":"remaining-pill"}>{alternatives.over_budget?`Over budget · ₹${alternatives.budget}`:`Budget · ₹${alternatives.budget}`}</span></div>{alternatives.suggestions.length===0?<p className="muted">Your cart is empty. Add dishes first to see alternatives.</p>:alternatives.suggestions.map((group:any)=><div className="swap-group" key={group.current.dish_id}><b>{group.current.name} <small>· ₹{group.current.amount/group.current.quantity} each</small></b>{group.alternatives.length===0?<small>No cheaper safe alternative found.</small>:group.alternatives.map((option:any)=><div className="swap-option" key={option.dish_id}><span>{option.name}<small>{option.restaurant_name} · Save ₹{option.saving}</small></span><button onClick={()=>swap(group.current.dish_id,option,group.current.quantity)}>Replace</button></div>)}</div>)}</div>}</section></div>
  </Shell>;
}

export default function App() {
  const token=useMemo(()=>getToken(),[]);
  return <Routes><Route path="/" element={<Landing/>}/><Route path="/login" element={<AuthPage mode="login"/>}/><Route path="/signup" element={<AuthPage mode="signup"/>}/><Route path="/dashboard" element={token?<Dashboard/>:<Navigate to="/login"/>}/><Route path="/discover" element={token?<Discover/>:<Navigate to="/login"/>}/><Route path="/orders" element={token?<Orders/>:<Navigate to="/login"/>}/><Route path="/profile" element={token?<Profile/>:<Navigate to="/login"/>}/><Route path="/planner" element={token?<SmartPlanner/>:<Navigate to="/login"/>}/><Route path="*" element={<Navigate to="/"/>}/></Routes>;
}
