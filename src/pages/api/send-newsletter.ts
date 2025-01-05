import { NextApiRequest, NextApiResponse } from 'next';
import { sendNewsletter } from '@/lib/listmonk';
import { logger } from '@/lib/logger';

function generateHtml(introduction: string, movies: any[]) {
  const moviesList = movies.filter((m: any) => m.type === 'Movie');
  const seriesList = movies.filter((m: any) => m.type === 'TV Series');

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </head>
      <body style="background-color: #f6f9fc; font-family: -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Ubuntu,sans-serif; margin: 0; padding: 0;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="font-size: 32px; line-height: 1.3; font-weight: 700; color: #1976d2; text-align: center; padding: 20px 0;">
            CineSolve Newsletter
          </h1>

          <div style="padding: 20px; background-color: #ffffff; border-radius: 8px; margin-bottom: 24px;">
            ${introduction}
          </div>

          ${moviesList.length > 0 ? `
            <div style="margin-bottom: 32px;">
              <h2 style="font-size: 24px; line-height: 1.3; font-weight: 600; color: #2c3e50; margin-bottom: 16px;">
                Latest Movies
              </h2>
              ${moviesList.map((movie: any) => `
                <div style="background-color: #ffffff; border-radius: 8px; padding: 16px; margin-bottom: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                  <div style="display: flex;">
                    ${movie.imageUrl ? `
                      <div style="width: 120px;">
                        <img src="${movie.imageUrl}" width="120" height="180" alt="${movie.title || 'Movie poster'}" style="border-radius: 4px;" />
                      </div>
                    ` : ''}
                    <div style="padding-left: 16px;">
                      <h3 style="font-size: 20px; line-height: 1.4; font-weight: 600; color: #2c3e50; margin: 0 0 8px 0;">
                        ${movie.title}
                        <span style="font-size: 12px; background-color: #1976d2; color: #ffffff; padding: 4px 8px; border-radius: 4px; margin-left: 8px; font-weight: 400;">
                          ${movie.type}
                        </span>
                      </h3>
                      ${movie.director ? `
                        <p style="font-size: 14px; color: #34495e; margin: 0 0 12px 0;">
                          Directed by ${movie.director}
                        </p>
                      ` : ''}
                      ${movie.synopsis ? `
                        <p style="font-size: 14px; line-height: 1.6; color: #2c3e50; margin: 0 0 16px 0;">
                          ${movie.synopsis}
                        </p>
                      ` : ''}
                      <div style="margin-bottom: 12px;">
                        ${movie.aurelRating ? `
                          <span style="font-size: 14px; background-color: #e3f2fd; color: #1565c0; padding: 4px 12px; border-radius: 4px; margin-right: 8px;">
                            Aurel: ${movie.aurelRating}
                          </span>
                        ` : ''}
                        ${movie.nadineRating ? `
                          <span style="font-size: 14px; background-color: #fce4ec; color: #c2185b; padding: 4px 12px; border-radius: 4px;">
                            Nadine: ${movie.nadineRating}
                          </span>
                        ` : ''}
                      </div>
                      ${movie.genre.length > 0 ? `
                        <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                          ${movie.genre.map((g: string) => `
                            <span style="font-size: 12px; background-color: rgba(0,0,0,0.04); color: #666666; padding: 4px 8px; border-radius: 4px;">
                              ${g}
                            </span>
                          `).join('')}
                        </div>
                      ` : ''}
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : ''}

          ${seriesList.length > 0 ? `
            <div style="margin-bottom: 32px;">
              <h2 style="font-size: 24px; line-height: 1.3; font-weight: 600; color: #2c3e50; margin-bottom: 16px;">
                Latest TV Series
              </h2>
              ${seriesList.map((movie: any) => `
                <div style="background-color: #ffffff; border-radius: 8px; padding: 16px; margin-bottom: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                  <div style="display: flex;">
                    ${movie.imageUrl ? `
                      <div style="width: 120px;">
                        <img src="${movie.imageUrl}" width="120" height="180" alt="${movie.title || 'Movie poster'}" style="border-radius: 4px;" />
                      </div>
                    ` : ''}
                    <div style="padding-left: 16px;">
                      <h3 style="font-size: 20px; line-height: 1.4; font-weight: 600; color: #2c3e50; margin: 0 0 8px 0;">
                        ${movie.title}
                        <span style="font-size: 12px; background-color: #1976d2; color: #ffffff; padding: 4px 8px; border-radius: 4px; margin-left: 8px; font-weight: 400;">
                          ${movie.type}
                        </span>
                      </h3>
                      ${movie.director ? `
                        <p style="font-size: 14px; color: #34495e; margin: 0 0 12px 0;">
                          Directed by ${movie.director}
                        </p>
                      ` : ''}
                      ${movie.synopsis ? `
                        <p style="font-size: 14px; line-height: 1.6; color: #2c3e50; margin: 0 0 16px 0;">
                          ${movie.synopsis}
                        </p>
                      ` : ''}
                      <div style="margin-bottom: 12px;">
                        ${movie.aurelRating ? `
                          <span style="font-size: 14px; background-color: #e3f2fd; color: #1565c0; padding: 4px 12px; border-radius: 4px; margin-right: 8px;">
                            Aurel: ${movie.aurelRating}
                          </span>
                        ` : ''}
                        ${movie.nadineRating ? `
                          <span style="font-size: 14px; background-color: #fce4ec; color: #c2185b; padding: 4px 12px; border-radius: 4px;">
                            Nadine: ${movie.nadineRating}
                          </span>
                        ` : ''}
                      </div>
                      ${movie.genre.length > 0 ? `
                        <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                          ${movie.genre.map((g: string) => `
                            <span style="font-size: 12px; background-color: rgba(0,0,0,0.04); color: #666666; padding: 4px 8px; border-radius: 4px;">
                              ${g}
                            </span>
                          `).join('')}
                        </div>
                      ` : ''}
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      </body>
    </html>
  `;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    logger.warn('Invalid method called on send-newsletter endpoint', { method: req.method });
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    logger.info('Starting newsletter process');
    const { introduction, movies } = req.body;
    
    if (!introduction || !movies) {
      logger.error('Missing required data for newsletter', { introduction: !!introduction, movies: !!movies });
      return res.status(400).json({ error: 'Introduction and movies are required' });
    }

    logger.info('Generating newsletter content', { moviesCount: movies.length });
    const htmlContent = generateHtml(introduction, movies);

    // If preview mode, return the HTML without sending
    if (req.headers['preview-only'] === 'true') {
      logger.info('Returning preview HTML');
      return res.status(200).json({ html: htmlContent });
    }

    // Otherwise, send the newsletter
    logger.info('Sending newsletter to Listmonk');
    const result = await sendNewsletter(htmlContent);
    logger.info('Newsletter sent successfully', { result });
    
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    logger.error('Failed to process newsletter', { error });
    return res.status(500).json({ error: 'Failed to process newsletter' });
  }
} 