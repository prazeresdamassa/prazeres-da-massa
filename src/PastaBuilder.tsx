import { useState } from 'react';
import { money } from '../shared/domain';
import { pastaShapes, pastaSauces, ingredients, potPrice, type Pot } from '../shared/pasta';

export function PastaBuilder({unavailable,onAdd}:{unavailable:string[];onAdd:(pot:Pot)=>void}) {
  const [shape,setShape]=useState('');
  const [sauce,setSauce]=useState('');
  const [selected,setSelected]=useState<string[]>([]);
  const soldOut=unavailable.includes('pot:500ml');
  const groups=[
    {key:'shape',title:'Escolha sua massa',options:pastaShapes},
    {key:'pasta-sauce',title:'Escolha o molho',options:pastaSauces},
    {key:'ingredient',title:'Escolha os ingredientes',options:ingredients},
  ];
  const activeIngredients=selected.filter(id=>!unavailable.includes('ingredient:'+id));
  const ready=shape && sauce && !unavailable.includes('shape:'+shape) && !unavailable.includes('pasta-sauce:'+sauce);
  return <><span className="overline">MASSAS ARTESANAIS</span>
    <h2>Macarrão no pote</h2><strong>500 ml · {money(potPrice)}</strong>
    <p>Escolha uma massa, um molho e os ingredientes que você quiser.</p>
    {groups.map(({key,title,options})=><fieldset className="pot-group" key={key} disabled={soldOut}>
      <legend>{title}</legend><div>{options.map(({id,name})=>{
        const blocked=unavailable.includes(key+':'+id);
        const multiple=key==='ingredient';
        const checked=!blocked && (multiple?selected.includes(id):(key==='shape'?shape:sauce)===id);
        return <label key={id}><img loading="lazy" alt="" src={'/massas/'+id+'.webp'}/>
          <span><input name={key} type={multiple?'checkbox':'radio'} disabled={blocked} checked={checked}
            onChange={()=>multiple?setSelected(checked?selected.filter(v=>v!==id):[...activeIngredients,id]):key==='shape'?setShape(id):setSauce(id)}/>{name}</span>
          {blocked && <small>Esgotado</small>}</label>;
      })}</div></fieldset>)}
    <button className="primary" disabled={soldOut || !ready} onClick={()=>onAdd({shape,sauce,ingredients:activeIngredients.slice().sort(),qty:1})}>{soldOut?'Macarrão no pote esgotado':'Adicionar ao carrinho'}</button>
  </>;
}
