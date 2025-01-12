import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import { logger } from '@/lib/logger';

export async function generateMetadata({ params }: { params: { id: string } }) {
  try {
    const { id } = params;
    if (!id) {
      return {
        title: 'Newsletter Not Found - CineSolve',
        description: 'The requested newsletter could not be found.'
      };
    }

    const newsletter = await prisma.newsletter.findUnique({
      where: { id },
      select: { title: true }
    });

    if (!newsletter) {
      return {
        title: 'Newsletter Not Found - CineSolve',
        description: 'The requested newsletter could not be found.'
      };
    }

    return {
      title: `${newsletter.title} - CineSolve Newsletter`,
      description: 'Movie and TV show reviews newsletter'
    };
  } catch (error) {
    logger.error('Error generating metadata:', { error: error instanceof Error ? error.message : String(error) });
    return {
      title: 'Error - CineSolve Newsletter',
      description: 'An error occurred while loading the newsletter.'
    };
  }
}

function formatDate(dateString: string) {
  const date = new Date(dateString);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${day}/${month}/${year}`;
}

export default async function NewsletterPage({ params }: { params: { id: string } }) {
  try {
    const { id } = params;
    if (!id) {
      notFound();
    }

    const newsletter = await prisma.newsletter.findUnique({
      where: { id }
    });

    if (!newsletter) {
      notFound();
    }

    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-rose-50 py-8">
        <div className="max-w-4xl mx-auto px-4">
          <div className="mb-8">
            <Link 
              href="/newsletters" 
              className="inline-flex items-center text-orange-600 hover:text-orange-700 transition-colors"
            >
              <ArrowLeftIcon className="h-4 w-4 mr-2" />
              Back to Newsletters
            </Link>
          </div>

          <article className="prose prose-orange max-w-none bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-orange-100 p-8">
            <h1>{newsletter.title}</h1>
            <p className="text-gray-600">
              Sent on {formatDate(newsletter.sentAt)}
            </p>
            <div dangerouslySetInnerHTML={newsletter.html ? { __html: newsletter.html } : { __html: '' }} />
          </article>
        </div>
      </div>
    );
  } catch (error) {
    logger.error('Error in NewsletterPage:', { error: error instanceof Error ? error.message : String(error) });
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-rose-50 flex items-center justify-center">
        <div className="max-w-md mx-auto px-4 py-8 text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">
            Unable to Load Newsletter
          </h1>
          <p className="text-gray-600 mb-6">
            We encountered an error while loading this newsletter. Please try again later.
          </p>
          <Link 
            href="/newsletters"
            className="inline-flex items-center text-orange-600 hover:text-orange-700 transition-colors"
          >
            <ArrowLeftIcon className="h-4 w-4 mr-2" />
            Back to Newsletters
          </Link>
        </div>
      </div>
    );
  }
} 