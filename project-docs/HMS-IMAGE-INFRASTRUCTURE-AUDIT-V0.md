# HMS Image Infrastructure — V0 audit

Datum: 21. 12. 2026. Stav: **audit dokončen; V1–V4 jsou návrh ke schválení, nejsou implementovány**.

## Rozsah a spolehlivost důkazů

Auditovaný repozitář: `Wendaar/HMS-Insights`, aktuální vzdálený HEAD při zahájení auditu `6a04f2b632aa64d5fc2fadc0f6894cf6f55a9da7` (8. 12. 2026). Samostatný lokální clone `work/hms-image-audit-v0`; starší listopadové checkouty nebyly použity jako konečný zdroj pravdy. Výchozí clone byl čistý. Nejde o potvrzení shody tohoto commitu s konkrétním incidentním deploymentem; jeho SHA nebylo v alertu dostupné.

Čteny byly aktuální zdrojové soubory, routování, testy, `project-docs/HMS_OVERVIEW.md`, `project-docs/APPLICATIONS.md` a relevantní dokumentace v `docs/` (Studio, Broadcast/portréty, Player Universe/architektura). Starší dokumenty obsahují návrhy nebo historické poznámky o PR; rozhodující byl kód. Nebyly měněny aplikace, konfigurace, databáze, infrastruktura ani soubory `sources/`. Nebyl proveden deployment, purge, upload fotografie ani volání placeného vyšetřování.

Značení: **K** = potvrzeno aktuálním kódem; **T** = lokálně ověřeno; **V** = údaje Vercel alertu; **H** = hypotéza; **N** = nezjištěno, vyžaduje ověření. Vercel AI shrnutí se odlišuje od strukturovaných počtů a není náhradou raw request/upstream logů.

## Závěr pro rozhodnutí

Stávající proxy bezpečně omezuje zdroje, velikost a délku požadavku, ale nemá cache chyb ani single-flight pro obrazová data. Každý neúspěšný render tak může zopakovat stejný upstream požadavek. Úspěšné obrázky mají browser TTL 1 hodinu a zamýšlený CDN TTL 1 den bez ověřené verze zdroje. To současně umožňuje nákladové špičky při chybách a zastaralé fotografie při přepsání stejné URL.

Doporučení: rozšířit existující proxy a sdílený klient, zachovat URL a bezpečnostní omezení. Nezakládat projekt, úložiště ani placenou službu. Nejprve opravit zacházení s chybami a opakovaným renderem; dlouhou cache zavést až s ověřeným verzovacím a publikačním kontraktem. Okamžitá automatická aktualizace po změně v externím HMS není prokázána a bez události/verze od zdroje ji nelze garantovat bez dotazování.

## Incidenty — skutečně načtené Vercel důkazy

Použito existující Vercel CLI 65.16.0, pouze čtecí `alerts`/`alerts inspect`, scope `wendaar`.

| Událost | Strukturovaná data | Interpretace a omezení |
| --- | --- | --- |
| `ag_01a28ff8-0296-740e-a067-8ad62d2ff0ff` | 19. 12. 2026, 20:15–20:20 UTC (21:15–21:20 Praha); 103×502 / 105 požadavků = 98,095 %; resolved | Vercel AI spojuje chyby s `/api/studio-image`, jedním klientem a objektem `Player_MARTIN_SLADEK_zLF1O69v5OI4_cropped_md`. Uvádí nezměněný deployment a paměť pod limitem. Přesný upstream status a důvod nejsou v alertu doložené. |
| `ag_01a2238d-cc93-733c-8156-cf87d5e05afd` | 28. 11. 2026, 19:00–19:30 UTC (20:00–20:30 Praha); 1738×503 / 2631 požadavků = 66,059 %; resolved | Vercel AI identifikuje `/api/broadcast` a jeden živý kanál, OBS/Chrome; rychlé chyby bez timeoutu, paměťové špičky či nového deploymentu. **Není potvrzené opakování obrazového incidentu.** |

Seznam alertů pro projekt `prj_BlCu86WpDG3wOoF6BC3GGpMJccHw`, interval 21. 11.–22. 12. 2026, limit 100 vrátil také CDN request spike z 15. 12. (3245 vs průměr 506,73 / 15 min). Jeho AI vyšetřování uvádí `payment_required`; nové placené vyšetřování nebylo spuštěno. Z tohoto alertu nelze určit podíl obrázků.

**Proč `/api/game-summary`: K+V.** `vercel.json:150–151` přepisuje `/api/studio-image` na `/api/game-summary?view=studio-image`. `api/game-summary.js:29,49,51` instancuje a dispatchuje image handler spolu s dalšími aplikacemi. Agregovaný název funkce proto neznamená selhání výpočtu GameSummary. Totéž sdružování vysvětluje podobný název listopadového alertu.

