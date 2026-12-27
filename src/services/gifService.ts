// Animated GIF picker service: curated zero-key Google Noto Animated GIFs +
// optional live Tenor/Giphy API search if env keys are provided + direct URL validation.

export interface GifItem {
  id: string;
  title: string;
  category: 'trending' | 'reactions' | 'love' | 'funny' | 'celebrate';
  url: string;
  keywords: string;
}

const NOTO = (code: string) =>
  `https://fonts.gstatic.com/s/e/notoemoji/latest/${code}/512.gif`;

export const BUILTIN_GIFS: GifItem[] = [
  { id: 'fire', title: 'Fire', category: 'trending', url: NOTO('1f525'), keywords: 'fire lit hot amazing trending' },
  { id: 'heart-eyes', title: 'Heart Eyes', category: 'love', url: NOTO('1f60d'), keywords: 'love heart eyes cute crush' },
  { id: 'joy', title: 'Laughing', category: 'funny', url: NOTO('1f602'), keywords: 'lol laugh funny haha crying' },
  { id: 'rofl', title: 'ROFL', category: 'funny', url: NOTO('1f923'), keywords: 'rofl laugh rolling funny' },
  { id: 'party', title: 'Party Popper', category: 'celebrate', url: NOTO('1f389'), keywords: 'party celebrate congrats confetti' },
  { id: 'sparkles', title: 'Sparkles', category: 'trending', url: NOTO('2728'), keywords: 'sparkle magic shine glow' },
  { id: 'red-heart', title: 'Beating Heart', category: 'love', url: NOTO('2764_fe0f'), keywords: 'heart love romance red' },
  { id: 'heart-fire', title: 'Heart on Fire', category: 'love', url: NOTO('2764_fe0f_200d_1f525'), keywords: 'passion love fire heart' },
  { id: 'mind-blown', title: 'Mind Blown', category: 'reactions', url: NOTO('1f92f'), keywords: 'wow mind blown shock crazy' },
  { id: 'clap', title: 'Clapping', category: 'celebrate', url: NOTO('1f44f'), keywords: 'clap bravo applause yay' },
  { id: 'rocket', title: 'Rocket', category: 'trending', url: NOTO('1f680'), keywords: 'rocket launch moon fast go' },
  { id: 'star-struck', title: 'Star Struck', category: 'trending', url: NOTO('1f929'), keywords: 'star amazed awesome idol' },
  { id: 'cry', title: 'Crying', category: 'reactions', url: NOTO('1f62d'), keywords: 'cry sad tears emotional' },
  { id: 'cool', title: 'Sunglasses', category: 'reactions', url: NOTO('1f60e'), keywords: 'cool swag chill shades' },
  { id: 'wink', title: 'Wink', category: 'funny', url: NOTO('1f609'), keywords: 'wink flirt playful' },
  { id: 'kiss', title: 'Blowing Kiss', category: 'love', url: NOTO('1f618'), keywords: 'kiss love cute' },
  { id: 'crown', title: 'Crown / Cake', category: 'celebrate', url: NOTO('1f382'), keywords: 'birthday cake party wish' },
  { id: 'trophy', title: 'Trophy', category: 'celebrate', url: NOTO('1f3c6'), keywords: 'win winner champion trophy' },
  { id: 'thinking', title: 'Thinking', category: 'reactions', url: NOTO('1f914'), keywords: 'hmm think wonder question' },
  { id: 'wave', title: 'Hello Wave', category: 'reactions', url: NOTO('1f44b'), keywords: 'hi hello hey bye wave' },
  { id: 'muscle', title: 'Strong', category: 'trending', url: NOTO('1f4aa'), keywords: 'strong gym power flex' },
  { id: '100', title: 'Hundred', category: 'celebrate', url: NOTO('1f4af'), keywords: '100 real facts true' },
  { id: 'hug', title: 'Warm Hug', category: 'love', url: NOTO('1f917'), keywords: 'hug warm care support' },
  { id: 'eyes', title: 'Looking', category: 'funny', url: NOTO('1f440'), keywords: 'eyes look tea gossip' },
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
  if (/\.(gif|webp)(\?.*)?$/i.test(clean)) return clean;
  if (/media\.giphy\.com|i\.giphy\.com|media\.tenor\.com|fonts\.gstatic\.com/i.test(clean)) {
    return clean;
  }
  return null;
}

export async function searchGifs(
  query: string,
  category: 'all' | GifItem['category'] = 'all'
): Promise<GifItem[]> {
  const q = query.trim().toLowerCase();
  const giphyKey = import.meta.env.VITE_GIPHY_API_KEY as string | undefined;

  if (giphyKey && giphyKey.trim() && q) {
    try {
      const res = await fetch(
        `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(giphyKey.trim())}&q=${encodeURIComponent(q)}&limit=18&rating=pg-13`
      );
      if (res.ok) {
        const json = (await res.json()) as {
          data?: { id: string; title?: string; images?: { fixed_width?: { url?: string } } }[];
        };
        const items = (json.data ?? [])
          .filter((d) => d.images?.fixed_width?.url)
          .map((d) => ({
            id: `giphy-${d.id}`,
            title: d.title || 'GIF',
            category: 'trending' as const,
            url: d.images!.fixed_width!.url!,
            keywords: q,
          }));
        if (items.length > 0) return items;
      }
    } catch {
      // fall through to built-in animated GIFs
    }
  }

  return BUILTIN_GIFS.filter((g) => {
    if (category !== 'all' && g.category !== category) return false;
    if (!q) return true;
    return (
      g.title.toLowerCase().includes(q) ||
      g.keywords.toLowerCase().includes(q) ||
      g.category.toLowerCase().includes(q)
    );
  });
}
