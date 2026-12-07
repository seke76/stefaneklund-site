import type { ClothesLevel, Era, GoalPreset, Goals, PlaceId } from './types'

/** Game constants. Prices are "nutid" kronor; 1994 multiplies them by ERA_PRICE['1994']. */
export const HOURS_PER_WEEK = 60
export const WEEK_START_HOUR = 8 // Monday 08:00
export const HOURS_PER_STEP = 0.25 // walking one place along the ring (15 min; the longest walk is 5 steps)
export const RENT_EVERY = 4 // weeks
export const ERA_PRICE: Record<Era, number> = { '1994': 0.6, nutid: 1 }

export type PlaceInfo = { id: PlaceId; name: string; short: string; tagline: string; opens?: number; closes?: number }

/** Ring order matters: walking time is the shortest way around this list. */
export const PLACES: PlaceInfo[] = [
  { id: 'lagenheten', name: 'Lägenheten', short: 'Hem', tagline: 'Sov, ät och vila.' },
  { id: 'jobbtorget', name: 'Jobbtorget', short: 'Jobb', tagline: 'Sök jobb. Kaffet är gratis, hoppet kostar extra.', closes: 17 },
  { id: 'hogskolan', name: 'Högskolan', short: 'Plugg', tagline: 'Kurser och examina. Pengarna kommer, skulden består.' },
  { id: 'banken', name: 'Banken', short: 'Bank', tagline: 'Ekollonbanken: spara, låna och fonder. Räntan är rörlig, mest uppåt.' },
  { id: 'bistro', name: 'Bistron', short: 'Mat', tagline: 'Bistro Ekollon: dagens lunch och en riktig middag.' },
  { id: 'kvickkop', name: 'Kvickköp', short: 'Mat', tagline: 'Mat för veckan. Gå inte hit hungrig.' },
  { id: 'mobel', name: 'Möbelmagasinet', short: 'Möbler', tagline: 'Platta paket. En insexnyckel blir alltid över.' },
  { id: 'pryl', name: 'Prylpalatset', short: 'Prylar', tagline: 'Elektronik och prylar. 0 kr idag, resten för alltid.' },
  { id: 'bostad', name: 'Bostadsbolaget', short: 'Bostad', tagline: 'Bostadskö och kontrakt.' },
  { id: 'puben', name: 'Puben', short: 'Pub', tagline: 'Gyllene Ekorren: afterwork, quiz och vänner. Öppnar 16.', opens: 16 },
  { id: 'gymmet', name: 'Gymmet', short: 'Gym', tagline: 'Gymmet Svettis: träna bort stressen.' },
]

/** The name players see; it matches the sign on the board. (`era` is kept for places that may differ later.) */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const placeName = (id: PlaceId, era?: Era) => PLACES.find((p) => p.id === id)!.name

export type Job = {
  id: string
  level: number // career ladder 1–9
  name: Record<Era, string>
  place: PlaceId
  wage: number // kr/h nutid
  degrees: string[]
  experience: number // weeks
  clothes: ClothesLevel
  dependability: number
  healthPerShift?: number // health change per 4 h shift
}

/** Hours of work in a week before it costs health at the weekend; over BURNOUT_HOURS two weeks running burns you out. */
export const OVERWORK_HOURS = 45
export const BURNOUT_HOURS = 50

