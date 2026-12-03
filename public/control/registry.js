// Public navigation metadata only. Never put credentials or private source exports here.
import {publicOutputUrl,sameSiteUrl} from '../public-output.js';
import {defaultOrganizations,normalizeOrganizationCatalog} from '../organization-catalog.js';
export const repository = 'https://github.com/Wendaar/HMS-Insights';
const code = path => `${repository}/blob/main/${path}`;
export const categories = [
  {id:'media', name:'Content & Media', description:'Grafika, obsah a výstupy pro sociální sítě.'},
  {id:'stats', name:'Game & Stats', description:'Zápasy, výkony a porovnání.'},
  {id:'competition', name:'Competition', description:'Soutěže, historie a fanouškovské nástroje.'},
  {id:'website', name:'Website', description:'Webové komponenty a prezentace ligy.'},
  {id:'data', name:'Data & Admin', description:'Datové zdroje, importy a správa.'},
  {id:'development', name:'Development', description:'Kód, dokumentace a další rozvoj.'},
];
export const statuses = {
  available:'Dostupné', partial:'Částečně', missing:'Nenastaveno', prepared:'Připraveno',
};
export const linkLabels = {open:'Open', public:'Public', manage:'Manage', source:'Source', github:'GitHub',archive:'Archiv'};
export const organizations=defaultOrganizations.map(org=>({...org,id:org.slug,ready:['PHM','EUCHL'].includes(org.code)}));
export function setOrganizationCatalog(rows){
 const catalog=normalizeOrganizationCatalog(rows);
 organizations.splice(0,organizations.length,...catalog.map(org=>({...org,id:org.slug,ready:org.configured})));
}
// Verified against the current repository routes / files. A route is not a live health check.
// Null links are intentional: do not infer an app URL or reuse PHM for another organization.
const missing = (id, category, name, description) => ({id,category,name,description,
  status:'missing', dataSource:'Nenastaveno', note:'Aplikace je v inventáři; její adresu a zdroj je potřeba ověřit.', links:{}});
