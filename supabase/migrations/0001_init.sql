-- AEhsas initial schema.
-- Rules: every record belongs to one organisation; cross-organisation links are
-- impossible (composite foreign keys); published passports are frozen snapshots.

create type member_role as enum ('owner','admin','editor','viewer');
create type record_status as enum ('draft','pending','review','active','verified','published','expired','missing');
create type visibility as enum ('public','limited','private');

create table organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  industry text,
  country text,
  created_at timestamptz not null default now()
);

create table memberships (
  org_id uuid not null references organisations on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role member_role not null default 'viewer',
  primary key (org_id, user_id)
);

create table products (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organisations on delete cascade,
  code text not null,
  name text not null,
  sector text not null default 'furniture',
  category text,
  description text,
  image_path text,
  status record_status not null default 'draft',
  -- Sector-specific fields live here until the EU rules for that sector are final.
  attributes jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id), unique (org_id, code)
);

create table suppliers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organisations on delete cascade,
  name text not null,
  type text, tier text, country text,
  status record_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id)
);

create table materials (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organisations on delete cascade,
  name text not null,
  type text, standard text, origin text,
  status record_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id)
);

create table components (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organisations on delete cascade,
  product_id uuid not null,
  material_id uuid,
  supplier_id uuid,
  name text not null,
  quantity numeric check (quantity > 0),
  unit text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (org_id, product_id) references products (org_id, id) on delete cascade,
  foreign key (org_id, material_id) references materials (org_id, id),
  foreign key (org_id, supplier_id) references suppliers (org_id, id)
);

create table evidence (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organisations on delete cascade,
  supplier_id uuid,
  file_name text not null,
  file_path text not null,
  type text,
  expires_on date,
  status record_status not null default 'review',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  -- Files must sit in the organisation's own storage folder.
  check (file_path like org_id::text || '/%'),
  foreign key (org_id, supplier_id) references suppliers (org_id, id)
);

create table claims (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organisations on delete cascade,
  product_id uuid,            -- null means the claim applies to all products
  statement text not null,
  type text,
  status record_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, product_id) references products (org_id, id) on delete cascade
);

create table claim_evidence (
  org_id uuid not null,
  claim_id uuid not null,
  evidence_id uuid not null,
  primary key (claim_id, evidence_id),
  foreign key (org_id, claim_id) references claims (org_id, id) on delete cascade,
  foreign key (org_id, evidence_id) references evidence (org_id, id) on delete cascade
);

create table batches (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organisations on delete cascade,
  product_id uuid not null,
  batch_code text not null,
  quantity integer check (quantity > 0),
  manufactured_on date,
  visibility visibility not null default 'private',
  -- Random, hard-to-guess identifier used in the QR link.
  public_id uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id), unique (org_id, batch_code),
  foreign key (org_id, product_id) references products (org_id, id)
);

create table passport_versions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  batch_id uuid not null,
  version integer not null,
  snapshot jsonb not null,
  published_by uuid not null,
  published_at timestamptz not null default now(),
  unique (batch_id, version),
  foreign key (org_id, batch_id) references batches (org_id, id)
);

create table audit_log (
  id bigint generated always as identity primary key,
  org_id uuid not null,
  user_id uuid,
  action text not null,
  entity text not null,
  entity_id uuid,
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);
create index on audit_log (org_id, at desc);

-- Role check. security definer avoids recursive policies on memberships.
create function has_role(o uuid, allowed member_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships
    where org_id = o and user_id = auth.uid() and role = any(allowed));
$$;