**Co není prokázáno:** přesná akce klienta, případná automatizace, volající aplikace, 403 vs 404 vs timeout u S3 dne 19. 12., konkrétní requesty s `refresh=1`, stav fotografického uploadu ani kořen listopadové poruchy kanálu. Vercel údaj „no related external API failures“ neprokazuje dostupnost daného S3 objektu.

Jednorázový HEAD dne 21. 12. na rekonstruovanou URL `https://prod-hms-wootera.s3.eu-central-1.amazonaws.com/Player_MARTIN_SLADEK_zLF1O69v5OI4_cropped_md` vrátil **403**, Content-Type `application/xml`, bez ETag, Last-Modified a Cache-Control. Alert poskytl název objektu, nikoli plnou URL: tento probe nepotvrzuje přesný původní bucket/path, historický status ani neexistenci objektu. HEAD na chybové odpovědi neověřuje validátory úspěšných obrázků. Neproběhlo stahování obrazových dat ani opakované zatěžování zdroje.

Reprodukce čtecích dotazů:

```text
vercel alerts inspect ag_01a28ff8-0296-740e-a067-8ad62d2ff0ff --all --scope wendaar --format json
vercel alerts --project prj_BlCu86WpDG3wOoF6BC3GGpMJccHw --since 2026-11-21T00:00:00Z --until 2026-12-22T00:00:00Z --limit 100 --scope wendaar --json
vercel alerts inspect ag_01a2238d-cc93-733c-8156-cf87d5e05afd --all --scope wendaar --format json
```

## Inventář serverové obrazové infrastruktury

| Cesta / implementace | Role a zdroj | Cache / limity |
| --- | --- | --- |
| `/api/studio-image` → `src/web/studio-image-handler.js:1–42` | Jediný nalezený obecný serverový bridge raster bytes. HMS S3 a povolené Flickr image URL. `src/server.js` má i lokální route. | GET; 8 MiB; 8 s; 16 aktivních požadavků na proces; žádná fronta ani single-flight. |
| `public/game-report-media.js`, `public/venue-media.js` | Sdílené validátory S3 a Flickr; `[size]` → `cropped_md`. | Samotná validace URL neověřuje její dostupnost ani revizi. |
| `/api/studio`, `src/app/media-engine.js` | Metadata týmů, hráčů, organizace, soutěže, skupiny, fáze a stadionu; autentizované HMS + veřejný detail + DB snapshot. | 30 s výsledky, pending dedup; 10 s ochrana čerstvého refresh; organizační obrázek 60 s; page labels 60 s. |
| `/api/broadcast`, `src/web/broadcast-handler.js`, `broadcast-channel.js` | Metadata zápasu, kanál a knihovna; vlastní cache/cooldown a oddělené chyby. | Kanál `no-store`; jeho 503 může být chyba storage, nikoli obrázku. Image byte proxy je oddělená větev dispatchu. |
| `src/app/broadcast-league.js:58–76` | Oficiální tabulky/portréty; veřejné HMS endpointy. | Statistiky 60 s + pending; `readPlayerPortraits` čte dvě role s `freshPortraits:true`, HTTP no-cache/no-store, bez tohoto společného statistics cache. |
| `src/app/venue-media.js` | Flickr oEmbed → URL pozadí, nikoli vlastní image storage. | Pozitivní metadata 6 h, negativní 60 s, pending, max 8; oEmbed timeout 4 s. |
| `src/app/feed-media.js` | Čerstvější portréty/loga do Insights, vázané na zápas, tým/hráče a datum. | 5 min úspěch / 15 s null; pending, max 16; metadata jsou stále oddělená od image bytes. |
| `src/app/public-portal.js` | Organizační branding pro web a embedy. | Branding 5 min + pending, max 64. |
| `src/app/game-strip-media.js` | Volitelná média viditelné dávky; odkazy Flickr/YouTube. | 2 min, pending max 8; max 3 čtení paralelně; nikoli centrální byte cache. |
| `/api/players`, `src/app/player-intelligence.js`, `src/infrastructure/player-intelligence-repository.js` | Trvalé projekce identity a metadata portrétů, publikační politika. | API `no-store`; obrázky se zobrazují přímo ze S3. Připravené DB projekce neznamenají čerstvý zdrojový portrét. |
| `/api/all-stars`, `src/app/all-stars.js`, `all-stars-portraits.js` | Nominace, refresh veřejných portrétů, publikace a photo choices. | Handler `no-store`; frontend má vlastní Promise mapu, viz níže. |
| `/api/sponsors`, `src/app/sponsors.js:29–44` | Ověřený organizační katalog partnerů, loga a varianty. | 60 s + pending, max 8 rozpracovaných / 32 cached katalogů; klientské no-store samo tuto serverovou cache neobchází. |
| `/api/player-card`, GameSummary/extras, `/api/games`, `/api/portal`, `/api/widgets` | JSON/HTML s obrazovými URL, nikoli obecné zpracování obrazových bytes. | Vyžadují audit metadat i browser requestů; změna proxy sama je nesjednotí. |
| `/api/photo-archive`, `src/app/photo-archive.js`, `public/photo-picker/*` | Organizačně kontrolovaný výběr Flickr fotografií; HMS / archiv / upload. | Zachovat schválení archivu a vazbu player/org. Není to veřejná neomezená proxy. |
| `public/studio/preferences.js`, `public/broadcast/library.js`, `public/photo-picker/model.js` | Lokální uploady, data URL, IndexedDB a kanálová knihovna. | Lokální nahrání není upload do HMS a neaktualizuje ostatní aplikace automaticky. |
| `src/app/media-blob.js` | Existující Vercel Blob knihovna a prefixy org/environment. | Aktuální upload kontrakt je **audio**; existence Blob neznamená hotové úložiště obrázků. |
| `public/*` a statické artwork/font/brand assets | Lokální loga, pozadí, badge SVG/WebP, sponzorské override PNG. | Nemají být bezdůvodně přesměrovány přes funkci. Serverový image transformer/resizer nebyl nalezen. |

