import Link from 'next/link';
import { prisma } from '@/lib/db';
import { notFound, redirect } from 'next/navigation';
import { logger } from '@/lib/logger';
import { CalendarIcon, EnvelopeIcon, ArrowRightIcon } from '@heroicons/react/24/outline';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Newsletter Archive - CineSolve',
  description: 'Archive of movie and TV show reviews newsletters'
};

async function getNewsletters(page = 1, limit = 10) {
  try {
    if (page < 1) {
      throw new Error('Invalid page number');
    }

    const [newsletters, total] = await Promise.all([
      prisma.newsletter.findMany({
        select: {
          id: true,
          title: true,
          sentAt: true,
          html: true // Add this to get a preview
        },
        orderBy: { sentAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.newsletter.count()
    ]);

    return {
      newsletters: newsletters.map(newsletter => ({
        ...newsletter,
        preview: extractPreview(newsletter.html)
      })),
      pagination: {
        total,
        pages: Math.ceil(total / limit),
        current: page,
        limit
      }
    };
  } catch (error) {
    logger.error('Failed to fetch newsletters:', { error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}

function extractPreview(html: string): string {
  try {
    // Extract movie titles from h2 section headers and h3 movie titles
    const sections: { [key: string]: string[] } = {};
    let currentSection = '';

    // Find section headers (Cinema, Movies, TV Shows)
    const sectionMatches = html.match(/<h2[^>]*>([^<]+)<\/h2>/g) || [];
    for (const match of sectionMatches) {
      const sectionTitle = match.replace(/<[^>]*>/g, '').trim();
      if (sectionTitle.includes('Cinema') || sectionTitle.includes('Movies') || sectionTitle.includes('TV Shows')) {
        currentSection = sectionTitle;
        sections[currentSection] = [];
      }
    }

    // Find movie titles within each section
    const movieTitleRegex = /<h3[^>]*>.*?<a[^>]*>([^<]+)<\/a>/g;
    let movieMatch;
    while ((movieMatch = movieTitleRegex.exec(html)) !== null) {
      const title = movieMatch[1].trim();
      // Add to the most recent section
      if (currentSection && !title.includes('CineSolve')) {
        sections[currentSection].push(title);
      }
    }

    // Format the preview text
    const allMovies = Object.entries(sections)
      .filter(([, movies]) => movies.length > 0)
      .map(([sectionTitle, movies]) => {
        const sectionName = sectionTitle.replace('🎬', '').trim();
        if (movies.length === 1) {
          return `${movies[0]} (${sectionName})`;
        }
        return `${movies.join(', ')} (${sectionName})`;
      });

    if (allMovies.length === 0) {
      return 'Movie reviews and recommendations';
    }

    return `Reviews: ${allMovies.join(' • ')}`;
  } catch {
    return 'Movie reviews and recommendations';
  }
}

function formatDate(dateString: string) {
  const date = new Date(dateString);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${day}/${month}/${year}`;
}

export default async function NewslettersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  try {
    const { page: pageParam } = await searchParams;
    const page = parseInt(pageParam || '1');
    
    if (isNaN(page)) {
      redirect('/newsletters');
    }

    const { newsletters, pagination } = await getNewsletters(page);

    if (page > pagination.pages && pagination.total > 0) {
      notFound();
    }

    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-rose-50">
        {/* Hero Section */}
        <div className="relative overflow-hidden bg-gradient-to-br from-orange-600 to-rose-600 text-white">
          <div className="absolute inset-0 bg-black/10"></div>
          <div className="absolute inset-0 bg-[url('/newsletter-pattern.svg')] opacity-10"></div>
          <div className="relative max-w-4xl mx-auto px-4 py-16 sm:py-24">
            <h1 className="text-4xl sm:text-5xl font-bold mb-6 font-serif">Newsletter Archive</h1>
            <p className="text-lg sm:text-xl text-orange-50 max-w-2xl">
              Dive into our collection of movie reviews, recommendations, and cinematic insights. 
              Each newsletter is crafted to bring you the best of cinema.
            </p>
          </div>
        </div>

        {/* Newsletter List */}
        <div className="max-w-4xl mx-auto px-4 py-12">
          {newsletters.length === 0 ? (
            <div className="bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-orange-100 p-8 text-center">
              <EnvelopeIcon className="h-12 w-12 mx-auto text-orange-300 mb-4" />
              <h2 className="text-xl font-semibold text-gray-900 mb-2">No Newsletters Yet</h2>
              <p className="text-gray-600">
                Stay tuned! Our first newsletter will be coming soon.
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {newsletters.map((newsletter) => (
                <Link 
                  key={newsletter.id}
                  href={`/newsletters/${newsletter.id}`}
                  className="group block"
                >
                  <article className="bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-orange-100 p-6 sm:p-8 transition-all duration-300 hover:shadow-2xl hover:bg-white/90 hover:-translate-y-1">
                    <div className="flex items-center text-sm text-gray-600 mb-4">
                      <CalendarIcon className="h-4 w-4 mr-2" />
                      <time dateTime={newsletter.sentAt.toISOString()}>
                        {formatDate(newsletter.sentAt.toISOString())}
                      </time>
                    </div>
                    
                    <h2 className="text-2xl font-bold text-gray-900 mb-3 font-serif group-hover:text-orange-600 transition-colors">
                      {newsletter.title.replace('CineSolve - ', '')}
                    </h2>
                    
                    <div className="flex items-center text-orange-600 font-medium group-hover:text-orange-700">
                      Read Newsletter
                      <ArrowRightIcon className="h-4 w-4 ml-2 transition-transform group-hover:translate-x-1" />
                    </div>
                  </article>
                </Link>
              ))}
            </div>
          )}

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="mt-12 flex justify-center gap-2">
              {Array.from({ length: pagination.pages }, (_, i) => i + 1).map((pageNum) => (
                <Link
                  key={pageNum}
                  href={`/newsletters?page=${pageNum}`}
                  className={`px-4 py-2 rounded-lg transition-all duration-200 ${
                    pageNum === pagination.current
                      ? 'bg-orange-600 text-white shadow-lg scale-105'
                      : 'bg-white/80 backdrop-blur-lg text-gray-700 hover:bg-orange-50 border border-orange-100 hover:scale-105'
                  }`}
                >
                  {pageNum}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  } catch (error) {
    logger.error('Error in NewslettersPage:', { error: error instanceof Error ? error.message : String(error) });
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-rose-50 flex items-center justify-center">
        <div className="max-w-md mx-auto px-4 py-8 text-center">
          <div className="bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-orange-100 p-8">
            <EnvelopeIcon className="h-12 w-12 mx-auto text-red-300 mb-4" />
            <h1 className="text-2xl font-bold text-gray-900 mb-4">
              Unable to Load Newsletters
            </h1>
            <p className="text-gray-600 mb-6">
              We encountered an error while loading the newsletters. Please try again later.
            </p>
            <Link 
              href="/"
              className="inline-flex items-center px-6 py-3 rounded-lg bg-orange-600 text-white hover:bg-orange-700 transition-colors"
            >
              Return to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }
} 
