import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCart, totals, mainItems } from '../shared/domain';
import { stockIssues } from '../shared/inventory';
import { LocalDB } from './local-db';
import { buildManagementReport } from '../worker/management';

test('pote tem preço fixo, estoque por ingrediente e vendas por combinação',async()=>{
  const pots=[{shape:'penne',sauce:'branco',ingredients:['milho','alho'],qty:2}];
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
  assert.equal(result.metrics.revenueCents,4798);
  db.sqlite.close();
});
