export const potName = 'Macarrão no pote · 500 ml';
export const ingredientLimit = 6;
export const proteins = [
  {id:'carne',name:'Carne moída',cents:2399},
  {id:'frango',name:'Frango desfiado',cents:2399},
];
export function potPrice(p:Pot) {
  return proteins.find(option=>option.id===p.protein)?.cents ?? 2399;
}
export const pastaShapes = [{id:'espaguete',name:'Espaguete'},{id:'parafuso',name:'Parafuso'},{id:'penne',name:'Penne'}];
export const pastaSauces = [{id:'vermelho',name:'Vermelho (Tomate Pomodoro)'},{id:'branco',name:'Branco (Besciamella)'}];
export const ingredients = [
  {id:'azeitona',name:'Azeitona'}, {id:'cenoura',name:'Cenoura'}, {id:'salsicha',name:'Salsicha'},
  {id:'cheiro-verde',name:'Cheiro-verde'}, {id:'milho',name:'Milho verde'},
  {id:'oregano',name:'Orégano'}, {id:'mussarela',name:'Mussarela'},
  {id:'pimenta',name:'Pimenta calabresa'}, {id:'alho',name:'Alho frito'},
  {id:'calabresa',name:'Linguiça calabresa'},
];
export type Pot = { protein?:string; shape:string; sauce:string; ingredients:string[]; qty:number };
export function potDetails(p:Pot) {
  const name = (list:typeof ingredients,id:string) => list.find(item=>item.id===id)?.name ?? id;
  return [name(pastaShapes,p.shape), 'Molho '+name(pastaSauces,p.sauce), ...(p.protein ? ['Proteína: '+name(proteins,p.protein)] : []), ...p.ingredients.map(id=>name([...ingredients,...proteins],id))].join(' · ');
}
export function potStockKeys(p:Pot) {
  return ['pot:500ml','shape:'+p.shape,'pasta-sauce:'+p.sauce,...(p.protein ? ['ingredient:'+p.protein] : []), ...p.ingredients.map(id=>'ingredient:'+id)];
}
