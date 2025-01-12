import Link from 'next/link';
import { prisma } from '@/lib/db';

export const metadata = {
  title: 'Newsletter Archive - CineSolve',
  description: 'Archive of movie and TV show reviews newsletters'
};

async function getNewsletters(page = 1, limit = 10) {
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
}

export default async function NewslettersPage({
  searchParams
}: {
  searchParams: { page?: string }
}) {
  const { page: pageParam } = await searchParams;
  const page = parseInt(pageParam || '1');
  const { newsletters, pagination } = await getNewsletters(page);

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">Newsletter Archive</h1>
        
        <div className="bg-white rounded-lg shadow">
          {newsletters.length === 0 ? (
            <div className="p-6 text-center text-gray-500">
              No newsletters available yet.
            </div>
          ) : (
            <ul className="divide-y divide-gray-200">
              {newsletters.map((newsletter) => (
                <li key={newsletter.id} className="p-6 hover:bg-gray-50">
                  <Link 
                    href={`/newsletters/${newsletter.id}`}
                    className="block"
                  >
                    <h2 className="text-xl font-semibold text-gray-900 mb-2">
                      {newsletter.title}
                    </h2>
                    <p className="text-sm text-gray-500">
                      Sent on {new Date(newsletter.sentAt).toLocaleDateString()}
                    </p>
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
                className={`px-4 py-2 rounded ${
                  pageNum === pagination.current
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-100'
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
} 