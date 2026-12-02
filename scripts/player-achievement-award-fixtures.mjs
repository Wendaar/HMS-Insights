// Explicit synthetic adapter input for isolated acceptance only. Never fetched
// or evaluated on a visitor request. These are not real HMS/Closing recipients.
export function achievementAwardFixtures(org){
 const player='cccc0001-3333-4333-8333-333333333333',base={organizationId:org,playerId:player,role:'skater',seasonId:'bbbb0090-2222-4222-8222-222222222222',competitionId:'cccc0032-3333-4333-8333-333333333333',teamId:'cccc0015-3333-4333-8333-333333333333',published:true,assignmentVerified:true,scopeVerified:true,synthetic:true,sourceRevision:'demo-assignment-v1',dateVerified:false};
 const a={...base,source:'hms-award',sourceId:'demo-mvp-definition',assignmentId:'demo-mvp',name:'DEMO · Most Valuable Player'};
 return {state:'unavailable',playerStates:{[player]:'prepared'},records:[a,{...a},{...base,source:'official-closing',sourceId:'demo-closing-edition',assignmentId:'demo-medal',name:'DEMO · Individual Medal'}]};
}