## Aplikace a chování při chybách

| Povrch | Konkrétní klienti | Potvrzené chování / mezera |
| --- | --- | --- |
| Social Studio | `public/studio/graphics.js:54–68,162`, `app.js:109–164` | Každý render znovu načítá sources přes `Promise.all`; bez klientské image mapy. Běžný HMS portrét je volitelný; explicitní player override, background a partner mohou být `required` a zastavit celý export. Render queue omezuje souběh renderů, ne opakované načtení po chybě. |
| Broadcast a OBS | `public/broadcast/match-layers.js`, `app.js:273–287,473–488`, `director-output.js:6–54`, `director-data.js` | Přímé img URL pro portréty/loga; zachováno oddělení MAIN/SPONSORS. V2 drží iframe a porovnává podpis konfigurace; nepřekresluje slepě každý 2s poll kanálu. Vnitřní overlay ale používá innerHTML, čímž může znovu vytvořit nefunkční img. Sponsor error listener obrázek odstraní; ostatní obrazy nemají jednotný fallback/cooldown. 100ms rotátor má vlastní HTML diff. |
| Player Universe / Player Page | `public/players/profile.js`, `directory.js`, `src/app/player-intelligence.js:49–77,105` | Přímo S3; iniciály v hero; directory img error skryje. Metadata mají vlastní DB a publikační politiku, žádný garantovaný automatický photo refresh po HMS uploadu. Profile a directory navíc čtou různá metadata, viz F6. |
| Trophy Room / Awards | `public/players/achievements.js:26,33`, `achievement-artwork.js`, CSS; `src/domain/player-award-source.js` | Součást Player Universe: lokální artwork a případné `mediaUrl`, nikoli samostatný potvrzený Trophy Room image endpoint. Chybějící externí award media nemá jednotnou náhradu odznakem. Samostatnou externí Trophy Room aplikaci nelze tímto auditem pokrýt. |
| All-Stars | `public/all-stars/graphics.js:7–14,34`, `app.js:20` | Promise mapa do 100 položek sdílí načítání. Ukládá ale i `null` bez TTL. `portraitRevision = readAt:request` způsobí fresh fetch portrétů při novém datovém načtení, nikoli při každém renderu stejné revize. Revize je klientská, není důkaz změny S3 obsahu. |
| Game View / Report / Game Center | `public/game-report.js:87`, `game-report-portraits.js:11–20`, `player-portrait.js`, `public/games/app.js` | Přímé S3 URL; error skryje img, iniciály zůstávají. Hydratace přeskočí stejnou URL jen pokud starý img není hidden; další hydratace může znovu vytvořit nefunkční obraz. Netvrdíme existenci nekonečného synchronního error handler loopu. |
| Site Builder / embedy | `public/league/app.js`, `public/widgets/renderers.js`, `src/app/public-portal.js`, `vercel.json` | Přímé obrázky, error skrývá img. HTML no-store nezakazuje browser cache externího obrázku. Část obsahu je externí HMS iframe: jeho implementace je mimo repo. |
| Insights | `public/app.js:236,274`, `src/app/feed-media.js` | Error odstraňuje img; metadata dedup + krátká negativní cache již existují. Příští render může vytvořit stejný img; byte cache zdroje nezajišťuje tento modul. |
| Team Compare / Game Day | `public/team-comparison/graphics.js:14–18`, `public/studio/game-day.js` | Sdílený `loadImage`, iniciálové náhradní logo při selhání. Export znovu načítá obrázky; zachovat reuse existujícího rendereru. |
| Partneři, loga a pozadí | `public/sponsors/model.js`, `src/app/sponsors.js`, `public/broadcast/sponsors.js` | Volí original/display/crop/override; overrides se ukládají per org. Nelze nahradit všechny varianty jedním cropped player pravidlem. Externí HTTPS override potřebuje CORS pro canvas. |
| Registrations, Photo Picker, Show Control | `public/registrations/app.js:43`, `public/photo-picker/*`, `public/show-control/*` | Registrace mají vlastní fallback avatara a soukromou stránku; image URL tím není automaticky soukromá. Picker má upload/archiv/HMS kontrakty; Show Control používá hlavně audio. Zachovat oddělení přístupů. |
| Game Show / další externí nástroje | Zdrojový inventář `src/`, `public/`, Control Center registry | Samostatná implementace Game Show nebyla nalezena; nepovažovat za auditovanou ani domýšlet adresu. Vyžádat repo/route před integrací. |

