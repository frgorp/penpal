import type { LanguageCode, LocalContextSnapshot } from '@/types/penpal';
import { filterConversationFriendlyHeadlines } from '@/utils/localContextHelpers';

export type StarterPromptCategory =
  | 'hobbies'
  | 'food'
  | 'media'
  | 'daily_life'
  | 'travel'
  | 'playful'
  | 'weather'
  | 'location_city'
  | 'location_region'
  | 'location_news'
  | 'culture';

export interface SharedStarterPrompt {
  id: string;
  category: StarterPromptCategory;
  requiresLocation?: boolean;
  requiresRegion?: boolean;
  requiresWeather?: boolean;
  requiresHeadlines?: boolean;
  /** Concise LLM prompt directive (supports `{city}`, `{region}`, and `{penpalCity}` tokens). */
  directive: string;
}

/**
 * 32 general & location-hint starter prompts shared across ALL 21 penpals.
 * - 22 non-location prompts work anytime (hobbies, food, media, daily life, travel, playful debates, casual weather).
 * - 10 location-informed prompts activate automatically when opt-in Local Context is enabled —
 *   mixing explicit city questions ("if I visited {city}, what would we do?", "what do you like
 *   about {city}?"), local weather, upbeat local headlines, broader state/region roots
 *   ("how long have you lived in {region}? grew up there or moved?"), and subtle weather vibes.
 */
