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
  price?: Price;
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
  streamingServices: StreamingService[];
  fetchedAt: string;
}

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
  'lv': 'Latvia',
  'li': 'Liechtenstein',
  'lt': 'Lithuania',
  'lu': 'Luxembourg',
  'my': 'Malaysia',
  'mt': 'Malta',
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
  'sa': 'Saudi Arabia',
  'rs': 'Serbia',
  'sg': 'Singapore',
  'sk': 'Slovakia',
  'si': 'Slovenia',
  'za': 'South Africa',
  'kr': 'South Korea',
  'es': 'Spain',
  'se': 'Sweden',
  'ch': 'Switzerland',
  'tw': 'Taiwan',
  'th': 'Thailand',
  'tr': 'Turkey',
  'ua': 'Ukraine',
  'ae': 'United Arab Emirates',
  'gb': 'United Kingdom',
  'us': 'United States',
  'uy': 'Uruguay',
  've': 'Venezuela',
  'vn': 'Vietnam'
};

const PRIORITY_COUNTRIES = ['nl', 'fr', 'gb'];

export async function getStreamingInfo(imdbId: string): Promise<StreamingInfo | null> {
  try {
    const response = await fetch(`https://${process.env.MOVIE_OF_NIGHT_API_HOST}/shows/${imdbId}`, {
      headers: {
        'X-RapidAPI-Key': process.env.MOVIE_OF_NIGHT_API_KEY || '',
        'X-RapidAPI-Host': process.env.MOVIE_OF_NIGHT_API_HOST || '',
      },
    });

    if (!response.ok) {
      throw new Error(`API responded with status ${response.status}`);
    }

    const data = await response.json();
    
    const streamingInfo: StreamingInfo = {
      imdbId,
      title: data.title,
      year: data.releaseYear,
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

    return streamingInfo;
  } catch (error) {
    console.error('Failed to fetch streaming info:', error);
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
      acc[country].push({
        ...service,
        name: formatServiceName(service)
      });
    });
    return acc;
  }, {} as Record<string, StreamingService[]>);

  // Add empty arrays for priority countries that have no services
  PRIORITY_COUNTRIES.forEach(country => {
    if (!byCountry[country]) {
      byCountry[country] = [];
    }
  });

  // Sort countries: priority countries first, then alphabetically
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

function formatServiceName(service: StreamingService): string {
  const parts = [service.serviceName];
  
  if (service.addon) {
    parts.push(`(${service.addon})`);
  }
  
  if (service.streamingType === 'subscription') {
    parts.push('Subscription');
  } else if (service.streamingType === 'free') {
    parts.push('Free');
  } else if (service.price) {
    parts.push(`${service.streamingType.charAt(0).toUpperCase() + service.streamingType.slice(1)} - ${service.price.formatted}`);
  } else {
    parts.push(service.streamingType.charAt(0).toUpperCase() + service.streamingType.slice(1));
  }
  
  if (service.quality) {
    parts.push(`• ${service.quality.toUpperCase()}`);
  }

  if (service.expiresSoon) {
    parts.push("• Expiring Soon");
  }
  
  return parts.join(' ');
} 