## Konkrétní nálezy

**F1 — vysoká priorita, K+T: chybové zesílení proxy.** `src/web/studio-image-handler.js:22–40`: 403, 404, 429, 502, 503, timeout, invalid raster a busy končí 502 + `no-store`, bez Retry-After a bez logování příčiny. Lokální simulace: pro každý upstream status 403/404/429/502/503 tři sekvenční požadavky → tři upstream volání a tři 502/no-store. Proxy sama retry neprovádí; opakování přichází z dalších volání. Výjimka `TypeError` se klasifikuje jako 400 i tehdy, když vznikla při fetch/read, tedy nemusí označovat chybu vstupu.

**F2 — vysoká priorita, K+T: limit není deduplikace.** `active` je globální na proces a při 16 okamžitě odmítá další požadavky. Simulace 20 souběžných requestů stejné URL na jednom handleru → **16 upstream fetch**, 4 busy odmítnutí; se simulovanou upstream 503 všech 20 odpovědí bylo 502. Stav se nesdílí mezi instancemi; jeden vadný obrázek může obsadit kapacitu pro ostatní. 8 MiB limit je na obraz, ne souhrnný memory budget. Nebyla provedena zátěžová zkouška produkce.

**F3 — vysoká priorita, K: dlouhá cache bez revize.** Úspěch proxy: `public, max-age=3600, s-maxage=86400`; není ETag/Last-Modified propagation, If-None-Match/If-Modified-Since ani 304 větev. URL/template `[size]` ani náhodně vypadající jméno nejsou záruka immutability. `sportingImage` a proxy zakazují source query/hash, takže nelze prostě přidat `?v=` do vnořené S3 URL. Vnější verzovací parametr musí být serverem ověřená součást cache identity. Hlavičky nastavují zamýšlené TTL; živý CDN HIT ratio ani skutečná cache eligibility nebyly změřeny.

**F4 — vysoká priorita, K: refresh metadat není refresh bytes.** `public/studio/app.js` refresh tlačítko volá `select(...,true)` a `/api/studio?...refresh=1`; `renderGraphic` na řádku 162 nepropaguje refresh do `loadImage`. Nová URL může fungovat okamžitě, přepsaná stejná URL může zůstat v browser/CDN cache. Existující `loadImage(...,{refresh:true})` používá vnější `refresh=1&v=Date.now()` a proxy no-store; to obchází konkrétní požadavek, **neinvaliduje původní cached URL** pro ostatní klienty. `assetVersions` chrání asynchronní lokální upload race, není sdílená verze HMS fotografie.

**F5 — střední priorita, K: rozdílné klientské životnosti.** Studio nemá image single-flight ani cooldown; All-Stars drží také neúspěšný výsledek do evikce/nové revize, bez časového zotavení. Report hydratace znovu zkouší hidden img. V prověřených error handlerech nebyla nalezena přímá rekurzivní změna src na stejnou nefunkční URL; problémem může být opakovaný render. Přesné chování cache browseru/OBS při těchto render událostech nebylo v živém browseru měřeno.

**F6 — vysoká priorita pro aktuálnost, K: metadata mohou zůstat stará i při nové URL.** `media-engine.js:117–119` může refresh spojit s běžícím starším požadavkem; 10s ochrana znovu použije nedávno refreshovaná data. `player-intelligence-repository.js:12–22` ukládá nový portrét do `projection.metadata`, ale directory query bere `projection.identity.portraitUrl`; veřejný profile používá metadata v `src/domain/player-intelligence.js:57` při povoleném portrétu, owner preview má zvláštní obdobnou větev (`src/app/player-intelligence.js:74–77`). Evidence sync (`player-source-sync.js:15`) posílá pouze neprázdné portréty, takže neřeší tímto tokem odstranění fotografie. Jiné cesty mohou null uložit: nelze obecně tvrdit, že mazání není nikde podporováno. Je potřeba sjednotit přírůstkové metadata a tombstone revize bez reimportu celé kariéry.

