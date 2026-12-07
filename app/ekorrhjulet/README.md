# Ekorrhjulet

Ett livsspel i webbläsaren, inspirerat av Sierras *Jones in the Fast Lane* (1991). Det ligger på [stefaneklund.se/ekorrhjulet](https://stefaneklund.se/ekorrhjulet). 1–4 spelare turas om vid samma enhet, och datorspelaren Egon kan vara med. Varje tur är en vecka med 60 timmar att fördela mellan jobb, plugg, mat, vila och nöje. Först att nå alla fem målen vinner.

> **Håll den här filen aktuell.** Den beskriver hur spelet fungerar *nu*. Ändras regler, sidor eller datamodell ska filen uppdateras i samma commit (se `AGENTS.md` i repots rot). Exakta fält och typer finns i [`_lib/types.ts`](_lib/types.ts), och alla siffror (priser, löner, krav) finns i [`_lib/data.ts`](_lib/data.ts). Den här filen förklarar hur det hänger ihop.

Hela spelidén, inklusive det som inte är byggt än, finns i speldokumentet på claude.ai (*Ekorrhjulet – speldokument*).

---

## Sidor och filer

| Adress | Fil |
|---|---|
| `/ekorrhjulet` | `page.tsx` → `_components/game.tsx` |

Spelet har en **egen root-layout** (`layout.tsx`, `ekorrhjulet.css`) och påverkas inte av huvudsajtens stil. Det finns ingen server-del: allt körs i webbläsaren och sparas där.

| Fil | Vad den gör |
|---|---|
| `_lib/engine.ts` | Alla regler. Rena funktioner: `newGame`, `moveTo`, `actionsAt`, `perform`, `endTurn` samt mätarna (`trygghet`, `status`, `utveckling`, `lycka`, `progress`). |
| `_lib/ai.ts` | Datorspelaren Egon. |
| `_lib/data.ts` | Platser, jobb, kurser, prylar, priser, helgtexter och Egons repliker, per tidsepok. |
| `_lib/rng.ts` | Slumpgenerator med frö. Slumpens tillstånd sparas i spelet, så samma frö ger samma händelser. |
| `_lib/save.ts` | Sparning i webbläsaren (`localStorage`): pågående spel, ljudval och Bästa liv. |
| `_lib/tips.ts` | Birgittas råd: väljer det viktigaste tipset för spelaren just nu. |
| `_components/birgitta.tsx` | Birgittas pixelporträtt (16 × 16). |
| `_lib/sound.ts` | Ljud och musik, genererade med Web Audio (inga ljudfiler): ljudeffekter och en liten fyrkanals-tracker i gammal konsolstil (pulsvågsmelodi, ackord/arpeggio, bas och brustrummor). `renderSong()` spelar in en låt offline för att lyssna och kontrollera nivåer. |
| `_lib/songs.ts` | Spelets musik: en egen låt per plats plus titelskärmen och kartan, skrivna som noter, ackord och trummönster. |
| `_components/game.tsx` | Skärmarna och spelflödet. |
| `_components/start.tsx` | Titelskärmen i arkadstil: meny, Bästa liv, Hur man spelar och inställningarna för ett nytt spel. |
| `_components/board.tsx` | Kartan: klickytor över byggnaderna, spelpjäser som går längs ringvägen och mittpanelen. |
| `_components/boards.ts` | Kartornas grafik (SVG), genererad från designytan: Småstaden = A2, Pixelstaden = B2. I Pixelstaden har delar som ska röra sig fått klasser `amb-*`, och de parkerade bilarna är borttagna. |
| `_components/panels.tsx` | Sidopanelen, platsfönstret, veckosammanfattningen och slutrutan. |

## Spelflöde

```mermaid
flowchart LR
  S[Startskärm] --> V[Veckan: gå mellan platser<br/>och gör saker]
  V --> A[Avsluta veckan<br/>eller tiden tar slut]
  A --> H[Helgen räknas:<br/>mat, hyra, händelser]
  H --> N{Nästa spelare}
  N -- människa --> V
  N -- Egon --> E[Egon spelar själv] --> H
  H -- alla mål nådda<br/>eller veckotaket --> X[Slut]
```

- **Titelskärm:** en arkadskärm i 1994-stil med stjärnhimmel, den animerade ekorren (`public/ekorrhjulet/ekorre.gif`), ett blinkande *TRYCK START* och en meny: *Nytt liv*, *Fortsätt (vecka X)* om det finns ett sparat spel, *Hur man spelar*, *Musik* och *Ljud*. Menyn går att styra med piltangenterna. Under menyn visas **Bästa liv**: de fem snabbaste vinsterna av människor i den här webbläsaren (vinst genom att nå alla mål, inte genom veckotaket). Längst ner syns Pixelstaden (`public/ekorrhjulet/pixelstaden.png`).
- **Nytt liv:** tidsepok (1994 eller nutid), spelare (1–4 plus Egon av/lätt/svår) och spellängd (Kort, Mellan, Lång). Under *Avancerat* finns svårighet, veckotak, startkapital och slumpfrö. **Spelplanen är alltid Pixelstaden i första versionen.** Småstaden, och stadsvalen *Full* (20 platser) och *Anpassad*, syns utgråade som "kommer snart". Koden för Småstaden finns kvar, och ett gammalt sparat Småstaden-spel går fortfarande att fortsätta.
- **Spelarrutan** högst upp till höger visar namn, jobb och timlön samt var man jobbar (*Jobbar på Kvickköp*) (eller *Arbetssökande*). Toppraden visar veckan, när hyran dras nästa gång (röd när den dras i helgen, *Hyran förskottsbetald* när den redan är betald, *Hyresskuld* när man är skyldig) och vems tur det är.
- **Skärmen på datorn** är exakt lika hög som fönstret och skrollar aldrig: kartan blir så stor som får plats på höjden och bredden, och sidopanelen är kompakt (blir skärmen lägre än cirka 750 pixlar skrollar bara panelen). I Pixelstaden ligger knappen *Avsluta veckan* i Birgittas ruta i parken, se *Birgitta* nedan. På mobilen staplas kartan och panelen under varandra.
- **Veckan:** spelaren klickar på en byggnad. Pjäsen går dit längs vägen (restiden dras), och platsens fönster öppnas med allt man kan göra där. Varje knapp visar tid, pris och effekt, och det som inte går visar varför. Platsfönstret är brett med knapparna i ett rutnät och skrollar inte; *Gå ut på gatan* syns alltid. Kurser och prylar visas som ett kort med två val: *Betala* eller *CSN-lån*, *Köp* eller *Avbetala*.
- **Banken frågar hur mycket:** *Sätt in*, *Ta ut*, *Låna*, *Betala av* och köp/sälj av fonder öppnar en beloppsväljare med snabbval, *Allt*, eget belopp och reglage. Plånbok och bank visas tydligt, både i fönstrets topp och i väljaren. Alla platsfönster visar *Plånbok X kr*.
- **Platsfönstret** täcker bara kartan på datorn, så sidopanelen syns hela tiden. När en mätare eller ett mål ändras glider stapeln, lyser upp och visar en kort etikett som *+4* eller *−2*.
- **När timmarna tar slut** (mindre än en halvtimme kvar) går spelet automatiskt till helgen efter en kort paus. Man kan också avsluta veckan tidigare själv. Är man inne på en plats när tiden tar slut, eller hinner precis fram dit, får man göra klart det som inte tar tid (köp, bank, betalningar). Birgitta säger det överst i rutan, knappen heter *Gå ut och ta helg*, och helgen börjar när man går ut.
- **Vinst:** när någon når alla mål (eller veckotaket nås) kan man välja *Spela vidare* eller *Nytt spel*. Spelar man vidare fortsätter samma liv utan veckotak och utan ny vinst, och toppraden visar *Fritt spel*. En vinst hamnar i Bästa liv i båda fallen.
- **Helgen:** en sammanfattning per spelare med lön, utgifter, helgaktivitet, veckans händelse och ställningen.

## Regler i korthet

- **Namn:** platserna heter exakt samma sak som skyltarna på kartan, med fullt namn på varje skylt (de långa namnen har en bredare skylt och lite mindre text) (Lägenheten, Jobbtorget, Högskolan, Banken, Bistron, Kvickköp, Möbelmagasinet, Prylpalatset, Bostadsbolaget, Puben, Gymmet). Smeknamnen Ekollonbanken, Gyllene Ekorren och Gymmet Svettis står i platsens undertext.

- **Det man inte kan göra just nu:** korten upprepar inte längre *Du har inte tid* eller *Du har inte råd* med röd text. Kortet blir grått, timmarna eller priset blir rött och överstruket, och vad kortet ger står kvar. Saknas tid står en enda rad överst i rutan: *Du har X h kvar den här veckan.* Det man redan har (en pryl, mat för veckan, eget kontrakt) visas i stället som ett grönt kort med en bock (*✓ Du har redan en*), utan köpknappar. Bocken poppar fram direkt efter köpet.
- **Köp tar ingen tid:** prylar, avbetalningar, kläder, matkassar, lunchkort, barmat, gymkort och hemförsäkring kostar bara pengar. Det som är en aktivitet (jobba, plugga, träna, middag, pub, söka jobb, kurser) tar tid.
- **Mat:** man behöver mat för **en vecka i taget**. Priserna gäller en hel vecka (nutid): *Matkasse för en vecka* på Kvickköp 700 kr (billigast), *Barmat hela veckan* på Puben 1 100 kr (Hälsa −2, efter 16) eller *Lunchkort för veckan* på Bistron 1 400 kr (Hälsa +2). *Middag i lugn och ro* (900 kr, en förrätt, huvudrätt och ett glas vin) ger hälsa och relationer men räknas inte som veckans mat. Matkassen kräver ett **kylskåp** (4 000 kr på Prylpalatset, kan inte stjälas), som betalar sig på ungefär sex veckor; spelet säger inte det i förväg: utan kylskåp blir maten dålig och slängs i helgen (summeringen visar vad den kostade), och veckan efter förklarar Birgitta varför. Med kylskåp äts en vecka mat hemifrån **automatiskt** de veckor man inte äter ute, högst fyra veckor i kylen. Har man inte ätit alls blir det Hälsa −15 och 6 förlorade timmar nästa vecka. Priserna sätts i `_lib/data.ts`.
- **Sömn:** man sover automatiskt på nätterna, eftersom veckans 60 timmar är vaken tid. *Vila* och *Lång vila* i Lägenheten är extra vila för den som är trött.
- **Gymmet:** att träna 2 h ger Hälsa +8 och kostar en dagsavgift (120 kr i nutid). Ett gymkort för 15 veckor (1 500 kr) tar bort dagsavgiften. Det räknas ner varje helg, går att förlänga när två veckor eller mindre återstår, och helgsammanfattningen säger till när det går ut.
- **Hemma i Lägenheten:** man kan ringa mamma (1994) eller familjen (nutid) en gång i veckan; sedan tycker hon att det blir tjatigt. Under *Veckans nöjen hemma* finns fyra av tio små aktiviteter, en ny blandning varje vecka och olika för varje spelare: laga mat, fika, tv-spel, läsa, film, storstäda, yoga eller aerobics, brev eller videosamtal, baka bullar och spelkväll. Varje aktivitet går att göra en gång i veckan och ger lite Hälsa eller Relationer. Texterna skiljer sig mellan 1994 och nutid, och listan finns i `_lib/data.ts` (`HOME_ACTIVITIES`).
- **Tid:** 60 timmar per vecka (måndag–fredag 08–20). Bistron ligger mellan Banken och Kvickköp, så ringen har 11 platser. Ett steg längs ringen tar en kvart (0,25 h), och man går alltid den kortaste vägen, så den längsta promenaden tar 1¼ timme. Cykel sparar 25 %. Allt tar exakt den tid som står på knappen. Jobbtorget stänger 17, puben öppnar 16.
- **Behovstrappan:** fem mätare enligt Maslow: Hälsa, Trygghet, Relationer, Status och Utveckling. Hälsa och Relationer ändras direkt av det man gör. Trygghet, Status och Utveckling räknas fram ur boende, buffert, jobb, kläder, prylar och examina.
- **Lycka** = 30 % Hälsa + 25 % Trygghet + 20 % Relationer + 15 % Status + 10 % Utveckling, plus trivsel från prylar och partner. Är en nivå under 40 räknas alla nivåer ovanför till hälften.
- **Mål:** pengar (nettoförmögenhet), antal examina, karriärnivå (1–9), Relationer och Lycka. Alla fem på 100 % vinner. Med veckotak vinner den med högst snitt när taket nås.
- **Kläder syns på ekorren:** trasiga kläder är en grå, sönderriven tröja med hål, vardagskläder är blå t-shirt och jeans, snygga kläder är skjorta med krage och chinos, och kostym är mörk kavaj med vit skjorta och röd slips. När kläderna har två veckor eller mindre kvar får de en lapp och ett hål. Ett byte blinkar till en gång så att man ser det. Kläderna köps på Kvickköp och slits ut vecka för vecka; när de är slut blir de en nivå sämre.
- **Jobb:** 24 jobb, fyra hos var och en av de sex arbetsgivarna (Kvickköp, Prylpalatset, Jobbtorget, Möbelmagasinet, Bostadsbolaget och Banken), på nio karriärsteg (1–9). Varje arbetsgivare har en egen stege från enkla jobb till chef, och flera jobb kan ligga på samma steg. Steget på ditt jobb räknas mot målet Karriär. Kraven är examina, veckors erfarenhet, kläder och pålitlighet. Teknikprogrammet leder till de tekniska jobben (reparatör, fastighetstekniker, IT). Tre jobb kan sökas från start (Hyllplockare, Lagerarbetare och Lokalvårdare/Städare) och betalar ungefär lika mycket. På Jobbtorget visar filtret *Alla* en översikt med en kolumn per arbetsgivare, där varje jobb står på en rad med steg och timlön (detaljerna finns i verktygstipset). *Kan sökas nu* och en vald arbetsgivare visar hela kort med vad som saknas och förmånen. Klickar man på ett jobb, även ett låst, öppnas jobbets detaljer: lön, karriärsteg, varje krav med ✓ eller ✗ (och vad man själv har), förmånen och om jobbet sliter på hälsan. Därifrån söker man jobbet (*Sök jobbet · 1 h*) eller går *Tillbaka*. Saknas något står det *Saknar 2 av 4 krav* på knappen. Jobbar man själv på Jobbtorget ligger passen, löneförhöjningen och *Säg upp dig* på en kompakt rad överst, så att översikten får plats under. Birgittas ruta förklarar vad siffran betyder och vilket steg man är på. Att söka tar 1 h och lyckas oftast. Lönen betalas direkt per pass. Den som inte går till jobbet en hel vecka tappar pålitlighet och kan få sparken.
- **Övertid:** mer än 45 timmars jobb i veckan kostar Hälsa −10 i helgen, och två veckor i rad över 50 timmar ger utbrändhet (Hälsa −30). Gränserna finns i `OVERWORK_HOURS` och `BURNOUT_HOURS` i [`_lib/data.ts`](_lib/data.ts). Spelaren varnas i förväg: jobbkorten säger *över 45 h tär på hälsan* när passet skulle gå över gränsen, och efter ett pass säger Birgitta hur många timmar det blivit. Från 38 h säger hon det lugnt, över 45 h kommer en röd varning (*Se upp, du jobbar för mycket!*) och över 50 h varnar hon för utbrändhet.
- **Examen och diplom:** när sista timmen på en kurs är pluggad säger Birgitta grattis, och ett stort diplom visas över staden med konfetti och vinstljud. På diplomet står spelarens namn, kursen och veckan, med sigill och Birgittas namnteckning som rektor. Det visar också vilka jobb och kurser examen öppnar. Diplomet stängs med *Häng upp diplomet*, Enter eller Esc, och man står kvar på Högskolan.
- **Förmåner hos arbetsgivaren:** förmånen gäller alla jobb hos samma arbetsgivare. Lagret och städningen sliter lite mer på hälsan. Personalrabatt ger 30 % på allt på Kvickköp, 25 % på Prylpalatset (även avbetalning) och 25 % på Möbelmagasinet. Jobbar man på Banken får man halva räntan på banklån. Den som jobbar på Jobbtorget tränar gratis på Gymmet, och den som jobbar på Bostadsbolaget får dubbla köpoäng i bostadskön. Förmånen visas på jobbkorten på Jobbtorget och som *Förmån* i spelarens faktaruta. Rabatterade priser märks med *personalrabatt*. Alla förmåner finns i `EMPLOYER_PERKS` i [`_lib/data.ts`](_lib/data.ts).
- **Boende:** man börjar i en dyr andrahandsetta. Bostadskön ger 1 poäng per vecka, och 30 poäng ger hyresrätt med låst hyra. Bostadsrätt kräver insats på banken och jobb på nivå 4. Hyran dras automatiskt i helgen var fjärde vecka: först från det man betalat i förskott, sedan från plånboken och sist från banken. Man behöver alltså inte ha den i kontanter. På Bostadsbolaget kan man betala nästa hyra i förskott (högst tre hyror) med pengar från plånboken och banken. Räcker pengarna inte blir resten en hyresskuld, som man kan betala i efterskott på Bostadsbolaget fram till nästa helg. Annars går den till inkasso med en avgift på 180 kr (i nutidspriser), och hälften av lönen går dit tills skulden är betald. Två missade hyror i rad betyder vräkning till en kompis soffa. En hyresskuld som betalas i tid räknas inte som missad.
- **Ekonomi:** kontanter, bank (sparränta), indexfond, teknikaktier (kan krascha), privatlån, CSN och avbetalning. 1994 har högre räntor och priser på cirka 60 % av nutidens.
- **Elakheter:** Långfingrade Leffe snor kontanter utanför banken och prylar ur andrahandslägenheter (hemförsäkring skyddar). Svält, utbrändhet, sjukdom, uppbrott, varsel under kris och hyreshöjningar finns också. Svårigheten ändrar sannolikheterna (Snäll ×0,5, Elak ×1,5).
- **Helgen:** kontanter i fickan äts av en slumpad helgaktivitet. Pengar på banken är säkra.

## Liv i staden

Pixelstaden rör sig lite hela tiden, men lugnt och i små steg så att det inte stör (`Ambient` i `_components/board.tsx` och avsnittet *Life in Pixelstaden* i `ekorrhjulet.css`):

- **Trafik:** en röd bil kör medurs i inre filen och bussen moturs i yttre filen.
- **Natur:** ankan simmar fram och tillbaka i dammen, två fåglar flyger förbi ibland, en fjäril fladdrar vid blommorna, blommorna glimmar, dammen skimrar, träden vajar och molnskuggor glider över staden.
- **Utropstecken över Jobbtorget:** ett gult **!** guppar över Jobbtorget när man kan söka ett jobb på ett högre karriärsteg än det man har (även när man är arbetssökande). Det försvinner när man har det bästa jobb man kan få just nu. Birgitta säger samma sak och nämner jobbet och lönen. Lönen stiger alltid med karriärsteget.
- **Husen:** ekollonet på banken gungar, hanteln på Gymmet lyfts, pubskylten svänger, tv:n på Prylpalatset blinkar, pubens fönster lyser varmt och lampor tänds och släcks i Lägenheten och på Bostadsbolaget.
- **De som väntar på sin tur** (till exempel Egon) är små ekorrar som strövar medurs längs trottoaren runt staden. Den som spelar står på vägen som vanligt.

Har datorn inställningen *minska rörelse* (`prefers-reduced-motion`) stängs allt detta av.

## Birgitta

Birgitta från Jobbtorget sitter i rutan i parken med sitt porträtt, klockan och ett råd. När en spelares vecka börjar hälsar hon glatt (grön text, varierar från vecka till vecka) och visar tipset lugnt, utan varningsfärg, tills spelaren har gjort något. Knappen *Avsluta veckan* syns först när tre fjärdedelar av veckan har gått (15 timmar eller mindre kvar). Hon tittar på spelarens läge och säger det viktigaste just nu, i prioritetsordning (se `_lib/tips.ts`):

1. **Akut** (gul text med utropstecken): helt slut i kroppen (sov), tomt kylskåp, vräkt, hyresskuld, hyran går inte ihop, inkasso, låg hälsa, inte varit på jobbet.
2. **Nybörjarhjälp:** välkomsttext första veckan, sök jobb, gå till ditt första jobb.
3. **Bättre jobb:** ett jobb på högre karriärsteg går att söka (före 17).
4. **Inför helgen:** sätt in kontanter, hemförsäkring, slitna kläder, ensamhet.
5. **Långsiktigt:** bostadskön, nästa utbildning, plugga på den kurs man läser, gym.

Överst i varje platsruta finns en ruta med Birgitta, alltid lika hög så att knapparna under aldrig flyttar sig. Innan man gjort något står platsens beskrivning där. När man gör något svarar Birgitta i samma ruta: gult när det gick bra (till exempel *Grattis! Du är anställd…*), mörkrött vid ett nej från en arbetsgivare och annars neutralt. Svaret ligger kvar tills man gör något nytt eller går därifrån. Det som händer ute på gatan (som tjuven utanför banken) och i helgen visas som korta meddelanden längst ner på kartan. Under Egons tur visas Egon i rutan.

## Egon

Egon följer en prioritetslista: mat, hälsa, boende, bättre jobb, kläder, bostadskö, jobb, relationer, plugg och sist möbler. Det sista är hans svaghet. *Lätt* går till puben ibland i stället, *Svår* sparar på banken. Han spelar sin vecka direkt och visas i sammanfattningen med en replik.

## Musik

Varje plats har en egen chiptune-låt som passar stället, och den byts med en mjuk övertoning när man går in eller ut. Titelskärmen och kartan har egna låtar.

| Låt | Plats | Stil |
|---|---|---|
| Insert Coin | Titelskärmen | Hjältefanfar |
| En vanlig måndag | Kartan | Glad stadsmelodi |
| Söndagsmorgon | Lägenheten | Lo-fi-vaggvisa med maj7-ackord |
| Ditt samtal är viktigt för oss | Jobbtorget | Telefonkömusik, bossanova |
| Menuett för en student | Högskolan | Barock menuett i 3/4 |
| Räntan tickar | Banken | Allvarlig moll med tickande klocka |
| Valse du Bistro | Bistron | Fransk cafévals med dragspelsvibrato |
| Erbjudanden i gång 3 | Kvickköp | Butiksjingel |
| Polska för platta paket | Möbelmagasinet | Svensk folkton i dorisk moll |
| Noll kronor i dag | Prylpalatset | 80-talssynth med oktavbas |
| Din plats i kön | Bostadsbolaget | Byråkratisk väntrumsmusik |
| Fredagsboogie på Gyllene Ekorren | Puben | Boogie-shuffle, tolvtaktsblues |
| En repetition till | Gymmet | Pumpande träningsbeat |

Ny låt: lägg till den i `_lib/songs.ts` (formatet står överst i filen). Varje takt ska ha `steps / res` toner.

## Sparning och ljud

**Spelet sparas i webbläsaren** (`localStorage`, se `_lib/save.ts`). Ingenting skickas till någon server och det finns inga konton.

- **Automatiskt:** efter varje drag sparas hela spelet. Stänger man fliken och kommer tillbaka finns *Fortsätt (vecka X)* på titelskärmen.
- **Spara spelet** (i kugghjulsmenyn) sparar direkt och bekräftar *Sparat i den här webbläsaren*. Tillåter inte webbläsaren sparning (till exempel privat läge eller blockerad lagring) står det i stället att spelet fungerar men inte sparas.
- **Spara och avsluta** sparar och går till titelskärmen. Spelet kan fortsättas därifrån.
- **Begränsningar:** sparningen finns bara i den webbläsare och på den enhet där man spelar. Rensar man webbplatsdata, eller spelar i privat läge, försvinner den. Det finns en sparplats: ett nytt spel ersätter den. *Nytt spel* frågar först och raderar sedan det sparade spelet. Ett avslutat spel raderas, om man inte väljer *Spela vidare*.
- **Ljud:** under kugghjulet finns *Musik*, *Ljud* och *Nytt spel* (`_components/settings-menu.tsx`). Ljudvalen sparas, och samma val finns i titelskärmens meny. Musiken startar först efter ett klick, eftersom webbläsare blockerar ljud som spelas automatiskt.

## Statistik

Tre räknare syns på [adminsidan](../admin/README.md): **besök** (`ek`), **nya spel** (`ek_new`, när ett nytt liv startas) och **avslutade spel** (`ek_over`, när spelet tar slut). De står i [`lib/apps.ts`](../../lib/apps.ts) och skickas via `/api/hit` utan någon information om spelarna.

## Inte byggt än

Småstaden som valbar spelplan (där är Bistron inte ritad än), full stad med 20 platser och anpassad stad, Vårdcentralen och de andra nio nya platserna, egen musik per plats och riktiga musikspår för Småstaden.
