import { useState } from 'react';
import { money } from '../shared/domain';
import { sauceKeys, potPrice, specialName, specialPrice, specialShape, pastaShapes, pastaSauces, ingredients, proteins, ingredientLimit, type Pot } from '../shared/pasta';

export function PastaBuilder({unavailable,onAdd}:{unavailable:string[];onAdd:(pot:Pot)=>void}) {
  const [shape,setShape]=useState('');
  const [sauce,setSauce]=useState('');
  const [protein,setProtein]=useState('');
  const [selected,setSelected]=useState<string[]>([]);
  const soldOut=unavailable.includes('pot:500ml');
  const groups=[
    {key:'shape',title:'Escolha sua massa',options:pastaShapes},
    {key:'pasta-sauce',title:'Escolha um molho ou os dois',options:pastaSauces},
    {key:'protein',title:'Escolha a proteína',options:proteins.map(p=>({...p,name:p.name+' · '+money(potPrice({shape,protein:p.id}))}))},
    {key:'ingredient',title:'Escolha até 6 ingredientes',options:ingredients},
  ];
  const activeIngredients=selected.filter(id=>!unavailable.includes('ingredient:'+id));
  const sauceBlocked = (id:string) => sauceKeys(id).some(key=>unavailable.includes(key));
  const ready=protein && !unavailable.includes('ingredient:'+protein) && shape && sauce && !unavailable.includes('shape:'+shape) && !sauceBlocked(sauce);
  return <><span className="overline">MASSAS ARTESANAIS</span>
    <h2>Macarrão no pote</h2><strong>Pote de 500 ml</strong>
    <p>Escolha a massa, um ou dois molhos e uma proteína. Complete seu pote com até seis ingredientes.</p>
    <aside className="pasta-launch"><strong>{specialName}</strong><p>Experimente o penne integral de arroz com seu molho e seus ingredientes favoritos. Lançamento por <b>{money(specialPrice)}</b>.</p></aside>
    {groups.map(({key,title,options})=><fieldset className="pot-group" key={key} disabled={soldOut}>
      <legend>{title} {key==='ingredient' && <small aria-live="polite">({activeIngredients.length}/{ingredientLimit})</small>}</legend><div>{options.map(({id,name})=>{
        const blocked=key==='pasta-sauce' ? sauceBlocked(id) : unavailable.includes((key==='protein'?'ingredient':key)+':'+id);
        const multiple=key==='ingredient';
        const checked=!blocked && (multiple?selected.includes(id):(key==='shape'?shape:key==='protein'?protein:sauce)===id);
        return <label key={id}>{id==='ambos' ? <div className="both-sauces">
            <img alt="" src="/massas/vermelho.webp"/><img alt="" src="/massas/branco.webp"/>
          </div> : <img loading="lazy" alt="" src={'/massas/'+id+'.webp'}/>}
          <span><input name={key} type={multiple?'checkbox':'radio'} disabled={blocked || (multiple && !checked && activeIngredients.length>=ingredientLimit)} checked={checked}
            onChange={()=>multiple?setSelected(checked?selected.filter(v=>v!==id):[...activeIngredients,id]):key==='shape'?setShape(id):key==='protein'?setProtein(id):setSauce(id)}/>{name}</span>
          {key==='shape' && id===specialShape && <small>Linha Especial · {money(specialPrice)}</small>}{blocked && <small>Esgotado</small>}</label>;
      })}</div></fieldset>)}
    <button className="primary" disabled={soldOut || !ready} onClick={()=>onAdd({shape,sauce,protein,ingredients:activeIngredients.slice().sort(),qty:1})}>{soldOut?'Macarrão no pote esgotado':'Adicionar ao carrinho'}</button>
  </>;
}
