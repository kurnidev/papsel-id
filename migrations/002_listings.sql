CREATE TABLE property_categories (name text PRIMARY KEY);
INSERT INTO property_categories VALUES ('Tanah'),('Rumah'),('Ruko'),('Bangunan'),('Kebun'),('Sawah');
CREATE TABLE locations (id text PRIMARY KEY,name text NOT NULL,type text NOT NULL CHECK(type IN ('regency','district','village')),parent_id text REFERENCES locations(id), UNIQUE(name,parent_id));
CREATE INDEX locations_parent_idx ON locations(parent_id);
INSERT INTO locations VALUES ('merauke','Merauke','regency',NULL),('boven-digoel','Boven Digoel','regency',NULL),('mappi','Mappi','regency',NULL),('asmat','Asmat','regency',NULL),('merauke-kota','Merauke','district','merauke'),('tanah-miring','Tanah Miring','district','merauke'),('mandobo','Mandobo','district','boven-digoel'),('obaa','Obaa','district','mappi'),('agats','Agats','district','asmat'),('rimba-jaya','Rimba Jaya','village','merauke-kota'),('kelapa-lima','Kelapa Lima','village','merauke-kota');
CREATE TABLE properties (
 id text PRIMARY KEY,owner_id text NOT NULL REFERENCES users(id),slug text UNIQUE NOT NULL,title text NOT NULL,category text NOT NULL REFERENCES property_categories(name),
 location_id text NOT NULL REFERENCES locations(id), address text NOT NULL,land_area numeric(16,2) NOT NULL CHECK(land_area>0),building_area numeric(16,2) CHECK(building_area>=0),
 price numeric(18,2) NOT NULL CHECK(price>=0),negotiable boolean NOT NULL DEFAULT false,description text NOT NULL,certificate text NOT NULL,road_access text NOT NULL,
 facilities jsonb NOT NULL DEFAULT '[]',details jsonb NOT NULL DEFAULT '{}',latitude double precision CHECK(latitude BETWEEN -90 AND 90),longitude double precision CHECK(longitude BETWEEN -180 AND 180),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','pending_review','approved','published','revision_required','rejected','inactive','sold')),
 featured boolean NOT NULL DEFAULT false,demo boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),published_at timestamptz,deleted_at timestamptz
);
CREATE INDEX properties_public_idx ON properties(status,created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX properties_owner_idx ON properties(owner_id);
CREATE INDEX properties_filter_idx ON properties(category,location_id,price,land_area);
CREATE INDEX properties_search_idx ON properties USING gin(to_tsvector('simple',title || ' ' || description || ' ' || address));
CREATE TABLE uploads (id text PRIMARY KEY,owner_id text NOT NULL REFERENCES users(id),kind text NOT NULL CHECK(kind IN ('image','document')),path text NOT NULL,name text NOT NULL,mime text NOT NULL,size int NOT NULL CHECK(size>0),created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE property_images (id text PRIMARY KEY,property_id text NOT NULL REFERENCES properties(id) ON DELETE CASCADE,upload_id text REFERENCES uploads(id),url text NOT NULL,alt text NOT NULL DEFAULT '',position int NOT NULL DEFAULT 0,UNIQUE(property_id,upload_id));
CREATE TABLE property_documents (property_id text NOT NULL REFERENCES properties(id) ON DELETE CASCADE,upload_id text NOT NULL REFERENCES uploads(id),PRIMARY KEY(property_id,upload_id));
CREATE TABLE favorites (user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,property_id text NOT NULL REFERENCES properties(id) ON DELETE CASCADE,group_name text NOT NULL DEFAULT '',created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,property_id));
CREATE TABLE moderation_logs (id text PRIMARY KEY,property_id text NOT NULL REFERENCES properties(id),actor_id text NOT NULL REFERENCES users(id),from_status text,to_status text NOT NULL,reason text NOT NULL DEFAULT '',created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX moderation_property_idx ON moderation_logs(property_id,created_at DESC);
