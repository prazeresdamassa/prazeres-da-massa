import { useOrderSound } from './useOrderSound';
import { PastaBuilder } from './PastaBuilder';
import { mainItems } from '../shared/domain';
import { potDetails, potLabel, potPrice } from '../shared/pasta';
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDown, ArrowRight, Check, CheckCircle2, ChefHat, ChevronRight, CreditCard, QrCode, Clock3, Heart, Leaf, LockKeyhole, MapPin, Menu, MessageCircle, Minus, Plus, ShoppingBag, Printer, Trash2, Truck, X } from 'lucide-react';
import { SHOP, formatAddress, locationUrl, fillings, doughs, sauces, extras, drinks, emptyCart, totals, money, describe, validateCart, statusLabels, type Cart, type Customer, type Pancake, type Receipt, type OrderStatus } from '../shared/domain';
import './styles.css';
import './enhancements.css';
import { PrintReceipt } from './PrintReceipt';
import { DeliveryMap } from './DeliveryMap';
import { OrderSuccess } from './OrderSuccess';
import { StoreStatus } from './StoreStatus';
import { PreparationTimer } from './PreparationTimer';
import { categories, stockIssues } from '../shared/inventory';
import { readNewOrders, includeNewOrders } from '../shared/order-refresh';
import { preparedStatusMessage } from '../shared/customer-messages';
import { preparedCourierMessage, COURIER_PHONE_LABEL } from '../shared/courier-message';

const StockPanel = React.lazy(() => import('./StockPanel'));
const ManagementPanel = React.lazy(() => import('./ManagementPanel'));