**F7 — vysoká priorita před shared cache, K/N: URL allowlist není tenant oprávnění.** Proxy neověřuje org/entity/publication, pouze veřejný host/path a raster. Dnes nepředává HMS credentials a neotevírá privátní S3; není doložen únik neveřejných bytes. Nová cache nesmí zpřístupnit privátní/odvolanou fotografii jen díky známé URL nebo warm cache. Zvlášť zachovat `portrait_allowed`, owner preview a archivní schválení. Dlouhodobá veřejná cache je neslučitelná s okamžitou revokací, pokud není dořešen její kontrakt.

**F8 — střední priorita, K: diagnostika a domény.** Image catch neukládá rozlišený upstream status ani důvod; agregace funkce zamlžuje image chyby. `public/public-output.js:3–13` zná dvě produkční origins (`app.phmcup.cz`, `public.heromanagementsystem.com`) a neznámou origin přesměruje na PHM. Proxy je relativní a tento problém sama nevyvolává, ale budoucí oddělení projektů nelze považovat za hotové. Tenant není hostname a CORS není autorizace.

## Již existující optimalizace, které zachovat

Metadata single-flight a bounded cache v `media-engine`, `broadcast-league`, `feed-media`, `public-portal`, `game-strip-media`, `venue-media`; organizační/date/team/player validace veřejného enrichmentu; čtení viditelných dávek a omezení paralelismu. All-Stars již deduplikuje klientské obrázky a cíleně obnovuje portréty. Broadcast V2 používá persistentní iframe, signature diff a centrální data provider; nenavrhovat nový image request na každý channel poll. Player Universe používá připravené DB projekce a generační/publikační kontroly; nesmí začít volat HMS historii při každém veřejném zobrazení.

## Návrh cílového řešení (V1–V4, neschváleno)

### Společná architektura a cache identita

Rozšířit existující `createStudioImageHandler` o interní loader/policy a sdílený browser loader pro canvas i DOM. Zachovat `/api/studio-image`, same-origin export a allowlist, zákaz redirectů/credentials, sniffing a byte/time limity. Přímé bezpečné statické a již vhodně CDN obsluhované obrázky není nutné hnát přes Vercel Function. Samostatná služba nyní nemá prokázaný přínos.

Oddělit **metadata cache** (org/entity → aktuální zdroj + revize + práva) od **byte cache** (zdroj + ověřená verze + varianta). Budoucí klíč obsahuje environment, ověřené organization ID, typ entity a ID, asset ID, source identity, source revision, velikost/crop a případně revizi publikační politiky. Neodvozovat důvěryhodnou verzi z klientského timestampu. Veřejné stabilní bytes lze sdílet pouze po ověření veřejného kontraktu; chráněné výsledky `private/no-store`, kontrola přístupu před warm cache.

Map single-flight drží jednu Promise na přesný klíč a po dokončení ji odstraní; bounded LRU pozitivních/negativních výsledků má budget i v bytes a evikci. Jde o optimalizaci jedné instance; **neslibuje globálně jeden fetch**. Globální omezení invocations přináší způsobilá CDN odpověď a klientská cache; případná distribuovaná metadata revize může použít stávající PostgreSQL, pokud lokální stav nestačí. Neukládat binární fotografie do DB bez měření přínosu.

### Spolehlivost a fallback

| Výsledek | Navrhovaná politika | Obnova |
| --- | --- | --- |
| Potvrzené 404/410 veřejného assetu | Negativní stav 60 s, po ověření případně až 300 s | Nová revize/cílený refresh okamžitě odstraní negativní stav. |
| 403 | Odlišit forbidden/unknown od missing; nezařadit automaticky jako trvalé smazání | Krátký cooldown např. 15 s, diagnostika a ověření oprávnění; nesdílet privátní stav napříč org. |
| 429 | Respektovat bounded Retry-After | Žádné okamžité retry; společný cooldown relevantního zdroje. |
| 502/503, síť, timeout | Krátký cooldown 10–30 s; max jeden pozdější pokus s jitter v klientu | Ukončení in-flight a jisté zotavení po TTL; nepřevádět na permanent missing. |
| Lokální busy | Samostatný důvod / 503 + Retry-After | Bounded scheduling a per-key dedup; nezaplňovat kapacitu stejným assetem. |
| Neplatný vstup / nepovolený host | 400, bez upstream fetch | Žádný automatický retry. |

