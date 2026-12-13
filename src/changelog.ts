// "What's new" in Settings. Add the newest release at the top, and bump the version in package.json to match.
export interface Release {
  version: string;
  date: string;
  notes: string[];
}

export const CHANGELOG: Release[] = [
  {
    version: '0.20.0',
    date: 'December 2026',
    notes: [
      'A little parade when you open the app: paw prints trot across, your own cats walk in, and the paw badge bounces down over them. Tap to skip it. It plays once each time you open the app, and with less motion on it\u2019s just a quick hello.',
    ],
  },
  {
    version: '0.19.0',
    date: 'December 2026',
    notes: [
      'Every pop-up works the same way: it slides up with a little bar on top, and you can swipe it down to close it. Close is always in the top right.',
      'On a recipe page, Add a recipe, Plan the week and Shop mode, swipe in from the left edge of the screen to go back.',
      'Coming back to a tab puts you where you left it, and a recipe you had open is still open.',
      'Buttons come in four kinds now, each big enough for a thumb.',
      'Photos show a soft placeholder while they load, so nothing jumps when they arrive.',
      'Pop-ups move up out of the way of the keyboard.',
    ],
  },
  {
    version: '0.18.0',
    date: 'December 2026',
    notes: [
      'Five tabs: Home, Recipes, Groceries, Dinners and the Cattery. Groceries is one tap from anywhere, with a count of what’s left to buy.',
      'Dinners holds the passport and the calendar, with a switch at the top, and comes back to whichever you used last.',
      'The recipe book starts with your shelves: one search row, + to add a recipe, and What can we make? and Menus in the row of chips.',
      'Recipe pages are calmer: ingredients, steps and notes are always open, the time and servings sit under the title, and one Edit button changes all of it, the course and cover picture too. Grams or cups moved under Change, next to how many it makes.',
      'Kitchen and Settings are one page behind the gear on Home.',
      'Tap the tab you’re on to jump back to the top.',
    ],
  },
  {
    version: '0.17.0',
    date: 'December 2026',
    notes: [
      'Grams or cups: under "Cooking for" on any recipe, pick As written, Cups and °F, or Grams and °C. Flour, sugar and butter are weighed properly, and oven temperatures in the steps change too. This phone remembers the choice.',
      'Change picture: under More on a recipe page, pick the drawing on its cover when the name guessed wrong. Both phones see it. Your partner’s phone needs this update too, or it won’t keep the choice.',
      'Covers of dinners you’ve cooked carry a "Made ×3" stamp.',
      'Group shelves (under Filters in the book): a labelled shelf for each cuisine or each course.',
    ],
  },
  {
    version: '0.16.0',
    date: 'December 2026',
    notes: [
      'The recipe book is a bookshelf now: every recipe is a little cover, three to a shelf. Each cover has a drawing of the dish made from its name (noodles, tacos, pie, about 25 kinds), and the cats aren’t the only ones with faces any more. A dinner you took a photo of shows the photo.',
      'A recipe’s page has the same cover at the top.',
      'A new theme, Evenings: light by day, then dark from about sunset to sunrise on its own. Pick it in Settings.',
      'Out of something? Tap "Swap?" beside buttermilk, eggs, heavy cream, wine, fish sauce and other common ingredients for what to use instead. It’s on recipe pages, the ingredient checklists and the grocery list.',
      'Send this recipe: under More on a recipe page, send the ingredients, steps and notes to a message or Notes.',
      'Saving a recipe that’s already in the book (the same link or name) says so, with a button to open the one you have.',
      'Filling the envelope with a recipe that’s in the book offers your book’s copy, which may have your fixes.',
      'A caption shared with its link no longer puts the link in the recipe’s name.',
      'Fixed: halving a recipe put "1 eggs" on the grocery list. Now it says "1 egg".',
    ],
  },
  {
    version: '0.15.0',
    date: 'December 2026',
    notes: [
      'One box for bringing a recipe in, in the book and in the envelope: paste a recipe page link, an Instagram or TikTok link, or a caption, and tap Read it.',
      'When a caption has no clear Ingredients and Method headings, Check it over opens by itself so you can give the guess a look.',
      'Tap a line while checking or editing a recipe and "To steps" or "To ingredients" moves it to the other list in one tap.',
      'A recipe from a caption keeps the caption, so Bring it in again works straight away, with no trip to the post.',
      'Sort imported recipes again (under Filters in the book) re-sorts them all in one go, with a list of what changed and Undo. Untick any you fixed by hand.',
      'Recipes from many food blogs keep their ingredient groups, like "For the glaze:".',
      'Ingredient group names show as small headings: no checkbox, and they stay off the grocery list.',
    ],
  },
  {
    version: '0.14.2',
    date: 'December 2026',
    notes: [
      'Bring it in again: under More on a recipe page, read an Instagram, TikTok or recipe-site link again with the newer sorting. Your notes stay, and Undo puts it back.',
      'Pasting a caption says how many tips went into the notes.',
      'A method written as one paragraph splits at "30 mins." too.',
      'Filling the envelope: Check it over shows an imported recipe line by line, to fix anything sorted wrong before sealing.',
      'A stray instruction inside a caption’s ingredient list no longer drags the rest of the list into the steps.',
      'Fixed: "Review it" on Home now scrolls straight to the dinner in the passport.',
      'Recipes from sites that split their steps into parts keep the part names, like "Sauce: whisk...".',
      'Bigger buttons for the week planner on Home, the Cattery choices and "Change" beside the servings.',
    ],
  },
  {
    version: '0.14.1',
    date: 'December 2026',
    notes: [
      'Instagram and TikTok captions sort much better: headings with emoji or extra words, lists on one line, and steps with no "Method" heading.',
      'Fixed: amounts like "1.5 cups" and "2-3 cloves" lost their first number.',
      'Ingredient groups like "Sauce ingredients" become "For the sauce:", and 1️⃣ 2️⃣ 3️⃣ count as step numbers.',
      'Tips from a caption go into the recipe’s Notes. Sign-offs, credits and hashtags are left out.',
      'A method written as one paragraph, in a caption or on a recipe site, is split into steps.',
    ],
  },
  {
    version: '0.14.0',
    date: 'December 2026',
    notes: [
      'Add a recipe: one button to find a recipe, paste a link, or type it in.',
      'Find one: search once, then look on recipe sites and video apps with one tap. It also shows matches already in your book.',
      'Cooking for: change the servings on any recipe. The ingredients and step by step follow.',
      'Step by step: tap "Not right?" to fix a step’s ingredients. Both phones remember.',
      'Recipe pages are four small sections: Ingredients, Steps, Time and Notes. Each has its own pencil.',
      'Edit one line at a time, or paste a whole list. Tidy up sends a cat to bat away ads, hashtags and filler.',
      'Type it in is three short pages, and keeps what you typed until you save.',
      'Your cats walk the step by step bar, nap during timers, and lean over the search box as you type.',
      'Recipe pages keep one main button. The rest are under More.',
    ],
  },
  {
    version: '0.13.0',
    date: 'December 2026',
    notes: [
      'Fixed: "Watch the video" and step by step got stuck inside the recipe card. They fill the screen now, with a Close or Exit button that stays put.',
      'Step by step shows the ingredients each step uses, with amounts. Tap to tick them off.',
      'An Ingredients button in step by step opens the whole list without losing your place. This step’s ingredients are highlighted.',
      'Step by step also has the video one tap away and a peek at the next step. Finishing starts you at step 1 next time.',
      'Recipes open on their own page, with a Back button at the top and "Cook step by step" at the bottom.',
    ],
  },
  {
    version: '0.12.0',
    date: 'December 2026',
    notes: [
      'Four tabs instead of five. The Kitchen and settings now sit behind the gear on Home.',
      'Home shows one thing at a time: a fresh review, tonight’s dinner, a dinner from this day in another year, or the dice. Everything else for the week sits in one line of chips underneath.',
      '"Since you last looked": Home tells you what your partner added, planned or stamped while you were away.',
      'Plan the week: one sweep through the weeknights coming up, with ideas from the book, then the groceries those dinners and this week’s menus need. Start it from Home or the calendar.',
      'The cats are livelier. They blink, twitch their ears, breathe and swish their tails, each on their own rhythm. In the Cattery, tapping a cat makes it hop, wiggle, stretch, spin or send hearts.',
      'The Cattery follows the clock: a warm glow in the evening, and at night the room goes dark and everyone falls asleep. Tap one to wake them.',
      'The Cattery is shared now, so you both see the same room. Your partner’s phone needs this update too, or it won’t keep the room.',
      'Celebrations: the stamp lands with a thunk, paw prints burst when the last thing goes in the basket, and a cat pops up when a timer rings.',
      'Grocery ticks work without signal. They’re kept on your phone and sent when you’re back online.',
      'A calmer recipe book: search and Filters on top, "Save a recipe" and "What can we make?" side by side, and one row of chips. "What can we make?" now remembers what’s in the fridge.',
      'Swipe left and right to turn between the recipe book, the calendar, groceries and menus, and pages slide as you move between them. Calm motion in Settings turns the movement off.',
    ],
  },
  {
    version: '0.11.0',
    date: 'December 2026',
    notes: [
      'Hats for the cats: a beret, a big bow, a flower crown, a beanie, a party hat, a crown, a sun hat and a witch hat. The head chef still wears the chef hat at work.',
      'Collar charms: a name tag, bell, bow, heart, flower, pearls or a bandana, and four new collar colours.',
      'The cats in the Cattery have proper bodies now: coat markings, a curled tail and paws with toe beans. Whoever is on the cushion curls up asleep.',
      'More for the Cattery: a cardboard box, a cat bed, a wall shelf and a floor lamp to unlock. Pick the floor, the rug and cushion colours, and the view out the window. You can choose where each cat sits, too.',
      'Fixed: a collar colour you picked was hidden under the fall scarf. The scarf now takes the collar’s colour, and the cat editor shows cats without seasonal outfits.',
    ],
  },
  {
    version: '0.10.0',
    date: 'December 2026',
    notes: [
      'The Cattery: a new tab where your cats hang out in their own room. Tap a cat to say hi. Toys and furniture unlock as you cook (a cat tower, a window seat, a fishbowl, all the way up to a cat castle), and you pick the wallpaper.',
      'Menus for dinner parties and date nights: pick an appetizer, entrée, side, dessert and drink from the book, then "Shop for it" puts the lot on the grocery list, scaled to how many are coming.',
      'Shop mode: the grocery list full screen at the store, with big tick boxes. Ticked things drop to the bottom, the screen stays on, and you can put the aisles in your store’s order.',
      '"What can we make?" in the recipe book: type what’s in the fridge and it finds dishes that use it up, with what else you’d need.',
      'Cook night scales the recipe: set how many you’re cooking for and the amounts change, step by step included.',
      'Save straight from Instagram or TikTok with an iPhone Shortcut in the share sheet. Settings shows how to set it up.',
      'Passport stickers to earn, and the head chef cat reacts when your dinner gets a review.',
      'The cats dress for the season: a scarf in the fall and a Santa hat in December. Turn it off in Settings.',
    ],
  },
  {
    version: '0.9.0',
    date: 'December 2026',
    notes: [
      'Courses in the recipe book: tag any dish as an appetizer, entrée, side, dessert or drink, and filter the book by course. Dinners you’ve stamped count as entrées until you say otherwise.',
      'Tags live in the book only. A dish tagged without "Entrée" stays out of the envelope.',
      'Save a recipe to try with its course too.',
      'TikTok posts come in from the link alone, like Instagram: paste the link and the caption is read and sorted.',
      'The grocery list is one master list: everything together by aisle, the things you add yourself included. The recipes it came from fold into one line at the top.',
      'New drawings: the head chef in a grocery bag, a cat asleep on the cookbooks, and one holding up the calendar.',
      'Tidier pages: the book’s filters tuck behind a Filters button, and stamps without a photo take up much less room in the passport.',
    ],
  },
  {
    version: '0.8.2',
    date: 'December 2026',
    notes: [
      'Instagram posts come in from the link alone: paste the post’s link and its caption is read and sorted into ingredients and steps. No more copying captions.',
      'Stamps and saved recipes from an Instagram post get a "Bring the caption in" button.',
      'Cook night fits the screen on iPhones. The recipe book’s sort boxes could zoom the page in, leaving the lightbulb and the video panel off the right edge.',
    ],
  },
  {
    version: '0.8.1',
    date: 'December 2026',
    notes: [
      'Fridays can go either way: plan a dinner, or tap "Save it for the envelope" so it’s kept for envelope night on both phones. Changed your mind? Plan a dinner instead, or free it up.',
    ],
  },
  {
    version: '0.8.0',
    date: 'December 2026',
    notes: [
      'Plan weeknight dinners: tap any night from Monday to Friday on the calendar and tap "Plan a dinner". Either of you can plan any night.',
      'Pick a dish from the recipe book (its recipe comes along) or just type one, say who’s cooking (or cook together), and add a note.',
      'Weekends stay envelope nights, so Saturday and Sunday can’t be planned.',
      'Home shows tonight’s dinner, or the next one this week, with step by step one tap away.',
      'Groceries offers to add everything planned for the week in one go.',
    ],
  },
  {
    version: '0.7.0',
    date: 'December 2026',
    notes: [
      'The Recipes tab now has three pages: Recipes, Calendar and Groceries.',
      'Calendar: every dinner on the day you cooked it, with its plate photo. Tap a day to see it, cook it again, or shop for it. Each month ends with its tally: dinners, new cuisines, paws, the top plate and who cooked.',
      'Grocery list, shared live between both phones: add any recipe from the book or the calendar, and everything you need is added up and sorted by aisle.',
      'Cooking for: each recipe on the list scales to how many you’re feeding (2 to start). Cooking ahead? Turn it up. If a recipe doesn’t say how many it makes, the app asks once and remembers.',
      'Tick things off as you shop, mark what you already have, add your own items, and share the list to Notes or a message.',
      'Pantry staples: set the things you always have in Settings, and the list folds them out of the way.',
      'On this day: Home shows what you cooked on this date in an earlier year.',
    ],
  },
  {
    version: '0.6.0',
    date: 'December 2026',
    notes: [
      'Save recipes to try: tap "Save a recipe" in the recipe book, paste a link or a caption, and it waits on the Want to try shelf for either of you.',
      'Saved recipes show up when you fill the envelope for that cuisine, or pick one straight from the book.',
      'Keep the screen on is now a little lightbulb in the corner of cook night. Lit means it’s on.',
      'Watch the video plays right in the app, so you don’t lose your place in the recipe.',
      'Bring the recipe in: dishes that only kept a link (or nothing) can have the recipe added, and it stays in the recipe book.',
      'Cook anything from the recipe book step by step, timers included, even on a weeknight.',
    ],
  },
  {
    version: '0.5.0',
    date: 'December 2026',
    notes: [
      'Timers on cook night: tap the time in a step, like "25 min", and it rings when it’s done, on any screen.',
      'Step by step: one big step at a time. Swipe or tap Next, with the timer right there.',
      'The screen stays on while you cook. Turn it off on the cook screen if you like.',
      'Recipe book: a new Recipes tab with every dish you’ve cooked, its recipe and its paws. Search it, or filter by cuisine or paws.',
      'Stamps keep the recipe now. Tap "See the recipe" in the passport, or "Cook it again" when it’s your pick.',
      'Review the dinner: the picker gives it 1 to 5 paws and a note for the chef, who gets a ping.',
      'Share the shopping list: when you seal an imported recipe, the cook can see just the ingredients from Friday.',
      'Weekly reminders: Thursday at 6pm if it’s your pick, and Friday morning when a shopping list is shared. Turn them off in Settings.',
      'Year in the kitchen: your dinners, firsts and best-rated plate on one page, with a picture to share. From the Passport tab.',
    ],
  },
  {
    version: '0.4.2',
    date: 'November 2026',
    notes: [
      'A Paste button for recipe links: copy the link from the recipe page, come back and tap Paste. It imports straight away.',
      'Shared text with a link inside, like "Check out Pad Thai on Tasty! https://...", imports too.',
    ],
  },
  {
    version: '0.4.1',
    date: 'November 2026',
    notes: [
      'Not sure what to make? Search links under the import box look for your cuisine on Tasty and other recipe sites.',
      'Imported recipe names drop endings like "Recipe by Tasty".',
    ],
  },
  {
    version: '0.4.0',
    date: 'November 2026',
    notes: [
      'Import a recipe from a link when you fill the envelope. Tap the ? next to it to see how it works.',
      'Found it on Instagram or TikTok? Paste the caption and it gets sorted into ingredients and steps, with a button to watch the video.',
      'On cook night, imported recipes show the time, servings, an ingredients checklist and numbered steps.',
    ],
  },
  {
    version: '0.3.0',
    date: 'November 2026',
    notes: [
      'A new stationery look: kraft envelopes, wax seals, lined recipe cards and postmark stamps.',
      'Home fits on one screen, and picking starts from there. The tabs are down to Home, Passport and Kitchen.',
      'A streak counter for weekends in a row, and a note from your dice cat about the wild card.',
      'Your cats are all over the place now: peeking over the envelope, napping on the passport, approving recipes.',
      'The passport is a booklet of stamps, with cuisines you have never tried listed underneath.',
      'Home greets you with a luggage tag that says whether you are the picker or the cook this week.',
      'Pen-and-ink touches: hand-drawn outlines on cards, underlined headings and notes in the margin.',
      'Settings is on Home too, behind the gear.',
    ],
  },
  {
    version: '0.2.0',
    date: 'November 2026',
    notes: [
      'Make the cats look like yours: pick a coat, eyes and collar for up to three cats, and name them.',
      'New Settings page (the gear on the Kitchen tab) with this list of changes.',
      'Appearance: light or dark theme, five accent colours, and calmer animations.',
      'Tidy up after a test: remove a passport stamp, remove your own cuisines, call off an envelope, or choose who picks next.',
      'The app now offers a reload as soon as a new version is out.',
    ],
  },
  {
    version: '0.1.0',
    date: 'November 2026',
    notes: [
      'Your own accounts and a shared kitchen, joined with a 6-letter code.',
      'Sealed envelopes, the wild card, the lifeline, and the passport with plate photos.',
      'Phone notifications when your partner seals, opens, or calls for help.',
    ],
  },
];

export const LATEST = CHANGELOG[0]!.version;
