Pracuj v repozitáři Wendaar/HMS-Insights na opravě správnosti dat v Player Universe. Navazuj na otevřené PR #120 a předchozí PR #119. Nejdříve přečti AGENTS.md, Player Universe Master Roadmap, předchozí Real Data Feedback a aktuální implementaci.

Toto je systémová oprava pro všechny hráče a brankáře. Hadrbolec a Urban jsou pouze příklady, na kterých se chyba projevila. Neomezuj implementaci ani aktualizaci připravených dat na tyto dva profily.
1. Co bylo špatně interpretováno
Předchozí oprava zavedla příliš přísné podmínky zobrazování brankářských statistik. Existující hodnoty začala skrývat, pokud historický záznam neměl novější příznaky „ověření“.

Výsledkem bylo například:
- Brankář měl evidované zápasy v sestavě, ale místo startů se zobrazovala pomlčka.
- Souhrn ukazoval zákroky a inkasované góly, ale nezobrazoval vypočitatelnou úspěšnost.
- Zápasový deník obsahoval zápasy, ale skrýval jejich statistiky.
- Trestné minuty byly podmíněné ověřením brankářské účasti nebo zákroků.
- Některé skutečně udělené hvězdy nebyly zahrnuté do připravených statistik.
- Souhrny, deník a další moduly používaly rozdílnou interpretaci dat.
- Profil mohl být označen jako aktuální, přestože jeho připravené výsledky vznikly podle starších pravidel.
Neopravuj pouze texty a pomlčky v uživatelském rozhraní. Oprav společné zpracování dat, jejich přípravu, aktualizaci i následné zobrazování.

PR #120 je rozpracovaný návrh. Prověř jeho řešení a dopracuj ho; nepovažuj předchozí úspěšné testy ani dva ověřené profily za důkaz správnosti celého systému.
2. Nová schválená interpretace
Starty a zápasy
Hráč nebo brankář je v sestavě zápasu = započítá se mu jeden zápas/start.
- Stejné pravidlo platí v souhrnech, sezonách, týmech, deníku, formě, milnících a Trophy Room.
- Start nevyžaduje zákrok ani další jmenovitě přiřazenou událost.
- Odstraň z běžného profilu koncept „Ověřené starty“.
- Jeden zápas se nesmí stejnému hráči ve stejném statistickém rozsahu započítat vícekrát.
Zákroky a inkasované góly
- Použij dostupné individuální údaje brankáře.
- Pokud individuální přiřazení chybí, použij dostupné týmové údaje.
- U jediného brankáře v sestavě se mu započítají týmové zákroky a inkasované góly, pokud nemáme přesnější individuální záznam.
- Pokud jsou v sestavě dva brankáři a individuální rozdělení chybí, vlastník výslovně schvaluje prozatím připsat týmové hodnoty oběma.
- Brankáři bez vlastních událostí se v takovém případě nemají automaticky přidělit nuly, pokud máme týmové hodnoty.
- Pokud existuje skutečné individuální rozdělení, zachovej ho.
Způsob přiřazení ponech rozlišitelný v datech, aby bylo možné týmové přiřazení později opravit. Nezaváděj kvůli tomu složitý hráčský formulář ani další podmínky skrývající statistiky.

Historická nula inkasovaných gólů nemusí být skutečné čisté konto: prověř případy, kdy vznikla pouze tím, že gólová událost neobsahovala ID brankáře.
Úspěšnost zákroků
Počítej:

SV% = 100 × zákroky / (zákroky + inkasované góly)
- Pokud máme potřebné hodnoty, zobraz výsledek.
- Souhrnnou úspěšnost počítej ze součtů, nikoliv průměrem zápasových procent.
- Nepodmiňuj výpočet novými příznaky ověření.
- Nulový jmenovatel ošetři korektně.
- Zajisti soulad mezi zobrazenými počty a procentem.
Výsledky a čistá konta
Sjednoť W/D/L, formu a čistá konta s uvedenou interpretací zápasů a brankářských hodnot.

