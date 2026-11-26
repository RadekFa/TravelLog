// Cesty k obrázkům a vlajkám se odvozují z ISO kódu státu (soubory v public/countries a public/flags)
export const countryImage = (isoCode: string, format: 'avif' | 'webp' | 'jpg') =>
  `/countries/${isoCode}.${format}`;

export const countryFlag = (isoCode: string) => `/flags/${isoCode}.svg`;
