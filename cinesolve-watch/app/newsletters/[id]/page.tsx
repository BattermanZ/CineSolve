import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';

export async function generateMetadata({ params }: { params: { id: string } }) {
  const newsletter = await prisma.newsletter.findUnique({
    where: { id: params.id },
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
}

export default async function NewsletterPage({ params }: { params: { id: string } }) {
  const newsletter = await prisma.newsletter.findUnique({
    where: { id: params.id }
  });

  if (!newsletter) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <div className="mb-8 flex items-center justify-between">
          <Link
            href="/newsletters"
            className="text-blue-600 hover:text-blue-800"
          >
            ← Back to Archive
          </Link>
          <span className="text-sm text-gray-500">
            Sent on {new Date(newsletter.sentAt).toLocaleDateString()}
          </span>
        </div>

        <article>
          <h1 className="text-3xl font-bold text-gray-900 mb-8">
            {newsletter.title}
          </h1>
          
          <div 
            className="prose prose-lg max-w-none bg-white rounded-lg shadow p-8"
            dangerouslySetInnerHTML={{ __html: newsletter.html }}
          />
        </article>
      </div>
    </div>
  );
} 