create function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create function write_audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare r jsonb := to_jsonb(coalesce(new, old));
begin
  insert into audit_log (org_id, user_id, action, entity, entity_id, before, after)
  values ((r->>'org_id')::uuid, auth.uid(), lower(tg_op), tg_table_name, (r->>'id')::uuid,
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['products','suppliers','materials','components','evidence','claims','batches'] loop
    execute format('create trigger touch before update on %I for each row execute function touch_updated_at()', t);
    execute format('create trigger audit after insert or update or delete on %I for each row execute function write_audit()', t);
  end loop;
  foreach t in array array['products','suppliers','materials','components','evidence','claims','claim_evidence','batches'] loop
    execute format('alter table %I enable row level security', t);
    execute format($p$create policy read on %I for select to authenticated using (has_role(org_id, '{owner,admin,editor,viewer}'))$p$, t);
    execute format($p$create policy write on %I for all to authenticated using (has_role(org_id, '{owner,admin,editor}')) with check (has_role(org_id, '{owner,admin,editor}'))$p$, t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;

alter table organisations enable row level security;
create policy read on organisations for select to authenticated
  using (has_role(id, '{owner,admin,editor,viewer}'));
create policy edit on organisations for update to authenticated
  using (has_role(id, '{owner,admin}')) with check (has_role(id, '{owner,admin}'));
grant select, update on organisations to authenticated;

-- Memberships are read-only from the app. Invites will be added as a server function.
alter table memberships enable row level security;
create policy read on memberships for select to authenticated
  using (has_role(org_id, '{owner,admin,editor,viewer}'));
grant select on memberships to authenticated;

-- History and passport versions can be read but never edited from the app.
alter table passport_versions enable row level security;
create policy read on passport_versions for select to authenticated
  using (has_role(org_id, '{owner,admin,editor,viewer}'));
grant select on passport_versions to authenticated;

alter table audit_log enable row level security;
create policy read on audit_log for select to authenticated
  using (has_role(org_id, '{owner,admin}'));
grant select on audit_log to authenticated;

create function create_organisation(p_name text, p_industry text default null, p_country text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into organisations (name, industry, country) values (p_name, p_industry, p_country) returning id into o;
  insert into memberships values (o, auth.uid(), 'owner');
  return o;
end $$;

create function publish_passport(p_batch uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare b batches; v integer; s jsonb;
begin
  select * into b from batches where id = p_batch for update;
  if not found or not has_role(b.org_id, '{owner,admin,editor}') then
    raise exception 'not allowed';
  end if;
  -- Only fields intended for the public go into the snapshot.
  select jsonb_build_object(
    'organisation', (select name from organisations where id = b.org_id),
    'product', (select jsonb_build_object('name', name, 'category', category,
        'description', description, 'image_path', image_path)
      from products where id = b.product_id),
    'batch', jsonb_build_object('code', b.batch_code, 'manufactured_on', b.manufactured_on),
    'components', coalesce((select jsonb_agg(jsonb_build_object(
        'name', c.name, 'material', m.name, 'standard', m.standard,
        'origin', m.origin, 'material_status', m.status) order by c.name)
      from components c left join materials m on m.id = c.material_id
      where c.product_id = b.product_id), '[]'),
    'claims', coalesce((select jsonb_agg(jsonb_build_object('statement', statement, 'type', type) order by created_at)
      from claims cl where cl.org_id = b.org_id
        and (cl.product_id = b.product_id or cl.product_id is null)
        and cl.status = 'verified'
        -- A claim is only shown if at least one piece of verified, unexpired evidence backs it.
        and exists (select 1 from claim_evidence ce join evidence e on e.id = ce.evidence_id
          where ce.claim_id = cl.id and e.status = 'verified'
            and (e.expires_on is null or e.expires_on >= current_date))), '[]')
  ) into s;
  select coalesce(max(version), 0) + 1 into v from passport_versions where batch_id = b.id;
  insert into passport_versions (org_id, batch_id, version, snapshot, published_by)
    values (b.org_id, b.id, v, s, auth.uid());
  return v;
end $$;

-- The only thing an anonymous visitor can do: read the latest snapshot of a public batch.
create function get_public_passport(p_public_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select pv.snapshot || jsonb_build_object('version', pv.version, 'published_at', pv.published_at)
  from batches b join passport_versions pv on pv.batch_id = b.id
  where b.public_id = p_public_id and b.visibility = 'public'
  order by pv.version desc limit 1;
$$;

revoke execute on all functions in schema public from public;
grant execute on function has_role(uuid, member_role[]), create_organisation(text,text,text), publish_passport(uuid) to authenticated;
grant execute on function get_public_passport(uuid) to anon, authenticated;
-- Supabase grants table access to anon by default; remove it.
revoke all on all tables in schema public from anon;
