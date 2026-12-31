// The catalog of games Patta knows, and how each one is scored.
// Rules vary from family to family, so every game exposes its main numbers as settings.

export type Quick = { label: string; value: number };

export type Kind =
  | 'points'     // everyone gets a number each round (Rummy, Satte pe Satta, Hearts, Custom)
  | 'pot'        // one winner each round collects the others' amounts (Teen Patti, Deals Rummy, Uno)
  | 'kachuful'   // bid then tricks; exact bid scores
  | 'targets'    // Do Teen Paanch: tricks minus your target
  | 'kaliteeri'  // bidder + secret partners
  | 'teampoints' // two teams enter points per hand (Seep, Literature)
  | 'hands'      // two teams, pick who won the hand and how (Mendikot, Court Piece)
  | 'twentynine' // 29: bidding team +1 / -1 game point
  | 'stones'     // 304: teams start with stones and lose them
  | 'pick';      // pick one player each round (winner or loser) — Bluff, Gadha, Gulam Chor

export type Settings = {
  low?: boolean;              // lowest total wins
  limit?: number;             // a score that ends things
  onLimit?: 'eliminate' | 'end';
  rounds?: number;            // stop after N rounds (0 = no limit)
  start?: number;             // starting balance / stones
  collectOnly?: boolean;      // pot: losers don't go negative (Uno)
  max?: number;               // kachuful: most cards in a round
  order?: 'down-up' | 'up-down' | 'down' | 'up';
  scoring?: 'x10-miss' | '10+bid' | 'bid*10' | '1+bid' | 'bid+tricks';
  hook?: boolean;             // kachuful: dealer can't make bids total = cards
  lead?: boolean;             // teampoints: target is a lead, not a total
  partnersLose?: boolean;     // kali teeri: partners also lose when the bid fails
  word?: string;              // pick: letters for each loss (GADHA)
  mode?: 'win' | 'lose';      // pick: are we picking the winner or the loser
  unit?: string;              // what the numbers are called
  decks?: number;             // mendikot: 1 or 2 decks
  timer?: number;             // kachuful: seconds each player has to bid (0 = off)
};

export type HandType = { k: string; label: string; pts: number };

export type GameDef = {
  id: string;
  name: string;
  aka?: string;
  emoji: string;
  kind: Kind;
  min: number;
  max: number;
  teams?: boolean;
  blurb: string;
  how: string;                // short scoring explanation shown in the app
  s: Settings;
  quick?: Quick[];
  types?: HandType[];
  tag?: string;
};

