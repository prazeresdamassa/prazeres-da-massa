INSERT INTO inventory(key) VALUES ('pot:500ml'), ('shape:espaguete'), ('shape:parafuso'), ('shape:penne'), ('pasta-sauce:vermelho'), ('pasta-sauce:branco'), ('ingredient:carne'), ('ingredient:frango'), ('ingredient:cheiro-verde'), ('ingredient:milho'), ('ingredient:oregano'), ('ingredient:mussarela'), ('ingredient:pimenta'), ('ingredient:alho'), ('ingredient:calabresa');

CREATE TRIGGER pot_sales_insert_new AFTER INSERT ON orders WHEN NEW.status='completed'
BEGIN
  INSERT INTO sales_products_daily(day,kind,product_key,quantity)
  SELECT date(NEW.created_at,'-3 hours'),'pot',json_remove(p.value,'$.qty'),CAST(json_extract(p.value,'$.qty') AS INTEGER)
  FROM json_each(NEW.items_json,'$.pots') p WHERE 1
  ON CONFLICT(day,kind,product_key) DO UPDATE SET quantity=quantity+excluded.quantity;
END;

CREATE TRIGGER pot_sales_update_old AFTER UPDATE OF status ON orders WHEN OLD.status='completed'
BEGIN
  INSERT INTO sales_products_daily(day,kind,product_key,quantity)
  SELECT date(OLD.created_at,'-3 hours'),'pot',json_remove(p.value,'$.qty'),-CAST(json_extract(p.value,'$.qty') AS INTEGER)
  FROM json_each(OLD.items_json,'$.pots') p WHERE 1
  ON CONFLICT(day,kind,product_key) DO UPDATE SET quantity=quantity+excluded.quantity;
END;

CREATE TRIGGER pot_sales_update_new AFTER UPDATE OF status ON orders WHEN NEW.status='completed'
BEGIN
  INSERT INTO sales_products_daily(day,kind,product_key,quantity)
  SELECT date(NEW.created_at,'-3 hours'),'pot',json_remove(p.value,'$.qty'),CAST(json_extract(p.value,'$.qty') AS INTEGER)
  FROM json_each(NEW.items_json,'$.pots') p WHERE 1
  ON CONFLICT(day,kind,product_key) DO UPDATE SET quantity=quantity+excluded.quantity;
END;
