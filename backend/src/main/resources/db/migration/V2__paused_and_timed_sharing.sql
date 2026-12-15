alter table devices add column paused boolean not null default false;
alter table devices add column active_until timestamptz;
create or replace view authorized as
 select p.* from sharing_permissions p join devices d on d.id=p.device_id
 where p.revoked_at is null and p.expires_at>now() and d.active and not d.paused
 and (d.active_until is null or d.active_until>now()) and d.revoked_at is null;
