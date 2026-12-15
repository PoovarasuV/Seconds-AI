import { useMemo, useState } from "react";
const products = [
  { id: 1, name: "Aurora Headphones", price: 129, cat: "audio", emoji: "🎧" },
  { id: 2, name: "Nimbus Keyboard", price: 89, cat: "accessories", emoji: "⌨️" },
  { id: 3, name: "Drift Mouse", price: 59, cat: "accessories", emoji: "🖱️" },
  { id: 4, name: "Echo Speaker", price: 79, cat: "audio", emoji: "🔊" },
  { id: 5, name: "Pulse Watch", price: 199, cat: "wearables", emoji: "⌚" },
  { id: 6, name: "Volt Charger", price: 39, cat: "accessories", emoji: "🔌" },
  { id: 7, name: "Lumen Lamp", price: 69, cat: "home", emoji: "💡" },
  { id: 8, name: "Orbit Webcam", price: 99, cat: "accessories", emoji: "📷" }
];
export default function App() {
  const [cart, setCart] = useState([]);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const [open, setOpen] = useState(false);
  const visible = useMemo(() => products.filter(p => (cat === "all" || p.cat === cat) && p.name.toLowerCase().includes(query.toLowerCase())), [query, cat]);
  const add = p => setCart(c => { const f = c.find(x => x.id === p.id); return f ? c.map(x => x.id === p.id ? { ...x, qty: x.qty + 1 } : x) : [...c, { ...p, qty: 1 }]; });
  const setQty = (id, d) => setCart(c => c.map(x => x.id === id ? { ...x, qty: Math.max(0, x.qty + d) } : x).filter(x => x.qty > 0));
  const total = cart.reduce((n, x) => n + x.price * x.qty, 0);
  const count = cart.reduce((n, x) => n + x.qty, 0);
  return <div className="wrap">
    <header><h1>Seconds Shop</h1><button className="cart-btn" onClick={() => setOpen(true)}>Cart ({count})</button></header>
    <input className="search" placeholder="Search products…" value={query} onChange={e => setQuery(e.target.value)} />
    <div className="cats">{["all", "audio", "accessories", "wearables", "home"].map(c => <button key={c} className={cat === c ? "on" : ""} onClick={() => setCat(c)}>{c}</button>)}</div>
    <div className="grid">{visible.map(p => <div className="card" key={p.id}><div className="thumb">{p.emoji}</div><div className="body"><h3>{p.name}</h3><div className="price">${p.price}</div><button onClick={() => add(p)}>Add to cart</button></div></div>)}</div>
    {visible.length === 0 && <p className="empty">No products match your search.</p>}
    <div className={`overlay ${open ? "open" : ""}`} onClick={() => setOpen(false)} />
    <aside className={`cart-panel ${open ? "open" : ""}`}>
      <button className="close" onClick={() => setOpen(false)}>✕</button>
      <h2>Your cart</h2>
      {cart.length === 0 && <p className="empty">Cart is empty.</p>}
      {cart.map(x => <div className="cart-item" key={x.id}><span>{x.name}</span><span className="qty"><button onClick={() => setQty(x.id, -1)}>−</button>{x.qty}<button onClick={() => setQty(x.id, 1)}>+</button></span><b>${x.price * x.qty}</b></div>)}
      {cart.length > 0 && <><div className="total"><span>Total</span><span>${total}</span></div><button className="cart-btn" style={{ width: "100%" }} onClick={() => alert("Demo checkout — no real payment is processed.")}>Checkout</button></>}
    </aside>
  </div>;
}
