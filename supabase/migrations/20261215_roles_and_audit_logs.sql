/* Roles (Owner vs Staff) + Bitacora Inborrable de Auditoria Antana */
BEGIN;

/* 1. Agregar columna role a admin_users (actuales quedan como owner) */
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'admin_users'
      AND column_name = 'role'
  ) THEN
    ALTER TABLE public.admin_users
      ADD COLUMN role text NOT NULL DEFAULT 'owner';
    ALTER TABLE public.admin_users
      ALTER COLUMN role SET DEFAULT 'staff';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'admin_users_role_check'
  ) THEN
    ALTER TABLE public.admin_users
      ADD CONSTRAINT admin_users_role_check
      CHECK (role IN ('owner', 'staff'));
  END IF;
END $$;

/* Garantizar que exista al menos un owner si ya hay registros */
UPDATE public.admin_users
SET role = 'owner'
WHERE id IN (
  SELECT id
  FROM public.admin_users
  ORDER BY created_at ASC
  LIMIT 1
)
AND NOT EXISTS (
  SELECT 1 FROM public.admin_users WHERE role = 'owner'
);

/* 2. Funciones de verificacion de rol (SECURITY DEFINER) */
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

CREATE OR REPLACE FUNCTION public.is_owner()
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
      AND role = 'owner'
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_owner() TO anon, authenticated;

/* 3. Blindar admin_users: Staff solo lee su fila; SOLO Owner gestiona */
DROP POLICY IF EXISTS "Lectura autenticada de admin_users"
  ON public.admin_users;
DROP POLICY IF EXISTS "Lectura segura de admin_users"
  ON public.admin_users;
DROP POLICY IF EXISTS "Solo admin modifica admin_users"
  ON public.admin_users;
DROP POLICY IF EXISTS "Solo owner gestiona admin_users"
  ON public.admin_users;

CREATE POLICY "Lectura segura de admin_users"
  ON public.admin_users FOR SELECT TO authenticated
  USING (
    lower(trim(email)) =
      lower(trim(coalesce(auth.jwt() ->> 'email', '')))
    OR public.is_owner()
  );

CREATE POLICY "Solo owner gestiona admin_users"
  ON public.admin_users FOR ALL TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

/* 4. Anti-autobloqueo de Owners (no borrar ni degradar ultimo owner) */
CREATE OR REPLACE FUNCTION public.prevent_admin_lockout()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_jwt_email text :=
    lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  v_remaining_owners int;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF v_jwt_email <> ''
       AND lower(trim(OLD.email)) = v_jwt_email THEN
      RAISE EXCEPTION
        'Por seguridad no puedes revocar tu propio correo activo.'
        USING ERRCODE = 'P0001';
    END IF;

    IF OLD.role = 'owner' THEN
      SELECT count(*) INTO v_remaining_owners
      FROM public.admin_users
      WHERE id <> OLD.id AND role = 'owner';

      IF v_remaining_owners < 1 THEN
        RAISE EXCEPTION
          'Debe quedar al menos un Propietario (Jefe) activo.'
          USING ERRCODE = 'P0001';
      END IF;
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.role = 'owner' AND NEW.role <> 'owner' THEN
      IF v_jwt_email <> ''
         AND lower(trim(OLD.email)) = v_jwt_email THEN
        RAISE EXCEPTION
          'No puedes quitarte a ti mismo el rol de Propietario.'
          USING ERRCODE = 'P0001';
      END IF;

      SELECT count(*) INTO v_remaining_owners
      FROM public.admin_users
      WHERE id <> OLD.id AND role = 'owner';

      IF v_remaining_owners < 1 THEN
        RAISE EXCEPTION
          'Debe quedar al menos un Propietario (Jefe) activo.'
          USING ERRCODE = 'P0001';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_admin_lockout
  ON public.admin_users;
CREATE TRIGGER trg_prevent_admin_lockout
  BEFORE DELETE OR UPDATE OF role ON public.admin_users
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_admin_lockout();

/* 5. Tabla inborrable de Auditoria (SOLO lectura para Owner) */
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  actor_email text NOT NULL,
  actor_role text NOT NULL DEFAULT 'staff',
  module text NOT NULL,
  action text NOT NULL,
  target_name text NOT NULL,
  summary text NOT NULL,
  before_data jsonb,
  after_data jsonb
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at
  ON public.admin_audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_module
  ON public.admin_audit_logs (module);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Solo owner lee admin_audit_logs"
  ON public.admin_audit_logs;
CREATE POLICY "Solo owner lee admin_audit_logs"
  ON public.admin_audit_logs FOR SELECT TO authenticated
  USING (public.is_owner());

/* 6. Trigger centralizado que registra cambios automaticamente */
CREATE OR REPLACE FUNCTION public.record_admin_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text :=
    lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  v_role text := 'sistema';
  v_module text := 'general';
  v_target text := '';
  v_summary text := '';
  v_before jsonb := NULL;
  v_after jsonb := NULL;
  v_changes text[] := ARRAY[]::text[];
