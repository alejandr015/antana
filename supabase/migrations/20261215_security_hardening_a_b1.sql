/* Blindaje Integral Antana (A + B1) - Seguro contra saltos de linea */
BEGIN;

/* 1. Funcion public.is_admin() con SECURITY DEFINER */
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE lower(trim(email)) =
          lower(trim(coalesce(auth.jwt() ->> 'email', '')))
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

/* 2. [SE-08] Blindar lectura de admin_users */
DROP POLICY IF EXISTS "Lectura autenticada de admin_users"
  ON public.admin_users;
DROP POLICY IF EXISTS "Lectura segura de admin_users"
  ON public.admin_users;

CREATE POLICY "Lectura segura de admin_users"
  ON public.admin_users FOR SELECT TO authenticated
  USING (
    lower(trim(email)) =
      lower(trim(coalesce(auth.jwt() ->> 'email', '')))
    OR public.is_admin()
  );

/* 3. [SE-09] Trigger Anti-Autobloqueo en admin_users */
CREATE OR REPLACE FUNCTION public.prevent_admin_lockout()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_jwt_email text :=
    lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  v_remaining int;
BEGIN
  IF v_jwt_email <> '' AND lower(trim(OLD.email)) = v_jwt_email THEN
    RAISE EXCEPTION
      'Por seguridad no puedes revocar tu propio correo activo.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*) INTO v_remaining
  FROM public.admin_users
  WHERE id <> OLD.id;

  IF v_remaining < 1 THEN
    RAISE EXCEPTION
      'No se puede eliminar al ultimo administrador de Antana.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_admin_lockout
  ON public.admin_users;
CREATE TRIGGER trg_prevent_admin_lockout
  BEFORE DELETE ON public.admin_users
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_admin_lockout();

/* 4. [SE-10] Cerrar insercion anonima en tablas auxiliares */
DROP POLICY IF EXISTS "Clientes pueden insertar order_items"
  ON public.order_items;
DROP POLICY IF EXISTS "Solo admin modifica order_items"
  ON public.order_items;
CREATE POLICY "Solo admin modifica order_items"
  ON public.order_items FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Clientes pueden insertar order_item_extras"
  ON public.order_item_extras;
DROP POLICY IF EXISTS "Solo admin modifica order_item_extras"
  ON public.order_item_extras;
CREATE POLICY "Solo admin modifica order_item_extras"
  ON public.order_item_extras FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

/* 5. [SE-11] Politica RLS endurecida en public.orders */
DROP POLICY IF EXISTS "Clientes pueden crear pedidos"
  ON public.orders;
CREATE POLICY "Clientes pueden crear pedidos"
  ON public.orders FOR INSERT TO anon, authenticated
  WITH CHECK (
    char_length(trim(customer_name)) BETWEEN 2 AND 80
    AND customer_phone ~ '^[0-9]{10}$'
    AND coalesce(order_type, 'delivery') IN ('delivery', 'pickup')
    AND coalesce(status, 'pendiente') = 'pendiente'
    AND char_length(coalesce(neighborhood, '')) <= 100
    AND char_length(coalesce(address, '')) <= 200
    AND total > 0
    AND total <= 2000000
    AND pg_column_size(items) <= 16384
  );

/* 6. [SE-11 / B1] Validador de Precios Oficiales + Anti-Spam */
CREATE OR REPLACE FUNCTION public.validate_and_price_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item jsonb;
  v_ext jsonb;
  v_item_id text;
  v_ext_id text;
  v_qty int;
  v_ext_qty int;
  v_db_item record;
  v_ext_name text;
  v_ext_cat text;
  v_ext_price numeric;
  v_extras_total numeric;
  v_unit_price numeric;
  v_calculated_subtotal numeric := 0;
  v_clean_items jsonb := '[]'::jsonb;
  v_clean_extras jsonb;
  v_clean_comment text;
