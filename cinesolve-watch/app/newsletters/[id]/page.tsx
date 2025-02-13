import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import { logger } from '@/lib/logger';

export async function generateMetadata({ params }: { params: { id: string } }) {
  try {
    const { id } = await params;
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
  const sharePattern = '<div style="margin-top: 60px; text-align: center;">';
  const endIndex = html.lastIndexOf(sharePattern);
  return endIndex === -1 ? html : html.substring(0, endIndex) + '</div></body>';
}

function transformMovieLayout(html: string): string {
  // Replace the flex container with a grid layout
  const flexContainerRegex = /<div style="display: -webkit-box; display: -ms-flexbox; display: flex; align-items: flex-start; width: 100%; max-width: 800px;">/g;
  
  // Find all flex container matches and process each one
  let lastIndex = 0;
  let result = '';
  let match;
  let index = 0;
  const regex = new RegExp(flexContainerRegex);
  
  while ((match = regex.exec(html)) !== null) {
    // Add everything up to this match
    result += html.slice(lastIndex, match.index);
    
    // Determine if this is an even or odd index (left or right image)
    const isEven = index % 2 === 0;
    
    // Add the appropriate grid container based on index with responsive columns
    if (isEven) {
      result += '<div class="grid grid-cols-[120px_1fr] md:grid-cols-[200px_1fr] gap-6 items-start w-full">';
    } else {
      result += '<div class="grid grid-cols-[1fr_120px] md:grid-cols-[1fr_200px] gap-6 items-start w-full">';
    }
    
    lastIndex = match.index + match[0].length;
    index++;
  }
  
  // Add the rest of the HTML
  result += html.slice(lastIndex);
  
  // Remove spacer divs
  const spacerDivRegex = /<div style="width: 24px; min-width: 24px; display: block;"><\/div>/g;
  result = result.replace(spacerDivRegex, '');
  
  // Update image container styles with responsive widths
  const imageContainerRegex = /<div style="width: 200px; min-width: 200px; max-width: 200px; margin: 0;">/g;
  result = result.replace(imageContainerRegex, '<div class="w-[120px] min-w-[120px] max-w-[120px] md:w-[200px] md:min-w-[200px] md:max-w-[200px] m-0">');
  
  // Update image styles with responsive widths
  const imageRegex = /style="width: 200px; max-width: 200px;/g;
  result = result.replace(imageRegex, 'style="width: 120px; max-width: 120px;" class="md:!w-[200px] md:!max-w-[200px]');
  
  return result;
}

export default async function NewsletterPage({ params }: { params: { id: string } }) {
  try {
    const { id } = await params;
    if (!id) {
      notFound();
    }

    const newsletter = await prisma.newsletter.findUnique({
      where: { id }
    });

    if (!newsletter) {
      notFound();
    }

    // Transform the HTML layout before removing share section
    let transformedHtml = newsletter.html ? transformMovieLayout(newsletter.html) : '';
    transformedHtml = removeShareSection(transformedHtml);

    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-rose-50 py-12">
        <div className="max-w-6xl mx-auto px-4">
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

          <article className="max-w-[900px] mx-auto bg-white rounded-2xl shadow-xl border border-orange-100">
            <div 
              dangerouslySetInnerHTML={{ __html: transformedHtml }}
              style={{
                WebkitTextSizeAdjust: '100%',
                msTextSizeAdjust: '100%'
              }}
              className="prose prose-lg max-w-none p-8 md:p-12 
                [&_.content]:!p-8 
                [&_.content]:!md:p-12 
                [&_.content>div>p]:whitespace-pre-line 
                [&_.content>div>p]:!my-4 
                [&_h3]:!text-xl
                [&_h3]:md:!text-2xl
                [&_h3]:lg:!text-3xl
                [&_h3]:!text-gray-900 
                [&_h3]:!font-bold
                [&_h3_a]:!text-gray-900
                [&_h3_a]:!font-bold
                [&_h3_a]:!text-xl
                [&_h3_a]:md:!text-2xl
                [&_h3_a]:lg:!text-3xl
                [&_h3_span]:!text-base
                [&_h3_span]:md:!text-lg
                [&_h3_span]:lg:!text-xl
                [&_h3_span]:!font-normal
                [&_h3_span]:!text-gray-600
                [&_h3_span]:!italic
                [&_h3+div]:!text-sm 
                [&_h3+div]:md:!text-base 
                [&_p]:!text-sm 
                [&_p]:md:!text-base 
                [&_p]:lg:!text-lg 
                [&_div>span]:!text-xs 
                [&_div>span]:md:!text-sm 
                [&_img]:!rounded-lg 
                [&_img]:!shadow-md 
                [&_a]:!no-underline 
                [&_a]:!transition-colors 
                [&_a]:!duration-200 
                [&_a]:!text-sm 
                [&_a]:md:!text-base 
                [&_a.bg-\[\#E25439\]]:!text-white 
                [&_a.bg-\[\#96ADD6\]]:!text-white 
                [&_a.bg-\[\#ADD596\]]:!text-white 
                [&_a:not(.bg-\[\#E25439\], .bg-\[\#96ADD6\], .bg-\[\#ADD596\])]:!text-gray-900 
                [&_a:not(.bg-\[\#E25439\], .bg-\[\#96ADD6\], .bg-\[\#ADD596\])]:hover:!text-orange-600 
                [&_span.bg-\[\#C7C2D0\]]:!bg-orange-100 
                [&_span.bg-\[\#DAA38F\]]:!bg-orange-100"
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