export const JOBS: Job[] = [
  { id: 'disk', level: 1, name: { nutid: 'Hyllplockare', '1994': 'Hyllplockare' }, place: 'kvickkop', wage: 150, degrees: [], experience: 0, clothes: 0, dependability: 0 },
  { id: 'lager', level: 2, name: { nutid: 'Lagerarbetare', '1994': 'Lagerarbetare' }, place: 'pryl', wage: 156, degrees: [], experience: 0, clothes: 0, dependability: 0, healthPerShift: -3 },
  { id: 'lokalvard', level: 2, name: { nutid: 'Lokalvårdare', '1994': 'Städare' }, place: 'jobbtorget', wage: 152, degrees: [], experience: 0, clothes: 0, dependability: 0, healthPerShift: -2 },
  { id: 'kassa', level: 3, name: { nutid: 'Kassabiträde', '1994': 'Kassabiträde' }, place: 'kvickkop', wage: 175, degrees: [], experience: 1, clothes: 1, dependability: 10 },
  { id: 'mobelbarare', level: 3, name: { nutid: 'Möbelbärare', '1994': 'Möbelbärare' }, place: 'mobel', wage: 172, degrees: [], experience: 1, clothes: 0, dependability: 10, healthPerShift: -3 },
  { id: 'fastighetsskotare', level: 3, name: { nutid: 'Fastighetsskötare', '1994': 'Vaktmästare' }, place: 'bostad', wage: 178, degrees: [], experience: 1, clothes: 1, dependability: 10, healthPerShift: -2 },
  { id: 'kundtjanst', level: 4, name: { nutid: 'Kundtjänst', '1994': 'Telefonist' }, place: 'banken', wage: 182, degrees: ['gymnasie'], experience: 2, clothes: 1, dependability: 20 },
  { id: 'reception', level: 4, name: { nutid: 'Receptionist', '1994': 'Receptionist' }, place: 'jobbtorget', wage: 180, degrees: ['gymnasie'], experience: 2, clothes: 1, dependability: 20 },
  { id: 'saljare', level: 5, name: { nutid: 'Säljare', '1994': 'Videobutiksbiträde' }, place: 'pryl', wage: 200, degrees: ['gymnasie'], experience: 4, clothes: 2, dependability: 30 },
  { id: 'skiftledare', level: 5, name: { nutid: 'Skiftledare', '1994': 'Förste kassör' }, place: 'kvickkop', wage: 205, degrees: ['gymnasie'], experience: 5, clothes: 2, dependability: 30 },
  { id: 'mobelsaljare', level: 5, name: { nutid: 'Inredningssäljare', '1994': 'Möbelsäljare' }, place: 'mobel', wage: 200, degrees: ['gymnasie'], experience: 4, clothes: 2, dependability: 30 },
  { id: 'uthyrare', level: 5, name: { nutid: 'Uthyrare', '1994': 'Bostadsförmedlare' }, place: 'bostad', wage: 205, degrees: ['gymnasie'], experience: 4, clothes: 2, dependability: 30 },
  { id: 'handlaggare', level: 6, name: { nutid: 'Handläggare', '1994': 'Sekreterare' }, place: 'jobbtorget', wage: 230, degrees: ['ekonomi'], experience: 10, clothes: 2, dependability: 40 },
  { id: 'radgivare', level: 6, name: { nutid: 'Bankrådgivare', '1994': 'Banktjänsteman' }, place: 'banken', wage: 240, degrees: ['ekonomi'], experience: 10, clothes: 2, dependability: 40 },
  { id: 'tekniker', level: 6, name: { nutid: 'Mobilreparatör', '1994': 'Tv-reparatör' }, place: 'pryl', wage: 235, degrees: ['teknik'], experience: 8, clothes: 1, dependability: 40 },
  { id: 'fastighetstekniker', level: 6, name: { nutid: 'Fastighetstekniker', '1994': 'Fastighetstekniker' }, place: 'bostad', wage: 238, degrees: ['teknik'], experience: 8, clothes: 1, dependability: 40 },
  { id: 'projektledare', level: 7, name: { nutid: 'Projektledare', '1994': 'Inköpare' }, place: 'mobel', wage: 310, degrees: ['ekonomi', 'ledarskap'], experience: 20, clothes: 3, dependability: 50 },
  { id: 'butikschef', level: 7, name: { nutid: 'Butikschef', '1994': 'Föreståndare' }, place: 'kvickkop', wage: 295, degrees: ['ekonomi', 'ledarskap'], experience: 20, clothes: 2, dependability: 50 },
  { id: 'itansvarig', level: 7, name: { nutid: 'IT-ansvarig', '1994': 'Dataansvarig' }, place: 'banken', wage: 305, degrees: ['teknik', 'ledarskap'], experience: 20, clothes: 2, dependability: 50 },
  { id: 'mellanchef', level: 8, name: { nutid: 'Mellanchef', '1994': 'Förvaltare' }, place: 'bostad', wage: 365, degrees: ['ledarskap', 'master'], experience: 30, clothes: 3, dependability: 60 },
  { id: 'inkopschef', level: 8, name: { nutid: 'Inköpschef', '1994': 'Inköpschef' }, place: 'pryl', wage: 355, degrees: ['ledarskap', 'master'], experience: 30, clothes: 3, dependability: 60 },
  { id: 'kontorschef', level: 8, name: { nutid: 'Kontorschef', '1994': 'Kontorschef' }, place: 'jobbtorget', wage: 350, degrees: ['ledarskap', 'master'], experience: 30, clothes: 3, dependability: 60 },
  { id: 'varuhuschef', level: 8, name: { nutid: 'Varuhuschef', '1994': 'Varuhuschef' }, place: 'mobel', wage: 360, degrees: ['ledarskap', 'master'], experience: 30, clothes: 3, dependability: 60 },
  { id: 'direktor', level: 9, name: { nutid: 'Bankdirektör', '1994': 'Bankdirektör' }, place: 'banken', wage: 520, degrees: ['ledarskap', 'master'], experience: 40, clothes: 3, dependability: 80 },
]

