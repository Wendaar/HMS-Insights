-- V2b uses existing projection storage. Canonical event/venue-only corrections
-- must invalidate it even when the previous per-player totals remain identical.
begin;
create or replace function player_intelligence_hockey_changed() returns trigger language plpgsql as $$
begin
 if (old.venue_id,old.venue_name,old.event_snapshot) is distinct from (new.venue_id,new.venue_name,new.event_snapshot) then
  update player_intelligence_state s set generation=generation+1,updated_at=now(),retry_after=now(),attempts=0
   where s.organization_id=new.organization_id and exists(select 1 from player_intelligence_facts f where f.organization_id=s.organization_id and f.player_id=s.player_id and f.game_id=new.game_id);
 end if;
 return null;
end $$;
drop trigger if exists player_intelligence_hockey_changed on games;
create trigger player_intelligence_hockey_changed after update of venue_id,venue_name,event_snapshot on games for each row execute function player_intelligence_hockey_changed();
update player_intelligence_state set generation=generation+1,retry_after=now(),attempts=0;
commit;
