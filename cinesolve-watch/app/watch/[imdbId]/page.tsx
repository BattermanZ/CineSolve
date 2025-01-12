import { getStreamingInfo, organizeStreamingServices, COUNTRY_NAMES } from '@/lib/streaming';
import { Metadata } from 'next';
import Image from 'next/image';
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
      className="group relative bg-white rounded-lg border border-gray-100 hover:border-gray-200 transition-all duration-200 hover:shadow-sm"
      style={{ borderLeftWidth: '4px', borderLeftColor: service.serviceThemeColor || '#e5e7eb' }}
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
            <span className="ml-2 text-red-600">• Expiring Soon</span>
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
    return `${month}/${day}/${year}`;
  })();

  return (
    <div className="mt-8 text-center text-sm text-gray-500">
      Last updated: {formattedDate}
    </div>
  );
}

export async function generateMetadata(
  { params }: { params: { imdbId: string } }
): Promise<Metadata> {
  const { imdbId } = await params;
  if (!imdbId) {
    return {
      title: 'Streaming Availability',
      description: 'Find where to watch movies and TV shows online',
    };
  }
  const info = await getStreamingInfoCached(imdbId);
  return {
    title: info ? `Watch ${info.title} (${info.year})` : 'Streaming Availability',
    description: info ? `Find where to watch ${info.title} online` : undefined,
  };
}

export default async function WatchPage({ params }: { params: { imdbId: string } }) {
  const { imdbId } = await params;
  if (!imdbId) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Invalid Request</h1>
          <p className="text-gray-600">No IMDB ID provided.</p>
        </div>
      </div>
    );
  }

  const info = await getStreamingInfoCached(imdbId);
  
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
    <div className="min-h-screen bg-gray-50">
      <div className="bg-gradient-to-b from-gray-900 to-gray-800 text-white py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div>
            <h1 className="text-4xl font-bold mb-2">{info.title}</h1>
            <p className="text-2xl text-gray-300 mb-4">{info.year}</p>
            <p className="text-gray-400">
              Find where to watch across different streaming platforms
            </p>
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
                   className="bg-white rounded-xl shadow-sm overflow-hidden hover:shadow-md transition-shadow duration-200">
                <div className="p-6">
                  <h2 className="text-xl font-bold text-gray-900 mb-6">
                    {COUNTRY_NAMES[country]}
                  </h2>
                  
                  {services.length > 0 ? (
                    <div className="space-y-6">
                      {/* Free Services */}
                      {groupedServices.free.length > 0 && (
                        <div>
                          <h3 className="text-sm font-medium text-gray-500 mb-3">Free</h3>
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
                          <h3 className="text-sm font-medium text-gray-500 mb-3">Subscription</h3>
                          <div className="space-y-2">
                            {groupedServices.subscription.map((service, index) => (
                              <ServiceCard key={`${service.serviceId}-${index}`} service={service} />
                            ))}
                          </div>
                        </div>
                      )}
                      
                      {/* Paid Services */}
                      {groupedServices.paid.length > 0 && (
                        <div>
                          <h3 className="text-sm font-medium text-gray-500 mb-3">Buy or Rent</h3>
                          <div className="space-y-2">
                            {groupedServices.paid.map((service, index) => (
                              <ServiceCard key={`${service.serviceId}-${index}`} service={service} />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-gray-500 italic">Not available</p>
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
                       className="bg-white rounded-xl shadow-sm overflow-hidden hover:shadow-md transition-shadow duration-200">
                    <div className="p-6">
                      <h3 className="text-lg font-bold text-gray-900 mb-4">
                        {COUNTRY_NAMES[country] || country}
                      </h3>
                      
                      <div className="space-y-4">
                        {/* Free Services */}
                        {groupedServices.free.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-gray-500 mb-2">Free</h4>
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
                            <h4 className="text-sm font-medium text-gray-500 mb-2">Subscription</h4>
                            <div className="space-y-2">
                              {groupedServices.subscription.map((service, index) => (
                                <ServiceCard key={`${service.serviceId}-${index}`} service={service} />
                              ))}
                            </div>
                          </div>
                        )}
                        
                        {/* Paid Services */}
                        {groupedServices.paid.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-gray-500 mb-2">Buy or Rent</h4>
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