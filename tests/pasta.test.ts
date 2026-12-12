import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCart, totals, mainItems } from '../shared/domain';
import { stockIssues } from '../shared/inventory';
import { LocalDB } from './local-db';
import { buildManagementReport } from '../worker/management';

test('pote tem preço fixo, estoque por ingrediente e vendas por combinação',async()=>{
  const pots=[{shape:'penne',sauce:'branco',protein:'carne',ingredients:['milho','alho','brocolis'],qty:2}];
  const cart=validateCart({pots,pancakes:[],drinks:{}});
  assert.equal(totals(cart).totalCents,4798);
  assert.match(mainItems(cart)[0].details,/Alho frito/);
  assert.equal(stockIssues(cart,['ingredient:milho'])[0].name,'Milho verde');
  assert.throws(()=>validateCart({...cart,pots:[{...pots[0],ingredients:['milho','milho']}]}));
  const db=new LocalDB();
  db.sqlite.prepare("INSERT INTO orders(request_key,request_hash,customer_json,items_json,total_cents,created_at) VALUES ('pot','hash',json_object('payment','pix'),?,4798,'2026-11-28T17:00:00Z')").run(JSON.stringify(cart));
  const report=()=>buildManagementReport(db as unknown as D1Database,'2026-11-28');
  await report();
  db.sqlite.exec("UPDATE orders SET status='completed'");
  const result=await report();
  assert.equal(result.products[0].quantity,2);
  assert.match(result.products[0].label,/Macarrão no pote.*Penne/);
  assert.match(result.products[0].label,/Brócolis/);
  assert.equal(result.metrics.revenueCents,4798);
  db.sqlite.close();
});

test('proteína obrigatória, seis ingredientes à escolha e estoque independente',()=>{
  const pot={shape:'penne',sauce:'vermelho',protein:'frango',qty:1,ingredients:['azeitona','cenoura','salsicha','milho','alho','oregano']};
  const validate=(p:typeof pot)=>validateCart({pots:[p],pancakes:[],drinks:{}});
  const cart=validate(pot);
  assert.equal(totals(cart).totalCents,2399);
  assert.equal(stockIssues(cart,['ingredient:frango'])[0].group,'Proteínas do macarrão');
  assert.match(mainItems(cart)[0].details,/Tomate Pomodoro.*Frango desfiado/);
  assert.throws(()=>validate({...pot,ingredients:[...pot.ingredients,'mussarela']}));
  assert.throws(()=>validate({...pot,protein:''}));
  assert.throws(()=>validate({...pot,ingredients:['carne']}));
});

test('Fettuccine comum e penne integral especial têm preços e estoques independentes',()=>{
  for(const protein of ['carne','frango']){
    const pot={shape:'fettuccine',protein,sauce:'vermelho',ingredients:['milho'],qty:1};
    const cart=validateCart({pots:[pot,{...pot,shape:'penne-arroz-integral',qty:2}],drinks:{},pancakes:[]});
    assert.equal(totals(cart).totalCents,2399+2*2699);
    assert.match(mainItems(cart)[1].name,/Linha Especial/);
    assert.match(mainItems(cart)[1].details,/Penne Integral de Arroz \(Zero Glúten\)/);
    assert.equal(stockIssues(cart,['shape:penne-arroz-integral']).length,1);
  }
});

test('dois molhos usam ambos os estoques pelo preço normal',()=>{
  const pot={shape:'penne',protein:'carne',sauce:'ambos',ingredients:[],qty:1};
  const cart=validateCart({pots:[pot],pancakes:[],drinks:{}});
  assert.equal(totals(cart).totalCents,2399);
  assert.match(mainItems(cart)[0].details,/Vermelho \+ Branco/);
  for(const id of ['vermelho','branco']) assert.equal(stockIssues(cart,['pasta-sauce:'+id]).length,1);
});
