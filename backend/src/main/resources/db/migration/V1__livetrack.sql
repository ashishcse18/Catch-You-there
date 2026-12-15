create table users (
 id varchar(128) primary key, email text unique, phone text unique, name text not null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table devices (
 id uuid primary key default gen_random_uuid(), owner_id text not null references users on delete cascade,
 name text not null, model text not null, proof text not null unique, push_token text unique,
 active boolean not null default false, history_days int not null default 0 check(history_days in (0,1,7,30)),
 alerts boolean not null default false, last_seen timestamptz, revoked_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index by_owner on devices(owner_id);
create table location_updates (
 device_id uuid primary key references devices on delete cascade, lat double precision not null check(lat between -90 and 90),
 lng double precision not null check(lng between -180 and 180), accuracy real, altitude real, speed real,
 heading real, battery int check(battery between 0 and 100), recorded_at timestamptz not null, updated_at timestamptz default now()
);
create table location_history (
 id bigint generated always as identity primary key, device_id uuid not null references devices on delete cascade,
 lat double precision not null, lng double precision not null, recorded_at timestamptz not null, expires_at timestamptz not null,
 unique(device_id, recorded_at)
);
create index history_expiry on location_history(expires_at);
create table circles (
 id uuid primary key default gen_random_uuid(), owner_id text not null references users on delete cascade,
 name text not null, created_at timestamptz not null default now()
);
create table circle_members (
 circle_id uuid references circles on delete cascade, member_id text references users on delete cascade,
 created_at timestamptz not null default now(), primary key(circle_id,member_id)
);
create table sharing_requests (
 id uuid primary key default gen_random_uuid(), viewer_id text not null references users on delete cascade,
 recipient_id text not null references users on delete cascade, circle_id uuid references circles on delete cascade,
 created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '24 hours',
 answered_at timestamptz, accepted boolean, check (viewer_id<>recipient_id)
);
create index requests_recipient on sharing_requests(recipient_id,expires_at);
create table pairing_tokens (
 digest text primary key, viewer_id text not null references users on delete cascade,
 circle_id uuid references circles on delete cascade, created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '10 minutes', consumed_at timestamptz
);
create table sharing_permissions (
 device_id uuid references devices on delete cascade, viewer_id text references users on delete cascade,
 created_at timestamptz not null default now(), expires_at timestamptz not null, revoked_at timestamptz,
 allow_history boolean not null default false, allow_alerts boolean not null default false,
 primary key(device_id,viewer_id)
);
create index permissions_viewer on sharing_permissions(viewer_id, expires_at);
create table geofences (
 id uuid primary key default gen_random_uuid(), owner_id text not null references users on delete cascade,
 name text not null, lat double precision not null, lng double precision not null, radius int not null check(radius between 50 and 5000),
 enabled boolean not null default true, created_at timestamptz not null default now()
);
create table geofence_events (
 zone_id uuid references geofences on delete cascade, device_id uuid references devices on delete cascade,
 inside boolean not null, updated_at timestamptz not null default now(), primary key(zone_id,device_id)
);
create table notifications (
 id uuid primary key default gen_random_uuid(), owner_id text not null references users on delete cascade,
 body text not null, read_at timestamptz, created_at timestamptz not null default now()
);
create index notifications_user on notifications(owner_id,created_at desc);
create table emergency_contacts (
 owner_id text references users on delete cascade, contact_id text references users on delete cascade,
 created_at timestamptz not null default now(), primary key(owner_id,contact_id), check(owner_id<>contact_id)
);
create table sos_events (
 id uuid primary key default gen_random_uuid(), device_id uuid not null references devices on delete cascade,
 viewer_id text not null references users on delete cascade, lat double precision not null, lng double precision not null,
 created_at timestamptz not null default now(), expires_at timestamptz not null, revoked_at timestamptz
);
create index sos_viewer on sos_events(viewer_id, expires_at);
create table audit_logs (
 id bigint generated always as identity primary key, actor text references users on delete cascade,
 action text not null, created_at timestamptz not null default now()
);
create view authorized as
 select p.* from sharing_permissions p join devices d on d.id=p.device_id
 where p.revoked_at is null and p.expires_at>now() and d.active and d.revoked_at is null;