const applications = [
  {id:'photo-archive',category:'media',name:'Photo Archive',description:'Přiřazování fotografií hráčům a kontrola shod s HMS soupiskou.',status:'partial',dataSource:'Flickr + HMS · oddělené organizace',note:'Organizační přístup Operations; schválené fotografie pro společný photo picker.',links:{open:'/photo-archive?org=phm',github:repository+'/pull/61'}},
  missing('statistics','stats','Statistics','Přehled statistik soutěže. Samostatná stránka zatím není připojená.'),
  missing('standings','stats','Standings','Tabulky soutěže. Samostatná stránka zatím není připojená.'),
  missing('team-profiles','competition','Team Profiles','Veřejné stránky týmů. Připravujeme.'),
  {id:'virtual-camera',category:'media',name:'HERO Virtual Camera · V1',description:'Ruční výřez živé kamery VDO.Ninja a samostatný výstup do OBS.',status:'partial',dataSource:'VDO.Ninja · nezávislé na HMS a zápasech',note:'Beta. Připojte živý zdroj a sdílejte pouze výstupní URL pro OBS. Ověření se Samsungem je součástí prvního testu.',links:{open:'/virtual-camera',manage:'/virtual-camera',github:code('docs/VIRTUAL-CAMERA.md')}},
  {id:'show-control',category:'media',name:'LIVE Show Control · zvuky a hlasatel',description:'Ovládání hudby a goalhornů, živé události a český hlasatel vedle časomíry.',status:'partial',dataSource:'LIVE HMS API + zveřejněná Media Mapping knihovna',note:'Ruční spouštění hlášení a zvuků. Nastavení a testy jsou přímo v panelu.',links:{open:'/show-control?org=PHM',manage:'/show-control?org=PHM',github:code('docs/SHOW-CONTROL.md')}},
  {id:'media-mapping',category:'media',name:'Media Mapping · zvuky a přiřazení',description:'Centrální přiřazení zvuků z GitHubu týmům, zápasům a sponzorům HMS.',status:'partial',dataSource:'GitHub audio + HMS identity + centrální konfigurace',note:'Správa používá přístupový kód organizace. Časoměřič používá zveřejněné přiřazení v Show Control.',links:{open:'/media-mapping?org=PHM',manage:'/media-mapping?org=PHM',github:code('docs/MEDIA-MAPPING.md')}},
  {id:'game-day',category:'media',name:'Game Day Preview & Reminder',description:'Stories, pozvánky a testovací Reminder Center.',status:'partial',dataSource:'Studio / Team Compare / CSV kontakty',note:'Produkční odesílání vypnuto. Soukromý přístup a databázová migrace pro Reminder Center.',links:{open:'/studio/phm?section=game-day',manage:'/studio/phm?section=game-day',github:code('docs/GAME-DAY.md')}},
  {id:'registrations',category:'data',name:'PHM Cup · kontrola registrací 2026/27',description:'Soukromé týmové přehledy z CSV exportu HMS. Nahrávání dat a správa odvolatelných odkazů.',status:'partial',dataSource:'CSV export HMS · ruční aktualizace',note:'Interní přístup organizace. Chybějící údaje jsou označeny jako neověřené; nejednoznační hráči vyžadují ruční přiřazení. Týmové odkazy nejsou součástí mapy.',links:{open:'/control/apps/registrations',manage:'/control/apps/registrations',github:code('docs/REGISTRATIONS.md')}},
  {id:'public-portal',category:'website',name:'Site Builder · web ligy / turnaje',description:'Veřejný rozcestník organizace, soutěží a sezon. Nastavení webu, náhled, publikace a viditelnost stránek.',status:'available',dataSource:'HMS API / společné aplikace',links:{open:'https://public.heromanagementsystem.com/control/apps/public-portal?org=phm',manage:'https://public.heromanagementsystem.com/control/apps/public-portal?org=phm',public:'https://public.heromanagementsystem.com/league/phm',github:code('docs/PUBLIC-PORTAL.md')}},
  {id:'player-profiles',category:'stats',name:'Player Universe · profily hráčů',description:'Zaznamenaná kariéra, pořadí a zápasový deník. Nové profily vyžadují výslovné zveřejnění.',status:'partial',dataSource:'Player Intelligence / importované HMS zápasy',links:{open:'/control/apps/player-profiles?org=phm',manage:'/control/apps/player-profiles?org=phm',github:code('docs/PLAYER-UNIVERSE-IMPLEMENTATION.md')}},
  {id:'operations',category:'data',name:'HMS Operations',description:'Směny, kontrola obsazení, CASH, volný led a podklady měsíční uzávěrky.',status:'partial',dataSource:'Společné HMS API · provozní přístup organizace',note:'Pracovní verze. Živá data vyžadují samostatný provozní kód; mapování CASH / PAID a účetní sazby musí potvrdit organizace.',links:{open:'/operations?org=phm',manage:'/operations?org=phm',github:code('docs/OPERATIONS.md')}},
  {id:'broadcast',category:'media',name:'Broadcast Studio V2 · OBS',description:'Režijní pult pro hokejové přenosy: PREVIEW/LIVE, hlavní grafika a sponzoři.',status:'available',dataSource:'HMS API · zápasy, statistiky a sponzoři',note:'Nezávislé vrstvy MAIN a SPONSORS. Připravte grafiku v náhledu a odešlete ji do OBS tlačítkem SHOW.',links:{open:'/broadcast/v2.html?org=PHM',manage:'/broadcast/v2.html?org=PHM',source:'/api/broadcast?org=PHM',github:code('docs/BROADCAST-V2.md')}},
  {id:'studio',category:'media',name:'Social Media Studio',description:'Game Day, Team Compare, Insights grafiky, náhledy a export PNG.',status:'available',dataSource:'HMS API / uložené snapshoty zápasů',note:'Dostupnost živých dat závisí na připojení organizace.',links:{open:'/studio/phm?lang=cs',manage:'/studio/phm?lang=cs',github:code('public/studio/app.js')}},
  {id:'all-stars',category:'media',name:'All Stars of Month',description:'Měsíční nominace z HMS, ruční sestava 3+2+1 a publikovaný výstup.',status:'partial',dataSource:'HMS API / společné snapshoty dokončených zápasů',note:'Beta. Kontrola úplnosti měsíce; předběžné pořadí bez nedostupných hvězd a shutoutů. Původní generátor zůstává dostupný ze správy.',links:{open:'/control/apps/all-stars?org=phm',manage:'/control/apps/all-stars?org=phm',public:'/all-stars/phm',source:'/api/all-stars?action=catalog&org=phm',github:code('docs/ALL-STARS.md')}},
  {id:'player-cards',category:'media',name:'Player Cards · kartičky hráčů',description:'Datová kartička hráče z importovaného zápasu.',status:'partial',dataSource:'Importované statistiky zápasů / HMS',note:'Ověřený je datový endpoint /api/player-card (gameId + playerId). Samostatný generátor zatím nemá ověřenou adresu.',links:{github:code('src/web/player-card-handler.js')}},
  missing('medals','media','Medailové infografiky','Grafiky pro medailové a finálové zápasy.'),
  {id:'insights-public',category:'stats',name:'Insights · Public',description:'Veřejný výběr nejzajímavějších výkonů a Příklepů.',status:'available',dataSource:'Uložené Příklepy z dokončených zápasů',note:'Výběr PHM; API vrací data pouze této organizace.',links:{open:'/priklepy/phm',public:'/priklepy/phm',archive:'/archiv/phm',source:'/api/selection?org=PHM',github:code('src/web/public-feed-handler.js')}},
  {id:'insights-archive',category:'stats',name:'Insights · Archive',description:'Úplná historie Příklepů s hledáním a filtry.',status:'available',dataSource:'Databáze importovaných Příklepů',links:{open:'/archiv/phm',public:'/archiv/phm',source:'/api/feed?org=PHM',github:code('src/web/feed-loader.js')}},
  {id:'insights-definition',category:'stats',name:'Insights · Definition',description:'Pravidla, podle kterých vznikají Příklepy.',status:'partial',dataSource:'Pravidla v kódu HMS Insights',note:'Definice se mění v kódu. Samostatný editor není nastaven.',links:{manage:code('src/domain/rules.js'),github:code('src/domain/rules.js')}},
  {id:'game-center',category:'stats',name:'Game Center · Game Report',description:'Report zápasu, sestavy, statistiky a časová osa.',status:'available',dataSource:'Importovaný GameSummary / snapshot HMS',note:'Vyberte zápas podle týmů a data nad mapou. Report zobrazuje již načtený zápas.',gamePath:'/game-center/',links:{github:code('src/web/game-report-handler.js')}},
  {id:'team-comparison',category:'stats',name:'Porovnání týmů',description:'Dva týmy ze stejné divize a fáze: tabulka, forma, hráči a brankáři.',status:'partial',dataSource:'HMS API / společné importované výsledky',note:'Beta. Výběr sezony a fáze, CS/EN, sdílení, vložení na web a PNG. Forma jen při ověřené úplnosti. Hranice startů je volitelná.',links:{open:'/studio/phm?lang=cs&section=team-compare',manage:'/studio/phm?lang=cs&section=team-compare',public:'/team-comparison/phm',github:code('docs/TEAM-COMPARISON.md')}},
  missing('player-comparison','stats','Porovnání hráčů','Srovnání hráčů včetně výběru pro playoff.'),
  {id:'playoff-players',category:'competition',name:'Hráči do playoff',description:'Kontrola počtu startů s nastavením sezony, limitu a zdroje dat.',status:'available',dataSource:'Google Sheet · Players_Stats',note:'Samostatná aplikace s pracovní verzí, náhledem a publikací. Splnění počtu startů není úplné posouzení způsobilosti.',links:{open:'/control/apps/playoff-players?org=phm',public:'/tools/playoff-players/phm/phm-cup-2026',manage:'/control/apps/playoff-players?org=phm',source:'https://docs.google.com/spreadsheets/d/1MlsEBrd72RjeKS8vrnapjtu0KfIUaLciIYrEG_uc-rM/edit#gid=1700599931',github:code('src/app/playoff-players.js')}},
  missing('hall-of-fame','competition','Hall of Fame','Vítězové, osobnosti a historie soutěže.'),
  missing('playoff-bracket','competition','Playoff pavouk','Přehled sérií a cesty k finále.'),
  missing('betting','competition','Sázkovka','Fanouškovské tipování výsledků.'),
  missing('calendar','competition','Calendar · kalendář','Kalendář a rozpis soutěže.'),
  missing('public-website','website','Veřejný web organizace','Hlavní web a jeho redakční správa.'),
  missing('team-carousel','website','Team Carousel','Přehled týmů pro vložení na web.'),
  missing('phm-tv','website','PHM TV','Videa, přenosy a televizní obsah.'),
  missing('banners','website','Bannery','Webové bannery a reklamní plochy.'),
  {id:'import-game',category:'data',name:'Import zápasu',description:'Načtení jednoho dokončeného zápasu a přepočet Příklepů.',status:'available',dataSource:'HMS API → databáze',note:'Spuštění importu vyžaduje existující administrátorský secret.',links:{manage:'/admin/import-game?org=PHM',github:code('src/web/organization-import-handler.js')}},
  {id:'backfill',category:'data',name:'Historický import',description:'Postupný import dokončených zápasů za zvolené období.',status:'available',dataSource:'HMS API → databáze',note:'Spuštění importu vyžaduje existující administrátorský secret.',links:{manage:'/admin/backfill?org=PHM',github:code('src/app/backfill-finished-games.js')}},
  {id:'connections',category:'data',name:'Datová připojení',description:'Nastavení organizací, HMS API a webhooků.',status:'partial',dataSource:'Serverová konfigurace; hodnoty se zde nezobrazují',note:'Návod je ověřený. Přímá adresa správy připojení není nastavena.',links:{github:code('docs/STUDIO-ORGANIZATIONS.md')}},
  {id:'repository',category:'development',name:'HMS Insights · repozitář',description:'Zdrojový kód, změny a požadavky na rozvoj.',status:'available',dataSource:'GitHub',links:{open:repository,manage:`${repository}/issues`,github:repository}},
  {id:'documentation',category:'development',name:'Dokumentace',description:'Zapojení Studia, Game Center a organizačních zdrojů.',status:'available',dataSource:'Dokumentace v repozitáři',links:{open:code('docs/MEDIA-STUDIO.md'),github:`${repository}/tree/main/docs`}},
];
applications.push(
  {id:'sponsors-catalog',category:'data',name:'Sponzoři z HMS · náhled API',description:'Čtecí katalog sponzorů a jejich vazeb z HMS API.',status:'partial',dataSource:'HMS API · sponzoři a vazby',note:'Čtecí katalog vlastní organizace. Dostupnost polí a vazeb závisí na HMS API.',links:{open:'/broadcast/sponsors.html?org=PHM'}},
  {id:'games-view',category:'stats',name:'Games View',description:'Přehled zápasů vybrané ligy a sezony.',status:'available',dataSource:'HMS API · sezona podle názvu',links:{open:'/game-center',github:code('public/games/app.js')}},
  {id:'data-engine',category:'data',name:'Data Engine',description:'Společná datová vrstva HMS. Odkaz otevře kód.',status:'available',dataSource:'HMS → importy a snapshoty',links:{github:`${repository}/tree/main/src/app`}},
  {id:'database',category:'data',name:'DB · PostgreSQL',description:'Schéma databáze v kódu; přístup do konzole není nakonfigurovaný.',status:'partial',dataSource:'PostgreSQL',links:{github:`${repository}/tree/main/db`}},
  {id:'deploy',category:'development',name:'Deploy · Vercel',description:'Návod k nasazení; neveřejná konzole není nastavená.',status:'partial',dataSource:'Vercel',links:{open:code('VERCEL_SETUP.md'),github:code('vercel.json')}},
  {id:'security',category:'development',name:'Security',description:'Organizační připojení, serverové tokeny a webhooky. Odkaz otevře dokumentaci.',status:'partial',dataSource:'Serverová konfigurace',links:{github:code('docs/STUDIO-ORGANIZATIONS.md')}}
);
export function organizationById(id) {
  return organizations.find(org => org.id === String(id).toLowerCase()||org.code===String(id).toUpperCase()) ?? null;
}
export function appsForOrganization(id) {
  const org = organizationById(id);
  if (!org) return [];
  if (org.id === 'phm') return applications.map(publicLinks);
  if (org.ready) return applications.map(app=>{
    const slug=org.slug,code=org.code;
    if(['virtual-camera','games-view','game-center','data-engine','database','security'].includes(app.id))return app;
    let links;
    if(app.id==='public-portal')links={...app.links,open:'https://public.heromanagementsystem.com/control/apps/public-portal?org='+slug,manage:'https://public.heromanagementsystem.com/control/apps/public-portal?org='+slug,public:'https://public.heromanagementsystem.com/league/'+slug};
    if(app.id==='player-profiles')links={...app.links,open:'/control/apps/player-profiles?org='+slug,manage:'/control/apps/player-profiles?org='+slug};
    if(app.id==='game-day')links={...app.links,open:'/studio/'+slug+'?section=game-day',manage:'/studio/'+slug+'?section=game-day'};
    if(app.id==='show-control')links={...app.links,open:'/show-control?org='+code,manage:'/show-control?org='+code};
    if(app.id==='media-mapping')links={...app.links,open:'/media-mapping?org='+code,manage:'/media-mapping?org='+code};
    if(app.id==='team-comparison')links={...app.links,open:'/studio/'+slug+'?lang=cs&section=team-compare',manage:'/studio/'+slug+'?lang=cs&section=team-compare',public:'/team-comparison/'+slug};
    if(app.id==='all-stars')links={...app.links,open:'/control/apps/all-stars?org='+slug,manage:'/control/apps/all-stars?org='+slug,public:'/all-stars/'+slug,source:'/api/all-stars?action=catalog&org='+slug};
    if(app.id==='photo-archive')links={...app.links,open:'/photo-archive?org='+slug,manage:'/photo-archive?org='+slug};
    if(app.id==='operations')links={...app.links,open:'/operations?org='+slug,manage:'/operations?org='+slug};
    if(app.id==='sponsors-catalog')links={open:'/broadcast/sponsors.html?org='+code};
    if(app.id==='broadcast')links={...app.links,open:'/broadcast/v2.html?org='+code,manage:'/broadcast/v2.html?org='+code,source:'/api/broadcast?org='+code};
    if(app.id==='studio')links={...app.links,open:'/studio/'+slug+'?lang=cs',manage:'/studio/'+slug+'?lang=cs'};
    if(app.id==='insights-public')links={...app.links,open:'/priklepy/'+slug,public:'/priklepy/'+slug,archive:'/archiv/'+slug,source:'/api/selection?org='+code};
    if(app.id==='insights-archive')links={...app.links,open:'/archiv/'+slug,public:'/archiv/'+slug,source:'/api/feed?org='+code};
    if(links)return {...app,links,note:'Vlastní organizační kontext. Dostupnost dat a případné publikace závisí na nastavení organizace.'};
    if(app.category==='development')return app;
    return {...app,status:'prepared',dataSource:'Nenastaveno',gamePath:undefined,links:{},note:'Pro '+org.name+' zatím není tento nástroj nastavený.'};
  }).map(publicLinks);
  return applications.map(app => app.id==='virtual-camera'?publicLinks(app):({id:app.id,category:app.category,name:app.id==='phm-tv'?`${org.name} TV`:app.name,
    description:app.description,status:'prepared',dataSource:'Nenastaveno',links:{},
    note:`Pro ${org.name} zatím nejsou ověřené odkazy ani datové připojení.`}));
}
export function gameReportUrl(orgId, value) {
  const path = appsForOrganization(orgId).find(app => app.id === 'game-center')?.gamePath;
  const id = String(value ?? '').trim();
  if (!path || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  return publicOutputUrl(path + encodeURIComponent(id));
}
function publicLinks(app){
 if(app.id==='sponsors-catalog')app={...app,name:'Sponsors',links:{...app.links,open:app.links.open?.includes('org=PHM')?'/sponsors?org=PHM':app.links.open}};
 return {...app,links:Object.fromEntries(Object.entries(app.links).map(([kind,href])=>[kind,
  href.startsWith('/')&&(kind==='public'||kind==='open'&&['insights-public','insights-archive'].includes(app.id))?publicOutputUrl(href):sameSiteUrl(href)]))};
}
const fold = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function filterApps(apps, {query='', category='all', status='all'}={}) {
  const words = fold(query).trim().split(/\s+/).filter(Boolean);
  return apps.filter(app => (category==='all'||app.category===category) && (status==='all'||app.status===status)
    && words.every(word => fold([app.name,app.description,app.dataSource,app.note,categories.find(c=>c.id===app.category)?.name].join(' ')).includes(word)));
}