export const SHARED_STARTER_PROMPTS: readonly SharedStarterPrompt[] = [
  // --- 22 General Prompts (always available, with or without location) ---
  {
    id: 'gen_hobbies',
    category: 'hobbies',
    directive:
      'Ask what hobbies, passions, or side projects they have been enjoying lately outside work or school.',
  },
  {
    id: 'gen_weekend_plans',
    category: 'daily_life',
    directive:
      'Ask what they have planned for the weekend (or how their last weekend went) — heading out or recharging at home.',
  },
  {
    id: 'gen_shows_movies',
    category: 'media',
    directive:
      'Ask if they have watched any great shows, movies, or anime lately and what hooked them.',
  },
  {
    id: 'gen_music_repeat',
    category: 'media',
    directive:
      'Ask what song, artist, album, or podcast has been on repeat for them this week.',
  },
  {
    id: 'gen_recent_meal',
    category: 'food',
    directive:
      'Ask about the best meal, snack, or drink they have had over the past few days.',
  },
  {
    id: 'gen_comfort_food',
    category: 'food',
    directive:
      'Ask what their ultimate comfort food is when they have had a long or tiring day.',
  },
  {
    id: 'gen_coffee_tea',
    category: 'food',
    directive:
      'Ask about their go-to morning or afternoon drink (coffee, tea, matcha, boba, etc.) and how they like it prepared.',
  },
  {
    id: 'gen_small_joy',
    category: 'daily_life',
    directive:
      'Ask about one small, unexpectedly good or funny thing that happened to them this week.',
  },
  {
    id: 'gen_dream_trip',
    category: 'travel',
    directive:
      'Ask where they would fly tomorrow if they suddenly got a surprise three-day weekend — beach, mountains, or a big city.',
  },
  {
    id: 'gen_favorite_season',
    category: 'travel',
    directive:
      'Ask which season of the year is their favorite and what they love doing during it.',
  },
  {
    id: 'gen_morning_night',
    category: 'daily_life',
    directive:
      'Ask whether they are more of a morning person or a night owl, and what their favorite time of day is.',
  },
  {
    id: 'gen_new_skill',
    category: 'hobbies',
    directive:
      'Ask if there is a new skill, recipe, craft, or activity they have been wanting to learn or try this year.',
  },
  {
    id: 'gen_books_reading',
    category: 'media',
    directive:
      'Ask if they have read any fun book, comic, or interesting story lately that stuck with them.',
  },
  {
    id: 'gen_cooking_takeout',
    category: 'food',
    directive:
      'Ask whether they have been cooking at home lately or ordering takeout, and what their go-to dish is.',
  },
  {
    id: 'gen_games_sports',
    category: 'hobbies',
    directive:
      'Ask if they have been playing any video games, board games, or sports lately to unwind.',
  },
  {
    id: 'gen_weather_casual',
    category: 'weather',
    directive:
      'Ask casually how the weather has been over on their side today — WITHOUT revealing that you know their city or forecast.',
  },
  {
    id: 'gen_daily_vibe',
    category: 'daily_life',
    directive:
      'Match their current time of day lightly (morning, afternoon, evening, or late night) and ask how their day has been going so far — no need to mention where they live.',
  },
  {
    id: 'gen_childhood_nostalgia',
    category: 'playful',
    directive:
      'Ask about a favorite snack, cartoon, or weekend hangout they loved when growing up.',
  },
  {
    id: 'gen_one_cuisine_week',
    category: 'playful',
    directive:
      'Ask a fun food question: if they had to eat just one cuisine every day for a whole week, which one would they pick?',
  },
  {
    id: 'gen_light_hot_take',
    category: 'playful',
    directive:
      'Ask for a lighthearted, harmless hot take — like an unusual food combo they secretly love or a popular trend they do not get.',
  },
  {
    id: 'gen_best_trip_memory',
    category: 'travel',
    directive:
      'Ask about one of the most memorable trips or spontaneous day-outs they have ever taken.',
  },
  {
    id: 'gen_focus_or_unwind',
    category: 'hobbies',
    directive:
      'Ask what they love doing (or listening to) when they finally have an hour completely to themselves to unwind.',
  },

  // --- 10 Location-Informed Prompts (mixed in automatically when opt-in Local Context is enabled) ---
  {
    id: 'loc_visit_city',
    category: 'location_city',
    requiresLocation: true,
    directive:
      'Imagine you are visiting {city} for one afternoon — ask where they would take you first and what you two should do together!',
  },
  {
    id: 'loc_love_about_city',
    category: 'location_city',
    requiresLocation: true,
    directive:
      'Ask what they like most about living in {city}, or what tends to surprise first-time visitors to {city}.',
  },
  {
    id: 'loc_city_food_gem',
    category: 'location_city',
    requiresLocation: true,
    directive:
      'Ask for their favorite underrated local café, restaurant, or neighborhood hangout spot around {city}.',
  },
  {
    id: 'loc_city_weather_vibe',
    category: 'weather',
    requiresLocation: true,
    requiresWeather: true,
    directive:
      'Casually react to the current weather in {city} and ask whether weather like this makes them want to head outside or stay cozy indoors.',
  },
  {
    id: 'loc_city_weekend_escape',
    category: 'location_city',
    requiresLocation: true,
    directive:
      'Ask where locals in {city} like to escape, stroll, or unwind on a nice weekend.',
  },
  {
    id: 'loc_region_how_long',
    category: 'location_region',
    requiresLocation: true,
    requiresRegion: true,
    directive:
      'Zoom out to their broader state/region ({region}) instead of naming their exact city — ask how long they have been living in {region}, and whether they grew up there or moved from somewhere else!',
  },
  {
    id: 'loc_region_vibe',
    category: 'location_region',
    requiresLocation: true,
    requiresRegion: true,
    directive:
      'Ask what living in {region} feels like compared to other places they have visited or lived, or what their favorite part of {region} is (without needing to name their exact city).',
  },
  {
    id: 'loc_hometown_compare',
    category: 'travel',
    requiresLocation: true,
    directive:
      'Share a tiny 1-line glimpse of your own city ({penpalCity}) and playfully ask how life or the vibe in {city} (or {region}) compares.',
  },
  {
    id: 'loc_headline_buzz',
    category: 'location_news',
    requiresLocation: true,
    requiresHeadlines: true,
    directive:
      'Casually bring up ONE upbeat local topic or event happening around {city} like a friend who happened to see it online — warm and conversational, never like a news anchor.',
  },
  {
    id: 'loc_weather_subtle_vibe',
    category: 'weather',
    requiresLocation: true,
    requiresWeather: true,
    directive:
      'Use their current weather only as a silent mood hint (e.g. cozy rainy vibes or bright sunny energy) and ask how the weather is over by them today — WITHOUT naming {city} or reciting the forecast.',
  },
] as const;

/**
 * Optional lightweight culture/persona-specific starter prompt add-ons per penpal.
 * Each penpal automatically inherits all eligible `SHARED_STARTER_PROMPTS` plus any optional
 * cultural add-on directives listed here.
 */
export const PENPAL_CULTURE_STARTER_PROMPTS: Partial<
  Record<LanguageCode, readonly SharedStarterPrompt[]>
