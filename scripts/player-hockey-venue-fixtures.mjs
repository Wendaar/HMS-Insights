// Owner-approved location examples for synthetic acceptance IDs only. No real
// venue identity is matched by a display name, no geocoding runs on requests.
import {hockeyId} from './player-hockey-fixtures.mjs';
import {assertAcceptanceDatabase} from './acceptance/preview-environment.js';
export const demoVenueMetadata=[
 {venueId:hockeyId(100),source:'owner-approved-demo-venue',location:'Ke Kateřinkám 2423/2a, Praha 11 – Chodov',city:'Praha',coordinates:{latitude:50.02350949634926,longitude:14.51770050731319},coordinatesVerified:true,coordinateSource:'https://icearena.cz/katerinky/kontakt/'},
 {venueId:hockeyId(101),source:'owner-approved-demo-venue',location:'Přetlucká 3422/23, Praha 10 – Strašnice',city:'Praha',coordinates:{latitude:50.0632012,longitude:14.5125975},coordinatesVerified:true,coordinateSource:'https://www.icerink.cz/js/map.php'},
 {venueId:hockeyId(102),source:'owner-approved-demo-venue',location:'Tupolevova, Praha Letňany',city:'Praha',coordinates:null,coordinatesVerified:false},
 {venueId:hockeyId(103),source:'owner-approved-demo-venue',location:'Za Elektrárnou, Praha 7',city:'Praha',coordinates:null,coordinatesVerified:false},
];
export async function prepareDemoVenueMetadata({env,sql}){
 await assertAcceptanceDatabase(env);const org=env.HMS_V2A_ORGANIZATION_ID;if(!org)throw Error('Explicit synthetic organization required');let games=0;
 for(const metadata of demoVenueMetadata)games+=(await sql.query("update games set event_snapshot=jsonb_set(event_snapshot,'{reviewedVenue}',$3::jsonb) where organization_id=$1 and venue_id=$2 and game_id::text like 'cccc%' and event_snapshot->>'acceptanceFixture'='true' and event_snapshot->'reviewedVenue' is distinct from $3::jsonb returning game_id",[org,metadata.venueId,JSON.stringify(metadata)])).length;
 return {updatedSyntheticGames:games,verifiedVenues:2,geocodingCalls:0,realGamesChanged:0};
}
