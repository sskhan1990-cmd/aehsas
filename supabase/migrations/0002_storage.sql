-- Private file storage. Paths are <organisation id>/<file>.
insert into storage.buckets (id, name, public) values ('evidence', 'evidence', false);

create policy evidence_read on storage.objects for select to authenticated
  using (bucket_id = 'evidence' and exists (select 1 from public.memberships m
    where m.user_id = auth.uid() and m.org_id::text = (storage.foldername(name))[1]));

create policy evidence_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'evidence' and exists (select 1 from public.memberships m
    where m.user_id = auth.uid() and m.org_id::text = (storage.foldername(name))[1]
      and m.role in ('owner','admin','editor')));