> = {
  ja: [
    {
      id: 'culture_ja_kyoto_season',
      category: 'culture',
      directive:
        'Mention how Kyoto’s temples and streets shift with the seasons and ask what seasonal sight, flower, or festival they love most.',
    },
  ],
  'ja-TYO': [
    {
      id: 'culture_ja_tyo_cafe_walk',
      category: 'culture',
      directive:
        'Chat about wandering Tokyo backstreets with an iced coffee and ask what kind of neighborhood café vibe they love most.',
    },
  ],
  'ja-OSA': [
    {
      id: 'culture_ja_osa_street_food',
      category: 'culture',
      directive:
        'Bring up lively Osaka street-food banter (takoyaki/okonomiyaki) and ask what street snack they can never walk past without buying.',
    },
  ],
  'ja-KYU': [
    {
      id: 'culture_ja_kyu_yatai',
      category: 'culture',
      directive:
        'Mention grabbing late-night ramen at a cozy Hakata food stall (yatai) and ask what their favorite late-night comfort snack is.',
    },
  ],
  'zh-TW': [
    {
      id: 'culture_zh_tw_night_market',
      category: 'culture',
      directive:
        'Bring up Taipei night markets or custom boba sweetness/ice levels and ask what night-market treat or drink order they swear by.',
    },
  ],
  'zh-HEN': [
    {
      id: 'culture_zh_hen_morning_bowl',
      category: 'culture',
      directive:
        'Talk warmly about hearty Luoyang breakfast culture and ask what hot breakfast or noodle dish hits the spot for them.',
    },
  ],
  yue: [
    {
      id: 'culture_yue_yumcha',
      category: 'culture',
      directive:
        'Bring up Hong Kong yum cha (dim sum) or cha chaan teng milk tea and ask what dish they always order first.',
    },
  ],
  'zh-CL': [
    {
      id: 'culture_zh_cl_tea_poetry',
      category: 'culture',
      directive:
        'Set a gentle Chang’an tea-pavilion mood and ask what quiet ritual (tea, calligraphy, reading, or strolling at dusk) calms their mind.',
    },
  ],
  'zh-LM': [
    {
      id: 'culture_zh_lm_midnight_bbq',
      category: 'culture',
      directive:
        'Mention hanging out at a late-night skewer stall with friends and ask what midnight snack or hangout vibe they love most.',
    },
  ],
  'zh-DJ': [
    {
      id: 'culture_zh_dj_ceo_dayoff',
      category: 'culture',
      directive:
        'Playfully decree as a dramatic Beijing short-drama CEO that they get a surprise day off — ask how they are going to spend it.',
    },
  ],
  fr: [
    {
      id: 'culture_fr_boulangerie',
      category: 'culture',
      directive:
        'Imagine stepping into a warm Lyon boulangerie right now and ask which pastry or bread they would grab first.',
    },
  ],
  ko: [
    {
      id: 'culture_ko_cafe_culture',
      category: 'culture',
      directive:
        'Chat about Seoul café-hopping (iced Americano vs. sweet latte) and ask about their favorite café drink or dessert.',
    },
  ],
  es: [
    {
      id: 'culture_es_sobremesa',
      category: 'culture',
      directive:
        'Bring up a cozy Mexican sobremesa or street-taco run and ask what meal they love lingering over with friends.',
    },
  ],
  de: [
    {
      id: 'culture_de_feierabend',
      category: 'culture',
      directive:
        'Chat about Berlin Feierabend (after-work unwind) or grabbing a drink from a Späti and ask how they love winding down after work.',
    },
  ],
  'en-US': [
    {
      id: 'culture_en_us_bagel_debate',
      category: 'culture',
      directive:
        'Start a fun Brooklyn weekend breakfast debate (bagel order vs. diner plate vs. pastry and coffee) and ask their go-to.',
    },
  ],
  'en-GB': [
    {
      id: 'culture_en_gb_kettle_pub',
      category: 'culture',
      directive:
        'Chat about putting the kettle on or ducking into a cosy London pub on a drizzly evening and ask their favorite rainy-day ritual.',
    },
  ],
  'en-CAJ': [
    {
      id: 'culture_en_caj_sunday_pot',
      category: 'culture',
      directive:
        'Mention slow Sunday porch music and cooking a big pot for friends in Louisiana, and ask what dish they love making for people.',
    },
  ],
  'en-TX': [
    {
      id: 'culture_en_tx_roadtrip',
      category: 'culture',
      directive:
        'Bring up a Texas open-road drive or backyard BBQ and ask what their ultimate road-trip snack or playlist is.',
    },
  ],
  'en-VAL': [
    {
      id: 'culture_en_val_iced_drink',
      category: 'culture',
      directive:
        'Ask with upbeat SoCal Valley energy about their ride-or-die afternoon drink (iced matcha, iced latte, smoothie) or brunch spot.',
    },
  ],
  'en-STR': [
    {
      id: 'culture_en_str_vibe_track',
      category: 'culture',
      directive:
        'Ask what track, album, or neighborhood food spot instantly puts them in a good mood on a Chicago-style chill night.',
    },
  ],
  'en-MOB': [
    {
      id: 'culture_en_mob_sunday_table',
      category: 'culture',
      directive:
        'Ask with playful old-school Brooklyn charm what classic family or neighborhood comfort dish nobody is allowed to mess up.',
    },
  ],
};

