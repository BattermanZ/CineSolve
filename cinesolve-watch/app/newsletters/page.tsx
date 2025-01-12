import Link from 'next/link';
import { prisma } from '@/lib/db';
import { notFound } from 'next/navigation';
import { logger } from '@/lib/logger';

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
          sentAt: true
        },
        orderBy: { sentAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.newsletter.count()
    ]);

    return {
      newsletters,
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

function formatDate(dateString: string) {
  const date = new Date(dateString);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${day}/${month}/${year}`;
}

export default async function NewslettersPage({
  searchParams
}: {
  searchParams: { page?: string }
}) {
  try {
    const { page: pageParam } = searchParams;
    const page = parseInt(pageParam || '1');
    
    if (isNaN(page)) {
      notFound();
    }

    const { newsletters, pagination } = await getNewsletters(page);

    if (page > pagination.pages && pagination.total > 0) {
      notFound();
    }

    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-rose-50 py-8">
        <div className="max-w-4xl mx-auto px-4">
          <h1 className="text-3xl font-bold text-gray-900 mb-8">Newsletter Archive</h1>
          
          <div className="bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-orange-100">
            {newsletters.length === 0 ? (
              <div className="p-6 text-center text-gray-500">
                No newsletters available yet.
              </div>
            ) : (
              <ul className="divide-y divide-orange-100">
                {newsletters.map((newsletter) => (
                  <li key={newsletter.id} className="p-6 hover:bg-orange-50/50 transition-colors">
                    <Link 
                      href={`/newsletters/${newsletter.id}`}
                      className="block"
                    >
                      <h2 className="text-xl font-semibold text-gray-900 mb-2">
                        {newsletter.title}
                      </h2>
                      <time dateTime={newsletter.sentAt.toISOString()} className="text-gray-600">
                        {formatDate(newsletter.sentAt.toISOString())}
                      </time>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {pagination.pages > 1 && (
            <div className="mt-6 flex justify-center gap-2">
              {Array.from({ length: pagination.pages }, (_, i) => i + 1).map((pageNum) => (
                <Link
                  key={pageNum}
                  href={`/newsletters?page=${pageNum}`}
                  className={`px-4 py-2 rounded-lg transition-colors ${
                    pageNum === pagination.current
                      ? 'bg-orange-600 text-white'
                      : 'bg-white/80 backdrop-blur-lg text-gray-700 hover:bg-orange-50 border border-orange-100'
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
          <h1 className="text-2xl font-bold text-gray-900 mb-4">
            Unable to Load Newsletters
          </h1>
          <p className="text-gray-600 mb-6">
            We encountered an error while loading the newsletters. Please try again later.
          </p>
          <a 
            href="/"
            className="inline-flex items-center text-orange-600 hover:text-orange-700 transition-colors"
          >
            ← Return to Home
          </a>
        </div>
      </div>
    );
  }
} 