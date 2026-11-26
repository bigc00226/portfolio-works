-- 組織：部・課と社員（役職）
CREATE TABLE departments (
  id   text PRIMARY KEY,
  name text NOT NULL
);
CREATE TABLE sections (
  id      text PRIMARY KEY,
  dept_id text NOT NULL REFERENCES departments (id),
  name    text NOT NULL
);
CREATE TABLE users (
  id         text PRIMARY KEY,
  name       text NOT NULL,
  title      text NOT NULL,
  role       text NOT NULL CHECK (role IN ('staff', 'chief', 'deputy_head', 'head', 'accounting', 'legal', 'director')),
  dept_id    text REFERENCES departments (id),
  section_id text REFERENCES sections (id),
  sort       integer NOT NULL DEFAULT 0
);
-- 不在（出張・休暇）と、その間の代理
CREATE TABLE absences (
  user_id   text NOT NULL REFERENCES users (id),
  starts_on date NOT NULL,
  ends_on   date NOT NULL,
  deputy_id text NOT NULL REFERENCES users (id),
  reason    text NOT NULL
);

-- 申請（稟議）。金額は税込の円
CREATE TABLE requests (
  id           serial PRIMARY KEY,
  no           text NOT NULL UNIQUE,
  applicant_id text NOT NULL REFERENCES users (id),
  category     text NOT NULL CHECK (category IN ('purchase', 'contract', 'travel')),
  title        text NOT NULL,
  amount       integer NOT NULL CHECK (amount >= 0),
  reason       text NOT NULL DEFAULT '',
  status       text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'approved', 'returned', 'rejected')),
  current_step integer NOT NULL DEFAULT 1,
  step_count   integer NOT NULL,
  created_at   timestamptz NOT NULL
);
-- 承認ルート：段と、段ごとの承認者（不在の人の段には代理も）
CREATE TABLE route_steps (
  request_id integer NOT NULL REFERENCES requests (id) ON DELETE CASCADE,
  step_no    integer NOT NULL,
  label      text NOT NULL,
  kind       text NOT NULL CHECK (kind IN ('one', 'all')),
  PRIMARY KEY (request_id, step_no)
);
CREATE TABLE step_approvers (
  request_id integer NOT NULL,
  step_no    integer NOT NULL,
  user_id    text NOT NULL REFERENCES users (id),
  deputy_for text REFERENCES users (id),
  FOREIGN KEY (request_id, step_no) REFERENCES route_steps ON DELETE CASCADE
);
-- 承認・差し戻し・却下
CREATE TABLE actions (
  id         serial PRIMARY KEY,
  request_id integer NOT NULL REFERENCES requests (id) ON DELETE CASCADE,
  step_no    integer NOT NULL,
  user_id    text NOT NULL REFERENCES users (id),
  deputy_for text REFERENCES users (id),
  action     text NOT NULL CHECK (action IN ('approve', 'return', 'reject')),
  comment    text NOT NULL DEFAULT '',
  acted_at   timestamptz NOT NULL
);
-- 監査ログ（追記だけ）：誰が・いつ・何をしたか
CREATE TABLE audit_log (
  id         bigserial PRIMARY KEY,
  request_id integer NOT NULL REFERENCES requests (id) ON DELETE CASCADE,
  actor_id   text NOT NULL REFERENCES users (id),
  event      text NOT NULL,
  detail     jsonb NOT NULL DEFAULT '{}',
  at         timestamptz NOT NULL
);
-- 通知（メール・Teams で送るもの。開発環境では送らずに記録だけ）
CREATE TABLE notifications (
  id         bigserial PRIMARY KEY,
  request_id integer NOT NULL REFERENCES requests (id) ON DELETE CASCADE,
  to_user    text NOT NULL REFERENCES users (id),
  kind       text NOT NULL,
  created_at timestamptz NOT NULL,
  sent_at    timestamptz
);