BEGIN
  IF NEW.customer_phone IS NULL
     OR NEW.customer_phone !~ '^[0-9]{10}$' THEN
    RAISE EXCEPTION
      'El celular debe tener exactamente 10 digitos numericos.'
      USING ERRCODE = 'P0001';
  END IF;

  IF NEW.customer_name IS NULL
     OR char_length(trim(NEW.customer_name)) < 2
     OR char_length(trim(NEW.customer_name)) > 80 THEN
    RAISE EXCEPTION
      'El nombre debe tener entre 2 y 80 caracteres.'
      USING ERRCODE = 'P0001';
  END IF;

  IF NEW.items IS NULL OR jsonb_typeof(NEW.items) <> 'array' THEN
    RAISE EXCEPTION
      'El formato de los productos del pedido es invalido.'
      USING ERRCODE = 'P0001';
  END IF;

  IF pg_column_size(NEW.items) > 16384
     OR jsonb_array_length(NEW.items) < 1
     OR jsonb_array_length(NEW.items) > 40 THEN
    RAISE EXCEPTION
      'La cantidad o tamano de los productos excede el limite.'
      USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.orders
    WHERE customer_phone = NEW.customer_phone
      AND created_at > (now() - interval '45 seconds')
  ) THEN
    RAISE EXCEPTION
      'Espera 45 segundos antes de registrar otro pedido.'
      USING ERRCODE = 'P0001';
  END IF;

  IF (
    SELECT count(*)
    FROM public.orders
    WHERE created_at > (now() - interval '60 seconds')
  ) >= 25 THEN
    RAISE EXCEPTION
      'Demasiados pedidos simultaneos. Intenta en un minuto.'
      USING ERRCODE = 'P0001';
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(NEW.items)
  LOOP
    IF jsonb_typeof(v_item) <> 'object' THEN
      RAISE EXCEPTION 'Elemento de carrito invalido.'
        USING ERRCODE = 'P0001';
    END IF;

    v_item_id := trim(coalesce(v_item ->> 'id', ''));
    IF v_item_id = ''
       OR coalesce(v_item ->> 'quantity', '') !~ '^[0-9]+$' THEN
      RAISE EXCEPTION 'Producto o cantidad invalida.'
        USING ERRCODE = 'P0001';
    END IF;

    v_qty := (v_item ->> 'quantity')::int;
    IF v_qty < 1 OR v_qty > 50 THEN
      RAISE EXCEPTION 'Cantidad por producto fuera de rango (1-50).'
        USING ERRCODE = 'P0001';
    END IF;

    SELECT id, name, category, price
    INTO v_db_item
    FROM public.menu_items
    WHERE id::text = v_item_id
      AND category NOT LIKE 'Extras - %';

    IF NOT FOUND THEN
      RAISE EXCEPTION
        'Uno de los productos no existe en el menu oficial.'
        USING ERRCODE = 'P0001';
    END IF;

    v_extras_total := 0;
    v_clean_extras := '[]'::jsonb;

    IF v_item ? 'extras'
       AND v_item -> 'extras' IS NOT NULL
       AND jsonb_typeof(v_item -> 'extras') = 'array' THEN
      IF jsonb_array_length(v_item -> 'extras') > 25 THEN
        RAISE EXCEPTION 'Demasiados adicionales en un producto.'
          USING ERRCODE = 'P0001';
      END IF;

      FOR v_ext IN
        SELECT value FROM jsonb_array_elements(v_item -> 'extras')
      LOOP
        IF jsonb_typeof(v_ext) <> 'object' THEN
          RAISE EXCEPTION 'Formato de adicional invalido.'
            USING ERRCODE = 'P0001';
        END IF;

        v_ext_id := trim(coalesce(v_ext ->> 'id', ''));
        IF coalesce(v_ext ->> 'quantity', '1') !~ '^[0-9]+$' THEN
          RAISE EXCEPTION 'Cantidad de adicional invalida.'
            USING ERRCODE = 'P0001';
        END IF;

        v_ext_qty :=
          greatest(1, coalesce((v_ext ->> 'quantity')::int, 1));
        IF v_ext_qty > 30 THEN
          RAISE EXCEPTION 'Adicional supera el limite de 30.'
            USING ERRCODE = 'P0001';
        END IF;

        IF v_ext_id = 'default_sin_hielo' THEN
          v_ext_name := 'Sin hielo';
          v_ext_cat := 'Extras - Opciones Bebidas';
          v_ext_price := 0;
        ELSE
          SELECT name, category, price
          INTO v_ext_name, v_ext_cat, v_ext_price
          FROM public.menu_items
          WHERE id::text = v_ext_id
            AND category LIKE 'Extras - %';

          IF NOT FOUND THEN
            RAISE EXCEPTION
              'Uno de los adicionales no existe en el menu oficial.'
              USING ERRCODE = 'P0001';
          END IF;
        END IF;

        /* Regla QC-03: 2 salsas gratis, luego +$1.000 por par extra */
        IF v_ext_price = 0 AND v_ext_qty > 2 THEN
          v_extras_total :=
            v_extras_total +
            (ceil((v_ext_qty - 2)::numeric / 2.0)::int * 1000);
        ELSE
          v_extras_total :=
            v_extras_total + (v_ext_price * v_ext_qty);
        END IF;

        v_clean_extras := v_clean_extras || jsonb_build_array(
          jsonb_build_object(
            'id', v_ext_id,
            'name', v_ext_name,
            'category', v_ext_cat,
            'price', v_ext_price,
            'quantity', v_ext_qty
          )
        );
      END LOOP;
    END IF;

    v_unit_price := v_db_item.price + v_extras_total;
    v_calculated_subtotal :=
      v_calculated_subtotal + (v_unit_price * v_qty);
    v_clean_comment := left(
      regexp_replace(coalesce(v_item ->> 'comment', ''), '[<>]', '', 'g'),
      220
    );

    v_clean_items := v_clean_items || jsonb_build_array(
      jsonb_build_object(
        'id', v_db_item.id::text,
        'name', v_db_item.name,
        'category', v_db_item.category,
        'price', v_unit_price,
        'quantity', v_qty,
        'extras', v_clean_extras,
        'comment', v_clean_comment
      )
    );
  END LOOP;

  IF v_calculated_subtotal <= 0
     OR v_calculated_subtotal > 2000000 THEN
    RAISE EXCEPTION
      'El monto total del pedido esta fuera de rango permitido.'
      USING ERRCODE = 'P0001';
  END IF;

  IF coalesce(NEW.total, -1) <> v_calculated_subtotal
     OR coalesce(NEW.subtotal, -1) <> v_calculated_subtotal THEN
    RAISE EXCEPTION
      'El total enviado no coincide con los precios oficiales.'
      USING ERRCODE = 'P0001';
  END IF;

  NEW.customer_name := left(
    regexp_replace(trim(NEW.customer_name), '[<>]', '', 'g'),
    80
  );
  NEW.neighborhood := left(
    regexp_replace(
      trim(coalesce(NEW.neighborhood, 'Por confirmar')),
      '[<>]',
      '',
      'g'
    ),
    100
  );
  NEW.address := left(
    regexp_replace(trim(coalesce(NEW.address, '')), '[<>]', '', 'g'),
    200
  );
  NEW.payment_method := CASE
    WHEN NEW.payment_method IN ('Efectivo', 'Transferencia')
      THEN NEW.payment_method
    ELSE 'Efectivo'
  END;
  NEW.order_type := CASE
    WHEN NEW.order_type IN ('delivery', 'pickup')
      THEN NEW.order_type
    ELSE 'delivery'
  END;
  NEW.status := 'pendiente';
  NEW.delivery_fee := 0;
  NEW.subtotal := v_calculated_subtotal;
  NEW.total := v_calculated_subtotal;
  NEW.items := v_clean_items;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_and_price_order ON public.orders;
CREATE TRIGGER trg_validate_and_price_order
  BEFORE INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_and_price_order();

COMMIT;
