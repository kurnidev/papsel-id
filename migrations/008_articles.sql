CREATE TABLE articles (
 id text PRIMARY KEY,
 slug text NOT NULL UNIQUE CHECK (length(slug)<=100 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 category text NOT NULL CHECK (category IN ('announcement','land-guide','property-tips')),
 status text NOT NULL CHECK (status IN ('draft','published','archived')),
 cover_image text NOT NULL DEFAULT '',
 cover_alt text NOT NULL DEFAULT '',
 content jsonb NOT NULL,
 sources jsonb NOT NULL DEFAULT '[]',
 published_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX articles_public_idx ON articles(status,published_at DESC,id);
CREATE INDEX articles_category_idx ON articles(category,status,published_at DESC);