Fallback renderovat jako samostatný lokální stav: hráč iniciály/silueta, tým/organizace iniciálový štít, partner text/název, pozadí neutrální design, ocenění odpovídající lokální badge. Nevracet dlouhodobě cachovaný fallback se statusem 200 pod identitou skutečné fotografie. Selhání volitelné fotografie nesmí odmítnout Promise.all celého exportu; explicitně povinné uživatelské podklady mohou dál vyžadovat jasnou opravu uživatelem. Nezaměnit chybějící portrét za chybné statistiky/zápas.

DOM i canvas mají společný bounded cooldown; další render stejné revize během něj nefetchuje znovu. Cache ImageBitmap musí mít jasného vlastníka: sdílený bitmap nelze zavřít prvním rendererem. Při evikci uvolnit prostředky bezpečně. UI retry tlačítko může provést jeden cílený pokus, nesmí roztočit automatický loop. Logy agregovat po key/reason/okně, bez raw URL s citlivými parametry, fotografií a credentials; metriky neoznačovat plnými URL s vysokou kardinalitou.

### Cache a okamžitá nová fotografie

| Zdroj | Navržený první režim | Podmínka rozšíření |
| --- | --- | --- |
| Ověřená immutable verze veřejného obrázku | 7–30 dní, případně déle; immutable jen podle skutečné záruky | Každá změna i crop má novou verzi; zvládnutá viditelnost/revokace. |
| Stejná URL, ETag/Last-Modified | Krátká metadata freshness; conditional GET při revalidaci | Uchovat bytes/validator ve vhodné vrstvě, korektně zpracovat 304 a změnu práv. Samotný HEAD před každým GET není úspora requestů. |
| Neverzovaný a bez validátorů | Krátké TTL nebo revalidace při použití podle skutečného kontraktu | Bez události nelze zaručit okamžitost i nulové dotazování; dlouhé immutable zakázat. |
| Lokální artwork / uživatelský upload | Existující statické/IndexedDB/data URL cesty; pro nové assety content version | Neplést lokální volbu s uploadem do HMS a nepřevádět audio Blob bez schváleného návrhu. |

ETag je neprůhledný HTTP validátor, nikoli automaticky hash obrazu nebo vlastnické oprávnění. Dostupnost ETag/Last-Modified na úspěšných současných S3/Flickr assetech a jejich změna při uploadu jsou **N**. SWR povolit pro necitlivý branding jen s omezeným stářím; pro čerstvě změněný portrét nebo revokaci nesmí vracet starou verzi.

Preferovaný tok: dokončený HMS upload → ověřená událost s org/entity/asset revision → cílená aktualizace metadat → nový version key ve Studiu/OBS/Profile → dostupné bytes. Existující `hms-webhook-handler.js` podporuje pouze `game.finished`, `game.updated`, ping; player/photo event ignoruje jako unsupported. Při chybějícím upstream eventu lze přenést upload response v nástroji, který upload skutečně vlastní, nebo cíleně revalidovat při otevření/explicitním refresh; externí upload mimo naše nástroje tím ale nezíská garantovaný okamžitý push.

**Refresh Assets (V4):** autorizovaná akce pro jednu org a player/game/team/graphics scope. Nejprve obnoví autoritativní metadata a odstranění/starou volbu, potom zvýší ověřenou asset revision a invaliduje související pozitivní i negativní cache. Zruší/odliší starý in-flight request a přes compare-and-swap zabrání jeho pozdějšímu přepsání nové revize. U stejné URL vynutí revalidaci bytes, nový klíč distribuuje ostatním klientům existujícím datovým tokem. Bypass jedné žádosti není purge. UI ukáže zdroj/revizi/čas a důvod chyby bez tajných dat. Žádné plošné mazání všech organizací; rate limit a audit oprávnění. Automatický update zůstane primární.

### Multi-tenant, domény a export

Pro PHM, EUCHL, BNHLH, YHG i budoucí organizace používat stávající registry a serverové ověření identity. Neznámá organizace nesmí přejít na PHM. Same-origin relativní proxy zachová současný canvas export; nové hosty povolovat explicitně podle skutečného registry/CSP/CORS, s korektním `Vary: Origin`, pokud se odpověď podle Origin liší. Zachovat OBS URL a channel control keys; image URL nesmí obsahovat HMS token nebo řídicí klíč kanálu. V budoucích projektech nebude procesní cache sdílená a cache/purge musí počítat s každým hostem/projektem. Browser cache staré URL nelze spolehlivě vymazat CDN purgem; nový version key je nutný.

## Doporučené pořadí malých etap

Odhady jsou inženýrské dny pro jednoho vývojáře včetně cíleného ověření, bez čekání na Wooteru. Každý řádek samostatně reviewovatelný, bez automatického nasazení.

