# Duo Kitchens

A weekend dinner swap for two. One of you picks a cuisine and a recipe, seals it in an envelope, and the other cooks it. Cuisines can't repeat back to back. You get one wild card a month and one lifeline per dinner. Every dinner gets stamped in a shared passport, with a photo of the plate. Cleo, Nellie and Maple supervise.

It's an installable web app (PWA) hosted free on GitHub Pages. Supabase handles accounts, syncing between your two phones, photos and notifications.

## Try it on this computer

```
npm install
npm run dev
```

Open http://localhost:5173. With no Supabase settings it runs in **practice mode**: the whole game lives on one device, and you switch cooks from the Kitchen tab.

Other commands: `npm test` (game rules), `npm run typecheck`, `npm run build`, `npm run icons` (redraws the app icons).

## Put it on your phones (one-time setup, about 20 minutes)

### 1. Supabase (accounts, sync, photos)

1. Create a free project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, paste all of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
3. In **Authentication → URL Configuration**, set **Site URL** to your GitHub Pages address, for example `https://YOUR-NAME.github.io/duo-kitchens/`. Add the same address under **Redirect URLs**. Confirmation and password-reset emails link back here.
   - Optional: if you'd rather skip the confirmation email, turn off **Authentication → Sign In / Providers → Email → Confirm email**.
4. In **Project Settings → API**, copy the **Project URL** and the **anon / publishable key**. Both are safe to make public; the row-level security in the schema is what keeps your kitchen private.

### 2. GitHub Pages (hosting)

1. Create a GitHub repository (for example `duo-kitchens`) and push this folder to `main`.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. **Settings → Secrets and variables → Actions → Variables**, then add:
   - `VITE_SUPABASE_URL`: the Project URL
   - `VITE_SUPABASE_ANON_KEY`: the anon key
4. Re-run the **Deploy** workflow (Actions tab), or push again. The app goes live at `https://YOUR-NAME.github.io/duo-kitchens/`.

### 3. Phone notifications (optional, but it's the fun part)

Notifications let the cook's phone buzz when the envelope is sealed, and the picker's phone buzz when it's opened or the lifeline is called.

1. Make a key pair once:
   ```
   npx web-push generate-vapid-keys
   ```
2. Add the **public** key as a fourth GitHub variable: `VITE_VAPID_PUBLIC_KEY`.
3. Deploy the `ping` function and give it the keys with the Supabase CLI:
   ```
   npx supabase login
   npx supabase link --project-ref YOUR-PROJECT-REF
   npx supabase functions deploy ping
   npx supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@example.com
   ```
   The private key only ever goes into Supabase secrets. Never put it in GitHub or in the app.
4. Push again so the app is rebuilt with the public key.
5. Optional, for the weekly reminders (Thursday's pick, Friday's shopping list): deploy the `remind` function, give it a long random key, keep the same key in the database vault, and schedule it:
   ```
   npx supabase functions deploy remind --no-verify-jwt
   npx supabase secrets set REMIND_KEY=<a long random string>
   ```
   Then in **SQL Editor** run `select vault.create_secret('<the same string>', 'duo_remind_key');`, and run [`supabase/remind.sql`](supabase/remind.sql) with your project ref filled in.

### 4. Each of you, on your own phone

1. Open the GitHub Pages link.
   - **iPhone:** in Safari, tap **Share → Add to Home Screen**, then open Duo Kitchens from the home screen. iPhones only allow notifications for apps opened from the home screen.
   - **Android:** in Chrome, tap **⋮ → Add to Home screen** (or **Install app**).
2. Make an account (email + password).
3. The first person taps **Start a kitchen**, enters both names, and chooses who picks first. The **Kitchen** tab shows a 6-character code.
4. The second person makes their own account, taps **I have a code**, and types it in.
5. Both of you: **Kitchen tab → Turn on notifications**.

## How it fits together

