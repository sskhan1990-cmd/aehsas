-- Artisans with recorded consent, private media, batch details, and compliance exports.

create type consent_status as enum ('granted','declined','withdrawn');

create table artisans (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organisations on delete cascade,
  supplier_id uuid,
  name text not null,                       -- real name or an internal ID
  role text,
  certification text,
  anonymous boolean not null default false, -- hide name on public passports
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, supplier_id) references suppliers (org_id, id)
);

-- Append-only. The newest row is the current consent. Withdrawing adds a new row, it never edits history.
create table artisan_consents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organisations on delete cascade,
  artisan_id uuid not null,
  status consent_status not null,
  allow_photo boolean not null default false,
  allow_video boolean not null default false,
  method text,                  -- e.g. signed form, in person, digital
  form_path text,               -- optional scan of the signed form
  note text,
  recorded_by uuid not null default auth.uid(),
  recorded_at timestamptz not null default now(),
  foreign key (org_id, artisan_id) references artisans (org_id, id) on delete cascade,
  check (form_path is null or form_path like org_id::text || '/%')
);
create index on artisan_consents (artisan_id, recorded_at desc);

create table artisan_media (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organisations on delete cascade,
  artisan_id uuid not null,
  kind text not null check (kind in ('photo','video')),
  file_name text not null,
  file_path text not null,
  caption text,
  created_at timestamptz not null default now(),
  check (file_path like org_id::text || '/%'),
  foreign key (org_id, artisan_id) references artisans (org_id, id) on delete cascade
);

create table batch_artisans (
  org_id uuid not null,
  batch_id uuid not null,
  artisan_id uuid not null,
  primary key (batch_id, artisan_id),
  foreign key (org_id, batch_id) references batches (org_id, id) on delete cascade,
  foreign key (org_id, artisan_id) references artisans (org_id, id) on delete cascade
);

alter table batches add column factory_id uuid,
  add column country_of_production text,
  add column composition text,
  add constraint batches_factory_fk foreign key (org_id, factory_id) references suppliers (org_id, id);

create table compliance_exports (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organisations on delete cascade,
  kind text not null check (kind in ('single','multi')),
  batch_ids uuid[] not null,
  file_name text not null,
  file_path text not null,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  check (file_path like org_id::text || '/%')
);

