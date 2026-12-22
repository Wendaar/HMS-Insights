# My HERO Profile — audit přístupu k e-mailům

Stav k 22. 12. 2026: **BLOCKED / audit API nedokončen**. Etapa 2 není zahájena. Toto není důkaz, že HMS API e-maily neposkytuje.

## Konkrétní dočasná diagnostika připravená ke schválení

Skript `scripts/audit-hms-player-email.mjs` je připraven a ověřen syntetickými testy v `test/my-hero-email-audit.test.js`. Není připojen k API, klientovi ani běžnému buildu. Žádné skutečné HMS volání tímto skriptem dosud neproběhlo.

Navržená jednorázová operace, **zatím neschválená a nespuštěná**:

1. Ze schváleného commitu tohoto PR vytvořit jediný diagnostický build existujícího produkčního Vercel projektu HMS-Insights. Použít jeho současné prostředí s citlivým tokenem; žádný token nekopírovat ani nečíst mimo server. Neměnit uloženou konfiguraci projektu, běžný build, domény ani proměnné prostředí.
2. Jen pro tento build nastavit příkaz `node scripts/audit-hms-player-email.mjs --diagnostic-build-approved --org=phm`. Skript kontroluje produkční prostředí a přesné ID existujícího projektu. Nepouštět standardní aplikaci ani její build hooky/migrace. Pokud platforma nedovolí bezpečný jednorázový override příkazu bez trvalé změny konfigurace, zastavit se.
3. Skript provede nejvýše dva sekvenční GET požadavky: zavedený `/api/v1/organization` a teprve po shodě UUID organizace historicky doložený administrativní `SeasonPlayerRegistration` dotaz s `Player.email` a `Player.playerId`. Nezkouší osobní přihlášení ani další endpointy. Každý požadavek má timeout 15 sekund, tělo nejvýše 4 MiB a vzorek nejvýše 20 000 řádků. Redirecty jsou zakázané; na 429 se běh zastaví bez retry.
4. Vydá jediný označený agregovaný JSON do neveřejného build logu. Nevrací libovolné klíče upstream odpovědi, UUID, adresy, tokeny ani text výjimek. Zpracování kontaktů probíhá pouze v paměti. Před spuštěním ověřit, že hosting/APM nezachycuje HTTP Authorization ani těla upstream odpovědí; pokud to nelze zajistit, běh nespouštět.
5. Skript **vždy vrací exit code 1**, i při úspěšném auditu. Diagnostický build musí skončit jako neúspěšný, bez nové READY verze a bez přesunu produkčních aliasů. Po běhu ověřit totožnost původního produkčního deploymentu a domén. Agregovaný výsledek přepsat do tohoto dokumentu; dočasný diagnostický build poté odstranit a skript odebrat následným commitem.

Schválení této operace není schválením merge, nasazení aplikace, změny tokenů, publikace hráčů ani etapy 2. Běh v prostředí produkčních tajných hodnot vyžaduje samostatné výslovné schválení; uživatel zatím dovolil pouze přípravu.

### Co tato diagnostika prokáže a co ještě ne

Při 401/403 vrátí dostupnost oprávnění a žádné vymyšlené počty. Při 200 zpracuje pouze známou kořenovou array odpověď. Spočítá unikátní UUID hráčů, opakované hráčské řádky, chybějící/neplatné hodnoty, konfliktní adresy jednoho UUID a stejné adresy mezi různými UUID. Duplicity porovnává přesně včetně velikosti písmen, bez plus-alias či tečkové normalizace; případná jiná smlouva HMS zůstává neověřená. Prázdný vzorek ani platné pole u některých hráčů nedokládá kompletní adresář organizace.

Stránkování administrativního endpointu není doloženo, proto skript vždy uvádí `completePopulation: false` a `implementationGate: blocked`. Nehádá parametry stránek a neoznačí počty registračního vzorku za celkové počty všech hráčů. Pokud endpoint odpoví 200, bude před dokončením úplného auditu nutné ověřit stránkování a pokrytí i hráčů bez registrace u HMS/Wootera. Neznámá obálka či cizí organizace se odmítne bez výpisu dat.

Ověření návrhu: 9/9 cílených testů a celá sada 814/814 přes `node --test` prošly; `git diff --check` bez nálezu. Příkaz `npm test` není v pracovním prostředí dostupný, proto byl spuštěn přímo jeho ekvivalent. Syntetické testy zahrnují izolaci organizací, přesnou kontrolu serverové identity, zákaz cizího cíle, 403/429 bez falešných nul, chybné a nadlimitní odpovědi, deduplikaci a redakci i povinný neúspěšný konec buildu. Nejde o nový živý audit.

## Ověřená zjištění

- Přečteny AGENTS.md, [Registrations](REGISTRATIONS.md), [Player Universe implementace](PLAYER-UNIVERSE-IMPLEMENTATION.md), [master roadmap](../project-docs/player-universe/MASTER-ROADMAP.md) a [design workflow](../project-docs/player-universe/DESIGN-PRINCIPLES.md).
- Stávající serverová integrace používá HMS_API_TOKEN, případně token dané organizace; identitu organizace řeší src/app/organizations.js. Neznámá organizace nesmí převzít PHM token ani data.
- Čtecí požadavek na konfiguraci existujícího produkčního Vercel projektu dne 2026-12-22T00:48:57Z vrátil HTTP 200. HMS_API_TOKEN je evidován jako sensitive. Seznam ani detail proměnné (také HTTP 200) neposkytl použitelnou hodnotu.
- Nový autentizovaný HMS požadavek se proto **neuskutečnil**. Token nebyl vypsán ani uložen, nebyla stažena kontaktní data, změněna konfigurace ani vytvořen deployment.
- Dřívější záznam v REGISTRATIONS.md uvádí HTTP 200 pro integrační organization a HTTP 403 pro konkrétní administrativní SeasonPlayerRegistration dotaz. Jde o historické ověření, nikoliv nový výsledek.
- Tentýž dokument uvádí Player.email doložený uživatelským prohlížečem. To nedokládá dostupnost přes serverový integrační token.
- Existující registrační CSV e-mail neobsahuje a importér kontakty záměrně ignoruje.

