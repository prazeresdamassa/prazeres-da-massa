export const potName = 'Macarrão no pote · 500 ml';
export const ingredientLimit = 6;
export const proteins = [
  {id:'carne',name:'Carne moída',cents:2399},
  {id:'frango',name:'Frango desfiado',cents:2399},
];
export const specialShape = 'penne-arroz-integral';
export const specialPrice = 2699;
export const specialName = 'Macarronada no Pote – Linha Especial';
export function potLabel(p:Pick<Pot,'shape'>) {
  return p.shape === specialShape ? specialName+' · 500 ml' : potName;
}
export function potPrice(p:Pick<Pot,'shape'|'protein'>) {
  if (p.shape === specialShape) return specialPrice;
  return proteins.find(option=>option.id===p.protein)?.cents ?? 2399;
}
export const pastaShapes = [{id:'espaguete',name:'Espaguete'},{id:'parafuso',name:'Parafuso'},{id:'penne',name:'Penne'},{id:'fettuccine',name:'Fettuccine'},{id:specialShape,name:'Penne Integral de Arroz (Zero Glúten)'}];
export const individualSauces = [{id:'vermelho',name:'Vermelho (Tomate Pomodoro)'},{id:'branco',name:'Branco (Besciamella)'}];
export const pastaSauces = [...individualSauces, {id:'ambos',name:'Vermelho + Branco'}];
export function sauceKeys(id:string) {
  const ids = id === 'ambos' ? ['vermelho','branco'] : [id];
  return ids.map(value=>'pasta-sauce:'+value);
}
export const ingredients = [
  {id:'azeitona',name:'Azeitona'}, {id:'cenoura',name:'Cenoura'}, {id:'salsicha',name:'Salsicha'},
  {id:'cheiro-verde',name:'Cheiro-verde'}, {id:'milho',name:'Milho verde'},
  {id:'oregano',name:'Orégano'}, {id:'mussarela',name:'Mussarela'},
  {id:'pimenta',name:'Pimenta calabresa'}, {id:'alho',name:'Alho frito'},
  {id:'calabresa',name:'Linguiça calabresa'},
  {id:'brocolis',name:'Brócolis'},
];
export type Pot = { protein?:string; shape:string; sauce:string; ingredients:string[]; qty:number };
export function potDetails(p:Pot) {
  const name = (list:typeof ingredients,id:string) => list.find(item=>item.id===id)?.name ?? id;
  return [name(pastaShapes,p.shape), 'Molho '+name(pastaSauces,p.sauce), ...(p.protein ? ['Proteína: '+name(proteins,p.protein)] : []), ...p.ingredients.map(id=>name([...ingredients,...proteins],id))].join(' · ');
}
export function potStockKeys(p:Pot) {
  return ['pot:500ml','shape:'+p.shape,...sauceKeys(p.sauce),...(p.protein ? ['ingredient:'+p.protein] : []), ...p.ingredients.map(id=>'ingredient:'+id)];
}
