# Tvillingstjärnan

Ett rymdskjutarspel i 8-bitarsstil på [stefaneklund.se/tvilling](https://stefaneklund.se/tvilling). Skärmen rullar åt höger av sig själv. Man skjuter ner fiender, samlar kapslar och väljer själv vad kapslarna ska bli på en vapenmätare. Det speciella är att **två spelare flyger samtidigt** vid samma dator.

Allt finns i webbläsaren: grafiken ritas i kod på en `<canvas>` i 256×240 pixlar som skalas upp med skarpa pixlar, och ljud och musik genereras med Web Audio. Stilen är medvetet mörk men retro: en kall, begränsad palett, figurer med kontur och ljus från övre vänstra hörnet, och mjuka övergångar gjorda med ordnad dithering (rutmönster av pixlar) i stället för riktiga toningar. Det finns ingen server, inga bild- eller ljudfiler och inga externa bibliotek. Spel, figurer, banor och melodier är egna.

> **Håll den här filen aktuell.** Den beskriver hur spelet fungerar *nu*. Ändras regler, styrning, banan, fiender eller statistik ska filen uppdateras i samma commit (se `AGENTS.md` i repots rot). Exakta typer finns i [`_lib/types.ts`](_lib/types.ts).

---

## Styrning

| | Spelare 1 (blå) | Spelare 2 (röd) |
|---|---|---|
| Flyga | `W` `A` `S` `D` | Piltangenterna |
| Skjuta (håll inne) | `F` eller mellanslag | `-` (eller höger `Ctrl`) |
| Ta vapnet på mätaren | `G` eller vänster `Shift` | `.` (eller höger `Shift`) |

- `Enter` startar, `Esc` eller `P` pausar, `M` stänger av och sätter på ljudet (sparas i webbläsaren).
- **Handkontroll** fungerar också: `A` skjuter och `B` tar vapnet. En handkontroll tillhör ingen förrän någon trycker på den, och då går den till den första spelaren som inte har anslutit.
- Tangenterna läses efter plats på tangentbordet (`KeyboardEvent.code`). `-` och `.` är alltså tangenterna till vänster om höger `Shift` på ett svenskt tangentbord.
- Spelet pausas av sig självt om fliken döljs. På en telefon utan tangentbord står det på titelskärmen att spelet kräver tangentbord eller handkontroll.

Styrningen finns i [`_lib/input.ts`](_lib/input.ts).

## Att spela tillsammans

- På titelskärmen trycker var och en på sin skjutknapp för att vara med. Ett tryck till, eller `Enter`, startar spelet.
- **Hoppa in:** Den som inte var med från början kan trycka på sin skjutknapp när som helst under spelet och flyga in.
- **Gemensamma liv:** Liven ligger i en gemensam pott. Varje spelare tar med sig 2 extra skepp in i potten, och var 20 000:e poäng (lagets sammanlagda) ger ett liv till. Den som dör kommer tillbaka efter två sekunder med en kort stunds odödlighet, så länge det finns liv kvar. Annars är den spelaren **ute** tills banan är klar, och då kommer den tillbaka gratis. Spelet är slut när alla som är med är ute.
- Ingen eld från den egna sidan: man kan inte skada varandra.
- Varje spelare har egen poäng och egen vapenmätare. Kapslarna går till den som tar dem.
- Med två spelare tål de tåligare fienderna och bossen lite mer, och fienderna skjuter lite oftare.

## Kapslar och vapenmätaren

Vissa fiender är **röda**. De släpper en orange kapsel när de skjuts ner. Skjuter man ner alla fem i en formation får man också en kapsel. Varje kapsel flyttar markören ett steg på mätaren längst ner, och när man trycker på vapenknappen får man det som markören står på. Därefter börjar markören om från början. Man kan alltså spara kapslar för att nå ett vapen längre till höger.

| Ruta | Gör |
|---|---|
| **FART** | Snabbare skepp, upp till 4 steg. |
| **BOMB** | Bomber som faller snett framåt och rullar längs marken. Bra mot kanoner och luckor. |
| **SNETT** | Ett extra skott snett uppåt framåt. Byter bort laser. |
| **LASER** | En lång stråle som går igenom svaga fiender. Byter bort snett. |
| **KLON** | Ett lysande klot som följer skeppets bana och skjuter samma skott. Upp till 2. |
| **SKÖLD** | En ring runt skeppet som tål 8 träffar. Den skyddar inte mot väggarna. |

En ruta man redan har fullt av visas släckt och går inte att ta. När man dör försvinner alla vapen. Logiken finns i `activate()` och `canTake()` i [`_lib/game.ts`](_lib/game.ts).

## Banan: Norrsken

Banan tar ungefär tre minuter och är likadan varje gång, så den går att lära sig. Terrängen är dödlig att flyga in i. Formen sparas som höjder i 2 pixlar breda kolumner (samma värden används för kollisioner) och målas upp en gång när spelet startar: sluttningar mot ljuset lyser, snö lägger sig på flacka partier och istappar hänger i taken (`terrainStrip()` i [`_lib/gfx.ts`](_lib/gfx.ts)). Den har fyra delar: öppen rymd, **Isbergen** (isberg nedanför och ibland ovanför, norrsken på himlen), **Kristallfältet** (isblock som måste skjutas bort, några av dem är gyllene och har en kapsel) och **Isgrottan** (väggar både uppe och nere). Terrängen och listan över när varje fiende dyker upp finns i [`_lib/level.ts`](_lib/level.ts).

### Fiender

| Fiende | Gör |
|---|---|
| Snurror | Flyger i formationer om fem, antingen i en våg eller ner mot spelaren och tillbaka. |
| Kastare | Glider in, siktar på närmaste spelare och rusar mot den. |
| Vandrare | Går på marken eller i taket, hoppar och skjuter. |
| Kanoner | Sitter fast i marken eller taket och skjuter mot närmaste spelare. |
| Luckor | Tåliga; släpper ut små drönare som söker upp spelarna. |
| Isflisor | Kommer i rader snett över skärmen. |
| Kristaller | Står i vägen i Kristallfältet. |

Fienderna skjuter aldrig när de är alldeles intill ett skepp, så att man alltid hinner väja.

### Bossen: Frostvalen

En mekanisk val som simmar upp och ner i slutet av banan. Den gapar med jämna mellanrum och skjuter då en solfjäder av skott, sprutar iskulor ur blåshålet och släpper ut drönare från stjärten. Kroppen tål allt. Man måste skjuta in i den **öppna munnen**: först sönder de tre iständerna och sedan den rosa kärnan bakom dem. När kärnan är halvt förstörd blir valen argare och snabbare. Den som förstör kärnan får 10 000 poäng och varje skepp som lever får 5 000 i bonus. Är valen inte besegrad efter 90 sekunder simmar den iväg; banan räknas då som klar men utan bonus.

### Varv

Efter bossen börjar banan om som **varv 2**, och sedan varv 3 och så vidare. Spelarna behåller sina vapen. Varje varv har fiender som tål mer, skjuter oftare och snabbare, och från varv 2 skjuter fienderna ett sista skott när de dör.

## Poäng och rekord

Poängen räknas per spelare och visas längst ner. På game over-skärmen visas också lagets sammanlagda poäng. Rekordet är lagets bästa sammanlagda poäng och sparas bara i webbläsaren (`localStorage`, nyckeln `tvilling:rekord`). Någon gemensam topplista finns inte.

## Filer

| Fil | Innehåll |
|---|---|
| [`_components/game.tsx`](_components/game.tsx) | Canvasen, skalningen och spel-loopen (60 steg per sekund oavsett skärm) |
| [`_lib/game.ts`](_lib/game.ts) | All spellogik: spelare, vapen, fiender, bossen, kollisioner och flödet mellan skärmarna |
| [`_lib/render.ts`](_lib/render.ts) | Ritar allt: bakgrund, norrsken, terräng, figurer, HUD och skärmarna |
| [`_lib/gfx.ts`](_lib/gfx.ts) | Pixeltypsnittet (3×5 med Å, Ä och Ö), alla figurer som textrutnät (de skuggas och får kontur automatiskt), valen och bakgrunderna: himmel, nebulosa, bergskedjor och den förmålade terrängen |
| [`_lib/level.ts`](_lib/level.ts) | Terrängen och fiendernas schema |
| [`_lib/sound.ts`](_lib/sound.ts) | Ljudeffekter och de tre låtarna i moll (titel, bana, boss), med ett mjukt filter och eko på melodin |
| [`_lib/input.ts`](_lib/input.ts) | Tangentbord och handkontroller |

## Statistik

Fyra räknare syns på [adminsidan](../admin/README.md): **startade spel** (`tv_start`), **spel med två spelare** (`tv_2p`, när ett spel startar med två eller när någon hoppar in), **besegrade bossar** (`tv_boss`) och **besök** (`tv`, varje gång sidan öppnas). De står i [`lib/apps.ts`](../../lib/apps.ts) och skickas via `/api/hit` utan någon information om spelarna.
