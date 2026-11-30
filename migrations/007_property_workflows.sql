CREATE TABLE saved_searches (
 id text PRIMARY KEY,
 user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 name text NOT NULL CHECK(length(name) BETWEEN 1 AND 100),
 filters jsonb NOT NULL DEFAULT '{}',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX saved_searches_user_idx ON saved_searches(user_id);
CREATE TABLE saved_search_matches (
 id text PRIMARY KEY,
 search_id text NOT NULL REFERENCES saved_searches(id) ON DELETE CASCADE,
 property_id text NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(search_id,property_id)
);
CREATE TABLE survey_requests (
 id text PRIMARY KEY,
 property_id text NOT NULL REFERENCES properties(id),
 user_id text NOT NULL REFERENCES users(id),
 name text NOT NULL,
 email text NOT NULL,
 phone text NOT NULL,
 message text NOT NULL DEFAULT '',
 scheduled_at timestamptz NOT NULL,
 time_zone text NOT NULL DEFAULT 'Asia/Jayapura' CHECK(time_zone='Asia/Jayapura'),
 consent_at timestamptz NOT NULL,
 consent_version text NOT NULL,
 status text NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','confirmed','completed','cancelled')),
 notes text NOT NULL DEFAULT '',
 forwarded_at timestamptz,
 forwarded_to text REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX survey_requests_user_idx ON survey_requests(user_id,created_at DESC);
CREATE INDEX survey_requests_forwarded_idx ON survey_requests(forwarded_to) WHERE forwarded_at IS NOT NULL;
