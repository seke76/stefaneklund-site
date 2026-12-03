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

## Scenbyte

- Med **Växla** (standard) byter skärmsläckaren till en slumpad annan scen med jämna mellanrum: var 2, 5 (standard), 10 eller 30 minut, eller aldrig. Bytet tonar ut och in.
- Väljer man en scen visas bara den scenen.
- Med färger på **Slumpa** får varje scen en ny palett. Väljer man en palett används den överallt.
- Ändras fönstrets storlek startas scenen om i den nya storleken.

Motorn som sköter loopen, scenbyten och storleksändringar finns i [`_lib/engine.ts`](_lib/engine.ts), och sidan med panelen i [`_components/screensaver.tsx`](_components/screensaver.tsx).

## Styrning

Panelen öppnas med **H** eller ett klick/tryck på skärmen. Där väljer man scen, färger och hur ofta scenen byts, och där finns knappar för nästa scen, ny variant, paus och helskärm.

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

Exempel: `stefaneklund.se/screensaver?scene=clock&palette=moon`.

## Lägga till en scen

1. Skapa en fil i `_lib/scenes/` som exporterar ett `SceneDef` (id, namn och `create()` som returnerar ett objekt med `frame(dt, t)`).
2. Lägg till id:t i `SceneId` i `_lib/types.ts` och scenen i listan `SCENES` i `_lib/engine.ts`.
3. Uppdatera tabellerna ovan.
