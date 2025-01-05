import { NextApiRequest, NextApiResponse } from 'next';
import { CONFIG } from '@/config/constants';
import { log } from '@/lib/logger';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    log.warn(`Invalid method ${req.method} called on newsletter endpoint`);
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const { introduction, movies } = req.body;
    log.info(`Starting newsletter creation with ${movies.length} movies`);

    // Authenticate with Listmonk
    log.info('Authenticating with Listmonk...');
    const authResponse = await fetch(`${CONFIG.LISTMONK.API_URL}/api/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: CONFIG.LISTMONK.USERNAME,
        password: CONFIG.LISTMONK.PASSWORD,
      }),
    });

    if (!authResponse.ok) {
      throw new Error('Failed to authenticate with Listmonk');
    }

    // Get the cookie from the response
    const cookie = authResponse.headers.get('set-cookie');
    if (!cookie) {
      throw new Error('No authentication cookie received');
    }
    log.info('Successfully authenticated with Listmonk');

    // Create and send the campaign
    log.info('Creating newsletter campaign...');
    const campaignResponse = await fetch(`${CONFIG.LISTMONK.API_URL}/api/campaigns`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookie,
      },
      body: JSON.stringify({
        name: `Movie Newsletter - ${new Date().toLocaleDateString()}`,
        subject: 'Latest Movie Reviews',
        lists: [1], // Default list ID, adjust as needed
        content_type: 'richtext',
        body: generateNewsletterContent(introduction, movies),
        type: 'regular',
      }),
    });

    if (!campaignResponse.ok) {
      throw new Error('Failed to create campaign');
    }

    const campaign = await campaignResponse.json();
    log.info(`Campaign created with ID: ${campaign.data.id}`);

    // Start the campaign
    log.info('Starting campaign...');
    const startResponse = await fetch(
      `${CONFIG.LISTMONK.API_URL}/api/campaigns/${campaign.data.id}/status`, 
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Cookie': cookie,
        },
        body: JSON.stringify({
          status: 'running',
        }),
      }
    );

    if (!startResponse.ok) {
      throw new Error('Failed to start campaign');
    }

    log.info('Newsletter campaign started successfully');
    res.status(200).json({ message: 'Newsletter sent successfully' });
  } catch (error) {
    log.error('Error sending newsletter', error);
    res.status(500).json({ message: 'Failed to send newsletter' });
  }
}

function generateNewsletterContent(introduction: string, movies: any[]): string {
  let content = '';

  // Add introduction
  if (introduction) {
    content += `${introduction}\n\n`;
  }

  // Add movies
  movies.forEach(movie => {
    content += `<div style="margin-bottom: 30px; padding: 20px; border: 1px solid #eee; border-radius: 8px;">`;
    content += `<h2 style="margin: 0 0 10px 0; color: #333;">${movie.title}</h2>`;
    
    if (movie.director) {
      content += `<p style="margin: 0 0 10px 0; color: #666;">Directed by ${movie.director}</p>`;
    }
    
    if (movie.synopsis) {
      content += `<p style="margin: 0 0 15px 0;">${movie.synopsis}</p>`;
    }
    
    if (movie.aurelRating || movie.nadineRating) {
      content += '<div style="margin-top: 10px;">';
      if (movie.aurelRating) {
        content += `<span style="display: inline-block; background: #e3f2fd; color: #1565c0; padding: 4px 8px; border-radius: 4px; margin-right: 8px; font-size: 14px;">Aurel: ${movie.aurelRating}</span>`;
      }
      if (movie.nadineRating) {
        content += `<span style="display: inline-block; background: #fce4ec; color: #c2185b; padding: 4px 8px; border-radius: 4px; font-size: 14px;">Nadine: ${movie.nadineRating}</span>`;
      }
      content += '</div>';
    }
    
    content += '</div>';
  });

  return content;
} 