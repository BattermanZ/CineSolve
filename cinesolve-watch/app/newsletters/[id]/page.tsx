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

function removeShareSection(html: string): string {
  // Remove the share section div and its contents
  return html.replace(/<div style="margin-top: 60px; text-align: center;">.*?<\/div>\s*<\/div>\s*<\/body>/s, '</div></body>');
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

    // Filter out the share section from the HTML
    const filteredHtml = newsletter.html ? removeShareSection(newsletter.html) : '';

    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-rose-50 py-12">
        <div className="max-w-4xl mx-auto px-4">
          <nav className="mb-12">
            <Link 
              href="/newsletters" 
              className="inline-flex items-center px-4 py-2 rounded-lg bg-white/80 backdrop-blur-sm border border-orange-100 text-orange-600 hover:text-orange-700 hover:bg-white/90 transition-all duration-200 shadow-sm hover:shadow group"
            >
              <ArrowLeftIcon className="h-4 w-4 mr-2 transition-transform group-hover:-translate-x-1" />
              Back to Newsletters
            </Link>
          </nav>

          <header className="mb-8 text-center">
            <div className="inline-block mb-6">
              <div className="w-16 h-1 bg-gradient-to-r from-orange-400 to-rose-400 rounded-full mb-2 mx-auto"></div>
              <time dateTime={newsletter.sentAt} className="text-sm font-medium text-gray-600">
                {formatDate(newsletter.sentAt)}
              </time>
              <div className="w-16 h-1 bg-gradient-to-r from-rose-400 to-orange-400 rounded-full mt-2 mx-auto"></div>
            </div>
            <h1 className="text-4xl font-bold text-gray-900 mb-4 font-serif">{newsletter.title.replace('CineSolve - ', '')}</h1>
          </header>

          <article className="prose prose-orange prose-lg max-w-[600px] mx-auto bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-orange-100 p-8 md:p-12">
            <div 
              dangerouslySetInnerHTML={{ __html: filteredHtml }}
              className="[&>h2]:text-2xl [&>h2]:font-serif [&>h2]:text-gray-900 [&>h2]:mb-6 
                         [&>p]:text-gray-700 [&>p]:leading-relaxed [&>p]:mb-6
                         [&>ul]:list-disc [&>ul]:pl-6 [&>ul]:mb-6
                         [&>ol]:list-decimal [&>ol]:pl-6 [&>ol]:mb-6
                         [&>blockquote]:border-l-4 [&>blockquote]:border-orange-200 [&>blockquote]:pl-4 [&>blockquote]:italic
                         [&>img]:rounded-lg [&>img]:shadow-md [&>img]:my-8
                         [&>a]:text-orange-600 [&>a]:underline [&>a]:decoration-orange-200 [&>a]:decoration-2 [&>a]:underline-offset-2 [&>a]:hover:text-orange-700
                         [&>hr]:my-8 [&>hr]:border-orange-100"
            />
          </article>

          <footer className="mt-12 text-center">
            <div className="w-24 h-px bg-gradient-to-r from-transparent via-orange-200 to-transparent mx-auto mb-6"></div>
            <p className="text-sm text-gray-600">
              Subscribe to our newsletter to receive weekly movie reviews and recommendations.
            </p>
            <Link
              href="/subscribe"
              className="inline-flex items-center mt-4 px-6 py-3 rounded-lg bg-orange-600 text-white hover:bg-orange-700 transition-colors duration-200 shadow-sm hover:shadow"
            >
              Subscribe Now
            </Link>
          </footer>
        </div>
      </div>
    );
  } catch (error) {
    logger.error('Error in NewsletterPage:', { error: error instanceof Error ? error.message : String(error) });
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-rose-50 flex items-center justify-center">
        <div className="max-w-md mx-auto px-4 py-8 text-center">
          <div className="bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-orange-100 p-8">
            <div className="w-16 h-1 bg-red-200 mx-auto mb-6 rounded-full"></div>
            <h1 className="text-2xl font-bold text-gray-900 mb-4">
              Unable to Load Newsletter
            </h1>
            <p className="text-gray-600 mb-6">
              We encountered an error while loading this newsletter. Please try again later.
            </p>
            <Link 
              href="/newsletters"
              className="inline-flex items-center px-4 py-2 rounded-lg bg-orange-600 text-white hover:bg-orange-700 transition-colors group"
            >
              <ArrowLeftIcon className="h-4 w-4 mr-2 transition-transform group-hover:-translate-x-1" />
              Back to Newsletters
            </Link>
          </div>
        </div>
      </div>
    );
  }
} 