import { ArrowRight } from 'lucide-react';
import { useRef, useState } from 'react';
import { money } from '../shared/domain';
import { potPrice, specialName, specialPrice, specialShape, pastaShapes, pastaSauces, ingredients, proteins, ingredientLimit, type Pot } from '../shared/pasta';

export function PastaBuilder({unavailable,onAdd}:{unavailable:string[];onAdd:(pot:Pot)=>void}) {
  const [shape,setShape]=useState('');
  const [sauce,setSauce]=useState('');
  const [protein,setProtein]=useState('');
  const [selected,setSelected]=useState<string[]>([]);
  const soldOut=unavailable.includes('pot:500ml');
  const sauceGroup=useRef<HTMLFieldSetElement>(null);
  const specialUnavailable=soldOut || unavailable.includes('shape:'+specialShape);
  function chooseSpecial() {
    setShape(specialShape);
    const group=sauceGroup.current;
    group?.focus({preventScroll:true});
    group?.scrollIntoView({block:'start'});
  }
  const groups=[
    {key:'shape',title:'Escolha sua massa',options:pastaShapes},
    {key:'pasta-sauce',title:'Escolha o molho',options:pastaSauces},
    {key:'protein',title:'Escolha a proteína',options:proteins.map(p=>({...p,name:p.name+' · '+money(potPrice({shape,protein:p.id}))}))},
    {key:'ingredient',title:'Escolha até 6 ingredientes',options:ingredients},
  ];
  const activeIngredients=selected.filter(id=>!unavailable.includes('ingredient:'+id));
  const ready=protein && !unavailable.includes('ingredient:'+protein) && shape && sauce && !unavailable.includes('shape:'+shape) && !unavailable.includes('pasta-sauce:'+sauce);
  return <><header className="pasta-intro">
      <h2>Macarrão no pote <small>500 ml</small></h2>
      <p>Escolha a massa, o molho, uma proteína e até seis ingredientes.</p>
    </header>
    <aside className="pasta-feature" aria-label={specialName}>
      <img alt="Sugestão de montagem do penne ao molho de tomate" width="640" height="640" src="/massas/pote-especial.webp" loading="lazy"/>
      <div className="pasta-feature-copy">
        <span>Linha Especial</span>
        <h3>Penne integral<br/>de arroz</h3>
        <div className="pasta-feature-price"><small>Preço de lançamento</small><strong>{money(specialPrice)}</strong></div>
        <button type="button" disabled={specialUnavailable} onClick={chooseSpecial}>{specialUnavailable?'Esgotado':'Escolher este penne'}{!specialUnavailable && <ArrowRight size={16} aria-hidden="true"/>}</button>
      </div>
    </aside>
    {groups.map(({key,title,options})=><fieldset className="pot-group" key={key} disabled={soldOut} ref={key==='pasta-sauce'?sauceGroup:undefined} tabIndex={key==='pasta-sauce'?-1:undefined}>
      <legend>{title} {key==='ingredient' && <small aria-live="polite">({activeIngredients.length}/{ingredientLimit})</small>}</legend><div>{options.map(({id,name})=>{
        const blocked=unavailable.includes((key==='protein'?'ingredient':key)+':'+id);
        const multiple=key==='ingredient';
        const checked=!blocked && (multiple?selected.includes(id):(key==='shape'?shape:key==='protein'?protein:sauce)===id);
        return <label key={id}><img loading="lazy" alt="" src={'/massas/'+id+'.webp'}/>
          <span><input name={key} type={multiple?'checkbox':'radio'} disabled={blocked || (multiple && !checked && activeIngredients.length>=ingredientLimit)} checked={checked}
            onChange={()=>multiple?setSelected(checked?selected.filter(v=>v!==id):[...activeIngredients,id]):key==='shape'?setShape(id):key==='protein'?setProtein(id):setSauce(id)}/>{name}</span>
          {key==='shape' && id===specialShape && <small>Linha Especial · {money(specialPrice)}</small>}{blocked && <small>Esgotado</small>}</label>;
      })}</div></fieldset>)}
    <button className="primary" disabled={soldOut || !ready} onClick={()=>onAdd({shape,sauce,protein,ingredients:activeIngredients.slice().sort(),qty:1})}>{soldOut?'Macarrão no pote esgotado':'Adicionar ao carrinho'}</button>
  </>;
}
