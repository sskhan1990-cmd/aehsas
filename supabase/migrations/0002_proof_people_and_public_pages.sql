-- AEhsas database, version 2. Proof, consent and public pages are enforced here, so the app cannot skip them.
begin;

-- People: artisans and designers share one table.
alter table artisans add column person_kind text not null default 'artisan' check (person_kind in ('artisan','designer')), add column years integer check (years between 0 and 80), add column expertise text not null default '',
  add column consent_path text, add column consent_by text, add column consent_at timestamptz, add column id_by text, add column id_at timestamptz;
-- Identifiers the EU registry asks for, the test flag, the plan, and the supplier link so a member can copy it again.
alter table workspaces add column operator_id text not null default '', add column plan text, add column is_test boolean not null default false;
alter table factories add column facility_id text not null default '';
alter table supplier_requests add column token text;

-- Evidence always has a file, and the file must really be there.
create or replace function file_exists(path text) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from storage.objects where bucket_id = 'private-files' and name = path) $$;
create or replace function guard_evidence_file() returns trigger language plpgsql as $$ begin
  if coalesce(new.file_path, '') = '' then raise exception 'Evidence needs a file'; end if;
  if split_part(new.file_path, '/', 1) <> new.workspace_id::text then raise exception 'That file belongs to another company'; end if;
  if (tg_op = 'INSERT' or new.file_path is distinct from old.file_path) and not file_exists(new.file_path) then raise exception 'Evidence needs a file. Upload it first.'; end if;
  return new; end $$;
create trigger evidence_file before insert or update on evidence for each row execute function guard_evidence_file();

-- Consent needs a signed form and an Owner or Editor. The ID record can go only after the person has left, and only by an Owner or Editor.
create or replace function guard_consent() returns trigger language plpgsql as $$
declare was text := case when tg_op = 'INSERT' then 'none' else old.consent end; form text := case when tg_op = 'INSERT' then null else old.consent_path end; idc boolean := case when tg_op = 'INSERT' then false else old.id_card end;
begin
  if new.consent = 'given' then
    if coalesce(new.consent_path, '') = '' then raise exception 'Consent needs the signed form'; end if;
    if split_part(new.consent_path, '/', 1) <> new.workspace_id::text then raise exception 'That file belongs to another company'; end if;
    if (was <> 'given' or new.consent_path is distinct from form) then
      if not file_exists(new.consent_path) then raise exception 'Consent needs the signed form. Upload it first.'; end if;
      if not can_publish(new.workspace_id) then raise exception 'Only an Owner or Editor can confirm consent'; end if;
      select name into new.consent_by from members where workspace_id = new.workspace_id and user_id = auth.uid(); new.consent_at := now();
    end if;
  end if;
  if new.id_card <> idc then
    if not can_publish(new.workspace_id) then raise exception 'Only an Owner or Editor can change the ID check'; end if;
    if idc and not old.archived then raise exception 'The ID record stays while the person works here'; end if;
    if new.id_card then select name into new.id_by from members where workspace_id = new.workspace_id and user_id = auth.uid(); new.id_at := now(); else new.id_by := null; new.id_at := null; end if;
  end if;
  return new; end $$;
create trigger artisans_consent before insert or update on artisans for each row execute function guard_consent();

-- Published versions are frozen. The one exception is taking a person out after they withdraw consent.
create or replace function guard_versions() returns trigger language plpgsql as $$ begin
  if coalesce(current_setting('aehsas.erase', true), '') = 'on' then return case when tg_op = 'DELETE' then old else new end; end if;
  raise exception 'Published versions cannot be changed'; end $$;
drop trigger versions_frozen on passport_versions;
create trigger versions_frozen before update or delete on passport_versions for each row execute function guard_versions();
create or replace function erase_person() returns trigger language plpgsql security definer set search_path = public as $$ begin
  perform set_config('aehsas.erase', 'on', true);
  update passport_versions v set snapshot = jsonb_set(v.snapshot, '{people}', coalesce((select jsonb_agg(p) from jsonb_array_elements(v.snapshot->'people') p where p->>'id' <> new.id::text), '[]'))
    from passports s where s.id = v.passport_id and s.workspace_id = new.workspace_id and v.snapshot->'people' @> jsonb_build_array(jsonb_build_object('id', new.id));
  perform set_config('aehsas.erase', '', true); return null; end $$;
