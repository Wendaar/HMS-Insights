// Curated, durable sporting locations. Changes require a reviewed operator PR
// and explicit bounded projection preparation; never geocode during reads.
export const venueRegistryVersion='phm-venues-feedback-04';
const organizationId='bb669217-41eb-4162-8040-a73f49a43570';
const site=(siteId,name,location,latitude,longitude,coordinateSource,venues)=>({organizationId,siteId,name,location,city:'Praha',coordinates:{latitude,longitude},coordinateSource,verifiedOn:'2026-12-03',venues});
export const venueRegistry=[
 site('phm-icerink','ICERINK','Přetlucká 3422/23, Praha 10',50.0632012,14.5125975,'https://www.icerink.cz/js/map.php',[
  {venueId:'8f636684-2091-4209-ba3b-23e9134fbf38',surface:'Yellow'},
  {venueId:'998a0030-f269-11ee-b268-1550f879878d',surface:'Red'},
  {venueId:'5bab0348-a627-4ea0-8991-871a64579ebd'}]),
 site('phm-katerinky','ICEARENA Kateřinky','Ke Kateřinkám 2423/2a, Praha 11',50.02350949634926,14.51770050731319,'https://icearena.cz/katerinky/kontakt/',[{venueId:'62d5de29-7e3b-40e7-b00b-26d7f790cf1f'}]),
 site('phm-spm','SPM Aréna','Radlická, Praha 5',50.049861532152,14.359900095709,'https://prague.eu/cs/objevujte/spm-arena-zimni-stadion/',[{venueId:'6b910b70-8954-11ee-ab31-e9de17b71f63'}]),
 site('phm-letnany','ICEARENA Letňany','Tupolevova 669, Praha 9',50.133778917266,14.503707174622,'https://prague.eu/en/objevujte/ice-arena-letnany/',[{venueId:'9e1592a0-5e60-11ef-8d11-5b060676e872'}]),
 site('phm-fortuna','Sportovní hala Fortuna','Za Elektrárnou 419/1, Praha 7',50+6/60+23.312/3600,14+26/60+.023/3600,'https://www.sportovnihalafortuna.cz/sportovni-hala-fortuna/jak-se-k-nam-dostanete',[{venueId:'ab6877d9-2b7d-4931-b725-66058081fdff'}]),
];
export function reviewedVenue(organization,venue){
 const match=venueRegistry.find(s=>s.organizationId===String(organization).toLowerCase()&&s.venues.some(v=>v.venueId===String(venue).toLowerCase()));
 return match?{...match,...match.venues.find(v=>v.venueId===String(venue).toLowerCase()),registryVersion:venueRegistryVersion}:null;
}
