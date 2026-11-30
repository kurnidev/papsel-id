-- Nullable expiry deliberately preserves the visibility of pre-extension listings.
ALTER TABLE properties ADD COLUMN transaction_type text NOT NULL DEFAULT 'sale';
ALTER TABLE properties ADD COLUMN price_unit text NOT NULL DEFAULT 'total';
ALTER TABLE properties ADD COLUMN rental_period text;
ALTER TABLE properties ADD COLUMN minimum_rental_months integer;
ALTER TABLE properties ADD COLUMN deposit numeric(18,2);
ALTER TABLE properties ADD COLUMN available_from date;
ALTER TABLE properties ADD COLUMN available_until date;
ALTER TABLE properties ADD COLUMN expires_at timestamptz;
ALTER TABLE properties ADD COLUMN availability_confirmed_at timestamptz;
ALTER TABLE properties ADD COLUMN location_precision text NOT NULL DEFAULT 'exact';
ALTER TABLE properties ADD COLUMN boundary jsonb NOT NULL DEFAULT '[]';
ALTER TABLE properties DROP CONSTRAINT properties_status_check;
ALTER TABLE properties ADD CONSTRAINT properties_status_check CHECK(status IN ('draft','submitted','pending_review','approved','published','revision_required','rejected','inactive','sold','rented'));
ALTER TABLE properties ADD CONSTRAINT properties_quote_check CHECK (
 transaction_type IN ('sale','rent') AND price_unit IN ('total','m2','hectare') AND
 ((transaction_type='sale' AND rental_period IS NULL AND minimum_rental_months IS NULL AND deposit IS NULL) OR
  (transaction_type='rent' AND rental_period IS NOT NULL AND rental_period IN ('month','year','season') AND (minimum_rental_months IS NULL OR rental_period IN ('month','year')))) AND
 (minimum_rental_months IS NULL OR minimum_rental_months BETWEEN 1 AND 1200) AND
 (deposit IS NULL OR deposit>=0) AND (available_from IS NULL OR available_until IS NULL OR available_until>=available_from) AND
 location_precision IN ('exact','approximate')
);
CREATE FUNCTION valid_listing_boundary(value jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE point jsonb;
BEGIN
 IF jsonb_typeof(value)<>'array' THEN RETURN false; END IF;
 IF jsonb_array_length(value)>100 OR jsonb_array_length(value) IN (1,2) THEN RETURN false; END IF;
 FOR point IN SELECT * FROM jsonb_array_elements(value) LOOP
  IF jsonb_typeof(point)<>'array' THEN RETURN false; END IF;
  IF jsonb_array_length(point)<>2 THEN RETURN false; END IF;
  IF jsonb_typeof(point->0)<>'number' OR jsonb_typeof(point->1)<>'number' THEN RETURN false; END IF;
  IF (point->>0)::numeric NOT BETWEEN -90 AND 90 OR (point->>1)::numeric NOT BETWEEN -180 AND 180 THEN RETURN false; END IF;
 END LOOP;
 RETURN true;
END;
$$;
ALTER TABLE properties ADD CONSTRAINT properties_boundary_check CHECK(valid_listing_boundary(boundary));
CREATE INDEX properties_quote_idx ON properties(transaction_type,price_unit,rental_period,price) WHERE deleted_at IS NULL;
CREATE INDEX properties_expiry_idx ON properties(expires_at) WHERE status='published' AND deleted_at IS NULL;