export type Course = { id: string; name: string; hours: number; fee: number; requires: string[] }

export const COURSES: Course[] = [
  { id: 'gymnasie', name: 'Gymnasiekomplettering', hours: 40, fee: 2000, requires: [] },
  { id: 'ekonomi', name: 'Ekonomiprogrammet', hours: 80, fee: 5000, requires: ['gymnasie'] },
  { id: 'teknik', name: 'Teknikprogrammet', hours: 80, fee: 5000, requires: ['gymnasie'] },
  { id: 'ledarskap', name: 'Ledarskap', hours: 60, fee: 6000, requires: ['gymnasie'] },
  { id: 'master', name: 'Masterexamen', hours: 120, fee: 8000, requires: ['ekonomi', 'ledarskap'] },
]

export type Item = {
  id: string
  name: string
  price: number
  place: PlaceId
  status: number // adds to Status
  happy?: number // adds directly to Lycka (comfort)
  rest?: number // extra health per rest hour at home
  fridge?: boolean // lets you keep groceries at home
  travel?: number // fraction of walking time saved
}

export const ITEMS: Record<Era, Item[]> = {
  nutid: [
    { id: 'kylskap', name: 'Kylskåp', price: 4000, place: 'pryl', status: 1, fridge: true },
    { id: 'smartphone', name: 'Smartphone', price: 12000, place: 'pryl', status: 10 },
    { id: 'tv', name: 'Stor tv med streaming', price: 8000, place: 'pryl', status: 6, happy: 4 },
    { id: 'konsol', name: 'Spelkonsol', price: 6000, place: 'pryl', status: 4, happy: 5 },
    { id: 'cykel', name: 'Elcykel', price: 9000, place: 'pryl', status: 4, travel: 0.25 },
    { id: 'soffa', name: 'Soffa Fluffig', price: 7000, place: 'mobel', status: 4, rest: 1 },
    { id: 'sang', name: 'Säng Drömmo', price: 5000, place: 'mobel', status: 2, rest: 1 },
    { id: 'lampa', name: 'Lampa Ljusglad', price: 400, place: 'mobel', status: 1, happy: 1 },
    { id: 'tavla', name: 'Tavla med älg', price: 900, place: 'mobel', status: 2, happy: 1 },
  ],
  '1994': [
    { id: 'kylskap', name: 'Kylskåp', price: 4000, place: 'pryl', status: 1, fridge: true },
    { id: 'mobil', name: 'Mobiltelefon (stor)', price: 15000, place: 'pryl', status: 12 },
    { id: 'tv', name: 'Färg-tv med text-tv', price: 8000, place: 'pryl', status: 5, happy: 4 },
    { id: 'video', name: 'Videobandspelare', price: 6000, place: 'pryl', status: 4, happy: 5 },
    { id: 'cykel', name: 'Tioväxlad cykel', price: 5000, place: 'pryl', status: 3, travel: 0.25 },
    { id: 'soffa', name: 'Soffa i manchester', price: 7000, place: 'mobel', status: 4, rest: 1 },
    { id: 'sang', name: 'Vattensäng', price: 6000, place: 'mobel', status: 3, rest: 1 },
    { id: 'lampa', name: 'Lavalampa', price: 400, place: 'mobel', status: 1, happy: 1 },
    { id: 'tavla', name: 'Affisch med delfiner', price: 300, place: 'mobel', status: 1, happy: 1 },
  ],
}

export const CLOTHES: { level: ClothesLevel; name: string; price: number; weeks: number }[] = [
  { level: 1, name: 'Vardagskläder', price: 1500, weeks: 12 },
  { level: 2, name: 'Snygga kläder', price: 4000, weeks: 10 },
  { level: 3, name: 'Kostym', price: 9000, weeks: 8 },
]
export const CLOTHES_NAME = ['Trasiga kläder', 'Vardagskläder', 'Snygga kläder', 'Kostym'] as const

