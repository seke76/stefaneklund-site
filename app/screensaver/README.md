# Screensaver

En generativ skärmsläckare på [stefaneklund.se/screensaver](https://stefaneklund.se/screensaver), tänkt att stå igång på en extra skärm. Allt ritas i webbläsaren på en `<canvas>` i helskärm. Det finns ingen server, ingen lagring och inga externa bibliotek.

> **Håll den här filen aktuell.** Den beskriver hur skärmsläckaren fungerar *nu*. Ändras scener, inställningar, kortkommandon eller URL-parametrar ska filen uppdateras i samma commit (se `AGENTS.md` i repots rot). Exakta typer finns i [`_lib/types.ts`](_lib/types.ts).

---

## Scenerna

Varje scen skapas på nytt med nya slumpade parametrar varje gång den visas, så den ser aldrig exakt likadan ut två gånger.

| Scen | Fil | Vad som händer |
|---|---|---|
| **Flödesfält** | [`flow.ts`](_lib/scenes/flow.ts) | Tusentals partiklar följer ett osynligt strömningsfält (curl noise) som sakta förändras. Spåren ser ut som rök eller marmor. |
| **Fågelflock** | [`boids.ts`](_lib/scenes/boids.ts) | *Boids*: varje fågel följer tre regler: håll avstånd, flyg som grannarna och sök dig mot gruppen. Flockarna uppstår av sig själva. Två eller tre rovfåglar (vita prickar) skrämmer isär dem. Färgen visar flygriktningen. |
| **Attraktor** | [`attractor.ts`](_lib/scenes/attractor.ts) | Kaotiska ekvationssystem i 3D (Lorenz, Aizawa, Thomas, Halvorsen eller Dadras, slumpas). Partiklarna ritar ut systemets form, som roterar långsamt. |
| **Slemmögel** | [`physarum.ts`](_lib/scenes/physarum.ts) | *Physarum*: tiotusentals agenter lämnar doftspår och följer varandras spår. De bildar nätverk som liknar blodkärl eller mycel och som hela tiden förgrenar sig på nytt. |
| **Klocka** | [`clock.ts`](_lib/scenes/clock.ts) | En partikelsvärm formar aktuell tid (TT:MM). När minuten byts exploderar svärmen och bildar den nya tiden. |

Scenerna ritas på en vanlig 2D-canvas. Slemmöglet räknas på ett rutnät med lägre upplösning (cirka 200 000 rutor) som skalas upp till skärmen. Det är den tyngsta scenen och går långsammare på svaga datorer, men den rör sig lugnt, så det syns knappt.

Färgpaletterna finns i [`_lib/util.ts`](_lib/util.ts).

## Interaktion med musen

Med **Mus: På** i panelen (standard) påverkar muspekaren, eller fingret på en pekskärm, mönstret. Varje scen reagerar på sitt eget sätt:

| Scen | Rör musen | Håll in knappen |
|---|---|---|
| Flödesfält | Skapar en virvel som drar med sig partiklarna | Blåser bort partiklarna |
| Fågelflock | Flocken flyr som från en rovfågel | Flocken samlas runt pekaren |
| Attraktor | Vrider (vänster–höger) och lutar (upp–ned) formen | Slår partiklar ur banan, och de faller sedan tillbaka |
| Slemmögel | Lägger ut doft som agenterna följer, så att nätverket ritar efter pekaren | Suddar ut nätverket och håller agenterna borta |
| Klocka | Knuffar undan partiklarna, som sedan fjädrar tillbaka | Suger in partiklarna i en virvel |

Effekten släpper några sekunder efter att musen slutat röra sig, så att skärmsläckaren går tillbaka till sitt eget mönster. Ett snabbt klick eller tryck öppnar fortfarande panelen. Att dra eller hålla in räknas som interaktion. Med **Av** ignoreras musen helt.

Motorn följer pekaren och delar dess läge med scenen (`Pointer` i [`_lib/types.ts`](_lib/types.ts)). Varje scen bestämmer själv vad den gör med den.

## Scenbyte

- Med **Växla** (standard) byter skärmsläckaren till en slumpad annan scen med jämna mellanrum: var 2, 5 (standard), 10 eller 30 minut, eller aldrig. Bytet tonar ut och in.
- Väljer man en scen visas bara den scenen.
- Med färger på **Slumpa** får varje scen en ny palett. Väljer man en palett används den överallt.
- Ändras fönstrets storlek startas scenen om i den nya storleken.

Motorn som sköter loopen, scenbyten och storleksändringar finns i [`_lib/engine.ts`](_lib/engine.ts), och sidan med panelen i [`_components/screensaver.tsx`](_components/screensaver.tsx).

## Styrning

Panelen öppnas med **H** eller ett snabbt klick/tryck på skärmen. Där väljer man scen, färger, om musen ska påverka mönstret och hur ofta scenen byts, och där finns knappar för nästa scen, ny variant, paus och helskärm.

| Tangent | Gör |
|---|---|
| `H` eller `?` | Visa/dölj panelen |
| `F` eller dubbelklick | Helskärm |
| `→` / `N` och `←` | Nästa/föregående scen |
| `R` | Samma scen med nya parametrar (och ny palett om den slumpas) |
| Mellanslag | Paus |
| `Esc` | Stäng panelen |

Muspekaren och texten nere till vänster göms när musen har stått still i några sekunder. Sidan ber webbläsaren hålla skärmen vaken (Wake Lock) så länge fliken syns, där webbläsaren stöder det.

## Länka till en inställning

Inställningarna sparas i adressen, så man kan bokmärka en färdig uppsättning för en viss skärm:

| Parameter | Exempel | Betyder |
|---|---|---|
| `scene` | `?scene=physarum` | Visa bara den scenen (`flow`, `boids`, `attractor`, `physarum`, `clock`) |
| `palette` | `?palette=ember` | Fast palett (`aurora`, `ember`, `ocean`, `neon`, `moon`, `forest`, `sunset`) |
| `min` | `?min=10` | Minuter mellan scenbyten, `0` = byt aldrig |
| `mouse` | `?mouse=0` | Stäng av musinteraktionen (den är på som standard) |

Exempel: `stefaneklund.se/screensaver?scene=clock&palette=moon`.

## Statistik

Tre räknare syns på [adminsidan](../admin/README.md): **starter** (`ss`, varje gång sidan öppnas), **gick minst 10 min** (`ss_10m`) och **gick minst 1 timme** (`ss_1h`). De står i [`lib/apps.ts`](../../lib/apps.ts) och skickas via `/api/hit` utan någon information om användaren.

## Lägga till en scen

1. Skapa en fil i `_lib/scenes/` som exporterar ett `SceneDef` (id, namn och `create()` som returnerar ett objekt med `frame(dt, t)`). Läs `pointer` från `create()` om scenen ska reagera på musen.
2. Lägg till id:t i `SceneId` i `_lib/types.ts` och scenen i listan `SCENES` i `_lib/engine.ts`.
3. Lägg till en hjälptext för musen i `MOUSE_HELP` i `_components/screensaver.tsx`.
4. Uppdatera tabellerna ovan.
