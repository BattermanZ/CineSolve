import { getStreamingInfo, organizeStreamingServices, COUNTRY_NAMES } from '@/lib/streaming';
import { validateImdbId } from '@/lib/validation';
import { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import Link from 'next/link';

import { cache } from 'react';

// Cache the streaming info fetch using React's cache
const getStreamingInfoCached = cache(async (imdbId: string) => {
  return getStreamingInfo(imdbId);
});

interface StreamingService {
  serviceName: string;
  streamingType: string;
  price?: {
    formatted: string;
  };
  quality?: string;
  addon?: string;
  serviceId: string;
  serviceThemeColor?: string;
  imageSet?: {
    lightThemeImage: string;
    darkThemeImage: string;
    whiteImage: string;
  };
  videoLink?: string;
  link: string;
  expiresSoon?: boolean;
}

function groupServicesByType(services: StreamingService[]) {
  return {
    free: services.filter(s => s.streamingType === 'free'),
    subscription: services.filter(s => s.streamingType === 'subscription'),
    paid: services.filter(s => ['rent', 'buy'].includes(s.streamingType))
  };
}

function ServiceCard({ service }: { service: StreamingService }) {
  return (
    <div 
      className="group relative bg-white/90 rounded-xl border border-orange-100 hover:border-orange-200 transition-all duration-200 hover:shadow-md"
      style={{ borderLeftWidth: '4px', borderLeftColor: service.serviceThemeColor || '#f3f4f6' }}
    >
      <a
        href={service.videoLink || service.link}
        target="_blank"
        rel="noopener noreferrer"
        className="block p-4"
      >
        <div className="flex items-center gap-3">
          {service.imageSet && (
            <Image
              src={service.imageSet.lightThemeImage}
              alt={service.serviceName}
              width={80}
              height={24}
              className="h-6 w-auto"
            />
          )}
          {!service.imageSet && (
            <span className="font-medium">{service.serviceName}</span>
          )}
        </div>
        
        <div className="mt-2 text-sm text-gray-600">
          {service.price ? (
            <span>{service.streamingType.charAt(0).toUpperCase() + service.streamingType.slice(1)} - {service.price.formatted}</span>
          ) : (
            <span>{service.streamingType.charAt(0).toUpperCase() + service.streamingType.slice(1)}</span>
          )}
          {service.quality && (
            <span className="ml-2 text-gray-500">• {service.quality.toUpperCase()}</span>
          )}
          {service.addon && (
            <span className="ml-2 text-gray-500">• {service.addon}</span>
          )}
          {service.expiresSoon && (
            <span className="ml-2 text-orange-600">• Expiring Soon</span>
          )}
        </div>
      </a>
    </div>
  );
}

// Move formatDate to a separate server component
function LastUpdated({ date }: { date: string }) {
  const formattedDate = (() => {
    const d = new Date(date);
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${day}/${month}/${year}`;
  })();

  return (
    <div className="mt-8 text-center text-sm text-gray-600">
      Last updated: {formattedDate}
    </div>
  );
}

export async function generateMetadata(
  { params }: { params: { imdbId: string } }
): Promise<Metadata> {
  const resolvedParams = await Promise.resolve(params);
  const imdbId = resolvedParams.imdbId;
  
  if (!imdbId || !validateImdbId(imdbId)) {
    return {
      title: 'Invalid IMDB ID',
      description: 'The provided IMDB ID is invalid.'
    };
  }

  const info = await getStreamingInfoCached(imdbId);
  if (!info) {
    return {
      title: 'Movie Not Found',
      description: 'The requested movie could not be found.'
    };
  }

  return {
    title: `${info.title} (${info.year}) - Where to Watch - CineSolve`,
    description: info.overview || `Find where to watch ${info.title} (${info.year}) online.`
  };
}

export default async function Page({ params }: { params: { imdbId: string } }) {
  const resolvedParams = await Promise.resolve(params);
  const imdbId = resolvedParams.imdbId;
  
  if (!imdbId || !validateImdbId(imdbId)) {
    notFound();
  }

  const info = await getStreamingInfoCached(imdbId);
  
  if (!info) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-rose-50 flex items-center justify-center">
        <div className="max-w-md mx-auto px-4 py-8 text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">
            Streaming Information Not Found
          </h1>
          <p className="text-gray-600 mb-6">
            We couldn&apos;t find streaming information for this title. This could be because:
          </p>
          <ul className="text-gray-600 text-left list-disc list-inside mb-6">
            <li>The movie or TV show is not available for streaming</li>
            <li>The IMDb ID is incorrect</li>
            <li>There was an error fetching the data</li>
          </ul>
          <Link 
            href="/"
            className="inline-flex items-center text-orange-600 hover:text-orange-700 transition-colors"
          >
            ← Return to Home
          </Link>
        </div>
      </div>
    );
  }

  // Debug the posterUrl
  console.log('Movie info:', {
    title: info.title,
    year: info.year,
    posterUrl: info.posterUrl,
    hasStreamingServices: info.streamingServices?.length > 0
  });

  const { byCountry, priorityCountries, allCountries } = organizeStreamingServices(info.streamingServices || []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-rose-50">
      <div className="bg-gradient-to-b from-orange-900 to-rose-900 text-white py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row gap-6 items-start">
            {info.posterUrl && (
              <div className="w-48 flex-shrink-0">
                <Image
                  src={info.posterUrl}
                  alt={`${info.title} poster`}
                  width={192}
                  height={288}
                  className="rounded-lg shadow-lg"
                  priority
                  unoptimized={true}
                />
              </div>
            )}
            <div>
              <h1 className="text-4xl font-bold mb-2">{info.title}</h1>
              <p className="text-2xl text-orange-100 mb-4">{info.year}</p>
              {info.overview && (
                <p className="text-orange-200 max-w-2xl mb-4">{info.overview}</p>
              )}
              <p className="text-orange-200">
                Find where to watch across different streaming platforms
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {priorityCountries.map(country => {
            const services = byCountry[country] || [];
            const groupedServices = groupServicesByType(services);
            
            return (
              <div key={country} 
                   className="bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-orange-100 overflow-hidden hover:shadow-2xl transition-all duration-200">
                <div className="p-6">
                  <h2 className="text-xl font-bold text-gray-900 mb-6">
                    {COUNTRY_NAMES[country]}
                  </h2>
                  
                  {services.length > 0 ? (
                    <div className="space-y-6">
                      {/* Free Services */}
                      {groupedServices.free.length > 0 && (
                        <div>
                          <h3 className="text-sm font-medium text-gray-600 mb-3">Free</h3>
                          <div className="space-y-2">
                            {groupedServices.free.map((service, index) => (
                              <ServiceCard key={`${service.serviceId}-${index}`} service={service} />
                            ))}
                          </div>
                        </div>
                      )}
                      
                      {/* Subscription Services */}
                      {groupedServices.subscription.length > 0 && (
                        <div>
                          <h3 className="text-sm font-medium text-gray-600 mb-3">Subscription</h3>
                          <div className="space-y-2">
                            {groupedServices.subscription.map((service, index) => (
                              <ServiceCard key={`${service.serviceId}-${index}`} service={service} />
                            ))}
                          </div>
                        </div>
                      )}
                      
                      {/* Buy or Rent Services */}
                      {groupedServices.paid.length > 0 && (
                        <div>
                          <h3 className="text-sm font-medium text-gray-600 mb-3">Buy or Rent</h3>
                          <div className="space-y-2">
                            {groupedServices.paid.map((service, index) => (
                              <ServiceCard key={`${service.serviceId}-${index}`} service={service} />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-4 text-gray-500">
                      No streaming options available
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-12">
          <h2 className="text-xl font-bold text-gray-900 mb-6">All Countries</h2>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {allCountries
              .filter(c => !priorityCountries.includes(c))
              .filter(c => byCountry[c]?.length > 0)
              .map(country => {
                const services = byCountry[country] || [];
                const groupedServices = groupServicesByType(services);
                
                return (
                  <div key={country} 
                       className="bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-orange-100 overflow-hidden hover:shadow-2xl transition-all duration-200">
                    <div className="p-6">
                      <h3 className="text-lg font-bold text-gray-900 mb-4">
                        {COUNTRY_NAMES[country] || country}
                      </h3>
                      
                      <div className="space-y-4">
                        {/* Free Services */}
                        {groupedServices.free.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-gray-600 mb-2">Free</h4>
                            <div className="space-y-2">
                              {groupedServices.free.map((service, index) => (
                                <ServiceCard key={`${service.serviceId}-${index}`} service={service} />
                              ))}
                            </div>
                          </div>
                        )}
                        
                        {/* Subscription Services */}
                        {groupedServices.subscription.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-gray-600 mb-2">Subscription</h4>
                            <div className="space-y-2">
                              {groupedServices.subscription.map((service, index) => (
                                <ServiceCard key={`${service.serviceId}-${index}`} service={service} />
                              ))}
                            </div>
                          </div>
                        )}
                        
                        {/* Buy or Rent Services */}
                        {groupedServices.paid.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-gray-600 mb-2">Buy or Rent</h4>
                            <div className="space-y-2">
                              {groupedServices.paid.map((service, index) => (
                                <ServiceCard key={`${service.serviceId}-${index}`} service={service} />
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        <LastUpdated date={info.fetchedAt} />
      </div>
    </div>
  );
} 
