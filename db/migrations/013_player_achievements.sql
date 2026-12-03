-- Additive, Preview-only until separately approved for production. 009 belongs
-- to Official Closing; no changes to its schema or application contract.
begin;
create table if not exists player_achievement_jobs(
 organization_id uuid not null,player_id uuid not null,
 cached_generation bigint not null default 0,source_generation bigint not null default 0,
 cached_source_generation bigint not null default -1,model_version text not null default '',
 lease_token text,lease_until timestamptz not null default '-infinity',
 retry_after timestamptz not null default '-infinity',attempts int not null default 0,
 updated_at timestamptz not null default now(),prepared_at timestamptz,
 primary key(organization_id,player_id),
 foreign key(organization_id,player_id) references player_intelligence_state on delete cascade
);
create table if not exists player_achievement_projections(
 organization_id uuid not null,player_id uuid not null,scope_key text not null,
 generation bigint not null,source_generation bigint not null,model_version text not null,
 projection jsonb not null,prepared_at timestamptz not null default now(),
 primary key(organization_id,player_id,scope_key),
 foreign key(organization_id,player_id) references player_intelligence_state on delete cascade
);
create table if not exists player_achievement_occurrences(
 organization_id uuid not null,player_id uuid not null,role text not null,definition_id text not null,
 occurrence_key text not null,generation bigint not null,season_id uuid,competition_id uuid,team_id uuid,group_id uuid,phase_id uuid,
 played_on date not null,projection jsonb not null,
 primary key(organization_id,player_id,role,definition_id,occurrence_key),
 foreign key(organization_id,player_id) references player_intelligence_state on delete cascade
);
create index if not exists player_achievement_evidence_idx on player_achievement_occurrences(organization_id,player_id,role,definition_id,played_on desc,occurrence_key);
-- Published All-Stars changes invalidate affected people in the SAME transaction.
-- Dynamic org matching uses existing canonical season ownership, never PHM fallback.
create or replace function player_achievement_editorial_changed() returns trigger language plpgsql as $$
declare before_json jsonb;after_json jsonb;
begin
 if coalesce(new.tool,old.tool)<>'all-stars' then return null;end if;
 before_json=case when tg_op='INSERT' then null else old.published end;
 after_json=case when tg_op='DELETE' then null else new.published end;
 if before_json is not distinct from after_json then return null;end if;
 with players as(
 select distinct lower(p->>'playerId') player_id, lower(doc->>'seasonId') season_id
 from jsonb_array_elements(jsonb_build_array(before_json,after_json)) doc
 cross join lateral jsonb_each(coalesce(doc#>'{output,lineup}','{}'::jsonb)) roles
 cross join lateral jsonb_array_elements(roles.value) p
 ), owned as(
 select distinct s.organization_id,s.player_id from player_intelligence_state s join players p on p.player_id=s.player_id::text
 where exists(select 1 from player_intelligence_facts f where f.organization_id=s.organization_id and f.player_id=s.player_id and f.season_id::text=p.season_id)
 ) insert into player_achievement_jobs(organization_id,player_id,source_generation)
 select organization_id,player_id,1 from owned
 on conflict(organization_id,player_id) do update set source_generation=player_achievement_jobs.source_generation+1,retry_after=now(),attempts=0,updated_at=now();
 return null;
end $$;
-- Some isolated test databases do not include the existing tool-store migration.
do $$begin if to_regclass('hms_tool_instances') is not null then
 execute 'drop trigger if exists player_achievement_editorial_changed on hms_tool_instances';
 execute 'create trigger player_achievement_editorial_changed after insert or update or delete on hms_tool_instances for each row execute function player_achievement_editorial_changed()';
end if;end $$;
commit;
