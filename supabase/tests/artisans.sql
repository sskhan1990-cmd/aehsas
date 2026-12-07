\set ON_ERROR_STOP on
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
create function public.check_true(ok boolean, label text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FAIL %', label; end if; raise notice 'PASS %', label; end $$;
create function public.expect_fail(q text, label text) returns void language plpgsql as $$
begin begin execute q; exception when others then raise notice 'PASS % (%)', label, sqlerrm; return; end; raise exception 'FAIL %', label; end $$;
grant execute on function public.check_true(boolean,text), public.expect_fail(text,text) to anon, authenticated;
set role authenticated; set test.uid = '00000000-0000-0000-0000-00000000000a';
select create_organisation('Org A') as a \gset
insert into suppliers (org_id,name,country) values (:'a','Fac','UK') returning id as f \gset
insert into products (org_id, code, name, attributes) values (:'a','P1','Chair','{"end_of_life":"Return to us","secret_note":"internal"}') returning id as p \gset
insert into batches (org_id, product_id, batch_code, visibility, factory_id, country_of_production) values (:'a',:'p','B1','public',:'f','UK') returning id as b, public_id as pub \gset
insert into artisans (org_id,name,role) values (:'a','Mara','Upholsterer') returning id as m \gset
insert into artisans (org_id,name,role,anonymous) values (:'a','Tomas','Cabinetmaker',true) returning id as t \gset
insert into artisans (org_id,name,role) values (:'a','Ingrid','Finisher') returning id as i \gset
insert into artisans (org_id,name,role) values (:'a','Dan','Assembler') returning id as d \gset
insert into batch_artisans values (:'a',:'b',:'m'),(:'a',:'b',:'t'),(:'a',:'b',:'i'),(:'a',:'b',:'d');
insert into artisan_consents (org_id,artisan_id,status) values (:'a',:'m','granted'),(:'a',:'t','granted'),(:'a',:'d','granted');
insert into artisan_consents (org_id,artisan_id,status,recorded_at) values (:'a',:'d','withdrawn', now() + interval '1 second');
select publish_passport(:'b');
reset role; set role anon;
select check_true(jsonb_array_length(get_public_passport(:'pub')->'artisans') = 2, 'only consenting artisans (granted, not withdrawn, not missing) appear');
select check_true(get_public_passport(:'pub')->'artisans' @> '[{"name":"Mara"}]', 'named artisan shown');
select check_true(get_public_passport(:'pub')::text not like '%Tomas%', 'anonymous artisan name hidden');
select check_true(get_public_passport(:'pub')::text not like '%Ingrid%' and get_public_passport(:'pub')::text not like '%Dan%', 'no consent or withdrawn hidden');
select check_true(get_public_passport(:'pub')->'product'->'declared'->>'end_of_life' = 'Return to us', 'declared field published');
select check_true(get_public_passport(:'pub')::text not like '%internal%', 'other attributes stay private');
select check_true(get_public_passport(:'pub')->'batch'->'factory'->>'name' = 'Fac', 'factory published');
reset role; set role authenticated; set test.uid = '00000000-0000-0000-0000-00000000000a';
select expect_fail(format('update artisan_consents set status=''granted'' where artisan_id=%L', :'d'), 'consent history cannot be edited');
select expect_fail(format('delete from artisan_consents where artisan_id=%L', :'d'), 'consent history cannot be deleted');
set test.uid = '00000000-0000-0000-0000-00000000000b';
select create_organisation('Org B') as b2 \gset
select check_true((select count(*) from artisans) = 0, 'B cannot see A artisans');
select expect_fail(format('insert into batch_artisans values (%L,%L,%L)', :'b2', :'b', :'m'), 'B cannot link A artisans');
select expect_fail(format('insert into artisan_consents (org_id,artisan_id,status) values (%L,%L,''granted'')', :'a', :'m'), 'B cannot add consent to A');