Nepřiděluj čisté konto z technické nuly vzniklé chybějícím přiřazením inkasovaných gólů.
Hvězdy zápasu
Skutečně udělená hvězda v HMS = jedna započítaná hvězda hráči.
- Započítej ji v příslušném zápase, sezoně, týmu, kariéře, milnících a Trophy Room.
- Pokud zdroj potvrzuje, že hráč hvězdu nedostal, zobraz 0.
- Nezobrazuj pomlčku jen proto, že historický záznam nemá nový interní příznak.
- Rozliš chybu mapování, chybějící aktualizaci připravených dat a skutečně nedostupný zdroj.
- Skutečně nedostupné údaje nevymýšlej. Jejich absence ale nesmí skrýt ostatní dostupné statistiky.
Trestné minuty a Fair Play
- Sčítej tresty podle hráče, včetně brankářů.
- Zachovej správné desetinné hodnoty a převod délky trestu.
- Trest brankáře nesmí zmizet kvůli chybějícím zákrokům nebo příznaku účasti.
- Pokud dostupný zápis potvrzuje žádný trest, zobraz 0 TM.
- Oprav také navazující beztresné zápasy, série, rekordy a milníky.
3. Oprava musí fungovat v celém systému
Prověř a sjednoť minimálně:
- Kariérní, sezonní a týmové souhrny.
- Zápasový deník a jeho stránkování.
- Aktuální formu a W/D/L.
- Vývoj statistik a osobní rekordy.
- Fair Play.
- Milníky a Trophy Room.
- Bilance se soupeři.
- Hockey World a návštěvy sportovišť.
- Vstup přes HMS Extras a existující odkazy.
U map střel a umístění gólů používej skutečné dostupné pozice a přiřazení. Schválené týmové přiřazení počtů neopravňuje vytvářet fiktivní souřadnice nebo individuální mapy.

Zachovej současný design, URL, organizační izolaci a sdílený Player Intelligence/Achievement Engine.
4. Budoucí i již připravená data
Oprava musí řešit obě části:
1. Nově přijímaná a aktualizovaná data se mají automaticky vyhodnocovat správně standardní cestou.
2. Existující dotčené profily a připravené projekce se musí řízeně aktualizovat na nová pravidla.
Nestačí opravit výpočet a ponechat většinu hráčů na starých výsledcích.

Zjisti skutečný rozsah dotčených zápasů, hráčů a projekcí podle organizací a sezon. Navrhni a implementuj rozpoznání zastaralé přípravy tak, aby samotná shoda generací neoznačovala starý výpočet za aktuální.

Aktualizaci proveď nebo připrav jako obnovitelný dávkový proces:
- S uloženým průběhem a měřením nákladů.
- S vynecháním již úspěšně dokončených položek.
- S kontrolami výsledků a možností návratu.
- Bez návštěvníkem spouštěných oprav.
- Bez restartu kompletního historického importu.
- Se zdrojovým načtením pouze tam, kde potřebné údaje skutečně chybějí.
Rozsahem jsou všechny dotčené profily, nikoliv seznam dvou ukázkových hráčů. Dávkování je technický způsob bezpečného dokončení celého rozsahu, nikoliv důvod zbytek vynechat.
5. Ověření
Použij reprezentativní skutečná data napříč hráči, brankáři, sezonami a týmy. Zahrň starší záznamy bez nových příznaků, přestupy, více týmů, dva brankáře, tresty, hvězdy a čistá konta.

Hadrbolec a Urban slouží jako regresní příklady:
- U Hadrbolce nesmějí zmizet starty a dostupné zápasové hodnoty.
- Jeho doložený letošní trest 1,75 TM musí být zahrnutý.
- Urbanovy skutečné hvězdy v sezoně 2024–2025 musí být započítané.
- Rozdíl mezi vlastníkem nalezenými nejméně šesti Hadrbolcovými hvězdami a dosud doloženými čtyřmi zůstává k prověření. Žádné z těchto čísel nezakóduj jako očekávaný výsledek bez zdrojů.
Regresní testy musí ověřovat společná pravidla. Vedle testů porovnej skutečná data před a po opravě a ověř výsledné rozhraní na desktopu i mobilu.
6. Výsledek a produkce
Dodej jedno soudržné PR navazující na PR #120 s:
- Vysvětlením příčin a finální interpretace.
- Systémovou opravou výpočtu a mapování.
- Mechanismem aktualizace všech dotčených připravených dat.
- Výsledky testů a porovnáním skutečných dat.
- Rozsahem a měřeným plánem produkční aktualizace, kontrolami a rollbackem.
- Konkrétními zbývajícími zdrojovými omezeními.
Produkční nasazení odděl od implementace a izolovaného ověření. Před produkčním zásahem předlož konkrétní celkový rozsah a odhad nákladů; nepřebírej automaticky vyčerpané či dříve schválené limity operace PR #119. Běžné technické překážky řeš samostatně.

Akceptační podmínka: po nasazení a dokončení řízené aktualizace se u všech dotčených profilů používají stejná správná pravidla. U drtivé většiny hráčů se dostupné hodnoty skutečně zobrazují a sčítají; případné zbývající mezery mají konkrétní doloženou příčinu ve zdroji. Úspěch dvou profilů ani samotné zelené testy nejsou dokončením tohoto zadání.