| Pořadí / etapa | Přínos a změna | Náročnost | Regresní riziko / ověření |
| --- | --- | --- | --- |
| 1 — V1a diagnostika a klasifikace | Zachytit upstream reason/status, Retry-After, rozlišit validaci od fetch TypeError; samplované metriky | 0,5–1,5 dne | Nízké/střední: zachovat klientské kontrakty, SSRF, abort, redirect, limit a cleanup. |
| 2 — V1b single-flight + krátké cooldowny proxy | Zabrání opakovaným S3 fetch stejného vadného objektu; omezená LRU | 1–2 dny | Střední: 20 identických requestů → 1 fetch na instanci; různé klíče, limit, odmítnutí, cancel a zotavení; nic nezůstane viset. |
| 3 — V1c sdílený browser loader, pilot Studio | Omezí opakované function invocations z renderu; volitelné obrázky neblokují export | 1–2 dny | Střední: Promise dedup, TTL null, ImageBitmap ownership, opakovaný render/offline a povinné podklady. |
| 4 — V2a ověřit Wootera kontrakt + metadata konzistenci | Určí skutečnou verzi a photo-change event; opraví profile/directory rozdíl a removal | 1–3 dny + externí čekání | Střední/vysoké: stejná/nová URL, odstranění, org/role/photo grant, race starého in-flight. Bez kontraktu jen bezpečný krátký režim. |
| 5 — V2b version keys + CDN/browser revalidace | Úspora bytes i invocations bez čekání na nový portrét | 1–3 dny | Vysoké: HIT/MISS/304, nový klíč po změně, revokace, authenticated vs public, query identity a obě domény. |
| 6 — V3a Broadcast/OBS + All-Stars | Sdílené chování při zachování persistentních iframe a lokální Promise mapy | 1–2 dny | Střední/vysoké: MAIN/SPONSORS nezávislé, CORS canvas, rotace, knihovna/choices, 15min běh OBS s vadným img. |
| 7 — V3b Report, Player Universe/Trophy, Insights, web/embedy | Pokrytí přímých img i artwork; sjednocené fallbacky | 2–3 dny | Střední: lazy load, hydratace hidden img, policy revoke, mobil, iframe; Game Show až po získání zdrojů. |
| 8 — V4 Refresh Assets + diagnostika | Cílená provozní náprava metadat i bytes, žádný globální purge | 1–2 dny | Střední/vysoké: oprávnění, org isolation, rate limit, CAS a aktualizace více klientů. |

Po etapě 3 změřit přínos; nečekat s omezením chyb na všechny aplikace. Dlouhou cache nenasazovat před etapou 4. Rollback po jednotlivých etapách vrací klient/provider policy; nevracet dříve nefunkční dlouhé TTL na neverzovaná média. Konkrétní rollout a případná konfigurace jsou až součást schválené implementace.

## Otázky pro Wooteru a chybějící důkazy

1. Dostane každé nahrání fotografie nové object key/URL/asset ID? Lze přepsat původní URL, včetně všech velikostí/cropů? Je dokončení uploadu atomické a kdy jsou deriváty čitelné?
2. Který endpoint je autoritativní pro aktuální portrait/logo a jeho odstranění? Obsahuje asset revision, image-specific updatedAt, storage versionId, ETag nebo Last-Modified? Je updatedAt změna entity, nebo přímo bytes?
3. Existuje podepsaná/ověřitelná událost player.photo.updated/deleted a obdobné pro tým/soutěž/partnera? Obsahuje org ID, entity ID, revizi, stabilní event ID a pořadí? Jaké jsou replay/retry a rate limity?
4. Jsou fotografie veřejné napříč organizacemi? Jaké jsou revokace, zveřejnění a podpisové URL? Co znamená 403 proti 404 pro chybějící, soukromé a negenerované velikosti? Smí se odpověď cachovat a jak dlouho?
5. Mají veřejné game/playersStats endpointy vlastní CDN cache a zpoždění po uploadu? Podporují conditional GET, cílený player lookup nebo changedSince pro image metadata? Jak cíleně obnovit bez scanování statistik celé organizace?
6. Potvrdit přesnou URL a upstream stav incidentního objektu; případně request logs s aplikací/referrer a cache headers, bez klientských osobních údajů. Pro listopadový kanál získat bezpečný storage failure reason a porovnat s dostupnými logy, samostatně od image práce.
7. Před V2 získat úspěšné HEAD/GET hlavičky reprezentativního současného hráče, týmu, organizace, soutěže, partnera a Flickr; v kontrolovaném prostředí porovnat před/po výměně. V0 neprováděl upload ani změnu produkčních dat, takže tuto vlastnost nemohl experimentálně potvrdit.
8. Dodat skutečné repo/routes pro externí Game Show a případný samostatný Trophy Room a úplný seznam produkčních hostů/projektů. Registry v tomto repu není důkaz kompletnosti celého proprietárního HMS ekosystému.

