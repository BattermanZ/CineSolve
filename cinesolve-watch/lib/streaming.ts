import path from 'path';
import dotenv from 'dotenv';
import { logger } from './logger';
import { getCachedStreamingInfo, cacheStreamingInfo } from './cache';

// Load environment variables from root .env file
dotenv.config({ path: path.join(process.cwd(), '..', '.env') });

interface Price {
  amount: string;
  currency: string;
  formatted: string;
}

interface StreamingService {
  name: string;
  streamingType: string;
  link: string;
  availableCountries: string[];
  quality?: string;
  price?: {
    amount: string;
    currency: string;
    formatted: string;
  };
  addon?: string;
  serviceId: string;
  serviceName: string;
  serviceHomePage: string;
  serviceThemeColor?: string;
  videoLink?: string;
  expiresSoon?: boolean;
  imageSet?: {
    lightThemeImage: string;
    darkThemeImage: string;
    whiteImage: string;
  };
}

interface StreamingInfo {
  imdbId: string;
  title: string;
  year: number;
  overview?: string;
  streamingServices: StreamingService[];
  fetchedAt: string;
}

// Priority countries: Netherlands, France, UK
const PRIORITY_COUNTRIES = ['nl', 'fr', 'gb'];

const COUNTRY_NAMES: Record<string, string> = {
  'nl': 'Netherlands',
  'fr': 'France',
  'gb': 'United Kingdom',
  'at': 'Austria',
  'au': 'Australia',
  'ca': 'Canada',
  'de': 'Germany',
  'ie': 'Ireland',
  'it': 'Italy',
  'us': 'United States',
  'es': 'Spain',
  'be': 'Belgium',
  'ch': 'Switzerland',
  'dk': 'Denmark',
  'fi': 'Finland',
  'no': 'Norway',
  'se': 'Sweden',
  'pt': 'Portugal',
  'pl': 'Poland',
  'gr': 'Greece',
  'hu': 'Hungary',
  'cz': 'Czech Republic',
  'ro': 'Romania',
  'bg': 'Bulgaria',
  'hr': 'Croatia',
  'rs': 'Serbia',
  'sk': 'Slovakia',
  'si': 'Slovenia',
  'ee': 'Estonia',
  'lv': 'Latvia',
  'lt': 'Lithuania',
  'cy': 'Cyprus',
  'mt': 'Malta',
  'is': 'Iceland',
  'lu': 'Luxembourg',
  'li': 'Liechtenstein',
  'mc': 'Monaco',
  'sm': 'San Marino',
  'va': 'Vatican City',
  'ad': 'Andorra',
  'jp': 'Japan',
  'kr': 'South Korea',
  'cn': 'China',
  'hk': 'Hong Kong',
  'tw': 'Taiwan',
  'sg': 'Singapore',
  'my': 'Malaysia',
  'th': 'Thailand',
  'vn': 'Vietnam',
  'ph': 'Philippines',
  'id': 'Indonesia',
  'in': 'India',
  'pk': 'Pakistan',
  'bd': 'Bangladesh',
  'np': 'Nepal',
  'lk': 'Sri Lanka',
  'mv': 'Maldives',
  'bn': 'Brunei',
  'kh': 'Cambodia',
  'la': 'Laos',
  'mm': 'Myanmar',
  'tl': 'Timor-Leste'
};

export async function getStreamingInfo(imdbId: string): Promise<StreamingInfo | null> {
  try {
    logger.info(`Checking cache for IMDB ID: ${imdbId}`);
    
    // Check cache first
    const cached = await getCachedStreamingInfo(imdbId);
    if (cached) {
      logger.info(`Using cached data for ${cached.title} (${cached.year})`);
      return cached;
    }

    logger.info(`Fetching streaming info for IMDB ID: ${imdbId}`);
    
    // Get streaming data
    const response = await fetch(`https://${process.env.MOVIE_OF_NIGHT_API_HOST}/shows/${imdbId}`, {
      headers: {
        'X-RapidAPI-Key': process.env.MOVIE_OF_NIGHT_API_KEY || '',
        'X-RapidAPI-Host': process.env.MOVIE_OF_NIGHT_API_HOST || '',
      },
    });

    if (!response.ok) {
      const error = `API responded with status ${response.status}`;
      logger.error(error);
      throw new Error(error);
    }

    const data = await response.json();
    logger.info(`Successfully fetched streaming info for ${data.title} (${data.releaseYear})`);
    
    const streamingInfo: StreamingInfo = {
      imdbId,
      title: data.title,
      year: data.releaseYear,
      overview: data.overview,
      streamingServices: Object.entries(data.streamingOptions || {}).flatMap(([country, services]: [string, any]) => 
        Object.entries(services).map(([_, details]: [string, any]) => ({
          name: details.service.name,
          streamingType: details.type,
          link: details.link,
          availableCountries: [country.toLowerCase()],
          quality: details.quality,
          price: details.price,
          addon: details.addon?.name,
          serviceId: details.service.id,
          serviceName: details.service.name,
          serviceHomePage: details.service.homePage,
          serviceThemeColor: details.service.themeColorCode,
          videoLink: details.videoLink,
          expiresSoon: details.expiresSoon,
          imageSet: details.service.imageSet
        }))
      ),
      fetchedAt: new Date().toISOString(),
    };

    // Cache the streaming info
    await cacheStreamingInfo(imdbId, streamingInfo);
    logger.info(`Cached streaming info for ${streamingInfo.title}`);

    return streamingInfo;
  } catch (error) {
    logger.error('Failed to fetch streaming info:', { error: error instanceof Error ? error.message : String(error) });
    return null;
  }
}

export function organizeStreamingServices(services: StreamingService[]) {
  // Group services by country
  const byCountry = services.reduce((acc, service) => {
    service.availableCountries.forEach(country => {
      if (!acc[country]) {
        acc[country] = [];
      }
      acc[country].push(service);
    });
    return acc;
  }, {} as Record<string, StreamingService[]>);

  // Add empty arrays for priority countries that have no services
  PRIORITY_COUNTRIES.forEach(country => {
    if (!byCountry[country]) {
      byCountry[country] = [];
    }
  });

  // Sort countries: priority countries first, then alphabetically by full name
  const allCountries = Object.keys(byCountry).sort((a, b) => {
    const aIndex = PRIORITY_COUNTRIES.indexOf(a);
    const bIndex = PRIORITY_COUNTRIES.indexOf(b);
    if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex;
    if (aIndex !== -1) return -1;
    if (bIndex !== -1) return 1;
    return (COUNTRY_NAMES[a] || a).localeCompare(COUNTRY_NAMES[b] || b);
  });

  return {
    byCountry,
    allCountries,
    priorityCountries: PRIORITY_COUNTRIES,
  };
}

export { COUNTRY_NAMES }; 