import { pastaShapes, individualSauces, proteins, ingredients, potName, potStockKeys } from './pasta';
import { fillings, doughs, sauces, extras, drinks, type Cart } from './domain';
export type StockItem = { key: string; name: string; group: string; available: boolean };
export const categories = [{id:'panquecas',name:'Panquecas'},{id:'massas',name:'Massas'},{id:'bebidas',name:'Bebidas'}] as const;
export const stockCatalog = [
  ...categories.map(c=>({key:'category:'+c.id,name:c.name,group:'Categorias do cardápio'})),
  ...fillings.map(p=>({key:`filling:${p.id}`,name:p.name,group:'Recheios'})),
  ...doughs.map(p=>({key:`dough:${p.id}`,name:p.name,group:'Massas de panqueca'})),
  ...sauces.filter(p=>p.id!=='sem').map(p=>({key:`sauce:${p.id}`,name:p.name,group:'Molhos'})),
  ...extras.map(p=>({key:`extra:${p.id}`,name:p.name,group:'Adicionais'})),
  {key:'pot:500ml',name:potName,group:'Macarrão no pote'},
  ...pastaShapes.map(p=>({key:'shape:'+p.id,name:p.name,group:'Tipos de macarrão'})),
  ...individualSauces.map(p=>({key:'pasta-sauce:'+p.id,name:p.name,group:'Molhos do macarrão'})),
  ...proteins.map(p=>({key:'ingredient:'+p.id,name:p.name,group:'Proteínas do macarrão'})),
  ...ingredients.map(p=>({key:'ingredient:'+p.id,name:p.name,group:'Ingredientes do macarrão'})),
  ...drinks.map(p=>({key:`drink:${p.id}`,name:p.name,group:'Bebidas'})),
];
export function cartStockKeys(cart: Cart) {
  const keys=[];
  if(cart.pancakes.length) keys.push('category:panquecas');
  if(cart.pots?.length) keys.push('category:massas');
  if(Object.values(cart.drinks).some(q=>q>0)) keys.push('category:bebidas');
  return [...keys,...new Set(cart.pancakes.flatMap(p=>[`filling:${p.filling}`,`dough:${p.dough}`,...(p.sauce==='sem'?[]:[`sauce:${p.sauce}`]),...p.extras.map(id=>`extra:${id}`)])
    .concat((cart.pots ?? []).flatMap(potStockKeys)).concat(Object.entries(cart.drinks).filter(([,qty])=>qty>0).map(([id])=>`drink:${id}`)))];
}
export function stockIssues(cart: Cart, unavailable: string[]) {
  const selected=new Set(cartStockKeys(cart));
  return stockCatalog.filter(p=>selected.has(p.key)&&unavailable.includes(p.key));
}