## Měření před/po a akceptace

Současná kvantitativní baseline je pouze incidentní: 103/105 a listopadových 1738/2631. Celkové Function Invocations, Fast Data Transfer, upstream byte count ani image cache hit ratio za reprezentativní provoz nebyly změřeny; neuvádět procentuální úsporu bez dat.

Před V1 zachytit alespoň sedm dní se srovnatelnými vysílacími událostmi a kontrolovaný scénář stejné sestavy/assetů. Měřit podle path/view, org, app, host a environment; agregovaná `/api/game-summary` nestačí. Oddělit edge request, function invocation, upstream fetch, API metadata request a browser decode. CDN HIT omezuje funkce, ale stále přenáší edge→klient; browser HIT omezuje i tento přenos. Lokální single-flight šetří upstream, sám neodstraní již příchozí invocations. Conditional 304 šetří bytes, ale stále může vyvolat funkci/upstream request.

| Metrika | Zdroj a normalizace | Akceptační scénář |
| --- | --- | --- |
| Function Invocations, 5xx, Fast Data Transfer | Vercel usage/observability po cestě a deploymentu; na 100 exportů / hodinu OBS | Srovnat stejné akce a provoz, nevydávat pouhou změnu 502→404 za zlepšení dostupnosti. |
| Source fetch/API calls a bytes | Nové samplované app counters: requested/coalesced/cooldown/source bytes; metadata odděleně | 20 souběžných stejných assetů → 1 upstream fetch na instanci; nezaměňovat za globální záruku. |
| Cache Hit Ratio | Zvlášť browser, image LRU, CDN a metadata; HIT/(HIT+MISS) s definovaným jmenovatelem | Stejný render 100× během platné TTL nevyvolá 100 stejných fetch; ověřit skutečné CDN hlavičky. |
| Doba načtení | Resource Timing / loader duration p50,p95; počet decode a decode failures | Cold/warm export a 15min OBS, nezvýšit čekání celé grafiky kvůli jediné fotce. |
| Čerstvost fotografie | Čas potvrzení uploadu → první aktuální obraz ve Studio/OBS/Profile | Po dostupné ověřené události cílit ≤5 s jako návrh SLO, potvrdit s Wooterou; zvlášť nová URL, přepsaná URL i odstranění. |
| Výpadek a zotavení | Lokální mock/fault injection, nikoli vypnutí produkčního assetu | 404,403,429,502,503,timeout,broken raster; bounded pokusy; nový version key zruší negative cache; po TTL úspěšné zotavení. |
| Izolace a kompatibilita | Testy PHM/EUCHL/BNHLH/YHG + neznámá org, owner/public a preview/production | Warm cache nesmí obejít access/policy; obě současné domény, test nové origin, OBS a canvas bez taint. |

Log budget: souhrnný záznam na asset/reason/časové okno, počet potlačených opakování a metriky bez raw URL; žádný nový polling na každého hráče. Rozhodnutí o CDN negative caching udělat až po ověření cacheability daného statusu; obyčejné s-maxage na chybě negarantuje CDN HIT.

## Ověření provedené ve V0

Příkaz `node --test test/studio-images.test.js test/report-portraits.test.js test/all-stars-portraits.test.js test/feed-media.test.js`: **11/11 pass**. Pokrývá allowlist/SSRF, přenos rasterů, zákaz redirectů/neobrazů/velkých odpovědí, explicitní refresh bypass, vazbu portrétu na hráče/tým a bezpečný enrichment. Testy nepokrývají skutečnou CDN, upload/verzování ani všechny frontendové render smyčky.

Dodatečná lokální simulace existujícího handleru přes injektovaný `fetchImpl`, bez změny souborů aplikace: 403/404/429/502/503 mají každý 3/3 upstream requesty při třech opakováních a všechny končí 502/no-store; 20 souběžných identických requestů vyvolá 16 fetch a 4 busy. To potvrzuje F1/F2, nikoli příčinu produkčního S3 selhání. Kompletní npm test nebyl pro dokumentační audit spouštěn; nebyly instalovány závislosti ani prováděny DB testy.

## Externí technické reference

Ověřeno online 21. 12. 2026: [Vercel Cache-Control](https://vercel.com/docs/caching/cache-control-headers) a [CDN Cache](https://vercel.com/docs/caching/cdn-cache). CDN a browser TTL se liší; cílené CDN hlavičky mají vlastní prioritu a samotná přítomnost s-maxage není měření HIT. Při implementaci ověřit skutečnou cache eligibility pro status, credentials, hlavičky a rewrite na obou doménách; neměnit cache všech větví game-summary společně.

**Další krok:** schválit rozsah V1a–V1c a získat kontrakt Wootery pro V2. Tento dokument neschvaluje implementaci ani nasazení.