do $$
declare t text;
begin
  foreach t in array array['artisans'] loop
    execute format('create trigger touch before update on %I for each row execute function touch_updated_at()', t);
  end loop;
  foreach t in array array['artisans','artisan_consents','artisan_media','batch_artisans','compliance_exports'] loop
    execute format('create trigger audit after insert or update or delete on %I for each row execute function write_audit()', t);
    execute format('alter table %I enable row level security', t);
    execute format($p$create policy read on %I for select to authenticated using (has_role(org_id, '{owner,admin,editor,viewer}'))$p$, t);
  end loop;
  foreach t in array array['artisans','artisan_media','batch_artisans','compliance_exports'] loop
    execute format($p$create policy write on %I for all to authenticated using (has_role(org_id, '{owner,admin,editor}')) with check (has_role(org_id, '{owner,admin,editor}'))$p$, t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;

-- Consent records can be added but never changed or deleted by the app.
create policy insert_only on artisan_consents for insert to authenticated
  with check (has_role(org_id, '{owner,admin,editor}') and recorded_by = auth.uid());
grant select, insert on artisan_consents to authenticated;

-- audit_log.entity_id and write_audit expect an id column; batch_artisans has none, so drop that trigger.
drop trigger audit on batch_artisans;

-- Private storage for artisan media, signed consent forms and exports.
insert into storage.buckets (id, name, public) values ('artisan-media', 'artisan-media', false), ('exports', 'exports', false);

do $$
declare b text;
begin
  foreach b in array array['artisan-media','exports'] loop
    execute format($p$create policy %I on storage.objects for select to authenticated
      using (bucket_id = %L and exists (select 1 from public.memberships m where m.user_id = auth.uid() and m.org_id::text = (storage.foldername(name))[1]))$p$, b || '_read', b);
    execute format($p$create policy %I on storage.objects for insert to authenticated
      with check (bucket_id = %L and exists (select 1 from public.memberships m where m.user_id = auth.uid() and m.org_id::text = (storage.foldername(name))[1] and m.role in ('owner','admin','editor')))$p$, b || '_upload', b);
  end loop;
  -- Only artisan media can be removed (for example when consent is withdrawn).
  create policy artisan_media_delete on storage.objects for delete to authenticated
    using (bucket_id = 'artisan-media' and exists (select 1 from public.memberships m where m.user_id = auth.uid() and m.org_id::text = (storage.foldername(name))[1] and m.role in ('owner','admin','editor')));
end $$;

-- Passport snapshot now includes declared sections, batch details and consenting artisans.
create or replace function publish_passport(p_batch uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare b batches; v integer; s jsonb;
begin
  select * into b from batches where id = p_batch for update;
  if not found or not has_role(b.org_id, '{owner,admin,editor}') then
    raise exception 'not allowed';
  end if;
  select jsonb_build_object(
    'organisation', (select name from organisations where id = b.org_id),
    'product', (select jsonb_build_object('name', name, 'category', category,
        'description', description, 'image_path', image_path,
        -- Only these declared fields are ever made public.
        'declared', jsonb_strip_nulls(jsonb_build_object(
          'c_marking', attributes->>'c_marking',
          'substances_of_concern', attributes->>'substances_of_concern',
          'carbon_footprint', attributes->>'carbon_footprint',
          'energy_efficiency', attributes->>'energy_efficiency',
          'resource_use', attributes->>'resource_use',
          'usage', attributes->>'usage',
          'repair', attributes->>'repair',
          'care', attributes->>'care',
          'end_of_life', attributes->>'end_of_life',
          'declaration', attributes->>'declaration')))
      from products where id = b.product_id),
    'batch', jsonb_build_object('code', b.batch_code, 'manufactured_on', b.manufactured_on,
        'country_of_production', b.country_of_production, 'composition', b.composition,
        'factory', (select jsonb_build_object('name', name, 'country', country) from suppliers where id = b.factory_id)),
    'components', coalesce((select jsonb_agg(jsonb_build_object(
        'name', c.name, 'material', m.name, 'standard', m.standard,
        'origin', m.origin, 'material_status', m.status) order by c.name)
      from components c left join materials m on m.id = c.material_id
      where c.product_id = b.product_id), '[]'),
    'claims', coalesce((select jsonb_agg(jsonb_build_object('statement', statement, 'type', type) order by created_at)
      from claims cl where cl.org_id = b.org_id
        and (cl.product_id = b.product_id or cl.product_id is null)
        and cl.status = 'verified'
        and exists (select 1 from claim_evidence ce join evidence e on e.id = ce.evidence_id
          where ce.claim_id = cl.id and e.status = 'verified'
            and (e.expires_on is null or e.expires_on >= current_date))), '[]'),
    -- Only artisans whose latest consent is "granted". Anonymous artisans show role only.
    'artisans', coalesce((select jsonb_agg(jsonb_build_object(
        'name', case when a.anonymous then null else a.name end, 'role', a.role) order by a.created_at)
      from batch_artisans ba join artisans a on a.id = ba.artisan_id
      where ba.batch_id = b.id
        and (select ac.status from artisan_consents ac where ac.artisan_id = a.id
             order by ac.recorded_at desc, ac.id limit 1) = 'granted'), '[]')
  ) into s;
  select coalesce(max(version), 0) + 1 into v from passport_versions where batch_id = b.id;
  insert into passport_versions (org_id, batch_id, version, snapshot, published_by)
    values (b.org_id, b.id, v, s, auth.uid());
  return v;
end $$;
