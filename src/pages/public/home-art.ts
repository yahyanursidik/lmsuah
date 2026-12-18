export const homeArt = {
  className: 'home-art',
  src: '/majelis-ilmu-768.webp',
  sizes: '(min-width: 80rem) 38rem, (min-width: 56rem) 47vw, 94vw',
  alt: '',
  width: 1280,
  height: 853,
  loading: 'eager',
  fetchPriority: 'high',
} as const;

export const homeArtSources = [
  { src: '/majelis-ilmu-480.webp', width: 480 },
  { src: homeArt.src, width: 768 },
] as const;
