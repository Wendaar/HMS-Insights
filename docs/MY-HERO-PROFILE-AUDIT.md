# My HERO Profile — audit přístupu k e-mailům

Stav k 22. 12. 2026: **BLOCKED / audit API nedokončen**. Etapa 2 není zahájena. Toto není důkaz, že HMS API e-maily neposkytuje.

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
