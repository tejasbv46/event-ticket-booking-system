export const POSTER_PRESETS = [
  { label: 'Indie Acoustic Concert', url: '/posters/indie-acoustic.jpg' },
  { label: 'Sunburn Neon Electronic Festival', url: '/posters/sunburn-neon.jpg' },
  { label: 'Music & Arts Carnival', url: '/posters/music-carnival.jpg' },
  { label: 'Mumbai Midnight Jazz', url: '/posters/mumbai-jazz.jpg' },
  { label: 'New Year Unlimited Party', url: '/posters/nye-unlimited.jpg' },
  { label: 'Luxury Rooftop NYE Gala', url: '/posters/rooftop-gala.jpg' },
  { label: 'Stand-Up Comedy Special', url: '/posters/comedy-special.jpg' },
  { label: 'Comedy Club Weekly Night', url: '/posters/comedy-weekly.jpg' },
  { label: 'Contemporary & Belly Dance', url: '/posters/dance-showcase.jpg' },
  { label: 'Tech Developer Conference', url: '/posters/bengaluru-tech.jpg' },
  { label: 'T20 Cricket Stadium Match', url: '/posters/delhi-cricket.jpg' },
  { label: 'Classical Theatre Orchestra', url: '/posters/chennai-orchestra.jpg' },
] as const;

const CATEGORY_FALLBACK_POSTERS: Record<string, string> = {
  concert: '/posters/indie-acoustic.jpg',
  comedy: '/posters/comedy-special.jpg',
  party: '/posters/nye-unlimited.jpg',
  conference: '/posters/bengaluru-tech.jpg',
  sports: '/posters/delhi-cricket.jpg',
  theatre: '/posters/chennai-orchestra.jpg',
  workshop: '/posters/dance-showcase.jpg',
  dance: '/posters/dance-showcase.jpg',
};

export function getEventPosterUrl(event: {
  imageUrl?: string | null;
  category?: string;
}): string {
  if (event.imageUrl && event.imageUrl.trim().length > 0) {
    return event.imageUrl;
  }
  const key = (event.category ?? '').toLowerCase();
  return CATEGORY_FALLBACK_POSTERS[key] ?? '/posters/music-carnival.jpg';
}

export function formatShortPosterDate(isoString: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(isoString));
}

export function formatShortTime(isoString: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(isoString));
}