BEGIN
  IF v_email = '' THEN
    v_email := 'consola-sql';
  ELSE
    SELECT coalesce(role, 'staff') INTO v_role
    FROM public.admin_users
    WHERE lower(trim(email)) = v_email
    LIMIT 1;
    v_role := coalesce(v_role, 'staff');
  END IF;

  /* A. Cambios en menu_items (Platos y Adicionales) */
  IF TG_TABLE_NAME = 'menu_items' THEN
    v_module := 'menu';
    IF TG_OP = 'INSERT' THEN
      v_target := coalesce(NEW.name, 'Producto');
      v_summary := format(
        'Creo "%s" en %s ($%s)',
        NEW.name,
        NEW.category,
        NEW.price
      );
      v_after := jsonb_build_object(
        'name', NEW.name,
        'category', NEW.category,
        'price', NEW.price,
        'is_out_of_stock', NEW.is_out_of_stock
      );
    ELSIF TG_OP = 'DELETE' THEN
      v_target := coalesce(OLD.name, 'Producto');
      v_summary := format(
        'Elimino "%s" de %s (costaba $%s)',
        OLD.name,
        OLD.category,
        OLD.price
      );
      v_before := jsonb_build_object(
        'name', OLD.name,
        'category', OLD.category,
        'price', OLD.price,
        'is_out_of_stock', OLD.is_out_of_stock
      );
    ELSIF TG_OP = 'UPDATE' THEN
      v_target := coalesce(NEW.name, OLD.name, 'Producto');
      IF OLD.price IS DISTINCT FROM NEW.price THEN
        v_changes := array_append(
          v_changes,
          format('Precio $%s -> $%s', OLD.price, NEW.price)
        );
      END IF;
      IF OLD.is_out_of_stock IS DISTINCT FROM NEW.is_out_of_stock THEN
        v_changes := array_append(
          v_changes,
          CASE
            WHEN NEW.is_out_of_stock THEN 'Estado: Disponible -> Agotado'
            ELSE 'Estado: Agotado -> Disponible'
          END
        );
      END IF;
      IF OLD.name IS DISTINCT FROM NEW.name THEN
        v_changes := array_append(
          v_changes,
          format('Nombre "%s" -> "%s"', OLD.name, NEW.name)
        );
      END IF;
      IF OLD.category IS DISTINCT FROM NEW.category THEN
        v_changes := array_append(
          v_changes,
          format('Categoria %s -> %s', OLD.category, NEW.category)
        );
      END IF;
      IF OLD.description IS DISTINCT FROM NEW.description THEN
        v_changes := array_append(v_changes, 'Descripcion editada');
      END IF;
      IF OLD.image_url IS DISTINCT FROM NEW.image_url THEN
        v_changes := array_append(v_changes, 'Foto actualizada');
      END IF;

      IF array_length(v_changes, 1) IS NULL THEN
        RETURN NEW;
      END IF;

      v_summary := format(
        'Edito "%s": %s',
        v_target,
        array_to_string(v_changes, ' | ')
      );
      v_before := jsonb_build_object(
        'name', OLD.name,
        'category', OLD.category,
        'price', OLD.price,
        'is_out_of_stock', OLD.is_out_of_stock,
        'description', OLD.description
      );
      v_after := jsonb_build_object(
        'name', NEW.name,
        'category', NEW.category,
        'price', NEW.price,
        'is_out_of_stock', NEW.is_out_of_stock,
        'description', NEW.description
      );
    END IF;

  /* B. Cambios en settings (Perfil, Alertas, Limites, Recomendaciones) */
  ELSIF TG_TABLE_NAME = 'settings' THEN
    v_module := 'settings';
    v_target := 'Configuracion General';
    IF TG_OP = 'UPDATE' THEN
      IF OLD.config IS NOT DISTINCT FROM NEW.config THEN
        RETURN NEW;
      END IF;
      IF (OLD.config -> 'branding')
         IS DISTINCT FROM (NEW.config -> 'branding') THEN
        v_changes := array_append(v_changes, 'Perfil y Marca');
      END IF;
      IF (OLD.config -> 'preOrderAlert')
         IS DISTINCT FROM (NEW.config -> 'preOrderAlert')
         OR (OLD.config -> 'normalAlert')
         IS DISTINCT FROM (NEW.config -> 'normalAlert')
         OR (OLD.config -> 'delayAlert')
         IS DISTINCT FROM (NEW.config -> 'delayAlert')
         OR (OLD.config -> 'closedAlert')
         IS DISTINCT FROM (NEW.config -> 'closedAlert') THEN
        v_changes := array_append(v_changes, 'Alertas de Tienda');
      END IF;
      IF (OLD.config -> 'whatsappTemplate')
         IS DISTINCT FROM (NEW.config -> 'whatsappTemplate') THEN
        v_changes := array_append(v_changes, 'Plantilla WhatsApp');
      END IF;
      IF (OLD.config -> 'categoryLimits')
         IS DISTINCT FROM (NEW.config -> 'categoryLimits') THEN
        v_changes := array_append(v_changes, 'Limites de Pedido');
      END IF;
      IF (OLD.config -> 'productRecommendations')
         IS DISTINCT FROM (NEW.config -> 'productRecommendations') THEN
        v_changes := array_append(v_changes, 'Recomendaciones');
      END IF;
      IF (OLD.config -> 'customCategories')
         IS DISTINCT FROM (NEW.config -> 'customCategories') THEN
        v_changes := array_append(v_changes, 'Categorias');
      END IF;
      IF (OLD.config -> 'sessionTimeoutMinutes')
         IS DISTINCT FROM (NEW.config -> 'sessionTimeoutMinutes') THEN
        v_changes := array_append(v_changes, 'Tiempo de Sesion');
      END IF;

      IF array_length(v_changes, 1) IS NULL THEN
        v_changes := array_append(v_changes, 'Ajustes internos');
      END IF;

      v_summary := format(
        'Actualizo ajustes: %s',
        array_to_string(v_changes, ', ')
      );
      v_before := jsonb_build_object(
        'preOrderAlert', OLD.config -> 'preOrderAlert',
        'branding', OLD.config -> 'branding',
        'sessionTimeoutMinutes', OLD.config -> 'sessionTimeoutMinutes'
      );
      v_after := jsonb_build_object(
        'preOrderAlert', NEW.config -> 'preOrderAlert',
        'branding', NEW.config -> 'branding',
        'sessionTimeoutMinutes', NEW.config -> 'sessionTimeoutMinutes'
      );
    ELSE
      RETURN COALESCE(NEW, OLD);
    END IF;

  /* C. Cambios en admin_users (Accesos VIP y Roles) */
  ELSIF TG_TABLE_NAME = 'admin_users' THEN
    v_module := 'security';
    IF TG_OP = 'INSERT' THEN
      v_target := NEW.email;
      v_summary := format(
        'Autorizo acceso a %s con rol %s',
        NEW.email,
        upper(coalesce(NEW.role, 'staff'))
      );
      v_after := jsonb_build_object(
        'email', NEW.email,
        'role', NEW.role
      );
    ELSIF TG_OP = 'UPDATE' THEN
      IF OLD.role IS NOT DISTINCT FROM NEW.role THEN
        RETURN NEW;
      END IF;
      v_target := NEW.email;
      v_summary := format(
        'Cambio rol de %s: %s -> %s',
        NEW.email,
        upper(coalesce(OLD.role, 'staff')),
        upper(coalesce(NEW.role, 'staff'))
      );
      v_before := jsonb_build_object('role', OLD.role);
      v_after := jsonb_build_object('role', NEW.role);
    ELSIF TG_OP = 'DELETE' THEN
      v_target := OLD.email;
      v_summary := format(
        'Revoco acceso de %s (tenia rol %s)',
        OLD.email,
        upper(coalesce(OLD.role, 'staff'))
      );
      v_before := jsonb_build_object(
        'email', OLD.email,
        'role', OLD.role
      );
    END IF;

  /* D. Cambio de estado en orders (Pendiente -> Entregado, etc.) */
  ELSIF TG_TABLE_NAME = 'orders' THEN
    v_module := 'orders';
    IF TG_OP = 'UPDATE'
       AND OLD.status IS DISTINCT FROM NEW.status THEN
      v_target := coalesce(NEW.customer_name, 'Pedido');
      v_summary := format(
        'Cambio estado del pedido de %s ($%s): %s -> %s',
        coalesce(NEW.customer_name, 'Cliente'),
        coalesce(NEW.total, 0),
        coalesce(OLD.status, 'pendiente'),
        coalesce(NEW.status, 'pendiente')
      );
      v_before := jsonb_build_object('status', OLD.status);
      v_after := jsonb_build_object('status', NEW.status);
    ELSE
      RETURN COALESCE(NEW, OLD);
    END IF;
  END IF;

  INSERT INTO public.admin_audit_logs (
    actor_email,
    actor_role,
    module,
    action,
    target_name,
    summary,
    before_data,
    after_data
  ) VALUES (
    v_email,
    v_role,
    v_module,
    TG_OP,
    v_target,
    v_summary,
    v_before,
    v_after
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_menu_items ON public.menu_items;
CREATE TRIGGER trg_audit_menu_items
  AFTER INSERT OR UPDATE OR DELETE ON public.menu_items
  FOR EACH ROW
  EXECUTE FUNCTION public.record_admin_audit();

DROP TRIGGER IF EXISTS trg_audit_settings ON public.settings;
CREATE TRIGGER trg_audit_settings
  AFTER UPDATE ON public.settings
  FOR EACH ROW
  EXECUTE FUNCTION public.record_admin_audit();

DROP TRIGGER IF EXISTS trg_audit_admin_users ON public.admin_users;
CREATE TRIGGER trg_audit_admin_users
  AFTER INSERT OR UPDATE OR DELETE ON public.admin_users
  FOR EACH ROW
  EXECUTE FUNCTION public.record_admin_audit();

DROP TRIGGER IF EXISTS trg_audit_orders_status ON public.orders;
CREATE TRIGGER trg_audit_orders_status
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.record_admin_audit();

COMMIT;