| Požadovaná informace | Aktuálně ověřený výsledek |
| --- | --- |
| Dostupnost kombinace e-mail + UUID hráče + organizace | Neověřena |
| Počet dostupných e-mailů | Nezjištěn |
| Počet chybějících e-mailů | Nezjištěn |
| Počet duplicitních e-mailů | Nezjištěn |
| Úplnost populace / stránkování | Neověřena |

Nezjištěný počet neznamená nulu. Nelze rozhodnout o implementaci na základě historického 403 nebo nečitelné konfigurace hostingu.

## Jak bezpečně dokončit etapu 1

Provést jednorázový čtecí audit uvnitř již autorizovaného serverového prostředí, kde existující HMS integrace běží. Nevytvářet veřejný diagnostický endpoint ani nekopírovat produkční token do Preview. Pokud je nutná změna produkčního runtime, nejprve předložit konkrétní změnu ke schválení; tento PR takovou změnu neobsahuje.

1. Použít stávající integrační adaptér a serverovou konfiguraci organizace. Potvrdit organizationId proti odpovědi HMS před zpracováním hráčů.
2. S poskytovatelem ověřit podporovaný čtecí endpoint a oprávnění pro playerId a email s prokazatelnou vazbou k organizaci. Administrátorský přístup z osobní relace není integrační oprávnění.
3. Projít úplné stránkování s omezením zátěže, timeouty a respektováním Retry-After. Při neúplném čtení uvést částečný rozsah a nezaměnit jej za kompletní inventář.
4. Výhradně v paměti deduplikovat identitu (organizationId, playerId); opakované registrace nebo týmy nejsou další hráči. Oddělit chybějící/neplatný e-mail, duplicitní záznam hráče a e-mail patřící více různým UUID uvnitř organizace. Více hodnot pro jedno UUID je konflikt.
5. Předem určit normalizaci shodnou s HMS. Neodstraňovat plus aliasy, tečky ani jiné části adresy. Neodvozovat totožnost ze jména.
6. Vydat pouze dostupnost názvů polí, souhrnné počty a stav úplnosti podle organizace; nevydávat kontakty, UUID jednotlivců, těla odpovědí ani tokeny. Zakázat body capture v hostingu/APM. Neuchovávat surové odpovědi.
7. Etapu 2 odemknout až po ověření zdroje a jednoznačného párování. Chybějící nebo konfliktní identita musí selhat bezpečně.

## Alternativní zdroj, pokud integrační API e-maily neposkytne

Preferovat oficiální serverový read-only export/bridge od HMS/Wootera s minimálním kontraktem organizationId + playerId + email a popsanými opravami a mazáním. Alternativou je organizací autorizovaný úplný CSV export těchto tří polí do samostatného neveřejného importu. Současný registrační export nestačí; bez UUID a ověřené organizace nepárovat podle jména.

Takový import je nový návrh, ne existující funkce: vyžaduje kontrolu úplnosti, konfliktních identit, atomickou výměnu snapshotu, omezení přístupu, retenční pravidla a samostatnou ochranu kontaktů. Neměnit potichu smlouvu registračního importéru, který e-mail ignoruje.

## Zachované požadavky etapy 2

Po úspěšném auditu má HMS Extras vést na jednoduchý My HERO Profile vstup s přesnou serverovou shodou e-mailu v ověřené organizaci. E-mail je pouze výběr již schváleného sportovního profilu, nikdy autentizace či oprávnění k soukromým údajům nebo úpravám.

Použít stávající Player Universe renderer a aktuální publication/media/revocation pravidla; žádná automatická publikace ani rozšíření oprávnění. Přímé schválené URL opatřit noindex, no-referrer a odpovídající cache politikou. Noindex není řízení přístupu.

Bez registrace, hesla, kódu, veřejného katalogu či našeptávače. E-mail jen v omezeném POST těle, nikdy v URL, logu či browser storage. Trvalé limity požadavků musí fungovat napříč instancemi; chránit proti automatizovanému zjišťování kontaktů, nevracet počty shod ani adresy. Nejednoznačná shoda nesmí vybrat první profil. Úspěšné přesměrování přirozeně prozrazuje vazbu na veřejný profil, takže nelze slíbit úplné utajení existence shody.

Volitelné zapamatování ukládá jen vybranou veřejnou URL/identitu profilu, nikoli e-mail nebo přístupový token, a nabízí zapomenutí; dostupnost profilu server znovu ověřuje. Žádné produkční nasazení bez schválení.

## Validace této změny

Dokumentační změna bez runtime, rout, schématu či konfigurace. Ověřen pouze čtecí přístup ke konfiguraci hostingu a absence čitelného integračního tokenu. Funkční testy implementace ani skutečné počty e-mailů nejsou deklarovány.