const CART_KEY = 'pdm:cart:v1';
const ATTEMPT_KEY = 'pdm:attempt:v1';
function readCart(): Cart {
  try { const saved = localStorage.getItem(CART_KEY); if (saved) { const parsed = JSON.parse(saved); if (Array.isArray(parsed?.pancakes)) parsed.pancakes = parsed.pancakes.filter((p: Pancake) => p.dough !== 'vermelha'); return validateCart(parsed,true); } } catch { /* armazenamento pode estar indisponível */ }
  return emptyCart();
}
async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let res: Response;
  try { res = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...options?.headers }, signal: AbortSignal.timeout(20000) }); }
  catch { throw new Error('A conexão com a loja está indisponível. Aguarde alguns instantes e tente novamente.'); }
  let data: { error?: string };
  try { data = await res.json(); } catch { throw new Error('Não foi possível conectar à loja. Tente novamente em instantes.'); }
  if (!res.ok) throw Object.assign(new Error(data.error || 'Não foi possível concluir a solicitação.'), { status: res.status });
  return data as T;
}
function Counter({ value, onChange, min = 0, max = 99, label, disabled = false }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string; disabled?: boolean }) {
  return <div className="counter" aria-label={label}>
    <button type="button" aria-label={`Diminuir ${label}`} disabled={disabled || value <= min} onClick={() => onChange(value - 1)}><Minus size={15}/></button>
    <span aria-live="polite">{value}</span>
    <button type="button" aria-label={`Aumentar ${label}`} disabled={disabled || value >= max} onClick={() => onChange(value + 1)}><Plus size={15}/></button>
  </div>;
}
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement; const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; ref.current?.focus();
    const keydown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
      if (e.key === 'Tab') {
        const elements = ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input,textarea,select,[tabindex="0"]');
        if (!elements?.length) return;
        const first = elements[0]; const last = elements[elements.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', keydown);
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', keydown); previous?.focus(); };
  }, []);
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref} className="modal">
      <div className="modal-heading"><h2>{title}</h2><button type="button" className="icon-button" aria-label="Fechar" onClick={onClose}><X/></button></div>
      {children}
    </div>
  </div>;
}
function App() {
  const [locationAttempted,setLocationAttempted]=useState(false);
  const [locationSelected, setLocationSelected] = useState(false);
  const [cart, setCart] = useState<Cart>(readCart);
  const [addedItem, setAddedItem] = useState<string | null>(null);
  const [drinkQuantities, setDrinkQuantities] = useState<Record<string, number>>({});
  const [preferredCategory, setCategory] = useState<'panquecas' | 'massas' | 'bebidas'>('massas');
  const [filling, setFilling] = useState('frango'); const [dough, setDough] = useState('tradicional'); const [sauce, setSauce] = useState('tomate');
  const [selectedExtras, setSelectedExtras] = useState<string[]>([]); const [qty, setQty] = useState(1);
  const [toast, setToast] = useState(''); const [error, setError] = useState(''); const [storageWarning, setStorageWarning] = useState(false);
  const [info, setInfo] = useState<'hours' | 'privacy' | null>(null);
  const [checkout, setCheckout] = useState(false); const [receipt, setReceipt] = useState<Receipt | null>(null); const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ open: boolean; today: string; ready?: boolean; unavailable?: string[] } | null>(null); const [statusError, setStatusError] = useState(false);
  const [customer, setCustomer] = useState<Customer>({ name: '', phone: '', address: '', number: '', neighborhood: '', reference: '', notes: '', payment: 'pix' });
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  const sending = useRef(false);
  const total = totals(cart);
  const units = total.potCount + total.count + Object.values(cart.drinks).reduce((a, b) => a + b, 0);
  useEffect(() => {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { setStorageWarning(true); }
  }, [cart]);
  useEffect(() => {
    let active = true;
    const refresh = async () => { try { const s = await request<{ open: boolean; today: string; unavailable?: string[] }>('/api/status'); if (active) { setStatus(s); setStatusError(false); } } catch { if (active) { setStatusError(true); setStatus(null); } } };
    void refresh(); const timer = setInterval(refresh, 30000);
    return () => { active = false; clearInterval(timer); };
  }, []);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 3500); return () => clearTimeout(timer); }, [toast]);
  const unavailable=status?.unavailable??[];
  const blocked=(kind:string,id:string)=>unavailable.includes(`${kind}:${id}`);
  const availableCategories=categories.filter(c=>!blocked('category',c.id));
  const defaultCategory=availableCategories.find(c=>c.id==='massas') ?? availableCategories[0];
  const category=availableCategories.find(c=>c.id===preferredCategory)?.id ?? defaultCategory?.id;
  const needsProtein=cart.pots?.some(p=>!p.protein);
  const cartUnavailable=stockIssues(cart,unavailable);
  const draftUnavailable=stockIssues({pancakes:[{filling,dough,sauce,extras:selectedExtras,qty}],drinks:{}},unavailable);
  useEffect(()=>{
    if(blocked('filling',filling)){const next=fillings.find(p=>!blocked('filling',p.id));if(next)setFilling(next.id);}
    if(blocked('dough',dough)){const next=doughs.find(p=>!blocked('dough',p.id));if(next)setDough(next.id);}
    if(blocked('sauce',sauce)){const next=sauces.find(p=>!blocked('sauce',p.id));if(next)setSauce(next.id);}
    setSelectedExtras(old=>old.some(id=>blocked('extra',id))?old.filter(id=>!blocked('extra',id)):old);
  },[status?.unavailable]);
  function add() {
    if(draftUnavailable.length){setToast('Essa combinação contém itens esgotados. Escolha outras opções.');return;}
    if (total.count + qty > 99) { setToast('O limite é de 99 panquecas por pedido.'); return; }
    const item: Pancake = { filling, dough, sauce, extras: [...selectedExtras].sort(), qty };
    const key = (p: Pancake) => JSON.stringify([p.filling, p.dough, p.sauce, [...p.extras].sort()]);
    const existing = cart.pancakes.findIndex(p => key(p) === key(item));
    if (existing === -1 && cart.pancakes.length >= 30) { setToast('O limite é de 30 combinações diferentes.'); return; }
    setCart(c => ({ ...c, pancakes: existing < 0 ? [...c.pancakes, item] : c.pancakes.map((p, i) => i === existing ? { ...p, qty: p.qty + qty } : p) }));
    setQty(1); setAddedItem(`${qty}× ${describe(item).name}`);
  }
  function addDrink(id: string) {
    if(blocked('drink',id)){setToast('Esta bebida está esgotada.');return;}
    const drink = drinks.find(d => d.id === id);
    const amount = drinkQuantities[id] ?? 1;
    if (!drink || amount < 1) return;
    if ((cart.drinks[id] ?? 0) + amount > 99) { setToast('O limite é de 99 unidades de cada bebida por pedido.'); return; }
    setCart(c => ({ ...c, drinks: { ...c.drinks, [id]: (c.drinks[id] ?? 0) + amount } }));
    setDrinkQuantities(q => ({ ...q, [id]: 1 }));
    setAddedItem(`${amount}× ${drink.name}`);
  }
  function afterAdding(destination: 'cart' | 'menu') {
    setAddedItem(null);
    // Aguarda o fechamento do diálogo e a restauração do foco antes de navegar.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const target = document.getElementById(destination === 'cart' ? 'pedido' : 'categorias');
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }));
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (sending.current) return;
    if(cartUnavailable.length){setError('Há itens esgotados no carrinho. Feche esta tela e revise os itens.');return;}
    if (!locationSelected || !customer.location) {
      setLocationAttempted(true);
      const section=document.getElementById('delivery-location');
      section?.focus({preventScroll:true});
      section?.scrollIntoView({block:'center'});
      return;
    }
    setError(''); sending.current = true; setBusy(true);
    try {
      const body = { cart, customer }; const raw = JSON.stringify(body);
      // O hash não contém os dados pessoais em texto e a chave sobrevive a reloads.
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))), b => b.toString(16).padStart(2, '0')).join('');
      if (!attempt.current) { try { attempt.current = JSON.parse(localStorage.getItem(ATTEMPT_KEY) || 'null'); } catch { /* opcional */ } }
      if (attempt.current?.signature !== hash) attempt.current = { signature: hash, key: crypto.randomUUID() };
      try { localStorage.setItem(ATTEMPT_KEY, JSON.stringify(attempt.current)); } catch { /* ref ainda protege esta aba */ }
      const result = await request<Receipt>('/api/orders', { method: 'POST', headers: { 'Idempotency-Key': attempt.current!.key }, body: raw });
      setReceipt(result); setCheckout(false); setCart(emptyCart()); setLocationSelected(false);
      setCustomer({ name: '', phone: '', address: '', number: '', neighborhood: '', reference: '', notes: '', payment: 'pix' });
      attempt.current = null; try { localStorage.removeItem(ATTEMPT_KEY); } catch { /* opcional */ }
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível registrar o pedido. Tente novamente.'); if((err as {status?:number}).status===409){try{setStatus(await request('/api/status'));}catch{/* mensagem original permanece */}} }
    finally { setBusy(false); sending.current = false; }
  }
  return <>
    <a className="skip" href="#categorias" onClick={() => setCategory(defaultCategory?.id ?? 'massas')}>Ir para o cardápio</a>
    <div className="top-strip"><span><MapPin size={13}/> Chapadinha, MA</span><span>Da nossa cozinha, com carinho <Heart size={12}/></span></div>
    <header className="site-header"><a href="/" className="wordmark"><img className="header-logo" src="/logo-nova.png" alt="Logo Prazeres da Massa" width="72" height="72"/><span>Prazeres <i>da Massa</i></span></a>
      <nav aria-label="Navegação principal"><a href="#categorias" onClick={() => setCategory(defaultCategory?.id ?? 'massas')}>Cardápio</a><button onClick={() => setInfo('hours')}>Horários</button><a href={`https://wa.me/${SHOP.whatsapp}`} target="_blank" rel="noopener noreferrer">Fale com a gente <MessageCircle size={15}/></a></nav>
      <a className="bag-link" href="#pedido" aria-label={`Seu pedido, ${units} itens`}><ShoppingBag size={19}/><span>{units}</span></a>
    </header>
    <main>
      <StoreStatus open={status?.open} error={statusError}/>
      <section className="hero">
        <div className="hero-copy"><div className="eyebrow"><span/> Massas Artesanais</div><h1>Seu sabor.<br/>Suas escolhas. <br/><em>Seu pedido.</em></h1>
          <p>Na Prazeres da Massa, o pedido tem o seu toque. Explore o cardápio, escolha sua massa preferida e combine recheios, molhos e adicionais para criar uma combinação do seu jeito.</p>
          <a href="#categorias" onClick={() => setCategory(defaultCategory?.id ?? 'massas')} className="primary hero-cta">Monte seu pedido! <ArrowRight size={18}/></a>
          <div className="hero-foot"><span><Truck size={17}/> Entrega grátis*</span><span><Heart size={16}/> Feita com carinho</span></div>
        </div>
        <div className="hero-art"><img src="/logo-nova.png" alt="Prazeres da Massa — Massas Artesanais" fetchPriority="high" width="1254" height="1254"/></div>
      </section>
      <div className="service-bar"><button onClick={() => setInfo('hours')}>Ver horários <ChevronRight size={15}/></button><div className="service-delivery"><Truck size={18}/><span>Entrega grátis em Chapadinha*</span></div></div>
      <div className="menu-layout">
        <div className="menu-main">
          <nav className="category-menu" aria-label="Categorias do cardápio" id="categorias" tabIndex={-1}>{categories.map(({id,name}) => <button disabled={blocked('category',id)} key={id} type="button" aria-pressed={category === id} aria-controls={`categoria-${id}`} className={category === id ? 'active' : ''} onClick={() => setCategory(id)}>{name}{blocked('category',id) && <small>Não disponível hoje</small>}</button>)}</nav>{!category && <p className="stock-cart-warning">Nenhuma categoria disponível hoje.</p>}
          <div id="categoria-panquecas" hidden={category !== 'panquecas'}><section id="montar" className="builder">
            <div className="section-intro"><span className="overline">DO SEU JEITINHO</span><h2>Uma panqueca, mil possibilidades.</h2><p>Escolha seus favoritos. A gente capricha no resto.</p></div>
            <fieldset><legend><span className="step">01</span> Comece pelo recheio <span className="required">Escolha 1</span></legend><div className="choices fillings">{fillings.map(f => <label key={f.id} className={`choice ${filling === f.id ? 'selected' : ''} ${blocked('filling',f.id)?'stock-unavailable':''}`}><input type="radio" name="filling" disabled={blocked('filling',f.id)} value={f.id} checked={filling === f.id} onChange={() => setFilling(f.id)}/><span className={`flavor-art ${f.id}`} aria-hidden="true">{f.icon}</span><span className="choice-text"><strong>{f.name}</strong><small>{f.description}</small>{blocked('filling',f.id)&&<span className="sold-out-badge">Esgotado</span>}</span><span className="radio-mark">{filling === f.id && <Check size={12}/>}</span></label>)}</div></fieldset>
            <fieldset><legend><span className="step">02</span> Sua massa favorita <span className="required">Escolha 1</span></legend><div className="choices three">{doughs.map(d => <label key={d.id} className={`choice compact ${dough === d.id ? 'selected' : ''} ${blocked('dough',d.id)?'stock-unavailable':''}`}><input type="radio" name="dough" disabled={blocked('dough',d.id)} checked={dough === d.id} onChange={() => setDough(d.id)} value={d.id}/><span className="option-emoji" aria-hidden="true">{d.icon}</span><span className="choice-text"><strong>{d.name}</strong><small>{d.description}</small>{blocked('dough',d.id)&&<span className="sold-out-badge">Esgotado</span>}</span><span className="radio-mark">{dough === d.id && <Check size={12}/>}</span></label>)}</div></fieldset>
            <fieldset><legend><span className="step">03</span> Um toque de molho <span className="required">Escolha 1</span></legend><div className="choices three">{sauces.map(s => <label key={s.id} className={`choice compact ${sauce === s.id ? 'selected' : ''} ${blocked('sauce',s.id)?'stock-unavailable':''}`}><input type="radio" name="sauce" disabled={blocked('sauce',s.id)} value={s.id} checked={sauce === s.id} onChange={() => setSauce(s.id)}/><span className="option-emoji" aria-hidden="true">{s.icon}</span><span className="choice-text"><strong>{s.name}</strong><small>{s.description}</small>{blocked('sauce',s.id)&&<span className="sold-out-badge">Esgotado</span>}</span><span className="radio-mark">{sauce === s.id && <Check size={12}/>}</span></label>)}</div></fieldset>
            <fieldset><legend><span className="step">04</span> Um carinho a mais <span className="free-label">É por nossa conta</span></legend><div className="extra-options">{extras.map(ex => <label key={ex.id} className={`extra ${selectedExtras.includes(ex.id) ? 'checked' : ''} ${blocked('extra',ex.id)?'stock-unavailable':''}`}><input type="checkbox" disabled={blocked('extra',ex.id)} checked={selectedExtras.includes(ex.id)} onChange={e => setSelectedExtras(old => e.target.checked ? [...old, ex.id] : old.filter(x => x !== ex.id))}/><span className="check-square">{selectedExtras.includes(ex.id) && <Check size={13}/>}</span><span className="extra-name">{ex.name}</span><small>{blocked('extra',ex.id)?'Esgotado':'Grátis'}</small></label>)}</div><p className="hint">Opcional. Você pode escolher os dois.</p></fieldset>
            <div className="add-row"><div><span className="quantity-label">Quantidade</span><Counter value={qty} min={1} label="quantidade desta combinação" onChange={setQty}/></div><button className="primary add-button" disabled={draftUnavailable.length>0} onClick={add}><Plus size={18}/> Adicionar ao carrinho <span>{money(qty * 1299)}</span></button></div><p className="price-hint">Avulsa: R$ 12,99. A promoção de 2 por R$ 21,99 é aplicada no total, inclusive com sabores diferentes.</p>
          </section>
          </div><section id="categoria-massas" className="pasta-section" hidden={category !== 'massas'}><PastaBuilder unavailable={unavailable} onAdd={pot=>{
            try {
              const next = validateCart({...cart,pots:[...(cart.pots ?? []),pot]});
              setCart(next); setAddedItem(pot.qty+'× '+potLabel(pot));
            } catch(e) { setToast(e instanceof Error ? e.message : 'Verifique a quantidade.'); }
          }}/></section><section id="categoria-bebidas" className="drinks-section" hidden={category !== 'bebidas'}><div className="section-intro"><span className="overline">PRA ACOMPANHAR</span><h2>Seu jantar pede uma bebida.</h2></div><div className="drink-grid">{drinks.map(d => <article className={`drink-card ${blocked('drink',d.id)?'stock-unavailable':''}`} key={d.id}><div className={`soda-can ${d.id === 'coca-zero' ? 'zero' : ''}`} aria-hidden="true"><span>Coca<br/><i>Cola</i></span></div><div className="drink-content"><h3>{d.name}</h3>{blocked('drink',d.id)&&<span className="sold-out-badge">Esgotado</span>}<p>{money(d.cents)}</p><div className="drink-purchase"><Counter value={drinkQuantities[d.id] ?? 1} min={1} max={Math.max(1, 99 - (cart.drinks[d.id] ?? 0))} disabled={blocked('drink',d.id)} label={`quantidade de ${d.name} para adicionar`} onChange={n => setDrinkQuantities(q => ({ ...q, [d.id]: n }))}/><button type="button" className="primary drink-add" disabled={blocked('drink',d.id)||(cart.drinks[d.id] ?? 0) >= 99} onClick={() => addDrink(d.id)}><Plus size={16}/> Adicionar <span>{money((drinkQuantities[d.id] ?? 1) * d.cents)}</span></button></div></div></article>)}</div></section>
          <section className="care-note"><Heart size={26}/><div><strong>Comida de verdade. Carinho em cada detalhe.</strong><p>Tem alguma restrição alimentar? Fale com a gente antes de pedir. A indicação zero glúten se refere à massa de arroz. Consulte a loja sobre molhos, ingredientes e contato com glúten no preparo. Há opções com leite e ovos.</p></div></section>
        </div>
        <aside className="order-panel" id="pedido" tabIndex={-1}><div className="cart-title"><h2><ShoppingBag size={21}/> Seu pedido</h2><span>{units} {units === 1 ? 'item' : 'itens'}</span></div><p className="cart-subtitle">Um jantar gostoso começa por aqui.</p>
          {storageWarning && <p className="warning">Seu navegador não permitiu salvar o carrinho. Mantenha esta página aberta.</p>}
          {!units ? <div className="empty-cart"><span><ShoppingBag size={34} strokeWidth={1.2}/></span><strong>O que você vai pedir hoje?</strong><p>Monte sua combinação favorita e adicione ao pedido.</p><a href="#categorias" onClick={() => setCategory(defaultCategory?.id ?? 'massas')}>Explorar o cardápio <ArrowDown size={14}/></a></div> : <div className="cart-items">{cart.pancakes.map((p, i) => <div className="cart-item" key={`${i}-${p.filling}-${p.dough}`}><div className="item-number">{p.qty}×</div><div className="cart-item-copy"><strong>{describe(p).name}</strong><p>{describe(p).details}</p><div className="item-controls"><Counter value={p.qty} min={1} max={99 - total.count + p.qty} label={`quantidade de ${describe(p).name}, ${describe(p).details}`} onChange={qty => setCart(c => ({ ...c, pancakes: c.pancakes.map((p, j) => j === i ? { ...p, qty } : p) }))}/><button className="remove" aria-label={`Remover ${describe(p).name}, ${describe(p).details}`} onClick={() => setCart(c => ({ ...c, pancakes: c.pancakes.filter((_, j) => j !== i) }))}><Trash2 size={15}/></button></div></div></div>)}{cart.pots?.map((p,i)=><div className="cart-item" key={'pot-'+i}><div className="item-number">{p.qty}×</div><div className="cart-item-copy"><strong>{potLabel(p)}</strong><p>{potDetails(p)}</p>{!p.protein && <small>Escolha de proteína pendente</small>}<b>{money(p.qty*potPrice(p))}</b><div className="item-controls"><Counter value={p.qty} min={1} max={99-total.potCount+p.qty} label={'quantidade de '+potDetails(p)} onChange={qty=>setCart(c=>({...c,pots:c.pots?.map((pot,j)=>j===i?{...pot,qty}:pot)}))}/><button className="remove" aria-label={'Remover '+potDetails(p)} onClick={()=>setCart(c=>({...c,pots:c.pots?.filter((_,j)=>j!==i)}))}><Trash2 size={16}/></button></div></div></div>)}{drinks.filter(d => cart.drinks[d.id]).map(d => <div className="cart-drink" key={d.id}><span>{d.name}</span><strong>{money(cart.drinks[d.id] * d.cents)}</strong><Counter value={cart.drinks[d.id]} label={`quantidade de ${d.name} no carrinho`} onChange={n => setCart(c => ({ ...c, drinks: { ...c.drinks, [d.id]: n } }))}/><button type="button" className="remove" aria-label={`Remover ${d.name} do carrinho`} onClick={() => setCart(c => { const remaining = { ...c.drinks }; delete remaining[d.id]; return { ...c, drinks: remaining }; })}><Trash2 size={18}/></button></div>)}</div>}
          <div className="cart-promo"><span>🥞</span><div><strong>Melhor em dupla</strong><p>2 panquecas por <b>R$ 21,99</b></p></div><span className="promo-tag">PROMO</span></div>
          {needsProtein && <p className="stock-cart-warning">O cardápio mudou. Remova os potes antigos e monte novamente com uma proteína e até seis ingredientes.</p>}{cartUnavailable.length>0&&<p className="stock-cart-warning" role="alert">Itens esgotados no carrinho: <strong>{cartUnavailable.map(p=>p.name).join(', ')}</strong>. Remova os itens afetados e escolha outras opções.</p>}
          <div className="cart-totals"><div><span>Panquecas</span><span>{money(total.pancakeCents)}</span></div>{total.potCount>0 && <div><span>Macarrão no pote</span><span>{money(total.potCents)}</span></div>}{total.drinkCents > 0 && <div><span>Bebidas</span><span>{money(total.drinkCents)}</span></div>}<div><span>Entrega*</span><span className="green">Grátis</span></div>{total.savings > 0 && <div className="savings"><CheckCircle2 size={14}/><span>Você economizou {money(total.savings)}</span></div>}<div className="grand-total"><strong>Total</strong><strong aria-live="polite">{money(total.totalCents)}</strong></div></div>
          <button className="primary checkout-button" disabled={needsProtein || !(total.count + total.potCount) || !status?.open || cartUnavailable.length>0} onClick={() => { setError(''); setLocationAttempted(false); setCheckout(true); }}> {status?.open ? cartUnavailable.length?'Revise os itens esgotados':'Finalizar Pedido' : statusError ? 'Atendimento indisponível' : !status ? 'Consultando atendimento…' : 'Pedidos pausados'} <ArrowRight size={18}/></button>
          <p className="cart-disclaimer"><LockKeyhole size={12}/> Seus dados são enviados com segurança.</p><p className="coverage">*Entrega grátis em Chapadinha–MA, conforme área de atendimento. A loja confirma a disponibilidade.</p>
        </aside>
      </div>
      <section className="bottom-banner"><div><span className="overline">A GENTE ADORA UMA BOA CONVERSA</span><h2>Alguma dúvida antes de pedir?</h2><p>Estamos a uma mensagem de distância.</p></div><a className="outline-button" href={`https://wa.me/${SHOP.whatsapp}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={19}/> Chamar no WhatsApp <ArrowRight size={17}/></a></section>
    </main>
    <footer className="footer"><a href="/" className="wordmark"><ChefHat size={25}/><span>Prazeres <i>da Massa</i></span></a><p>Feito em casa. Feito com amor. Feito pra você.</p><div><button onClick={() => setInfo('privacy')}>Privacidade</button><button onClick={() => setInfo('hours')}>Horários</button><a href="/admin">Área da loja</a></div><small>© {new Date().getFullYear()} Prazeres da Massa · Chapadinha, MA</small></footer>
    <a className="mobile-cart" href="#pedido"><ShoppingBag size={19}/><span>Ver pedido <b>{units}</b></span><strong>{money(total.totalCents)}</strong><ChevronRight size={17}/></a>
    <div className={`toast ${toast ? 'visible' : ''}`} role="status">{toast && <><CheckCircle2 size={18}/>{toast}</>}</div>
    {addedItem && <Modal title="Adicionado ao carrinho!" onClose={() => afterAdding('menu')}><div className="added-confirmation"><span className="added-check"><CheckCircle2 size={36}/></span><p><strong>{addedItem}</strong></p><p>Seu carrinho tem {units} {units === 1 ? 'item' : 'itens'}, com total de <strong>{money(total.totalCents)}</strong>.</p><div className="added-actions"><button type="button" className="primary full" onClick={() => afterAdding('cart')}><ShoppingBag size={18}/> Ir para o carrinho <ArrowRight size={18}/></button><button type="button" className="outline-button full" onClick={() => afterAdding('menu')}>Continuar comprando</button></div></div></Modal>}
    {info === 'hours' && <Modal title="Nosso horário" onClose={() => setInfo(null)}><p>Hora local de Chapadinha–MA.</p><ul className="hours-list"><li><span>Segunda e terça</span><strong>Fechado</strong></li><li><span>Quarta e sexta</span><strong>19h às 23h</strong></li><li><span>Quinta, sábado e domingo</span><strong>18h às 22h</strong></li></ul><p className="hint">Você pode montar seu carrinho a qualquer hora. Os horários são uma referência. Novos pedidos ficam disponíveis quando a loja liga o atendimento no painel.</p></Modal>}
    {info === 'privacy' && <Modal title="Sua privacidade importa" onClose={() => setInfo(null)}><Privacy/></Modal>}
    {checkout && <Modal title="Falta pouco para concluir!" onClose={() => { if (!busy) setCheckout(false); }}><p className="modal-description">Total de <strong>{money(total.totalCents)}</strong> · Entrega em Chapadinha–MA, sujeita à área de atendimento.</p><form onSubmit={submit}>
      <div className="form-grid"><label>Seu nome<input required autoComplete="name" maxLength={80} minLength={2} value={customer.name} onChange={e => setCustomer(c => ({ ...c, name: e.target.value }))}/></label><label>WhatsApp com DDD<input required type="tel" autoComplete="tel-national" maxLength={22} placeholder="(98) 99999-9999" value={customer.phone} onChange={e => setCustomer(c => ({ ...c, phone: e.target.value }))}/></label></div>
      <div className="form-grid"><label>Rua / Avenida<input required minLength={2} maxLength={200} autoComplete="address-line1" placeholder="Nome da rua ou avenida" value={customer.address} onChange={e => setCustomer(c => ({ ...c, address: e.target.value }))}/></label><label>Número<input required maxLength={20} placeholder="Ex.: 123 ou S/N" value={customer.number ?? ''} onChange={e => setCustomer(c => ({ ...c, number: e.target.value }))}/></label></div>
      <div className="form-grid"><label>Bairro<input required minLength={2} maxLength={80} autoComplete="address-level3" value={customer.neighborhood} onChange={e => setCustomer(c => ({ ...c, neighborhood: e.target.value }))}/></label><label>Referência <span className="optional">(opcional)</span><input maxLength={200} value={customer.reference} onChange={e => setCustomer(c => ({ ...c, reference: e.target.value }))}/></label></div>
      {<DeliveryMap attempted={locationAttempted} onSelectionChange={setLocationSelected} value={customer.location} onChange={point => setCustomer(c => { const next = { ...c }; if (point) next.location = point; else delete next.location; return next; })}/>}
      <fieldset className="payment"><legend>Escolha a forma de pagamento</legend><div className="payment-options"><label className={`payment-option${customer.payment === 'pix' ? ' is-selected' : ''}`}><input type="radio" name="payment" aria-label="Pix" checked={customer.payment === 'pix'} onChange={() => setCustomer(c => ({ ...c, payment: 'pix' }))}/><span className="payment-icon" aria-hidden="true"><QrCode size={21}/></span><span className="payment-copy"><strong>Pix</strong><small>Transferência pelo aplicativo do banco</small></span></label><label className={`payment-option${customer.payment === 'card' ? ' is-selected' : ''}`}><input type="radio" name="payment" aria-label="Cartão por aproximação" checked={customer.payment === 'card'} onChange={() => setCustomer(c => ({ ...c, payment: 'card' }))}/><span className="payment-icon" aria-hidden="true"><CreditCard size={21}/></span><span className="payment-copy"><strong>Cartão</strong><small>Crédito ou débito por aproximação</small></span></label></div></fieldset>
      <label>Alguma observação? <span className="optional">(opcional)</span><textarea maxLength={500} rows={2} placeholder="Preferências de preparo ou instruções para entrega" value={customer.notes} onChange={e => setCustomer(c => ({ ...c, notes: e.target.value }))}/></label>
      <details className="privacy-details"><summary>Aviso de privacidade</summary><Privacy/></details>
      {needsProtein && <p className="stock-cart-warning">O cardápio mudou. Remova os potes antigos e monte novamente com uma proteína e até seis ingredientes.</p>}{cartUnavailable.length>0&&<p className="error" role="alert">Há itens esgotados no carrinho. Feche esta tela e revise seu pedido.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary full" disabled={busy||cartUnavailable.length>0} type="submit">{busy ? 'Registrando seu pedido…' : 'Concluir pedido'} {!busy && <ArrowRight size={17}/>}</button><p className="hint">Seu pedido será registrado no painel da loja. Aguarde a confirmação pelo WhatsApp.</p>
    </form></Modal>}
    {receipt && <Modal title="Pedido concluído!" onClose={() => setReceipt(null)}><OrderSuccess receipt={receipt}/></Modal>}
  </>;
}
function Privacy() {
  return <div className="privacy-copy"><p>A Prazeres da Massa utiliza nome, telefone, endereço, ponto de entrega e observações para atender o pedido e realizar a entrega. O acesso aos registros é restrito à equipe da loja. As informações necessárias à entrega podem ser compartilhadas com o entregador pelo WhatsApp.</p><p>Os pedidos e seus dados pessoais são eliminados após 90 dias. Resumos estatísticos sem nome, telefone, endereço, localização ou identificação individual permanecem para a gestão da loja. Ao abrir a conversa, os detalhes do pedido são compartilhados com o WhatsApp, sujeito às regras desse serviço. Mensagens e eventuais comprovantes fora deste site têm retenção própria.</p><p>Você pode incluir um ponto de entrega opcional pelo mapa. Ele será guardado junto ao pedido e compartilhado com a loja e, ao enviar a mensagem, com o WhatsApp. O mapa acessa servidores do OpenStreetMap, que recebem dados técnicos da conexão e da área visualizada. A permissão do GPS é opcional; você pode usar somente o endereço escrito.</p><p>O navegador guarda somente o carrinho e um identificador técnico de tentativa. Não usamos cookies de publicidade. A área da loja utiliza um cookie de sessão.</p><p>Para solicitar acesso, correção ou exclusão dos seus dados, entre em contato pelo <a href={`https://wa.me/${SHOP.whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp da loja</a>.</p></div>;
}

