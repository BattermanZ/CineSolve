import path from 'path';
import dotenv from 'dotenv';
import { logger } from './logger';
import { getCachedStreamingInfo, cacheStreamingInfo } from './cache';
import { validateImdbId } from './validation';
import { checkRateLimit, handleApiError } from './rate-limit';

// Load environment variables from root .env file
dotenv.config({ path: path.join(process.cwd(), '..', '.env') });

interface RawStreamingOption {
  service: {
    id: string;
    name: string;
    homePage: string;
    themeColorCode?: string;
    imageSet?: {
      lightThemeImage: string;
      darkThemeImage: string;
      whiteImage: string;
    };
  };
  type: string;
  link: string;
  quality?: string;
  price?: {
    amount: string;
    currency: string;
    formatted: string;
  };
  addon?: {
    name: string;
  };
  videoLink?: string;
  expiresSoon?: boolean;
}

type RawStreamingOptions = Record<string, Record<string, RawStreamingOption>>;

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

export interface StreamingInfo {
  imdbId: string;
  title: string;
  year: number;
  overview?: string;
  streamingServices: StreamingService[];
  fetchedAt: string;
  posterUrl?: string;
  backdropUrl?: string;
}

// Priority countries: Netherlands, France, UK
const PRIORITY_COUNTRIES = ['nl', 'fr', 'gb'];

const COUNTRY_NAMES: Record<string, string> = {
  'ar': 'Argentina',
  'au': 'Australia',
  'at': 'Austria',
  'az': 'Azerbaijan',
  'be': 'Belgium',
  'br': 'Brazil',
  'bg': 'Bulgaria',
  'ca': 'Canada',
  'cl': 'Chile',
  'co': 'Colombia',
  'hr': 'Croatia',
  'cy': 'Cyprus',
  'cz': 'Czech Republic',
  'dk': 'Denmark',
  'ec': 'Ecuador',
  'ee': 'Estonia',
  'fi': 'Finland',
  'fr': 'France',
  'de': 'Germany',
  'gr': 'Greece',
  'hk': 'Hong Kong',
  'hu': 'Hungary',
  'is': 'Iceland',
  'in': 'India',
  'id': 'Indonesia',
  'ie': 'Ireland',
  'il': 'Israel',
  'it': 'Italy',
  'jp': 'Japan',
  'lt': 'Lithuania',
  'my': 'Malaysia',
  'mx': 'Mexico',
  'md': 'Moldova',
  'nl': 'Netherlands',
  'nz': 'New Zealand',
  'mk': 'North Macedonia',
  'no': 'Norway',
  'pa': 'Panama',
  'pe': 'Peru',
  'ph': 'Philippines',
  'pl': 'Poland',
  'pt': 'Portugal',
  'ro': 'Romania',
  'ru': 'Russia',
  'rs': 'Serbia',
  'sg': 'Singapore',
  'sk': 'Slovakia',
  'si': 'Slovenia',
  'za': 'South Africa',
  'kr': 'South Korea',
  'es': 'Spain',
  'se': 'Sweden',
  'ch': 'Switzerland',
  'th': 'Thailand',
  'tr': 'Turkey',
  'ua': 'Ukraine',
  'ae': 'United Arab Emirates',
  'gb': 'United Kingdom',
  'us': 'United States',
  'vn': 'Vietnam'
};

export async function getStreamingInfo(imdbId: string): Promise<StreamingInfo> {
  try {
    // Validate IMDB ID
    if (!validateImdbId(imdbId)) {
      throw new Error('Invalid IMDB ID format');
    }

    // Check cache first
    const cached = await getCachedStreamingInfo<StreamingInfo>(imdbId);
    if (cached) {
      logger.info('Using cached streaming info for ' + cached.title);
      return cached;
    }

    // Check rate limit before making API request
    await checkRateLimit();

    // Fetch from API without country parameter to get all countries
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    const response = await fetch(
      `https://${process.env.MOVIE_OF_NIGHT_API_HOST}/shows/${imdbId}?output_language=en`,
      {
        headers: {
          'X-RapidAPI-Key': process.env.MOVIE_OF_NIGHT_API_KEY || '',
          'X-RapidAPI-Host': process.env.MOVIE_OF_NIGHT_API_HOST || '',
        },
        signal: controller.signal,
      }
    ).finally(() => {
      clearTimeout(timeout);
    });

    if (!response.ok) {
      if (response.status === 404) {
        logger.error('Movie not found in Movie of the Night API', { imdbId });
        throw new Error('Movie not found. Please check the IMDB ID and try again.');
      }
      throw handleApiError({ response });
    }

    const data = await response.json();
    
    // Extract poster and backdrop URLs from imageSet if available
    let posterUrl: string | undefined;
    let backdropUrl: string | undefined;
    
    if (data.imageSet) {
      // Get the 360 vertical poster if available
      if (data.imageSet.verticalPoster?.w360) {
        posterUrl = data.imageSet.verticalPoster.w360;
        logger.info('Found 360 vertical poster URL', { url: posterUrl });
      }
      
      // Get a backdrop image if available
      if (data.imageSet.horizontalBackdrop?.w1080) {
        backdropUrl = data.imageSet.horizontalBackdrop.w1080;
      }
    }
    
    // Transform the data into our StreamingInfo format
    const streamingOptions = (data.streamingOptions as RawStreamingOptions | undefined) ?? {};

    const streamingInfo: StreamingInfo = {
      imdbId: data.imdbId || imdbId,
      title: data.title,
      year: data.releaseYear || data.firstAirYear,
      overview: data.overview,
      streamingServices: Object.entries(streamingOptions).flatMap(([country, services]) =>
        Object.values(services).map((details) => ({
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
      posterUrl,
      backdropUrl,
    };

    // Cache the result
    await cacheStreamingInfo(imdbId, streamingInfo);

    return streamingInfo;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      logger.error('Movie of the Night API request timed out', { imdbId });
      throw new Error('Streaming provider request timed out. Please try again.');
    }
    logger.error('Failed to fetch streaming info:', { error, imdbId });
    throw error;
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