| Piece | Where |
| --- | --- |
| Game rules (pure functions, tested) | `src/game/rules.ts`, `src/game/rules.test.ts` |
| Cloud sync: auth, version-checked saves, realtime, photos, push | `src/backend/supabase.ts` |
| Practice mode (this device only) | `src/backend/local.ts` |
| Screens | `src/screens/` |
| The cats | `src/ui/Cat.tsx` |
| Database, security rules, invite codes, storage | `supabase/schema.sql` |
| Notification sender | `supabase/functions/ping/index.ts` |
| Weekly reminders (hourly cron job) | `supabase/functions/remind/index.ts`, `supabase/remind.sql` |
| Cook-night timers, year in the kitchen | `src/game/timers.ts`, `src/timers.ts`, `src/game/year.ts` |
| Recipe book (one page per dish, filters, Want to try shelf) | `src/game/book.ts`, `src/screens/Book.tsx`, `src/screens/SaveRecipe.tsx` |
| Videos in the app, bringing a recipe into a stamp, step by step | `src/game/video.ts`, `src/ui/RecipeLink.tsx`, `src/ui/BringIn.tsx`, `src/ui/StepByStep.tsx` |
| Ingredients for each step, full-screen layers | `src/game/stepIngredients.ts`, `src/ui/Overlay.tsx` |
| Add, find, edit and tidy a recipe | `src/ui/AddRecipe.tsx`, `src/ui/TypeRecipe.tsx`, `src/ui/RecipeSections.tsx`, `src/ui/LineEditor.tsx`, `src/game/tidy.ts`, `src/game/finders.ts` |
| Servings on every recipe | `src/ui/Scale.tsx` |
| Dinner calendar, month tally, On this day | `src/game/calendar.ts`, `src/screens/Calendar.tsx` |
| Course tags in the recipe book (kept out of the envelope) | `src/game/courses.ts`, `src/screens/Book.tsx` |
| Dinner party menus ("Shop for it" scaled to the guests) | `src/screens/Menus.tsx`, `cleanMenu` in `src/game/rules.ts` |
| What can we make? | `src/game/makeable.ts`, `src/ui/WhatCanWeMake.tsx` |
| Save from the share sheet (`?save=` link from an iPhone Shortcut) | `src/handoff.ts`, `src/screens/Settings.tsx` |
| Passport stickers, seasonal cat outfits, the chef's review reaction | `src/game/stickers.ts`, `src/ui/Stickers.tsx`, `src/ui/Cat.tsx`, `src/screens/Home.tsx` |
| The Cattery (the cats' room, unlocks, seats, floors and views) and cat hats, charms and bodies | `src/game/cattery.ts`, `src/screens/Cattery.tsx`, `src/ui/Cat.tsx`, `src/screens/Cats.tsx` |
| Planning weeknight dinners (weekends stay envelopes; a Friday can be saved for one) | `src/screens/PlanDinner.tsx`, `cleanPlan` in `src/game/rules.ts` |
| Shared grocery list (scaling, aisles, staples, sharing, shop mode) | `src/game/grocery.ts`, `src/screens/Groceries.tsx`, `src/ui/AddToGroceries.tsx`, `src/ui/ShopMode.tsx` |
| Plan the week (weeknights, ideas, the groceries they need) | `src/game/week.ts`, `src/ui/PlanWeek.tsx` |
| Since you last looked (partner news on Home) | `src/game/news.ts`, `src/screens/Home.tsx` |
| Grocery ticks without signal (a queue on the phone) | `src/game/offline.ts`, `src/backend/supabase.ts` |
| Lively cats, page transitions, celebrations | `src/ui/Cat.tsx`, `src/ui/PawConfetti.tsx`, `src/App.tsx`, `src/styles.css` |
| Offline support + notification display | `public/sw.js` |

Each kitchen's game is one JSON document. Every save checks a version number, so if both phones save at once, the second one re-applies its change on top of the first instead of overwriting it. Finishing dinner saves the new state and the passport stamp together in one database call. Photos are shrunk on the phone before upload and kept in a private bucket that only your two accounts can read.

Fair warning: the envelope is sealed by honour. The app doesn't show the cook the recipe before they open it, but the data is stored in your shared kitchen, so a determined peeker with developer tools could find it.
