// Giphy-powered GIF service:
// 1. Live Giphy Trending & Search via VITE_GIPHY_API_KEY (or user-saved key in localStorage)
// 2. Smart Giphy/Tenor link conversion (turns giphy.com/gifs/...-<id> into direct media GIF)
// 3. Expanded zero-key animated fallback library so GIFs work out of the box immediately.

export interface GifItem {
  id: string;
  title: string;
  category: 'trending' | 'reactions' | 'love' | 'funny' | 'celebrate';
  url: string;
  keywords: string;
}

const GIPHY_KEY_STORAGE = 'feed_giphy_api_key_v1';

export function getSavedGiphyKey(): string {
  try {
    const envKey = (import.meta.env?.VITE_GIPHY_API_KEY as string | undefined)?.trim();
    if (envKey) return envKey;
  } catch {
    // ignore outside Vite
  }
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(GIPHY_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function setSavedGiphyKey(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = key.trim();
    if (clean) window.localStorage.setItem(GIPHY_KEY_STORAGE, clean);
    else window.localStorage.removeItem(GIPHY_KEY_STORAGE);
  } catch {
    // ignore
  }
}

const NOTO = (code: string) =>
  `https://fonts.gstatic.com/s/e/notoemoji/latest/${code}/512.gif`;

export const BUILTIN_GIFS: GifItem[] = [
  { id: 'fire', title: 'Fire', category: 'trending', url: NOTO('1f525'), keywords: 'fire lit hot amazing trending' },
  { id: 'heart-eyes', title: 'Heart Eyes', category: 'love', url: NOTO('1f60d'), keywords: 'love heart eyes cute crush' },
  { id: 'joy', title: 'Laughing', category: 'funny', url: NOTO('1f602'), keywords: 'lol laugh funny haha crying' },
  { id: 'rofl', title: 'ROFL', category: 'funny', url: NOTO('1f923'), keywords: 'rofl laugh rolling funny' },
  { id: 'party', title: 'Party', category: 'celebrate', url: NOTO('1f389'), keywords: 'party celebrate congrats confetti' },
  { id: 'sparkles', title: 'Sparkles', category: 'trending', url: NOTO('2728'), keywords: 'sparkle magic shine glow' },
  { id: 'red-heart', title: 'Heart', category: 'love', url: NOTO('2764_fe0f'), keywords: 'heart love romance red' },
  { id: 'heart-fire', title: 'Love Fire', category: 'love', url: NOTO('2764_fe0f_200d_1f525'), keywords: 'passion love fire heart' },
  { id: 'mind-blown', title: 'Mind Blown', category: 'reactions', url: NOTO('1f92f'), keywords: 'wow mind blown shock crazy' },
  { id: 'clap', title: 'Clapping', category: 'celebrate', url: NOTO('1f44f'), keywords: 'clap bravo applause yay' },
  { id: 'rocket', title: 'Rocket', category: 'trending', url: NOTO('1f680'), keywords: 'rocket launch moon fast go' },
  { id: 'star-struck', title: 'Star Struck', category: 'trending', url: NOTO('1f929'), keywords: 'star amazed awesome idol' },
  { id: 'cry', title: 'Crying', category: 'reactions', url: NOTO('1f62d'), keywords: 'cry sad tears emotional' },
  { id: 'cool', title: 'Cool', category: 'reactions', url: NOTO('1f60e'), keywords: 'cool swag chill shades' },
  { id: 'wink', title: 'Wink', category: 'funny', url: NOTO('1f609'), keywords: 'wink flirt playful' },
  { id: 'kiss', title: 'Kiss', category: 'love', url: NOTO('1f618'), keywords: 'kiss love cute' },
  { id: 'cake', title: 'Birthday', category: 'celebrate', url: NOTO('1f382'), keywords: 'birthday cake party wish' },
  { id: 'trophy', title: 'Trophy', category: 'celebrate', url: NOTO('1f3c6'), keywords: 'win winner champion trophy' },
  { id: 'thinking', title: 'Thinking', category: 'reactions', url: NOTO('1f914'), keywords: 'hmm think wonder question' },
  { id: 'wave', title: 'Wave', category: 'reactions', url: NOTO('1f44b'), keywords: 'hi hello hey bye wave' },
  { id: 'muscle', title: 'Strong', category: 'trending', url: NOTO('1f4aa'), keywords: 'strong gym power flex' },
  { id: '100', title: '100', category: 'celebrate', url: NOTO('1f4af'), keywords: '100 real facts true' },
  { id: 'hug', title: 'Hug', category: 'love', url: NOTO('1f917'), keywords: 'hug warm care support' },
  { id: 'eyes', title: 'Eyes', category: 'funny', url: NOTO('1f440'), keywords: 'eyes look tea gossip' },
  { id: 'thumbs-up', title: 'Thumbs Up', category: 'reactions', url: NOTO('1f44d'), keywords: 'ok yes good agree like' },
  { id: 'salute', title: 'Salute', category: 'reactions', url: NOTO('1fae1'), keywords: 'respect salute yes boss' },
  { id: 'pleading', title: 'Please', category: 'love', url: NOTO('1f97a'), keywords: 'cute please puppy eyes' },
  { id: 'smirk', title: 'Smirk', category: 'funny', url: NOTO('1f60f'), keywords: 'smirk sly funny cheeky' },
  { id: 'scream', title: 'Shock', category: 'reactions', url: NOTO('1f631'), keywords: 'omg shock scared wow' },
  { id: 'skull', title: 'Dead', category: 'funny', url: NOTO('1f480'), keywords: 'dead skull lol funny' },
  { id: 'dance', title: 'Celebrate', category: 'celebrate', url: NOTO('1f57a'), keywords: 'dance disco vibe party' },
  { id: 'crown', title: 'Crown', category: 'trending', url: NOTO('1f451'), keywords: 'king queen crown boss' },
  { id: 'lightning', title: 'Energy', category: 'trending', url: NOTO('26a1'), keywords: 'fast lightning hype bolt' },
  { id: 'two-hearts', title: 'Hearts', category: 'love', url: NOTO('1f495'), keywords: 'hearts cute love pair' },
  { id: 'ghost', title: 'Ghost', category: 'funny', url: NOTO('1f47b'), keywords: 'boo ghost spooky fun' },
  { id: 'music', title: 'Vibe', category: 'celebrate', url: NOTO('1f3b6'), keywords: 'music song vibe notes' },
];

export const GIF_CATEGORIES: { id: 'all' | GifItem['category']; label: string }[] = [
  { id: 'all', label: 'Trending' },
  { id: 'reactions', label: 'Reactions' },
  { id: 'love', label: 'Love' },
  { id: 'funny', label: 'Funny' },
  { id: 'celebrate', label: 'Celebrate' },
];

export function normalizeGifUrl(input: string): string | null {
  const clean = input.trim();
  if (!clean || !/^https?:\/\//i.test(clean)) return null;

  // Convert pasted Giphy page URLs (e.g. https://giphy.com/gifs/cool-abc123XYZ) to direct CDN GIFs
  const giphyPage = clean.match(/^https?:\/\/(?:www\.)?giphy\.com\/gifs\/(?:.*-)?([A-Za-z0-9]+)(?:\?.*)?$/i);
  if (giphyPage) {
    return `https://media.giphy.com/media/${giphyPage[1]}/giphy.gif`;
  }
  const giphyShort = clean.match(/^https?:\/\/gph\.is\/([A-Za-z0-9]+)/i);
  if (giphyShort) return null;

  if (/\.(gif|webp)(\?.*)?$/i.test(clean)) return clean;
  if (/media\d*\.giphy\.com|i\.giphy\.com|media\.tenor\.com|fonts\.gstatic\.com/i.test(clean)) {
    return clean;
  }
  return null;
}

export interface GifSearchResult {
  items: GifItem[];
  source: 'giphy' | 'builtin';
}

export async function searchGifs(
  query: string,
  category: 'all' | GifItem['category'] = 'all'
): Promise<GifSearchResult> {
  const q = query.trim();
  const giphyKey = getSavedGiphyKey();

  if (giphyKey) {
    try {
      const endpoint = q
        ? `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(giphyKey)}&q=${encodeURIComponent(q)}&limit=24&rating=pg-13`
        : category !== 'all'
        ? `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(giphyKey)}&q=${encodeURIComponent(category)}&limit=24&rating=pg-13`
        : `https://api.giphy.com/v1/gifs/trending?api_key=${encodeURIComponent(giphyKey)}&limit=24&rating=pg-13`;

      const res = await fetch(endpoint);
      if (res.ok) {
        const json = (await res.json()) as {
          data?: { id: string; title?: string; images?: { fixed_width?: { url?: string }; downsized?: { url?: string } } }[];
        };
        const items = (json.data ?? [])
          .filter((d) => d.images?.fixed_width?.url || d.images?.downsized?.url)
          .map((d) => ({
            id: `giphy-${d.id}`,
            title: d.title || 'GIF',
            category: 'trending' as const,
            url: (d.images!.fixed_width?.url || d.images!.downsized?.url)!,
            keywords: q.toLowerCase(),
          }));
        if (items.length > 0) return { items, source: 'giphy' };
      }
    } catch {
      // fall through to built-in animated GIFs
    }
  }

  const low = q.toLowerCase();
  const items = BUILTIN_GIFS.filter((g) => {
    if (category !== 'all' && g.category !== category) return false;
    if (!low) return true;
    return (
      g.title.toLowerCase().includes(low) ||
      g.keywords.toLowerCase().includes(low) ||
      g.category.toLowerCase().includes(low)
    );
  });
  return { items, source: 'builtin' };
}
