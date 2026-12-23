# My HERO Profile — výsledek serverového API auditu

Ověřeno 22. 12. 2026 přibližně v 01:04 UTC jednorázovou diagnostikou schválenou uživatelem podle [PR #117](https://github.com/Wendaar/HMS-Insights/pull/117). **Stávající integrační token funguje a organizace byla ověřena, ale doložený administrativní registrační endpoint odmítá čtení e-mailových dat HTTP 403. Etapa 2 není zahájena.**

## Agregované výsledky

| Kontrola | Výsledek |
| --- | --- |
| Auditovaná organizace | PHM, identita potvrzena serverovou odpovědí |
| GET integrační `/api/v1/organization` | HTTP 200 |
| GET administrativní `SeasonPlayerRegistration` s relací `Player.email` a `Player.playerId` | HTTP 403 |
| Počet auditních HMS požadavků | 2, bez retry |
| Dostupnost kombinace e-mail + UUID hráče + organizace | Přes zkoumanou cestu nedostupná kvůli oprávnění |
| Počet dostupných e-mailů | Nezjištěn |
| Počet chybějících e-mailů | Nezjištěn |
| Počet duplicitních e-mailů | Nezjištěn |
| Úplnost populace / stránkování | Neověřeno |
| Implementační podmínka | Nesplněna |

Odmítnutí přístupu není prázdný adresář: neznámé počty nejsou nuly. Výsledek se týká existujícího integračního připojení PHM a konkrétního doloženého endpointu. Neprokazuje, že pole v HMS neexistuje, že ho nenabízí jiný oficiální endpoint nebo že jiná organizace má stejná oprávnění. Další organizace ani osobní administrátorská relace nebyly použity.

## Provedení a ochrana údajů

Schválená zdrojová revize diagnostiky: [`9f14dfa40eddcfcb348373fe6e7808742cdd02dc`](https://github.com/Wendaar/HMS-Insights/commit/9f14dfa40eddcfcb348373fe6e7808742cdd02dc). Skript a jeho syntetické testy jsou zachovány v historii této revize; po jednorázovém běhu byly z aktuální větve odstraněny. Nejde o trvalou službu ani veřejný diagnostický endpoint.

1. Před během byla zaznamenána identita produkčního deploymentu, konfigurace, metadata proměnných prostředí a úplné seznamy domén a aliasů. Hodnoty tajných proměnných nebyly vypsány ani kopírovány.
2. Do existujícího Vercel projektu byl předán pouze auditní skript a jeho relativní závislosti ověřené proti schválenému commitu. Izolovaný zdrojový balíček měl 14 souborů včetně dočasného `package.json` a `vercel.json`; neobsahoval API routy aplikace, její build skript ani automatické úlohy. Projektová konfigurace nebyla měněna: build command byl přepsán jen v tomto dočasném balíčku, bez PATCH projektu či jeho prostředí.
3. Diagnostika běžela ve stávajícím serverovém produkčním prostředí, kde zůstala hodnota HMS tokenu. Předání do Preview ani export tokenu neproběhly. Instalace závislostí byla přeskočena; samostatný nativní Node proces neměl externí APM knihovny, zapnutý debug ani preload přes `NODE_OPTIONS`. Build log přijal pouze označený agregovaný JSON, nikoli odchozí hlavičky, těla HMS odpovědí nebo surové výjimky.
4. Skript ověřil přesné ID hostovacího projektu a shodu organizace před čtením registrací. Použil pouze dva sekvenční GET požadavky na pevně povolené HMS cíle, s timeoutem 15 sekund a zákazem redirectů. U odpovědi 403 nebylo tělo parsováno; žádné hráčské kontakty nebyly vypsány, zalogovány ani uloženy.
5. Automatické přiřazení domén bylo při vytvoření zakázáno. Build skončil očekávaným `ERROR / BUILD_UTILS_SPAWN_1` po povinném exit code 1. Nevznikla READY aplikace; počet skutečně přiřazených aliasů diagnostice byl 0.
6. Po ověření výsledku byl odstraněn výhradně tento dočasný diagnostický build. Následná kontrola znovu potvrdila nezměněný produkční deployment, konfiguraci, metadata prostředí, domény i aliasy. Aplikace nebyla nasazena, PR nebylo mergováno a žádný profil nebyl publikován.

Agregovaný výstup serverové diagnostiky:

```json
{
  "version": 1,
  "organizationVerified": true,
  "completePopulation": false,
  "implementationGate": "blocked",
  "organizationStatus": 200,
  "registrationStatus": 403,
  "outcome": "integration_access_denied"
}
```

## Závěr a alternativní zdroj

E-mailový výběr profilu zatím nelze nad ověřeným integračním připojením implementovat. Nepoužívat osobní browser token, neodvozovat adresu ze jména a nenahrazovat PHM oprávněními jiné organizace.

Preferovaná další cesta je oficiální read-only endpoint nebo bridge od HMS/Wootera s minimálním kontraktem `organizationId + playerId + email`, podporovaným integračním oprávněním, úplným stránkováním a pravidly oprav a mazání. Zda takový endpoint existuje a zda jej lze povolit stávající integraci, zůstává otevřené; tento audit to nepotvrdil.

Pokud jej poskytovatel neposkytne, alternativou je organizací autorizovaný úplný CSV export těchto tří polí do samostatného neveřejného importu. [Současný registrační export](REGISTRATIONS.md) e-mail neobsahuje a importér kontakty záměrně ignoruje; tento kontrakt se nemění. Nový zdroj vyžaduje ověření organizace, identity, úplnosti, chybějících hodnot a konfliktů, atomickou výměnu snapshotu, omezení přístupu a retenční pravidla. Jde o návrh, nikoli hotovou funkci.

## Zachované požadavky případné etapy 2

Po úspěšném ověření zdroje má HMS Extras vést na jednoduchý My HERO Profile vstup s přesnou serverovou shodou e-mailu v ověřené organizaci. E-mail je pouze výběr již schváleného sportovního profilu, nikdy autentizace či oprávnění k soukromým údajům nebo úpravám.

Použít [existující Player Universe renderer](PLAYER-UNIVERSE-IMPLEMENTATION.md) a jeho aktuální publication/media/revocation pravidla; žádná automatická publikace ani rozšíření oprávnění. Přímé schválené URL opatřit noindex, no-referrer a odpovídající cache politikou. Noindex není řízení přístupu. Zachovat [master roadmap](../project-docs/player-universe/MASTER-ROADMAP.md) a [design workflow](../project-docs/player-universe/DESIGN-PRINCIPLES.md).

Bez registrace, hesla, kódu, veřejného katalogu či našeptávače. E-mail jen v omezeném POST těle, nikdy v URL, logu či browser storage. Trvalé limity požadavků musí fungovat napříč instancemi; nevracet počty shod ani adresy. Nejednoznačná shoda nesmí vybrat první profil. Ověřit normalizaci přímo podle smlouvy HMS; neodstraňovat plus aliasy, tečky ani jiné části adresy. Opakované registrace nebo týmy nejsou další hráči. Úspěšné přesměrování přirozeně prozrazuje vazbu na veřejný profil, takže nelze slíbit úplné utajení existence shody.

Volitelné zapamatování ukládá jen vybranou veřejnou URL/identitu profilu, nikoli e-mail nebo přístupový token, a nabízí zapomenutí; dostupnost profilu server znovu ověřuje. Žádné produkční nasazení aplikace bez dalšího schválení.

## Validace a rozsah PR

Před schváleným během prošlo 9/9 cílených syntetických testů a celá sada 814/814 přes `node --test` ve zdrojové revizi diagnostiky. Testy pokryly izolaci organizací, shodu serverové identity, pevné cíle, 403/429 bez falešných nul, chybné a nadlimitní odpovědi, deduplikaci, redakci a povinný neúspěšný konec buildu. Živý běh nyní odděleně potvrdil HTTP 200/403; neověřil kontaktní populaci.

Po odstranění dočasné diagnostiky je výsledný rozdíl proti `main` pouze tento dokument. Bez změn runtime, rout, schématu, běžného buildu nebo uložené konfigurace. Výsledek auditu neopravňuje k zahájení etapy 2 ani k nasazení aplikace.
