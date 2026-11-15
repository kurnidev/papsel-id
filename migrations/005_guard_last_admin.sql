CREATE FUNCTION protect_last_super_admin() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.role='super_admin' AND NOT OLD.suspended AND (TG_OP='DELETE' OR NEW.role<>'super_admin' OR NEW.suspended) THEN
  -- Serialize removal of active root accounts, including concurrent API/CLI changes.
  PERFORM pg_advisory_xact_lock(20261115);
  IF NOT EXISTS(SELECT 1 FROM users WHERE role='super_admin' AND NOT suspended AND id<>OLD.id) THEN
   RAISE EXCEPTION 'The last active super administrator cannot be removed';
  END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
CREATE TRIGGER users_last_super_admin BEFORE UPDATE OR DELETE ON users FOR EACH ROW EXECUTE FUNCTION protect_last_super_admin();
