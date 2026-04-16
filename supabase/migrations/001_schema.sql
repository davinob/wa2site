-- wa2site database schema
-- Run this in your Supabase SQL Editor to set up the database

-- Required extensions
create extension if not exists vector;

-- Categories table
create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  display_order int default 0
);

-- Questions table
create table if not exists questions (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references categories(id),
  question_text text not null,
  answer_text text not null,
  asker_name text,
  asked_at timestamptz,
  answered_at timestamptz,
  whatsapp_msg_id text unique,
  source text not null default 'whatsapp',
  hidden boolean not null default false,
  embedding vector(1536),
  fts tsvector generated always as (
    to_tsvector('simple', question_text || ' ' || answer_text)
  ) stored,
  created_at timestamptz default now()
);

-- Reports table (for community moderation)
create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  question_id uuid references questions(id) on delete cascade,
  reason text not null,
  resolved boolean not null default false,
  created_at timestamptz default now()
);

-- Indexes
create index if not exists questions_embedding_idx on questions using hnsw (embedding vector_cosine_ops);
create index if not exists questions_fts_idx on questions using gin (fts);
create index if not exists questions_category_idx on questions (category_id);
create index if not exists idx_questions_hidden on questions (hidden) where hidden = false;

-- Search functions

create or replace function semantic_search(
  query_embedding vector(1536),
  match_count int default 20
)
returns table (
  id uuid,
  question_text text,
  answer_text text,
  category_name text,
  source text,
  similarity float
)
language sql stable as $$
  select
    q.id,
    q.question_text,
    q.answer_text,
    c.name as category_name,
    q.source,
    1 - (q.embedding <=> query_embedding) as similarity
  from questions q
  left join categories c on c.id = q.category_id
  where q.embedding is not null
    and q.hidden = false
  order by q.embedding <=> query_embedding
  limit match_count;
$$;

create or replace function keyword_search(
  query_text text,
  match_count int default 20
)
returns table (
  id uuid,
  question_text text,
  answer_text text,
  category_name text,
  source text,
  rank float
)
language sql stable as $$
  select
    q.id,
    q.question_text,
    q.answer_text,
    c.name as category_name,
    q.source,
    ts_rank(q.fts, websearch_to_tsquery('simple', query_text)) as rank
  from questions q
  left join categories c on c.id = q.category_id
  where q.fts @@ websearch_to_tsquery('simple', query_text)
    and q.hidden = false
  order by rank desc
  limit match_count;
$$;

-- Row Level Security: public read access
alter table categories enable row level security;
alter table questions enable row level security;
alter table reports enable row level security;

create policy "Allow public read access on categories"
  on categories for select using (true);

create policy "Allow public read access on questions"
  on questions for select using (true);