create trigger artisans_erase after update on artisans for each row when (new.consent = 'withdrawn' and old.consent <> 'withdrawn') execute function erase_person();

-- What counts as proof: a document with a file that is not archived and not expired.
create or replace function proof_ok(e evidence) returns boolean language sql stable set search_path = public as $$ select e.file_path is not null and not e.archived and (e.valid_until is null or e.valid_until >= current_date) $$;
create or replace function claim_backed(cid uuid, ws uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from claims c join evidence e on e.id = any(c.evidence_ids) and e.workspace_id = c.workspace_id where c.id = cid and c.workspace_id = ws and not c.archived and proof_ok(e)) $$;
create or replace function needs_proof(t text) returns boolean language sql immutable as $$ select coalesce(t,'') ~* '(certif|carbon.?neutral|climate.?(neutral|positive)|zero.?carbon|eco.?friendly|sustainab|recycled|\mfsc\M|\mpefc\M|organic|non.?toxic|vegan|biodegradab|low.?emission)' $$;

create sequence passport_seq start 200;
-- Publishing. Checks everything again on the server, then freezes the version.
create or replace function publish_version(rec uuid, snap jsonb, snap_hash text, decl text, approval uuid default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare r records; me members; p passports; a approvals; m materials; x jsonb; nxt int; pid text; info jsonb;
begin
  select * into r from records where id = rec for update; if not found then raise exception 'Record not found'; end if;
  select * into me from members where workspace_id = r.workspace_id and user_id = auth.uid() and not disabled; if not found then raise exception 'Record not found'; end if;
  if not ws_writable(r.workspace_id) then raise exception 'This workspace is read only'; end if;
  if me.role = 'contributor' then raise exception 'Contributors cannot publish. Send it for approval.'; end if;
  if r.archived then raise exception 'This product is archived'; end if;
  if trim(r.name) = '' or r.factory_id is null or cardinality(r.material_ids) = 0 or r.substances = '' or (r.substances = 'present' and trim(r.substances_note) = '') then raise exception 'This product is not ready to publish'; end if;
  if snap->>'name' is distinct from r.name or snap->>'code' is distinct from r.code then raise exception 'This product changed. Reload and try again.'; end if;
  if length(trim(coalesce(decl,''))) < 20 then raise exception 'The declaration is missing'; end if;
  for x in select * from jsonb_array_elements(coalesce(snap->'claims','[]')) loop
    if not claim_backed((x->>'id')::uuid, r.workspace_id) or not exists (select 1 from claims c where c.id = (x->>'id')::uuid and c.statement = x->>'statement') then raise exception 'The claim "%" has no valid document behind it', x->>'statement'; end if; end loop;
  for x in select * from jsonb_array_elements(coalesce(snap->'people','[]')) loop
    if not exists (select 1 from artisans t where t.id = (x->>'id')::uuid and t.workspace_id = r.workspace_id and t.consent = 'given' and t.consent_path is not null and t.public_name = x->>'name' and t.id = any(r.artisan_ids)) then raise exception '% has no signed consent', x->>'name'; end if; end loop;
  for m in select * from materials where id = any(r.material_ids) and workspace_id = r.workspace_id loop
    if m.type = 'material' and trim(m.origin) = '' then raise exception '% has no country of origin', m.name; end if;
    if (needs_proof(m.name) or needs_proof(m.composition) or coalesce(m.facts->>'coc','None') not in ('','None'))
      and not exists (select 1 from evidence e where e.workspace_id = r.workspace_id and m.id = any(e.material_ids) and proof_ok(e))
      and not exists (select 1 from claims c where c.workspace_id = r.workspace_id and m.id = any(c.material_ids) and claim_backed(c.id, r.workspace_id))
    then raise exception '% uses certified or environmental wording but has no valid document', m.name; end if; end loop;
  if approval is not null then
    select * into a from approvals where id = approval and record_id = rec and status = 'pending' and hash = snap_hash; if not found then raise exception 'This changed after it was sent. Ask for a new request.'; end if;
    if a.requested_by = auth.uid() then raise exception 'You cannot approve your own request'; end if;
    info := jsonb_build_object('by', me.name, 'at', now(), 'requestedBy', a.requested_by_name);
  end if;
  select * into p from passports where record_id = rec;
  if found then
    if p.status = 'revoked' then raise exception 'This passport was revoked and cannot be republished'; end if;
    pid := p.id; select coalesce(max(n),0) + 1 into nxt from passport_versions where passport_id = pid;
    update passports set dismissed_hash = null, dismiss_reason = null where id = pid;
  else
    nxt := 1; pid := format('AHS-FRN-%s-%s', to_char(now(),'YYYY'), lpad(nextval('passport_seq')::text, 5, '0'));
    insert into passports (id, workspace_id, record_id) values (pid, r.workspace_id, rec);
  end if;
  insert into passport_versions (passport_id, n, signer_id, signer_name, signer_role, declaration, snapshot, snapshot_hash, approval) values (pid, nxt, auth.uid(), me.name, me.role::text, decl, snap, snap_hash, info);
  if approval is not null then update approvals set status = 'approved', decided_by = auth.uid(), decided_by_name = me.name, decided_at = now() where id = approval; end if;
  update approvals set status = 'withdrawn' where record_id = rec and status = 'pending';
  insert into audit_log (workspace_id, actor_id, actor, action, detail) values (r.workspace_id, auth.uid(), me.name, case when nxt = 1 then 'Published passport' else 'Reissued passport' end, r.name || ', version ' || nxt);
  return jsonb_build_object('id', pid, 'n', nxt);
end $$;
create or replace function revoke_passport(pid text, reason text) returns void language plpgsql security definer set search_path = public as $$ declare ws uuid; me members; begin
  select workspace_id into ws from passports where id = pid; if not found then raise exception 'Passport not found'; end if;
  select * into me from members where workspace_id = ws and user_id = auth.uid() and not disabled; if not found or me.role <> 'owner' or not ws_writable(ws) then raise exception 'Only an Owner can revoke a passport'; end if;
  update passports set status = 'revoked', revoked_at = now(), revoke_reason = reason where id = pid;
  insert into audit_log (workspace_id, actor_id, actor, action, detail) values (ws, auth.uid(), me.name, 'Revoked passport', pid || ': ' || reason); end $$;
create or replace function dismiss_reissue(pid text, h text, reason text) returns void language plpgsql security definer set search_path = public as $$ begin
  update passports set dismissed_hash = h, dismiss_reason = reason where id = pid and can_write(workspace_id) and role_in(workspace_id) in ('owner','editor'); if not found then raise exception 'Not allowed'; end if; end $$;

-- The public page. Frozen facts, minus anything that has since been withdrawn or has expired. No internal names, no signer.
create or replace function public_passport(pid text, version_n integer default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p passports; v passport_versions; top int; ppl jsonb; cl jsonb; docs jsonb;
begin
  select * into p from passports where id = pid; if not found then return null; end if;
  if p.status = 'revoked' then return jsonb_build_object('id', p.id, 'status', 'revoked'); end if;
  select max(n) into top from passport_versions where passport_id = pid;
  select * into v from passport_versions where passport_id = pid and n = coalesce(version_n, top); if not found then select * into v from passport_versions where passport_id = pid and n = top; end if;
  select jsonb_agg(jsonb_build_object('id', x->>'id', 'kind', a.person_kind, 'name', x->>'name', 'role', x->>'role', 'story', x->>'story', 'years', x->'years', 'expertise', x->>'expertise',
      'photo', case when a.visibility <> 'name' and a.photo_path = x->>'photo' then a.photo_path end, 'video', case when a.visibility = 'all' and a.video_path = x->>'video' then a.video_path end) order by ord) into ppl
    from jsonb_array_elements(coalesce(v.snapshot->'people','[]')) with ordinality t(x, ord) join artisans a on a.id = (x->>'id')::uuid and a.consent = 'given' and a.consent_path is not null;
  select jsonb_agg(x order by ord) into cl from jsonb_array_elements(coalesce(v.snapshot->'claims','[]')) with ordinality t(x, ord) where claim_backed((x->>'id')::uuid, p.workspace_id);
  select jsonb_agg(x order by ord) into docs from jsonb_array_elements(coalesce(v.snapshot->'documents','[]')) with ordinality t(x, ord) join evidence e on e.id = (x->>'id')::uuid and e.visibility = 'public' and proof_ok(e);
  return jsonb_build_object('id', p.id, 'status', p.status, 'latest', top, 'n', v.n, 'publishedAt', v.published_at,
    'snapshot', (v.snapshot - 'people' - 'claims' - 'documents') || jsonb_build_object('documents', coalesce(docs,'[]')), 'people', coalesce(ppl,'[]'), 'claims', coalesce(cl,'[]'));
end $$;

-- The supplier link. The server decides what a supplier can change: their answers, nothing else.
create or replace function supply_get(tok text) returns jsonb language plpgsql security definer set search_path = public as $$
declare r supplier_requests; org text; begin
  select * into r from supplier_requests where token_hash = encode(extensions.digest(tok, 'sha256'), 'hex'); if not found then return null; end if;
  select name into org from workspaces where id = r.workspace_id;
  if r.status not in ('accepted','cancelled') and r.expires_at < now() then return jsonb_build_object('org', org, 'lang', r.lang, 'status', 'expired', 'items', '[]'::jsonb); end if;
  if r.status in ('accepted','cancelled') then return jsonb_build_object('org', org, 'lang', r.lang, 'status', r.status, 'items', '[]'::jsonb); end if;
  if r.status = 'sent' then update supplier_requests set status = 'opened', opened_at = now() where id = r.id; r.status := 'opened'; end if;
  return jsonb_build_object('org', org, 'lang', r.lang, 'status', r.status, 'message', r.message, 'from', r.created_by_name, 'returnNote', r.return_note, 'items', r.items); end $$;
create or replace function supply_save(tok text, new_items jsonb, submit boolean) returns void language plpgsql security definer set search_path = public as $$
declare r supplier_requests; merged jsonb; keys text[] := array['answer','file','fileName','issuer','reportNo','validUntil','unavailable','unavailableNote']; begin
  if length(new_items::text) > 30000000 then raise exception 'The files are too large'; end if;
  select * into r from supplier_requests where token_hash = encode(extensions.digest(tok, 'sha256'), 'hex') for update;
  if not found or r.status in ('cancelled','accepted') or r.expires_at < now() then raise exception 'This link is no longer active'; end if;
  if exists (select 1 from jsonb_array_elements(new_items) i where coalesce(i->>'file','') <> '' and i->>'file' !~ '^data:(application/pdf|image/(png|jpeg|webp))[;,]') then raise exception 'Only PDF and image files are accepted'; end if;
  select jsonb_agg((o - case when coalesce((o->>'accepted')::boolean,false) then '{}'::text[] else keys end) || case when coalesce((o->>'accepted')::boolean,false) then '{}'::jsonb else coalesce((select jsonb_object_agg(k, i->k) from jsonb_array_elements(new_items) i, unnest(keys) k where i->>'id' = o->>'id' and i ? k), '{}') end order by ord)
    into merged from jsonb_array_elements(r.items) with ordinality t(o, ord);
  if submit and exists (select 1 from jsonb_array_elements(merged) i where not coalesce((i->>'unavailable')::boolean,false) and trim(coalesce(case when i->>'kind' = 'document' then i->>'file' else i->>'answer' end,'')) = '') then raise exception 'Some items are not finished'; end if;
  update supplier_requests set items = merged, status = case when submit then 'submitted' when status = 'returned' then 'returned' else 'in_progress' end, submitted_at = case when submit then now() else submitted_at end, return_note = case when submit then null else return_note end where id = r.id;
  if submit then insert into audit_log (workspace_id, actor, action, detail) values (r.workspace_id, r.supplier_name, 'Sent supplier items', jsonb_array_length(merged) || ' items'); end if; end $$;

-- Anyone who can edit may manage the class list. Company details stay with the Owner.
create or replace function set_kinds(ws uuid, custom jsonb, hidden text[]) returns void language plpgsql security definer set search_path = public as $$ begin
  if not can_write(ws) then raise exception 'Not allowed'; end if; update workspaces set custom_kinds = custom, hidden_kinds = hidden where id = ws; end $$;
-- An Owner can edit company details, never the plan state, the trial date or the test flag.
create or replace function guard_workspace() returns trigger language plpgsql as $$ begin
  if current_user in ('authenticated','anon') and (new.state, new.trial_ends, new.is_test, new.plan, new.created_at) is distinct from (old.state, old.trial_ends, old.is_test, old.plan, old.created_at) then raise exception 'Only AEhsas can change the plan'; end if; return new; end $$;
create trigger workspaces_guard before update on workspaces for each row execute function guard_workspace();
create or replace function set_my_name(ws uuid, nm text) returns void language sql security definer set search_path = public as $$ update members set name = trim(nm) where workspace_id = ws and user_id = auth.uid() and trim(nm) <> '' $$;
-- Test companies only: empty everything, or remove some rows.
create or replace function test_delete(ws uuid, ids uuid[] default null) returns void language plpgsql security definer set search_path = public as $$ begin
  if not is_owner(ws) or not (select is_test from workspaces where id = ws) then raise exception 'Only a test company can delete everything'; end if;
  perform set_config('aehsas.erase', 'on', true);
  delete from passports where workspace_id = ws and (ids is null or record_id = any(ids)); delete from approvals where workspace_id = ws and (ids is null or record_id = any(ids));
  delete from records where workspace_id = ws and (ids is null or id = any(ids)); delete from claims where workspace_id = ws and (ids is null or id = any(ids)); delete from evidence where workspace_id = ws and (ids is null or id = any(ids));
  delete from supplier_requests where workspace_id = ws and (ids is null or id = any(ids)); delete from suppliers where workspace_id = ws and (ids is null or id = any(ids));
  delete from materials where workspace_id = ws and (ids is null or id = any(ids)); delete from artisans where workspace_id = ws and (ids is null or id = any(ids)); delete from factories where workspace_id = ws and (ids is null or id = any(ids));
  if ids is null then delete from packs where workspace_id = ws; end if;
  perform set_config('aehsas.erase', '', true); end $$;

-- Files: the public folder can be opened by address but not listed. A file nobody uses any more can be deleted by people who can edit.
drop policy media_read on storage.objects;
create policy media_read on storage.objects for select using (bucket_id = 'public-media' and is_member(((storage.foldername(name))[1])::uuid));
create or replace function file_in_use(path text) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from artisans where path in (photo_path, video_path, consent_path)) or exists (select 1 from evidence where file_path = path) or exists (select 1 from records where image_path = path) or exists (select 1 from packs where file_path = path)
  or exists (select 1 from passport_versions where snapshot->>'image' = path) $$;
create policy files_delete on storage.objects for delete using (bucket_id in ('private-files','public-media') and can_write(((storage.foldername(name))[1])::uuid) and not file_in_use(name));
update storage.buckets set file_size_limit = 10485760, allowed_mime_types = array['application/pdf','image/png','image/jpeg','image/webp','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'] where id = 'private-files';
update storage.buckets set file_size_limit = 10485760, allowed_mime_types = array['image/png','image/jpeg','image/webp','video/mp4','video/webm','video/quicktime'] where id = 'public-media';

-- Who may call what.
drop function publish_passport(uuid, text, jsonb, text, text, uuid);
revoke execute on all functions in schema public from public, anon;
revoke all on sequence passport_seq from public, anon, authenticated;
revoke execute on function guard_evidence_file(), guard_consent(), guard_versions(), erase_person(), guard_workspace(), claim_backed(uuid, uuid) from authenticated;
grant execute on function public_passport(text, integer), count_view(text), supply_get(text), supply_save(text, jsonb, boolean) to anon, authenticated;
grant execute on function publish_version(uuid, jsonb, text, text, uuid), dismiss_reissue(text, text, text), revoke_passport(text, text), set_kinds(uuid, jsonb, text[]), set_my_name(uuid, text), test_delete(uuid, uuid[]), proof_ok(evidence), needs_proof(text), file_in_use(text), file_exists(text) to authenticated;
commit;
