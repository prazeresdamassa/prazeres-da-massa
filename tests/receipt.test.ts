import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrintReceipt, type PrintableOrder } from '../src/PrintReceipt';
import { SHOP, describe, validateCart } from '../shared/domain';

test('massa retirada é rejeitada em novos pedidos e continua legível no histórico', () => {
  const old = { filling: 'frango', dough: 'vermelha', sauce: 'tomate', extras: [], qty: 1 };
  assert.throws(() => validateCart({ pancakes: [old], drinks: {} }));
  assert.match(describe(old).details, /beterraba.*descontinuado/);
});

test('cupom mostra total histórico, observações, complementos e escapa dados do cliente', () => {
  const order: PrintableOrder = { id: 43, createdAt: '2026-11-12T22:00:00Z', status: 'accepted', totalCents: 1800,
    cart: { pancakes: [{ filling: 'frango', dough: 'vermelha', sauce: 'tomate', extras: ['queijo'], qty: 1 }], drinks: { coca: 2 } },
    customer: { name: '<script>Teste</script>', phone: '98999999999', address: 'Rua Teste, 42', neighborhood: 'Centro', reference: 'Portão azul', notes: 'Sem orégano', payment: 'pix', privacy: true } };
  const html = renderToStaticMarkup(createElement(PrintReceipt, { order }));
  assert.match(html, /#00043/); assert.match(html, /18,00/); assert.doesNotMatch(html, /24,99/);
  assert.match(html, /Sem orégano/); assert.match(html, /Portão azul/); assert.match(html, /2 × Coca-Cola/);
  assert.match(html, /Queijo mussarela/); assert.match(html, /&lt;script&gt;/); assert.doesNotMatch(html, /<script>/);
  assert.match(html, /não é documento fiscal/);
  assert.ok(html.includes(SHOP.pix)); assert.ok(html.includes(SHOP.pixOwner));
  const card=renderToStaticMarkup(createElement(PrintReceipt,{order:{...order,customer:{...order.customer,payment:'card'}}}));
  assert.ok(!card.includes(SHOP.pix)); assert.doesNotMatch(card,/Chave Pix/);
});

test('cupom organiza cada pote por proteína, massa e ingredientes de finalização', () => {
  const pot = { qty:1, shape:'penne', sauce:'branco', ingredients:['alho','milho','oregano','mussarela','cenoura'] };
  const order: PrintableOrder = {id:1,createdAt:'2026-12-03T18:00:00Z',status:'accepted',totalCents:4798,
    customer:{name:'Teste',phone:'98999999999',address:'Rua',neighborhood:'Centro',notes:'',reference:'',payment:'card'},
    cart:{pancakes:[],drinks:{},pots:[{...pot,protein:'frango'},{...pot,ingredients:['carne','alho']}]}};
  const text = renderToStaticMarkup(createElement(PrintReceipt,{order})).replace(/<[^>]*>/g,'');
  assert.match(text,/Proteína: Frango desfiadoMassa: Penne · Molho Branco \(Besciamella\)Ingredientes: Milho verde, Cenoura, Mussarela, Orégano, Alho frito/);
  assert.match(text,/Proteína: Carne moídaMassa: Penne.*Ingredientes: Alho frito/);
});
