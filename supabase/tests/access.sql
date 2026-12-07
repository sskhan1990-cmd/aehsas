\set ON_ERROR_STOP on
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');

create function public.expect_fail(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'PASS % (%)', label, sqlerrm; return; end;
  raise exception 'FAIL %', label;
end $$;
create function public.check_true(ok boolean, label text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FAIL %', label; end if; raise notice 'PASS %', label; end $$;
grant execute on function public.expect_fail(text,text), public.check_true(boolean,text) to anon, authenticated;

set role authenticated;
set test.uid = '00000000-0000-0000-0000-00000000000a';
select create_organisation('Org A') as a \gset
insert into products (org_id, code, name) values (:'a', 'P1', 'Chair') returning id as pa \gset
insert into batches (org_id, product_id, batch_code) values (:'a', :'pa', 'B1') returning id as ba, public_id as pub \gset
insert into claims (org_id, product_id, statement, status) values (:'a', :'pa', 'Unbacked claim', 'verified');

set test.uid = '00000000-0000-0000-0000-00000000000b';
select create_organisation('Org B') as b \gset
select check_true((select count(*) from products) = 0, 'B cannot see A products');
select check_true((select count(*) from audit_log where org_id = :'a') = 0, 'B cannot see A history');
select expect_fail(format('insert into products (org_id,code,name) values (%L,''X'',''x'')', :'a'), 'B cannot write into A');
select expect_fail(format('insert into components (org_id,product_id,name) values (%L,%L,''x'')', :'b', :'pa'), 'B cannot link to A product');
select expect_fail(format('select publish_passport(%L)', :'ba'), 'B cannot publish A passport');
select expect_fail(format('insert into memberships values (%L, %L, ''owner'')', :'a', '00000000-0000-0000-0000-00000000000b'), 'B cannot join A by itself');

set test.uid = '00000000-0000-0000-0000-00000000000a';
select publish_passport(:'ba');
reset role; set role anon; set test.uid = '';
select check_true(get_public_passport(:'pub') is null, 'private batch is hidden from public');
select expect_fail('select * from products', 'anonymous cannot read tables');
select expect_fail(format('select publish_passport(%L)', :'ba'), 'anonymous cannot publish');

reset role; set role authenticated; set test.uid = '00000000-0000-0000-0000-00000000000a';
update batches set visibility = 'public' where id = :'ba';
update products set name = 'Renamed after publishing' where id = :'pa';
reset role; set role anon; set test.uid = '';
select check_true(get_public_passport(:'pub')->'product'->>'name' = 'Chair', 'published snapshot stays frozen');
select check_true(jsonb_array_length(get_public_passport(:'pub')->'claims') = 0, 'claim without evidence is not shown');
reset role;
select check_true((select count(*) from audit_log) >= 4, 'changes are recorded');
