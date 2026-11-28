export const potName = 'Macarrão no pote · 500 ml';
export const potPrice = 2399;
export const pastaShapes = [{id:'espaguete',name:'Espaguete'},{id:'parafuso',name:'Parafuso'},{id:'penne',name:'Penne'}];
export const pastaSauces = [{id:'vermelho',name:'Vermelho'},{id:'branco',name:'Branco'}];
export const ingredients = [
  {id:'carne',name:'Carne moída'}, {id:'frango',name:'Frango desfiado'},
  {id:'cheiro-verde',name:'Cheiro-verde'}, {id:'milho',name:'Milho verde'},
  {id:'oregano',name:'Orégano'}, {id:'mussarela',name:'Mussarela'},
  {id:'pimenta',name:'Pimenta calabresa'}, {id:'alho',name:'Alho frito'},
  {id:'calabresa',name:'Linguiça calabresa'},
];
export type Pot = { shape:string; sauce:string; ingredients:string[]; qty:number };
export function potDetails(p:Pot) {
  const name = (list:typeof ingredients,id:string) => list.find(item=>item.id===id)?.name ?? id;
  return [name(pastaShapes,p.shape), 'Molho '+name(pastaSauces,p.sauce).toLowerCase(), ...p.ingredients.map(id=>name(ingredients,id))].join(' · ');
}
export function potStockKeys(p:Pot) {
  return ['pot:500ml','shape:'+p.shape,'pasta-sauce:'+p.sauce,...p.ingredients.map(id=>'ingredient:'+id)];
}