export const HOUSING = {
  andrahand: { name: 'Andrahandsetta', rent: 9500 },
  hyresratt: { name: 'Hyresrätt', rent: 7400 },
  bostadsratt: { name: 'Bostadsrätt', rent: 4000 }, // monthly fee; mortgage interest on top
  soffa: { name: 'Kompisens soffa', rent: 0 },
} as const
export const QUEUE_POINTS_NEEDED = 30
export const BRF_PRICE = 2_000_000
export const BRF_DOWN = 0.15

// A week of food, nutid kr. Cooking at home is the cheapest way to eat, but needs a fridge.
export const FOOD_PRICE = 700 // a bag of groceries: food for one week at home
export const LUNCH_CARD_PRICE = 1400 // lunch at Bistron every day for a week
export const BAR_FOOD_PRICE = 1100 // bar food at Puben for a week
export const DINNER_PRICE = 900 // a dinner out: a treat, not the week's food
export const FRIDGE_WEEKS = 4 // how many weeks of food the fridge holds
export const GYM_CARD = 1500 // a 15-week card
export const GYM_CARD_WEEKS = 15
export const GYM_DAYPASS = 120
export const INSURANCE_WEEKLY = 149
export const INTEREST = {
  nutid: { save: 0.01, loan: 0.09, mortgage: 0.04 },
  '1994': { save: 0.06, loan: 0.11, mortgage: 0.1 },
} as const

export const GOAL_PRESETS: Record<GoalPreset, Goals> = {
  kort: { money: 30_000, education: 1, career: 4, relations: 50, happiness: 50 },
  mellan: { money: 200_000, education: 2, career: 6, relations: 65, happiness: 65 },
  lang: { money: 500_000, education: 4, career: 8, relations: 80, happiness: 80 },
}

export const PLAYER_COLORS = ['#E07A35', '#2B5C8A', '#9C4FD6', '#2F8F5B']

/** Weekend activities: what cash in the pocket turns into. {x} = amount. */
export const WEEKENDS: Record<Era, string[]> = {
  nutid: [
    'Du gick på loppis och kom hem med en hängmatta du inte får plats med.',
    'Spontan tågresa till Göteborg. Tåget stod still i Hallsberg i tre timmar.',
    'Du beställde hämtmat tre kvällar i rad. Budet hälsade på dig med namn.',
    'Brunch med vänner. Avokadon kostade mer än din frukost hela veckan.',
    'Du köpte en surdegsgrund och glömde den i kylen.',
    'Konsert i parken. Biljetten var gratis, ölen var det inte.',
  ],
  '1994': [
    'Du hyrde fem filmer på videobutiken och glömde lämna tillbaka dem. Förseningsavgift.',
    'Disco på Hasses Hak. Du dansade till Dr. Alban hela natten.',
    'Du köpte en Walkman-kassett med Ace of Base. Och en till, för säkerhets skull.',
    'Pizza och läsk med kompisarna. Någon spillde Jolt Cola på mattan.',
    'Du åkte färja till Åland för att handla taxfree.',
    'Du ringde 071-nummer. Vi pratar inte om det.',
  ],
}

/** Egon's comments in his weekly summary. */
export const EGON_QUIPS = [
  'Fjortonde lampan. Den här är annorlunda.',
  'Jag jobbade, åt och köpte en tavla. Livet är enkelt.',
  'Ekollon är en valuta. Banken håller inte med.',
  'Jag har en plan. Den innehåller möbler.',
  'Vem behöver ett skrivbord? Jag. Jag behöver tre.',
  'Ni ser trötta ut. Har ni provat att samla på saker?',
]

/*
 * Small pleasures at home. Four of these come up each week (a different mix every week, see
 * homeActivitiesToday in engine.ts), and each can be done once per week. Effects are on Hälsa and Relationer.
 */
export type HomeActivity = {
  id: string
  label: Record<Era, string>
  hours: number
  cost: number // nutid kr, scaled by era
  health: number
  relations: number
  says: Record<Era, string>
}