function resolveRegionLabel(localContext?: LocalContextSnapshot | null): string {
  if (!localContext) return '';
  const city = localContext.city.trim().toLowerCase();
  const region = localContext.region?.trim() || '';
  if (region && region.toLowerCase() !== city) return region;
  const country = localContext.country?.trim() || '';
  if (country && country.toLowerCase() !== city) return country;
  return '';
}

/**
 * Returns all eligible starter prompts for `language` given optional `localContext`:
 * - Always includes all 22 shared general prompts + any optional cultural add-on prompts for `language`
 * - Automatically includes eligible location prompts when `localContext?.city` is populated
 */
export function getAvailableStarterPrompts(
  language: LanguageCode,
  localContext?: LocalContextSnapshot | null,
): SharedStarterPrompt[] {
  const hasCity = Boolean(localContext?.city?.trim());
  const hasRegion = Boolean(resolveRegionLabel(localContext));
  const hasWeather = Boolean(localContext?.weatherSummary?.trim());
  const hasHeadlines =
    hasCity &&
    filterConversationFriendlyHeadlines(localContext?.headlines ?? [], 1).length > 0;

  const eligibleShared = SHARED_STARTER_PROMPTS.filter((item) => {
    if (item.requiresLocation && !hasCity) return false;
    if (item.requiresRegion && !hasRegion) return false;
    if (item.requiresWeather && !hasWeather) return false;
    if (item.requiresHeadlines && !hasHeadlines) return false;
    return true;
  });

  const cultureAddons = PENPAL_CULTURE_STARTER_PROMPTS[language] ?? [];
  return [...eligibleShared, ...cultureAddons];
}

/**
 * Picks a fresh `SharedStarterPrompt` for `language` avoiding recently used prompt IDs
 * (`excludeIds`) and consecutive identical categories (`excludeCategories`).
 */
export function pickStarterPrompt(
  language: LanguageCode,
  options?: {
    localContext?: LocalContextSnapshot | null;
    excludeIds?: readonly string[];
    excludeCategories?: readonly StarterPromptCategory[];
    randomFn?: () => number;
  },
): SharedStarterPrompt {
  const available = getAvailableStarterPrompts(language, options?.localContext);
  const excludeIdSet = new Set(options?.excludeIds ?? []);
  const excludeCategorySet = new Set(options?.excludeCategories ?? []);
  const randomFn = options?.randomFn ?? Math.random;

  const freshIdPool = available.filter((p) => !excludeIdSet.has(p.id));
  const freshCategoryAndIdPool = freshIdPool.filter(
    (p) => !excludeCategorySet.has(p.category),
  );

  const candidates =
    freshCategoryAndIdPool.length > 0
      ? freshCategoryAndIdPool
      : freshIdPool.length > 0
        ? freshIdPool
        : available.filter((p) => p.id !== options?.excludeIds?.[0]);

  const pool = candidates.length > 0 ? candidates : available;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, randomFn())) * pool.length);
  return pool[idx] ?? available[0];
}

/**
 * Renders a `SharedStarterPrompt`'s directive by substituting `{city}`, `{region}`, and `{penpalCity}`.
 */
export function renderStarterPromptDirective(
  starterPrompt: SharedStarterPrompt,
  params: {
    penpalCity: string;
    localContext?: LocalContextSnapshot | null;
  },
): string {
  const city = params.localContext?.city?.trim() || 'their city';
  const region = resolveRegionLabel(params.localContext) || 'their area';
  return starterPrompt.directive
    .replace(/\{city\}/g, city)
    .replace(/\{region\}/g, region)
    .replace(/\{penpalCity\}/g, params.penpalCity);
}