type AdminOrder = { id: number; createdAt: string; status: OrderStatus; customer: Customer; cart: Cart; totalCents: number; preparationStartedAt?: string | null; preparationFinishedAt?: string | null };
const nextStates: Record<OrderStatus, OrderStatus[]> = { pending: ['accepted', 'cancelled'], accepted: ['preparing', 'cancelled'], preparing: ['dispatched', 'cancelled'], dispatched: ['completed', 'cancelled'], completed: [], cancelled: [] };
const statusActions: Record<OrderStatus, string> = { pending: 'Aguardando confirmação', accepted: 'Confirmar', preparing: 'Em preparo', dispatched: 'Saiu para entrega', completed: 'Concluído', cancelled: 'Cancelar pedido' };
function Admin() {
  const [adminView, setAdminView] = useState<'orders' | 'management' | 'stock'>('orders');
  const [clockOffset,setClockOffset]=useState(0);
  const updatingStatus = useRef(false);
  const latestSeen = useRef(0);
  const authRevision = useRef(0);
  const settingsRevision = useRef(0);
  const loading = useRef<Promise<void> | null>(null);
  const polling = useRef<Promise<boolean> | null>(null);
  const autoPaused = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  const [autoNotice, setAutoNotice] = useState('');
  const [autoError, setAutoError] = useState('');
  const [printing, setPrinting] = useState(false);
  const [notification, setNotification] = useState<{ text: string; url: string; id: number; recipient: 'customer' | 'courier' } | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]); const [logged, setLogged] = useState(false);
  const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [acceptingOrders, setAcceptingOrders] = useState<boolean | null>(null);
  const [savingSetting, setSavingSetting] = useState(false);
  const [settingMessage, setSettingMessage] = useState('');
  const [printOrder, setPrintOrder] = useState<AdminOrder | null>(null);
  useEffect(() => {
    if (!printOrder) return;
    setPrinting(true);
    let active = true; let frame = 0;
    void document.fonts.ready.then(() => { if (active) frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { if (active) { try { window.print(); } catch { setPrinting(false); setError('Não foi possível abrir a impressão.'); } } }); }); });
    return () => { active = false; cancelAnimationFrame(frame); };
  }, [printOrder]);
  useEffect(() => {
    const begin = () => setPrinting(true);
    const end = () => setPrinting(false);
    window.addEventListener('beforeprint', begin); window.addEventListener('afterprint', end);
    const media = window.matchMedia('print');
    const changed = () => setPrinting(media.matches);
    media.addEventListener('change', changed);
    return () => { window.removeEventListener('beforeprint', begin); window.removeEventListener('afterprint', end); media.removeEventListener('change', changed); };
  }, []);
  const [filter, setFilter] = useState('active'); const [before, setBefore] = useState<number | null>(null); const [change, setChange] = useState<{ id: number; from: OrderStatus; to: OrderStatus } | null>(null);
  const paused = busy || savingSetting || !!change || !!notification || printing || adminView !== 'orders';
  const sound = useOrderSound(logged,paused,orders);
  autoPaused.current = paused || !logged;
  async function load(append = false, force = false): Promise<void> {
    if (polling.current) await polling.current;
    if (loading.current) { await loading.current; if (append || force) return load(append, force); return; }
    const revision = authRevision.current;
    const settingVersion = settingsRevision.current;
    setRefreshing(true);
    const task = (async () => {
      try {
        const data = await request<{ orders: AdminOrder[]; nextBefore: number | null; serverTime?: string }>(`/api/admin/orders${append && before ? `?before=${before}` : ''}`);
        const settings = await request<{ acceptingOrders: boolean }>('/api/admin/settings');
        if (revision !== authRevision.current) return;
        if (settingVersion === settingsRevision.current) setAcceptingOrders(settings.acceptingOrders);
        if(data.serverTime)setClockOffset(Date.parse(data.serverTime)-Date.now());
        setOrders(old => append ? includeNewOrders(old, data.orders) : data.orders);
        latestSeen.current = Math.max(append ? latestSeen.current : 0, data.orders[0]?.id ?? 0);
        setBefore(data.nextBefore); setLogged(true); setError(''); setAutoError(''); setAutoNotice('');
      } catch (err) {
        if (revision !== authRevision.current) return;
        if ((err as { status: number }).status === 401) { setLogged(false); setOrders([]); setPrintOrder(null); setPrinting(false); setNotification(null); }
        else setError((err as Error).message);
      }
    })();
    loading.current = task;
    try { await task; } finally { if (loading.current === task) loading.current = null; setRefreshing(false); }
  }
  async function checkForNewOrders(): Promise<boolean> {
    if (autoPaused.current || document.visibilityState !== 'visible' || loading.current || polling.current) return true;
    const revision = authRevision.current;
    const task = (async () => {
      try {
        const probe = await request<{ latestId: number }>('/api/admin/orders/latest');
        if (autoPaused.current || document.visibilityState !== 'visible' || revision !== authRevision.current) return true;
        if (probe.latestId <= latestSeen.current) { setAutoError(''); return true; }
        const fresh = await readNewOrders<AdminOrder>(latestSeen.current, beforeId => {
          if (autoPaused.current || document.visibilityState !== 'visible') throw new Error('Verificação pausada.');
          return request(`/api/admin/orders${beforeId ? `?before=${beforeId}` : ''}`);
        });
        if (autoPaused.current || document.visibilityState !== 'visible' || revision !== authRevision.current) return true;
        if (fresh.length) {
          setOrders(previous => includeNewOrders(previous, fresh));
          latestSeen.current = Math.max(latestSeen.current, fresh[0].id);
          setAutoNotice(`${fresh.length} ${fresh.length === 1 ? 'novo pedido recebido' : 'novos pedidos recebidos'}.`);
        }
        setAutoError(''); return true;
      } catch (err) {
        if (revision !== authRevision.current || autoPaused.current || document.visibilityState !== 'visible') return true;
        if ((err as { status: number }).status === 401) { authRevision.current++; setLogged(false); setOrders([]); setNotification(null); setPrintOrder(null); setPrinting(false); latestSeen.current = 0; }
        else setAutoError('Não foi possível verificar novos pedidos. A lista foi mantida; tentaremos novamente. Você também pode usar Atualizar lista.');
        return false;
      }
    })();
    polling.current = task;
    try { return await task; } finally { if (polling.current === task) polling.current = null; }
  }
  const checkLatest = useRef(checkForNewOrders); checkLatest.current = checkForNewOrders;
  useEffect(() => {
    if (!logged || paused) return;
    let stopped = false; let running = false; let failures = 0;
    let timer: ReturnType<typeof setTimeout>;
    async function tick() {
      if (stopped || running || document.visibilityState !== 'visible') return;
      running = true;
      const ok = await checkLatest.current();
      failures = ok ? 0 : Math.min(failures + 1, 4);
      running = false;
      if (!stopped && document.visibilityState === 'visible') timer = setTimeout(tick, failures ? Math.min(60000, 5000 * 2 ** failures) : 5000);
    }
    const resume = () => { clearTimeout(timer); if (document.visibilityState === 'visible') void tick(); };
    if (document.visibilityState === 'visible') timer = setTimeout(tick, 5000);
    document.addEventListener('visibilitychange', resume); window.addEventListener('online', resume);
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener('visibilitychange', resume); window.removeEventListener('online', resume); };
  }, [logged, paused]);
  useEffect(() => { document.title = 'Área da loja | Prazeres da Massa'; void load(); }, []);
  function expireSession() {
    authRevision.current++; setLogged(false); setOrders([]); setNotification(null); setPrintOrder(null); setPrinting(false); latestSeen.current = 0; setAdminView('orders');
  }
  async function logout() {
    try { await request('/api/admin/logout', { method: 'POST', body: '{}' }); expireSession(); }
    catch (err) { setError((err as Error).message); setAdminView('orders'); }
  }
  async function toggleOrders() {
    if (acceptingOrders === null || savingSetting) return;
    settingsRevision.current++;
    setSavingSetting(true); setError(''); setSettingMessage('');
    try {
      const result = await request<{ acceptingOrders: boolean }>('/api/admin/settings', { method: 'PATCH', body: JSON.stringify({ acceptingOrders: !acceptingOrders }) });
      setAcceptingOrders(result.acceptingOrders);
      setSettingMessage(result.acceptingOrders ? 'Atendimento ligado. Novos pedidos liberados.' : 'Atendimento desligado. Novos pedidos bloqueados.');
    } catch (err) { setError((err as Error).message); }
    finally { setSavingSetting(false); }
  }
  async function login(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { await request('/api/admin/login', { method: 'POST', body: JSON.stringify({ password }) }); setPassword(''); if (loading.current) await loading.current; await load(); }
    catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  function prepareCourier(order: AdminOrder) {
    const prepared = preparedCourierMessage(order);
    if (prepared) setNotification({ ...prepared, id: order.id, recipient: 'courier' });
  }
  async function update() {
    if (!change || updatingStatus.current) return;
    const selected = change;
    const order = orders.find(o => o.id === selected.id);
    if (!order) { setError('Atualize a lista de pedidos antes de continuar.'); return; }
    const prepared = preparedStatusMessage(order, selected.to);
    updatingStatus.current = true; setBusy(true); setError(''); setNotification(null);
    let popup: Window | null = null;
    // A aba é reservada durante o clique para evitar o bloqueio após a chamada de rede.
    if (prepared) {
      try {
        popup = window.open('about:blank', '_blank');
        if (popup) { popup.opener = null; popup.document.title = 'Atualizando pedido'; popup.document.body.textContent = 'Atualizando pedido. Aguarde para abrir a mensagem no WhatsApp…'; }
      } catch { popup?.close(); popup = null; }
    }
    try {
      const timing = await request<{preparationStartedAt:string|null;preparationFinishedAt:string|null;serverTime:string}>(`/api/admin/orders/${selected.id}`, { method: 'PATCH', body: JSON.stringify({ status: selected.to, previousStatus: selected.from }) });
      if(timing.serverTime)setClockOffset(Date.parse(timing.serverTime)-Date.now());
      setOrders(previous => previous.map(o => o.id === selected.id ? { ...o, status: selected.to, preparationStartedAt:timing.preparationStartedAt, preparationFinishedAt:timing.preparationFinishedAt } : o));
      setChange(null);
      if (prepared) {
        setNotification({ ...prepared, id: selected.id, recipient: 'customer' });
        try { if (popup && !popup.closed) popup.location.replace(prepared.url); } catch { popup?.close(); }
      }
      await load(false, true);
      if (!prepared && selected.to !== 'cancelled') setError('Status atualizado, mas o telefone do cliente não é válido para abrir o WhatsApp.');
    } catch (err) { popup?.close(); setError((err as Error).message); }
    finally { setBusy(false); updatingStatus.current = false; }
  }
  const courierOrder = notification?.recipient === 'customer' ? orders.find(o => o.id === notification.id && o.status === 'dispatched') : undefined;
  return <><div className="admin-shell"><header className="admin-header"><a className="wordmark" href="/"><ChefHat/><span>Prazeres <i>da Massa</i></span></a><span>Área da loja</span></header>
    {logged && <nav className="admin-section-tabs" aria-label="Seções da área da loja"><button type="button" className={adminView === 'orders' ? 'active' : ''} aria-pressed={adminView === 'orders'} disabled={printing || busy || savingSetting} onClick={() => setAdminView('orders')}>Pedidos</button><button type="button" className={adminView === 'management' ? 'active' : ''} aria-pressed={adminView === 'management'} disabled={printing || busy || savingSetting} onClick={() => { setPrintOrder(null); setAdminView('management'); }}>Gestão</button><button type="button" className={adminView === 'stock' ? 'active' : ''} aria-pressed={adminView === 'stock'} disabled={printing || busy || savingSetting} onClick={() => { setPrintOrder(null); setAdminView('stock'); }}>Estoque</button>{adminView !== 'orders' && <button type="button" className="admin-section-logout" onClick={() => void logout()}>Sair</button>}</nav>}
    {!logged ? <form className="login-card" onSubmit={login}><div className="login-icon"><LockKeyhole size={28}/></div><span className="overline">BEM-VINDO DE VOLTA</span><h1>O sabor começa aqui.</h1><p>Entre para acompanhar os pedidos da sua cozinha.</p><label>Senha da loja<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)}/></label>{error && <p className="error" role="alert">{error}</p>}<button className="primary full" disabled={busy}>{busy ? 'Entrando…' : 'Entrar no painel'}<ArrowRight size={17}/></button><a href="/" className="back-link">Voltar ao cardápio</a></form> : adminView === 'stock' ? <React.Suspense fallback={<p className="management-loading">Carregando estoque…</p>}><StockPanel onSessionExpired={expireSession}/></React.Suspense> : adminView === 'management' ? <React.Suspense fallback={<p className="management-loading">Carregando gestão…</p>}><ManagementPanel onSessionExpired={expireSession}/></React.Suspense> : <main className="admin-main"><div className="admin-top"><div><span className="overline">SUA COZINHA EM DIA</span><h1>Pedidos da loja</h1><p>Registros recentes. A confirmação é feita por você.</p></div><div className="admin-actions"><button type="button" className="outline-button" aria-pressed={sound.enabled} onClick={()=>void sound.toggle()}>{sound.enabled ? "Desativar som" : "Ativar som"}</button>{sound.error && <span role="alert">{sound.error}</span>}<button className="outline-button" disabled={refreshing || busy || savingSetting || printing} onClick={() => void load()}>{refreshing ? 'Atualizando…' : 'Atualizar lista'}</button><button className="text-button" onClick={async () => { try { await request('/api/admin/logout', { method: 'POST', body: '{}' }); authRevision.current++; setLogged(false); setOrders([]); setNotification(null); setPrintOrder(null); setPrinting(false); latestSeen.current = 0; } catch (err) { setError((err as Error).message); } }}>Sair</button></div></div>
      {error && <p className="error" role="alert">{error}</p>}
      <section className="shop-control"><div><h2>Receber pedidos</h2><p>{acceptingOrders ? 'Ligado: clientes podem pedir em qualquer horário.' : 'Desligado: novos pedidos estão pausados.'}</p><small>Controle manual. Os horários do cardápio não ligam ou desligam a loja.</small></div><button type="button" role="switch" aria-checked={acceptingOrders === true} aria-label="Receber pedidos" disabled={savingSetting || acceptingOrders === null} className={`shop-switch ${acceptingOrders ? 'on' : ''}`} onClick={() => void toggleOrders()}><span aria-hidden="true"/>{savingSetting ? 'Salvando…' : acceptingOrders ? 'Ligado' : 'Desligado'}</button></section><p className="hint" role="status">{settingMessage}</p>
      <div className="refresh-indicator"><span>{paused ? 'Verificação automática pausada durante esta ação.' : 'Verificação de novos pedidos ativa · a cada 5 segundos'}</span><p role="status">{autoNotice}</p>{autoError && <p className="warning" role="status">{autoError}</p>}</div>
      <div className="admin-filters"><button className={filter === 'active' ? 'active' : ''} onClick={() => setFilter('active')}>Em andamento</button><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>Todos os carregados</button></div>
      <p className="hint">Novos pedidos são verificados a cada 5 segundos. A lista só muda ao receber novidades; use Atualizar lista para recarregar tudo. Registros são mantidos por 90 dias. Os dados abaixo são pessoais: use apenas para o atendimento.</p>
      {orders.filter(o => filter === 'all' || !['completed','cancelled'].includes(o.status)).map(o => <article className="admin-order" key={o.id}><div className="admin-order-heading"><h2>#{String(o.id).padStart(5, '0')} <span>{o.customer.name}</span></h2><span className={`order-status ${o.status}`}>{statusLabels[o.status]}</span></div><PreparationTimer order={o} clockOffset={clockOffset}/><p className="hint">{new Date(o.createdAt).toLocaleString('pt-BR', { timeZone: SHOP.timezone })}</p><div className="admin-order-grid"><div><h3>Entrega</h3><p>{formatAddress(o.customer)}<br/>{o.customer.neighborhood} · {SHOP.city}</p>{o.customer.location && <p><a href={locationUrl(o.customer.location)} target="_blank" rel="noopener noreferrer"><MapPin size={16}/> Abrir ponto de entrega no mapa</a></p>}{o.customer.reference && <p>Referência: {o.customer.reference}</p>}<a href={`https://wa.me/55${o.customer.phone}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={14}/> {o.customer.phone}</a></div><div><h3>Pedido</h3>{mainItems(o.cart).map((p, i) => <p key={i}><strong>{p.qty}× {p.name}</strong><br/>{p.details}</p>)}{drinks.filter(d => o.cart.drinks[d.id]).map(d => <p key={d.id}>{o.cart.drinks[d.id]}× {d.name}</p>)}{o.customer.notes && <p><strong>Observação:</strong> {o.customer.notes}</p>}</div><div><h3>Pagamento</h3><strong className="admin-total">{money(o.totalCents)}</strong><p>{o.customer.payment === 'pix' ? 'Pix' : 'Cartão por aproximação'}</p><small>A confirmação de pagamento é manual.</small></div></div><div className="admin-order-buttons"><button type="button" className="outline-button print-button" onClick={() => { setPrinting(true); setPrintOrder({ ...o }); }}><Printer size={17}/> Imprimir cupom</button>{o.status === 'dispatched' && <button type="button" className="outline-button courier-button" disabled={busy || printing} onClick={() => prepareCourier(o)}><Truck size={17}/> Enviar ao motoboy</button>}{nextStates[o.status].map(s => <button key={s} className={s === 'cancelled' ? 'text-button danger' : 'primary'} onClick={() => setChange({ id: o.id, from: o.status, to: s })}>{statusActions[s]}</button>)}</div></article>)}
      {!orders.length && <div className="empty-admin"><ShoppingBag size={32}/><h2>Nenhum pedido registrado.</h2><p>Os pedidos aparecerão aqui durante o atendimento.</p></div>}{before && <button className="outline-button" disabled={refreshing || busy || savingSetting || printing} onClick={() => void load(true)}>Carregar pedidos anteriores</button>}
      {change && <Modal title="Confirmar atualização" onClose={() => { if (!busy) setChange(null); }}><p>Alterar o pedido #{String(change.id).padStart(5, '0')} para <strong>{statusLabels[change.to]}</strong>?</p><p className="hint">{change.to === 'cancelled' ? 'Confirme o cancelamento deste pedido.' : 'Após salvar, o WhatsApp do cliente será aberto com uma mensagem preparada. Toque em Enviar no WhatsApp para avisar o cliente.'}</p>{error && <p className="error" role="alert">{error}</p>}<button className="primary full" disabled={busy} onClick={() => void update()}>{busy ? 'Salvando…' : change.to === 'cancelled' ? 'Confirmar cancelamento' : 'Salvar e abrir WhatsApp'}</button></Modal>}
      {notification && <Modal title={notification.recipient === 'courier' ? 'Enviar ao motoboy' : 'Status atualizado'} onClose={() => setNotification(null)}><p>Pedido #{String(notification.id).padStart(5, '0')}: a mensagem está preparada para {notification.recipient === 'courier' ? `o motoboy — ${COURIER_PHONE_LABEL}` : 'o cliente'}.</p><blockquote className={`prepared-message${notification.recipient === 'courier' ? ' courier-preview' : ''}`}>{notification.text}</blockquote><a className="primary full" href={notification.url} target="_blank" rel="noopener noreferrer"><MessageCircle size={18}/> {notification.recipient === 'courier' ? 'Abrir WhatsApp do motoboy' : 'Abrir mensagem no WhatsApp'}</a>{courierOrder && <button type="button" className="outline-button full courier-followup" disabled={busy} onClick={() => prepareCourier(courierOrder)}><Truck size={18}/> Enviar ao motoboy</button>}<p className="hint">{notification.recipient === 'courier' ? 'Confira os dados e toque em Enviar na conversa do motoboy. A forma de pagamento informada não confirma que o pedido já foi pago.' : 'Se o WhatsApp já abriu, toque em Enviar na conversa. Se a abertura foi bloqueada, use o botão acima.'} O site não confirma o envio da mensagem.</p></Modal>}
    </main>}
  </div>{logged && printOrder && <PrintReceipt order={printOrder}/>}</>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode>{location.pathname.startsWith('/admin') ? <Admin/> : <App/>}</React.StrictMode>);
