# Alchemy – The Last Transmutation

Ett pusselspel med 2048-känsla på [stefaneklund.se/alchemy](https://stefaneklund.se/alchemy). Du sveper material över ett bräde med 5×5 rutor. Lika material smälter samman, olika kan förvandlas till något nytt om det finns ett recept, och målet är att skapa **De vises sten**. Spelet körs helt i webbläsaren, är gjort för mobilen och fungerar också med tangentbord.

Konceptet kommer från en designdiskussion med ChatGPT (Game Design v1.1, mekanik A, där alla material kan smälta samman med sig själva). Balansen bygger på simuleringar, se nedan.

## Regler

- **Svep** åt något av fyra håll. Allt material glider så långt det kan.
- När en bricka **krockar** med brickan framför sig kan de reagera. Brickor som bara ligger bredvid varandra reagerar aldrig.
  - **Fusion:** två lika material blir ett material en nivå upp (Vatten + Vatten → Hav). Alla material har en fusion.
  - **Transmutation:** två olika material blir något nytt om det finns ett recept (Vatten + Jord → Lera). Recepten gäller åt båda hållen.
  - **Annars händer inget:** brickorna blockerar varandra, som när 2 möter 4 i 2048.
- **Bara samma nivå reagerar.** Varje material har en nivå från 1 till 7, och nivån syns som brickans ramfärg. Produkten hamnar alltid en nivå upp.
- **Motsatser** reagerar inte på nivå 1: eld–vatten och jord–luft. På nivå 2 förenas de starka formerna (Hav + Inferno → Ånga, Berg + Storm → Kristall).
- **Kedjereaktioner:** produkten ligger kvar där den främre brickan var och kan reagera igen med nästa bricka som kommer i samma svep, i upp till tre steg. Varje bricka reagerar bara en gång.
- Efter varje svep som ändrar något dyker **ett** nytt grundelement upp på en slumpad tom ruta: vatten, eld, jord eller luft, med samma chans för alla. Ett svep där inget rör sig räknas inte.
- Spelet startar med två grundelement. Det är slut när inget svep ändrar brädet.
- **Ångra** tar tillbaka det senaste draget, även när spelet är slut. Slumpen spolas också tillbaka, så samma drag ger samma nya bricka.
- **De vises sten** (nivå 7) är målet. När den skapas visas en vinstskärm och du kan spela vidare. Två stenar löses upp och ger 5 000 poäng.

## Poäng

En reaktion ger 5 × 2^nivå poäng för produkten: 20 för nivå 2, 40 för nivå 3 och så vidare upp till 640 för stenen. Andra steget i en kedja ger 50 % extra och tredje steget 100 % extra. Upptäckter ger inga poäng, så att rekorden går att jämföra mellan spelare.

## Materialträdet

28 material på 7 nivåer, som smalnar av mot stenen: 4 → 8 → 6 → 4 → 3 → 2 → 1. Nivå 5 är alkemins tria prima (salt, svavel, kvicksilver) och nivå 6 är de två sista stegen i det stora verket (vit och röd tinktur). Alla namn, ikoner, färger, fusioner och recept finns i [`_lib/materials.ts`](_lib/materials.ts).

Testerna kontrollerar att trädet håller ihop: varje reaktion går exakt en nivå upp, alla material har en fusion och kan skapas, och varje material leder till slut till stenen. **Inget material får läggas till utan en fusion.**

## Balans och simulering

`npm run sim:alchemy` låter tre botar spela hundratals omgångar med det nuvarande trädet:

| Bot | Typisk omgång | Skapar stenen |
|---|---|---|
| Slumpmässig | 74 drag | 0 % |
| Enkel (bästa draget just nu) | 112 drag | 12 % |
| Tänker två drag framåt | 180 drag | 80 % |

Det viktigaste reglaget är **hur många par av olika material som har ett recept**. Med fler recept (det första förslaget hade 11 av 28 möjliga par på nivå 2) nådde till och med slumpboten nivå 6, och spelet blev för lätt. Utan några recept över nivå 1 tog det stopp efter ungefär 60 drag för alla botar. Nu har nivå 2 bara 6 recept av 28 möjliga par, och nivå 3–5 har 2–4 var. Kedjelängden påverkar nästan inte alls. Ändra recepten i `materials.ts` och kör simuleringen igen innan du publicerar.

## Utseende

Mörkt alkemiskt laboratorium med guldtext (Cinzel), brödtext i EB Garamond, glödande brickor i mörka ramar och ljus från ljus och kolvar i kanterna. Referensbilden [`_design/referens-spelmekanik.jpg`](_design/referens-spelmekanik.jpg) är designguiden. Ramfärgen visar nivån: brons, silver, guld, smaragd, violett, karmin och strålande vit för stenen. Ikonerna är emoji tills vidare. Målade ikoner i referensbildens stil kan ersätta fältet `icon` i `materials.ts`.

## Sparat i webbläsaren

Allt sparas i `localStorage` och skickas ingenstans:

- **Pågående spel** med föregående drag (för ångra), så att spelet fortsätter efter en omladdning.
- **Rekord**: högsta poäng.
- **Grimoire**: hur många gånger varje material har skapats och vilka recept spelaren har hittat. Okända material visas som siluetter. Ett recept visas först när spelaren själv har gjort just den reaktionen.

## Inte byggt än

Dagligt experiment (samma start för alla), uppdragsläget The Great Work, katalysatorer, korruption, ljud och målade ikoner.

## Statistik

Fyra räknare syns på [adminsidan](../admin/README.md): **besök** (`view`), **nya experiment** (`game_new`, när ett spel startas), **avslutade experiment** (`game_over`, när inget drag längre går) och **skapade De vises sten** (`stone`, första stenen i varje spel). De står i [`lib/apps.ts`](../../lib/apps.ts) och skickas via `/api/hit`, utan någon information om spelaren.

## Kodens delar

| Fil | Ansvar |
|---|---|
| `page.tsx`, `layout.tsx`, `alchemy.css` | Sidan, egen root-layout med typsnitt och hela utseendet |
| `_components/game.tsx` | Brädet, svep och tangenter, animationer, Grimoire, regler, vinst- och slutskärm |
| `_lib/engine.ts` | Spelmotorn: förflyttning, reaktioner, kedjor, slump, poäng, game over. Ingen React |
| `_lib/materials.ts` | Materialträdet: material, fusioner, recept och vad som dyker upp |
| `_lib/types.ts` | Typer med kommentarer |
| `_lib/save.ts` | Sparande i `localStorage` |
| `_lib/engine.test.ts` | Tester för motorn och trädet: `npm run test:alchemy` |
| `../../scripts/alchemy-sim.ts` | Balanssimuleringen: `npm run sim:alchemy` |
