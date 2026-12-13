-- Jijenge Migration 002: Tenant Isolation, Session Revocation & Mass-Scale Indexes
-- Target: PostgreSQL 15+

-- 1. Revocable User Sessions (Supports server-side logout & token invalidation)
CREATE TABLE IF NOT EXISTS user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_jti VARCHAR(64) NOT NULL UNIQUE,
  active_role VARCHAR(32) NOT NULL,
  ip_address INET,
  user_agent TEXT,
  revoked_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_active
  ON user_sessions (user_id, expires_at DESC)
  WHERE revoked_at IS NULL;

-- 2. Relational RFQ <-> Matched Businesses (Strict Supplier Bid Scoping)
CREATE TABLE IF NOT EXISTS rfq_matched_businesses (
  quote_request_id UUID NOT NULL REFERENCES quote_requests(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  matched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (quote_request_id, business_id)
);

CREATE INDEX IF NOT EXISTS idx_rfq_matched_biz
  ON rfq_matched_businesses (business_id, matched_at DESC);

-- 3. Conversation Thread Participants (Strict Private Thread Isolation)
CREATE TABLE IF NOT EXISTS conversation_participants (
  conversation_id UUID NOT NULL REFERENCES conversation_threads(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_conv_participants_user
  ON conversation_participants (user_id);

-- 4. High-Traffic Kenyan Marketplace Composite Indexes
CREATE INDEX IF NOT EXISTS idx_products_discovery
  ON products (availability, county, category_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_quotations_rfq_biz
  ON quotations (quote_request_id, business_id, status);

CREATE INDEX IF NOT EXISTS idx_quote_requests_buyer
  ON quote_requests (buyer_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_category_ts
  ON audit_logs (category, created_at DESC);

-- 5. PostgreSQL Row-Level Security (RLS) Multi-Tenant Policies
-- Activate when database queries run with SET LOCAL app.current_user_id = '<uuid>';
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS projects_owner_isolation ON projects;
CREATE POLICY projects_owner_isolation ON projects
  USING (
    owner_user_id::text = current_setting('app.current_user_id', true)
    OR current_setting('app.current_user_role', true) = 'admin'
  );

ALTER TABLE products ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS products_public_read_owner_write ON products;
CREATE POLICY products_public_read_owner_write ON products
  FOR SELECT
  USING (
    availability <> 'Paused'
    OR EXISTS (
      SELECT 1 FROM business_memberships bm
      WHERE bm.business_id = products.business_id
        AND bm.user_id::text = current_setting('app.current_user_id', true)
    )
    OR current_setting('app.current_user_role', true) = 'admin'
  );

ALTER TABLE quotations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS quotations_strict_isolation ON quotations;
CREATE POLICY quotations_strict_isolation ON quotations
  USING (
    EXISTS (
      SELECT 1 FROM quote_requests qr
      WHERE qr.id = quotations.quote_request_id
        AND qr.buyer_user_id::text = current_setting('app.current_user_id', true)
    )
    OR EXISTS (
      SELECT 1 FROM business_memberships bm
      WHERE bm.business_id = quotations.business_id
        AND bm.user_id::text = current_setting('app.current_user_id', true)
    )
    OR current_setting('app.current_user_role', true) = 'admin'
  );