export const GAMES: GameDef[] = [
  {
    id: 'kachuful', name: 'Kachuful', aka: 'Judgement · Oh Hell', emoji: '♠️', kind: 'kachuful', min: 3, max: 8, tag: 'Popular',
    blurb: 'Call your tricks exactly. Kali, Chokat, Fuli, Laal trumps.',
    how: 'Each round: enter everyone\'s bid, then the tricks they made. Make your bid exactly for bid × 10 (a bid of 0 made = 10). Miss and you lose 10 for every trick you are off: bid 3, made 2 = −10; bid 4, made 1 = −30. Cards go down then back up, and trumps rotate ♠ ♦ ♣ ♥.',
    s: { max: 7, order: 'down-up', scoring: 'x10-miss', hook: true, unit: 'pts' },
  },
  {
    id: 'mendikot', name: 'Mendikot', aka: 'Dehla Pakad', emoji: '🔟', kind: 'hands', min: 4, max: 12, teams: true, tag: 'Teams',
    blurb: 'Two teams fight for the tens. Any even number of players, 1 or 2 decks.',
    how: 'Any even number of players in two teams, with 1 or 2 decks. After each hand, pick the team that won and how: the tens (most tens), Mendikot (all the tens) or whitewash (all tricks). Hands are counted per team.',
    s: { unit: 'hands', decks: 1 },
    types: [{ k: 'win', label: 'Won the tens', pts: 1 }, { k: 'mendi', label: 'Mendikot (all the tens)', pts: 2 }, { k: 'white', label: 'Whitewash (all tricks)', pts: 3 }],
  },
  {
    id: 'pool101', name: 'Pool Rummy 101', aka: 'Rummy', emoji: '🃏', kind: 'points', min: 2, max: 8, tag: 'Popular',
    blurb: 'Lowest score wins. Reach 101 and you are out.',
    how: 'Enter each player\'s points every deal (0 for the one who declares). Drop = 20, middle drop = 40, full count = 80. A player who reaches 101 is out; the last one left wins. You can let an out player rejoin.',
    s: { low: true, limit: 101, onLimit: 'eliminate', unit: 'pts' },
    quick: [{ label: 'Won', value: 0 }, { label: 'Drop', value: 20 }, { label: 'Mid drop', value: 40 }, { label: 'Full', value: 80 }],
  },
  {
    id: 'pool201', name: 'Pool Rummy 201', aka: 'Rummy', emoji: '🃏', kind: 'points', min: 2, max: 8,
    blurb: 'Lowest score wins. Reach 201 and you are out.',
    how: 'Like Pool 101 but to 201. Drop = 25, middle drop = 50, full count = 80.',
    s: { low: true, limit: 201, onLimit: 'eliminate', unit: 'pts' },
    quick: [{ label: 'Won', value: 0 }, { label: 'Drop', value: 25 }, { label: 'Mid drop', value: 50 }, { label: 'Full', value: 80 }],
  },
  {
    id: 'pointsrummy', name: 'Points Rummy', aka: 'Rummy', emoji: '🃏', kind: 'points', min: 2, max: 8,
    blurb: 'Play any number of deals. Lowest total wins.',
    how: 'Enter points each deal (0 for the winner). Set a number of deals, or end whenever you like. Lowest total wins.',
    s: { low: true, rounds: 0, unit: 'pts' },
    quick: [{ label: 'Won', value: 0 }, { label: 'Drop', value: 20 }, { label: 'Mid drop', value: 40 }, { label: 'Full', value: 80 }],
  },
  {
    id: 'dealsrummy', name: 'Deals Rummy', aka: 'Rummy', emoji: '🃏', kind: 'pot', min: 2, max: 6,
    blurb: 'Fixed number of deals. The winner of each deal takes everyone\'s points.',
    how: 'Each deal, pick the winner and enter the others\' points. The winner gains the total, the others lose theirs. After the last deal, highest chips win.',
    s: { start: 0, rounds: 3, unit: 'chips' },
    quick: [{ label: 'Drop', value: 20 }, { label: 'Mid drop', value: 40 }, { label: 'Full', value: 80 }],
  },
  {
    id: 'courtpiece', name: 'Court Piece', aka: 'Rang · Coat', emoji: '👑', kind: 'hands', min: 4, max: 4, teams: true,
    blurb: 'Win 7 tricks to win the hand. 7-0 is a Court.',
    how: 'After each hand, pick the winning team: a normal win, a Court (first 7 tricks in a row) or a Goon Court (all 13). Counted per team.',
    s: { unit: 'hands' },
    types: [{ k: 'win', label: 'Won the hand', pts: 1 }, { k: 'court', label: 'Court (7-0)', pts: 2 }, { k: 'goon', label: 'Goon Court (13-0)', pts: 4 }],
  },
  {
    id: 'twentynine', name: '29', aka: 'Twenty-nine', emoji: '2️⃣', kind: 'twentynine', min: 4, max: 4, teams: true,
    blurb: 'Bid 16 to 28. Make it for +1, fail for −1.',
    how: 'Each hand: pick the bidding team, the bid and whether they made it. Made = +1 game point, failed = −1. Double ×2, redouble ×4. First team to +6 wins (or −6 loses).',
    s: { limit: 6, unit: 'game pts' },
  },
  {
    id: 'seep', name: 'Seep', aka: 'Sweep · Sip', emoji: '🧹', kind: 'teampoints', min: 2, max: 4, teams: true,
    blurb: 'Capture cards for points. A 100-point lead wins the baazi.',
    how: 'Enter each team\'s points every hand. The game ends when a team leads by 100 (change it in settings).',
    s: { limit: 100, lead: true, unit: 'pts' },
  },
  {
    id: 'threeohfour', name: '304', aka: 'Three-Nought-Four', emoji: '💎', kind: 'stones', min: 4, max: 4, teams: true,
    blurb: 'Each team starts with stones. Lose them all and you lose.',
    how: 'After each hand, pick the team that loses stones and how many. A team that runs out of stones loses.',
    s: { start: 10, unit: 'stones' },
  },
  {
    id: 'literature', name: 'Literature', aka: 'Fish · Canadian Fish', emoji: '📚', kind: 'teampoints', min: 4, max: 8, teams: true,
    blurb: 'Collect half-suits as a team.',
    how: 'After each game enter how many sets each team declared (8 in a 48-card deck, 9 with jokers). Highest total wins.',
    s: { unit: 'sets' },
  },
  {
    id: 'kaliteeri', name: 'Kali Teeri', aka: 'Kaali ki Teeggi · 3 of Spades', emoji: '🖤', kind: 'kaliteeri', min: 4, max: 8,
    blurb: 'Bid for 250 points, call your secret partners.',
    how: 'Each hand: pick the bidder, the bid and the partners. If the bid is made, the bidder and partners each score the bid. If not, the bidder loses it (and partners too, if you turn that on).',
    s: { partnersLose: false, unit: 'pts' },
  },
  {
    id: 'dotinpaanch', name: 'Do Teen Paanch', aka: '2-3-5', emoji: '✋', kind: 'targets', min: 3, max: 3,
    blurb: 'Three players, targets of 2, 3 and 5 tricks.',
    how: 'Each hand, enter the tricks each player made. Your score changes by tricks − target. Targets rotate every hand.',
    s: { unit: 'tricks' },
  },
  {
    id: 'teenpatti', name: 'Teen Patti', aka: 'Flush · 3 cards', emoji: '🪙', kind: 'pot', min: 2, max: 8, tag: 'Chips',
    blurb: 'Track chips only. The winner takes the pot.',
    how: 'Each hand, pick the winner and enter what everyone else put in. The winner gets it all. Everyone starts with the same chips. For fun only.',
    s: { start: 1000, unit: 'chips' },
    quick: [{ label: '10', value: 10 }, { label: '20', value: 20 }, { label: '50', value: 50 }, { label: '100', value: 100 }],
  },
  {
    id: 'sattepesatta', name: 'Satte pe Satta', aka: 'Sevens · Badam Satti', emoji: '7️⃣', kind: 'points', min: 3, max: 8,
    blurb: 'Build from the sevens. Cards left in hand count against you.',
    how: 'After each hand, enter the points left in everyone\'s hand (0 for the one who finished). Lowest total wins.',
    s: { low: true, rounds: 0, unit: 'pts' },
    quick: [{ label: 'Finished', value: 0 }],
  },
  {
    id: 'gadha', name: 'Gadha Ladan', aka: 'Donkey · Gadha Chor', emoji: '🫏', kind: 'pick', min: 3, max: 10,
    blurb: 'Lose a hand, get a letter. Spell G-A-D-H-A and you are the gadha.',
    how: 'After each hand, tap the player who lost. They get the next letter of GADHA. Whoever spells it first is the gadha.',
    s: { mode: 'lose', word: 'GADHA' },
  },
  {
    id: 'gulamchor', name: 'Gulam Chor', aka: 'Old Maid · Chor', emoji: '🕵️', kind: 'pick', min: 3, max: 10,
    blurb: 'Whoever ends with the odd jack is the chor.',
    how: 'After each hand, tap the chor. Fewest wins.',
    s: { mode: 'lose' },
  },
  {
    id: 'bluff', name: 'Bluff', aka: 'Cheat · Jhooth', emoji: '🤥', kind: 'pick', min: 3, max: 10,
    blurb: 'First to get rid of all cards wins the hand.',
    how: 'After each hand, tap the winner. Most wins takes the night.',
    s: { mode: 'win' },
  },
  {
    id: 'uno', name: 'Uno', emoji: '🔴', kind: 'pot', min: 2, max: 10,
    blurb: 'The winner scores the cards left in everyone\'s hands. First to 500.',
    how: 'Pick the winner and enter the card points left with each other player. The winner adds them all. First to 500 wins.',
    s: { start: 0, collectOnly: true, limit: 500, unit: 'pts' },
    quick: [{ label: '+20', value: 20 }, { label: '+50', value: 50 }],
  },
  {
    id: 'hearts', name: 'Hearts', aka: 'Black Lady', emoji: '♥️', kind: 'points', min: 3, max: 6,
    blurb: 'Avoid hearts and the queen of spades. Lowest wins at 100.',
    how: 'Enter each player\'s points (1 per heart, 13 for Q♠). The game ends when someone reaches 100. Lowest total wins.',
    s: { low: true, limit: 100, onLimit: 'end', unit: 'pts' },
    quick: [{ label: '0', value: 0 }, { label: 'Q♠ 13', value: 13 }, { label: 'Moon 26', value: 26 }],
  },
  {
    id: 'custom', name: 'Any game', aka: 'Custom', emoji: '✨', kind: 'points', min: 1, max: 12,
    blurb: 'Your own rules: highest or lowest wins, with or without a target.',
    how: 'Enter points each round. Choose whether highest or lowest wins and an optional target score.',
    s: { low: false, rounds: 0, unit: 'pts' },
  },
];

export const gameById = (id: string) => GAMES.find(g => g.id === id) || GAMES[GAMES.length - 1];

export const SUITS = ['♠', '♦', '♣', '♥'];
export const SUIT_NAMES = ['Kali', 'Chokat', 'Fuli', 'Laal'];

// Kachuful: how many cards in round r (0-based)
export function kachufulPlan(max: number, order: Settings['order']): number[] {
  const down = Array.from({ length: max }, (_, i) => max - i);
  const up = Array.from({ length: max }, (_, i) => i + 1);
  if(order === 'down') return down;
  if(order === 'up') return up;
  if(order === 'up-down') return [...up, ...down.slice(1)];
  return [...down, ...up.slice(1)];
}
export function kachufulScore(bid: number, tricks: number, scoring: Settings['scoring']): number {
  if(scoring === 'x10-miss') return bid === tricks ? (bid === 0 ? 10 : bid * 10) : -10 * Math.abs(bid - tricks);
  if(scoring === 'bid+tricks') return bid === tricks ? 10 + bid : tricks;
  if(bid !== tricks) return 0;
  if(scoring === 'bid*10') return bid === 0 ? 10 : bid * 10;
  if(scoring === '1+bid') return 1 + bid;
  return 10 + bid;
}