export const HOME_ACTIVITIES: HomeActivity[] = [
  { id: 'cook', label: { '1994': 'Laga pannkakor från grunden', nutid: 'Laga en riktig middag' }, hours: 1.5, cost: 120, health: 5, relations: 0, says: { '1994': 'Pannkakorna blev perfekta. Den första hamnade i taket, men ändå.', nutid: 'Du lagade mat från grunden. Köket ser ut som ett slagfält, men det var värt det.' } },
  { id: 'fika', label: { '1994': 'Bjud grannarna på fika', nutid: 'Bjud hem vänner på fika' }, hours: 2, cost: 150, health: 0, relations: 8, says: { '1994': 'Grannarna kom på fika och stannade i tre timmar. Mysigt!', nutid: 'Vännerna kom på fika. Någon tog med en surdegsbulle och pratade om den länge.' } },
  { id: 'games', label: { '1994': 'Spela Super Nintendo', nutid: 'Spela tv-spel' }, hours: 2, cost: 0, health: 3, relations: 0, says: { '1994': 'Du klarade nästan sista banan. Nästan.', nutid: 'Du spelade "bara en runda till" i två timmar.' } },
  { id: 'book', label: { '1994': 'Läs en deckare från biblioteket', nutid: 'Läs en bok i soffan' }, hours: 2, cost: 0, health: 4, relations: 0, says: { '1994': 'Mördaren var butlern. Igen.', nutid: 'Du läste en hel bok utan att titta på mobilen. Nästan.' } },
  { id: 'movie', label: { '1994': 'Hyr en VHS-film', nutid: 'Filmkväll med streaming' }, hours: 2, cost: 50, health: 2, relations: 3, says: { '1994': 'Filmen var bra. Glöm inte att spola tillbaka bandet!', nutid: 'Det tog 40 minuter att välja film. Den var helt okej.' } },
  { id: 'clean', label: { '1994': 'Storstäda med Kent på kassett', nutid: 'Storstäda med musik på' }, hours: 2, cost: 0, health: 3, relations: 0, says: { '1994': 'Lägenheten skiner. Du hittade en femkrona under soffan.', nutid: 'Lägenheten skiner. Du hittade tre laddsladdar som inte passar något.' } },
  { id: 'yoga', label: { '1994': 'Aerobics till tv:n', nutid: 'Yoga på vardagsrumsgolvet' }, hours: 1, cost: 0, health: 4, relations: 0, says: { '1994': 'Du hoppade aerobics till morgon-tv. Grannen under knackade i taket.', nutid: 'Du gjorde yoga. Katten på youtube gjorde det bättre.' } },
  { id: 'letter', label: { '1994': 'Skriv brev till en gammal vän', nutid: 'Videosamtal med en gammal vän' }, hours: 1, cost: 0, health: 0, relations: 5, says: { '1994': 'Du skrev fyra sidor och ritade en ekorre i marginalen.', nutid: 'Ni pratade i en timme. Halva tiden frös bilden.' } },
  { id: 'bake', label: { '1994': 'Baka kanelbullar', nutid: 'Baka kanelbullar' }, hours: 2, cost: 60, health: 1, relations: 4, says: { '1994': 'Hela trappuppgången luktar kanel. Grannarna fick smaka.', nutid: 'Bullarna blev så fina att du lade upp en bild. Tre likes.' } },
  { id: 'boardgame', label: { '1994': 'Spela Monopol med grannarna', nutid: 'Spelkväll med grannarna' }, hours: 2, cost: 0, health: 0, relations: 6, says: { '1994': 'Monopol tog fyra timmar och en vänskap knakade lite. Ni skrattade ändå.', nutid: 'Spelkvällen blev lång. Ingen läste reglerna, alla hittade på egna.' } },
]
export const HOME_PER_WEEK = 4

/*
 * What it's worth to work somewhere, besides the wage: staff discounts in the shops, a cheaper loan at the bank,
 * free training through the job centre's wellness benefit, and housing-queue priority at Bostadsbolaget.
 * `short` is shown on the job cards at Jobbtorget and in the sidebar.
 */
export type Perk = { short: string; discount?: number }
export const EMPLOYER_PERKS: Partial<Record<PlaceId, Perk>> = {
  kvickkop: { short: 'Personalrabatt 30 % på Kvickköp', discount: 0.3 },
  pryl: { short: 'Personalrabatt 25 % på Prylpalatset', discount: 0.25 },
  mobel: { short: 'Personalrabatt 25 % på möbler', discount: 0.25 },
  banken: { short: 'Halva räntan på banklån' },
  jobbtorget: { short: 'Gratis träning på Gymmet' },
  bostad: { short: 'Dubbla köpoäng i bostadskön' },
}
