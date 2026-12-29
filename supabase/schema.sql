-- DocuMind database. Paste all of this into Supabase > SQL Editor and press Run.

-- 1. pgvector: lets Postgres store and compare embeddings
create schema if not exists extensions;
create extension if not exists vector with schema extensions;

-- 2. One row per passage of a PDF
create table if not exists public.passages (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid(),
  document_id uuid not null,
  content text not null check (length(content) <= 4000),
  metadata jsonb not null default '{}',             -- file name, page, position on the page
  embedding extensions.vector(384) not null,        -- all-MiniLM-L6-v2 makes 384 numbers
  words tsvector generated always as (to_tsvector('english', content)) stored
);

-- Every search looks at one user's documents only, so we compare against all of
-- that user's passages exactly. An approximate index (HNSW) is worth adding only
-- when one user has tens of thousands of passages.
create index if not exists passages_owner on public.passages (user_id, document_id, id);

-- 3. Row level security: people can only touch their own rows.
-- This is what makes it safe to call the database from the browser.
alter table public.passages enable row level security;

drop policy if exists "Read own passages" on public.passages;
create policy "Read own passages" on public.passages
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Add own passages" on public.passages;
create policy "Add own passages" on public.passages
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "Delete own passages" on public.passages;
create policy "Delete own passages" on public.passages
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.passages from anon, authenticated;
grant select, insert, delete on public.passages to authenticated;

-- 4. Hybrid search: meaning (pgvector) + keywords (full-text search),
--    joined with Reciprocal Rank Fusion: 1 / (60 + rank)
create or replace function public.hybrid_search(
  query_text text,
  query_embedding extensions.vector(384),
  document_ids uuid[],
  match_count int default 6,
  keyword_weight float default 0.5
)
returns table (
  id bigint, document_id uuid, content text, metadata jsonb,
  score float, vector_rank int, keyword_rank int
)
language sql stable security invoker
set search_path = public, extensions
as $$
  with question as (
    -- "&" means every word must match. We use "|" so that any word can match.
    select nullif(replace(plainto_tsquery('english', query_text)::text, '&', '|'), '')::tsquery as terms
  ),
  mine as (
    select p.* from passages p where p.document_id = any (document_ids)
  ),
  by_meaning as (
    select m.id,
           1 - (m.embedding <=> query_embedding) as score,   -- <=> is cosine distance
           row_number() over (order by m.embedding <=> query_embedding, m.id) as rank
    from mine m
  ),
  by_keyword as (
    select m.id, row_number() over (order by ts_rank(m.words, q.terms, 1) desc, m.id) as rank
    from mine m, question q
    where m.words @@ q.terms
  )
  select m.id, m.document_id, m.content, m.metadata,
         v.score::float, v.rank::int, k.rank::int
  from by_meaning v
  join mine m on m.id = v.id
  left join by_keyword k on k.id = v.id
  order by 1.0 / (60 + v.rank) + coalesce(keyword_weight / (60 + k.rank), 0) desc, v.rank
  limit least(match_count, 50);
$$;

-- 5. Evenly spaced passages, for "summarise this document"
create or replace function public.sample_passages(document_ids uuid[], sample_size int default 14)
returns table (id bigint, document_id uuid, content text, metadata jsonb)
language sql stable security invoker
set search_path = public, extensions
as $$
  with numbered as (
    select p.*, row_number() over (order by p.document_id, p.id) - 1 as n, count(*) over () as total
    from passages p where p.document_id = any (document_ids)
  )
  select n.id, n.document_id, n.content, n.metadata
  from numbered n
  where n.n = 0
     or floor(n.n * least(sample_size, 50)::numeric / n.total) > floor((n.n - 1) * least(sample_size, 50)::numeric / n.total)
  order by n.n;
$$;

revoke execute on function public.hybrid_search from public, anon;
revoke execute on function public.sample_passages from public, anon;
grant execute on function public.hybrid_search to authenticated;
grant execute on function public.sample_passages to authenticated;
