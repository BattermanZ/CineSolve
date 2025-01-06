import { getStreamingInfo, organizeStreamingServices } from '@/lib/streaming';
import { Metadata } from 'next';
import Image from 'next/image';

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
  'us': 'United States'
};

interface PageProps {
  params: {
    imdbId: string;
  };
}

export async function generateMetadata(
  { params }: { params: { imdbId: string } }
): Promise<Metadata> {
  const imdbId = await Promise.resolve(params.imdbId);
  const info = await getStreamingInfo(imdbId);
  return {
    title: info ? `Watch ${info.title} (${info.year})` : 'Streaming Availability',
    description: info ? `Find where to watch ${info.title} online` : undefined,
  };
}

export default async function WatchPage(
  { params }: { params: { imdbId: string } }
) {
  const imdbId = await Promise.resolve(params.imdbId);
  const info = await getStreamingInfo(imdbId);
  
  if (!info) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Content Not Found</h1>
          <p className="text-gray-600">We couldn't find streaming information for this content.</p>
        </div>
      </div>
    );
  }

  const { byCountry, allCountries, priorityCountries } = organizeStreamingServices(info.streamingServices);

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-3xl font-bold text-gray-900 sm:text-4xl mb-2">
            {info.title} ({info.year})
          </h1>
          <p className="text-gray-600">
            Find where to watch across different streaming platforms
          </p>
        </div>

        {/* Priority Countries */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Featured Countries</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {priorityCountries.map(country => (
              <div key={country} className="bg-gray-50 rounded-lg p-4">
                <h3 className="font-medium text-gray-900 mb-3">
                  {COUNTRY_NAMES[country]}
                </h3>
                {byCountry[country]?.length > 0 ? (
                  <ul className="space-y-3">
                    {byCountry[country].map((service, index) => (
                      <li key={`${service.serviceId}-${index}`} 
                          style={{ borderLeft: `4px solid ${service.serviceThemeColor || '#e5e7eb'}` }}
                          className="pl-3 py-2 bg-white rounded shadow-sm">
                        <a
                          href={service.videoLink || service.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block"
                        >
                          <div className="font-medium text-gray-900 flex items-center gap-2">
                            {service.imageSet && (
                              <Image
                                src={service.imageSet.lightThemeImage}
                                alt={service.serviceName}
                                width={80}
                                height={24}
                                className="h-6 w-auto"
                              />
                            )}
                            {!service.imageSet && service.serviceName}
                          </div>
                          <div className="text-sm text-gray-600 mt-1">
                            {service.streamingType === 'subscription' ? 'Subscription' : 
                             service.streamingType === 'free' ? 'Free' :
                             service.price ? `${service.streamingType.charAt(0).toUpperCase() + service.streamingType.slice(1)} - ${service.price.formatted}` :
                             service.streamingType.charAt(0).toUpperCase() + service.streamingType.slice(1)}
                            {service.quality && ` • ${service.quality.toUpperCase()}`}
                            {service.addon && ` • ${service.addon}`}
                            {service.expiresSoon && (
                              <span className="text-red-600 ml-1">• Expiring Soon</span>
                            )}
                          </div>
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-gray-500 italic">Not available</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* All Countries */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">All Countries</h2>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {allCountries
              .filter(c => !priorityCountries.includes(c))
              .filter(c => byCountry[c]?.length > 0)
              .map(country => (
                <div key={country} className="border-l-4 border-gray-200 pl-4">
                  <h3 className="font-medium text-gray-900 mb-3">
                    {COUNTRY_NAMES[country] || country}
                  </h3>
                  <ul className="space-y-2">
                    {byCountry[country].map((service, index) => (
                      <li key={`${service.serviceId}-${index}`}
                          style={{ borderLeft: `4px solid ${service.serviceThemeColor || '#e5e7eb'}` }}
                          className="pl-3 py-2 bg-white rounded shadow-sm">
                        <a
                          href={service.videoLink || service.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block"
                        >
                          <div className="font-medium text-gray-900 flex items-center gap-2">
                            {service.imageSet && (
                              <Image
                                src={service.imageSet.lightThemeImage}
                                alt={service.serviceName}
                                width={80}
                                height={24}
                                className="h-6 w-auto"
                              />
                            )}
                            {!service.imageSet && service.serviceName}
                          </div>
                          <div className="text-sm text-gray-600 mt-1">
                            {service.streamingType === 'subscription' ? 'Subscription' : 
                             service.streamingType === 'free' ? 'Free' :
                             service.price ? `${service.streamingType.charAt(0).toUpperCase() + service.streamingType.slice(1)} - ${service.price.formatted}` :
                             service.streamingType.charAt(0).toUpperCase() + service.streamingType.slice(1)}
                            {service.quality && ` • ${service.quality.toUpperCase()}`}
                            {service.addon && ` • ${service.addon}`}
                            {service.expiresSoon && (
                              <span className="text-red-600 ml-1">• Expiring Soon</span>
                            )}
                          </div>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center text-sm text-gray-500">
          Last updated: {new Date(info.fetchedAt).toLocaleDateString()}
        </div>
      </div>
    </div>
  );
} 