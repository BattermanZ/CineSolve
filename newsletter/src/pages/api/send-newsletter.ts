import { NextApiRequest, NextApiResponse } from 'next';
import { sendNewsletter } from '@/lib/listmonk';
import { logger } from '@/lib/logger';
import { CONFIG } from '@/config/constants';

const STREAMING_BASE_URL = 'http://localhost:2356';

function generateHtml(introduction: string, movies: any[]) {
  const cinemaMovies = movies.filter((m: any) => m.type === 'Movie' && m.watchedInCinema);
  const otherMovies = movies.filter((m: any) => m.type === 'Movie' && !m.watchedInCinema);
  const seriesList = movies.filter((m: any) => m.type === 'TV Series');

  const renderMovie = (movie: any, index: number) => {
    const isEven = index % 2 === 0;
    return `
    <div style="margin-bottom: 32px; border-bottom: 1px solid #e0e0e0; padding-bottom: 32px; width: 100%; display: block;">
      <div style="display: -webkit-box; display: -ms-flexbox; display: flex; align-items: flex-start; width: 100%; max-width: 800px;">
        ${!isEven ? `
          <div style="flex: 1; -webkit-box-flex: 1; -ms-flex: 1; min-width: 0; font-family: Helvetica, Arial, sans-serif;">
            ${movie.top || movie.hiddenGem ? `
              <div style="margin-bottom: 16px; text-align: right;">
                ${movie.top ? `
                  <span style="font-size: 12px; background-color: #BF9550; color: #FFFFFF; padding: 3px 8px; border-radius: 6px; font-weight: 600; display: inline-block; margin: 0 4px 4px 0;">
                    🏆 TOP PICK
                  </span>
                ` : ''}
                ${movie.hiddenGem ? `
                  <span style="font-size: 12px; background-color: #9B8AA6; color: #FFFFFF; padding: 3px 8px; border-radius: 6px; font-weight: 600; display: inline-block; margin: 0 4px 4px 0;">
                    💎 HIDDEN GEM
                  </span>
                ` : ''}
              </div>
            ` : ''}

            <div style="margin-bottom: 16px; text-align: right;">
              <h3 style="font-size: 24px; line-height: 1.4; font-weight: 600; color: #2c3e50; margin: 0;">
                <a href="${movie.url || `https://acraz.notion.site/${movie.id}`}" style="color: #2c3e50; text-decoration: none; border-bottom: 2px solid #1976d2;">
                  ${movie.title}
                </a>
                ${movie.engName ? `
                  <span style="font-size: 20px; font-style: italic; color: #666666; margin-left: 8px;">
                    (${movie.engName})
                  </span>
                ` : ''}
              </h3>
              ${movie.year || movie.season ? `
                <div style="font-size: 16px; color: #34495e; margin-top: 8px;">
                  ${movie.year ? `${movie.season ? `<strong>${movie.season}</strong> • ${movie.year}` : movie.year}` : `<strong>${movie.season}</strong>`}
                </div>
              ` : ''}
            </div>

            ${movie.director ? `
              <p style="font-size: 16px; color: #34495e; margin: 0 0 16px 0; text-align: right;">
                <strong>Directed by</strong> ${movie.director}
              </p>
            ` : ''}

            ${movie.cast ? `
              <p style="font-size: 16px; color: #34495e; margin: 0 0 16px 0; text-align: right;">
                <strong>Starring:</strong> ${movie.cast.split(',').slice(0, 4).join(', ')}
              </p>
            ` : ''}

            <div style="display: -webkit-box; display: -ms-flexbox; display: flex; -ms-flex-wrap: wrap; flex-wrap: wrap; margin: 0 -4px 12px -4px; justify-content: flex-end;">
              ${movie.genre.map((g: string) => `
                <div style="margin: 0 4px 8px 4px;">
                  <span style="font-size: 14px; background-color: rgba(0,0,0,0.04); color: #666666; padding: 4px 12px; border-radius: 6px; display: inline-block; white-space: nowrap;">
                    ${g}
                  </span>
                </div>
              `).join('')}
            </div>
          </div>

          <div style="width: 24px; min-width: 24px; display: block;"></div>

          ${movie.imageUrl ? `
            <div style="width: 200px; min-width: 200px; max-width: 200px; margin: 0;">
              <img 
                src="${movie.imageUrl}" 
                alt="${movie.title || 'Movie poster'}" 
                style="width: 200px; max-width: 200px; height: auto; border-radius: 8px; display: block;"
              />
            </div>
          ` : ''}
        ` : `
          ${movie.imageUrl ? `
            <div style="width: 200px; min-width: 200px; max-width: 200px; margin: 0;">
              <img 
                src="${movie.imageUrl}" 
                alt="${movie.title || 'Movie poster'}" 
                style="width: 200px; max-width: 200px; height: auto; border-radius: 8px; display: block;"
              />
            </div>
          ` : ''}
          
          <div style="width: 24px; min-width: 24px; display: block;"></div>

          <div style="flex: 1; -webkit-box-flex: 1; -ms-flex: 1; min-width: 0; font-family: Helvetica, Arial, sans-serif;">
            ${movie.top || movie.hiddenGem ? `
              <div style="margin-bottom: 16px;">
                ${movie.top ? `
                  <span style="font-size: 12px; background-color: #BF9550; color: #FFFFFF; padding: 3px 8px; border-radius: 6px; font-weight: 600; display: inline-block; margin: 0 4px 4px 0;">
                    🏆 TOP PICK
                  </span>
                ` : ''}
                ${movie.hiddenGem ? `
                  <span style="font-size: 12px; background-color: #9B8AA6; color: #FFFFFF; padding: 3px 8px; border-radius: 6px; font-weight: 600; display: inline-block; margin: 0 4px 4px 0;">
                    💎 HIDDEN GEM
                  </span>
                ` : ''}
              </div>
            ` : ''}

            <div style="margin-bottom: 16px;">
              <h3 style="font-size: 24px; line-height: 1.4; font-weight: 600; color: #2c3e50; margin: 0;">
                <a href="${movie.url || `https://acraz.notion.site/${movie.id}`}" style="color: #2c3e50; text-decoration: none; border-bottom: 2px solid #1976d2;">
                  ${movie.title}
                </a>
                ${movie.engName ? `
                  <span style="font-size: 20px; font-style: italic; color: #666666; margin-left: 8px;">
                    (${movie.engName})
                  </span>
                ` : ''}
              </h3>
              ${movie.year || movie.season ? `
                <div style="font-size: 16px; color: #34495e; margin-top: 8px;">
                  ${movie.year ? `${movie.season ? `<strong>${movie.season}</strong> • ${movie.year}` : movie.year}` : `<strong>${movie.season}</strong>`}
                </div>
              ` : ''}
            </div>

            ${movie.director ? `
              <p style="font-size: 16px; color: #34495e; margin: 0 0 16px 0;">
                <strong>Directed by</strong> ${movie.director}
              </p>
            ` : ''}

            ${movie.cast ? `
              <p style="font-size: 16px; color: #34495e; margin: 0 0 16px 0;">
                <strong>Starring:</strong> ${movie.cast.split(',').slice(0, 4).join(', ')}
              </p>
            ` : ''}

            <div style="display: -webkit-box; display: -ms-flexbox; display: flex; -ms-flex-wrap: wrap; flex-wrap: wrap; margin: 0 -4px 12px -4px;">
              ${movie.genre.map((g: string) => `
                <div style="margin: 0 4px 8px 4px;">
                  <span style="font-size: 14px; background-color: rgba(0,0,0,0.04); color: #666666; padding: 4px 12px; border-radius: 6px; display: inline-block; white-space: nowrap;">
                    ${g}
                  </span>
                </div>
              `).join('')}
            </div>
          </div>
        `}
      </div>

      ${(movie.aurelRating || movie.nadineRating) ? `
        <div style="margin-top: 24px; background-color: #EEEEEE; padding: 24px; margin-left: -24px; margin-right: -24px;">
          ${movie.aurelRating ? `
            <div style="margin-bottom: ${movie.nadineRating ? '24px' : '0'};">
              <div style="font-size: 16px; color: #000000; margin-bottom: 8px;">
                <strong>Aurel:</strong> 
                <span style="background-color: #C7C2D0; padding: 4px 8px; border-radius: 6px; margin-left: 4px; display: inline-flex; align-items: center;">
                  ${movie.aurelRating}
                </span>
              </div>
              ${movie.aurelReview ? `
                <p style="font-size: 16px; color: #000000; margin: 0; font-style: italic; text-align: justify;">
                  "${movie.aurelReview}"
                </p>
              ` : ''}
            </div>
          ` : ''}
          ${movie.nadineRating ? `
            <div style="margin-bottom: 0;">
              <div style="font-size: 16px; color: #000000; margin-bottom: 8px;">
                <strong>Nadine:</strong>
                <span style="background-color: #DAA38F; padding: 4px 8px; border-radius: 6px; margin-left: 4px; display: inline-flex; align-items: center;">
                  ${movie.nadineRating}
                </span>
              </div>
              ${movie.nadineInsight ? `
                <p style="font-size: 16px; color: #000000; margin: 0; font-style: italic; text-align: justify;">
                  "${movie.nadineInsight}"
                </p>
              ` : ''}
            </div>
          ` : ''}
        </div>
      ` : ''}

      <div style="text-align: center; margin-top: 24px;">
        ${movie.trailer ? `
          <a href="${movie.trailer}" target="_blank" style="display: inline-flex; align-items: center; background-color: #E25439; color: #ffffff; padding: 8px 16px; border-radius: 4px; text-decoration: none; font-size: 14px; margin: 0 8px;">
            🎬 Watch Trailer
          </a>
        ` : ''}
        ${movie.imdbId ? `
          <a href="${STREAMING_BASE_URL}/watch/${movie.imdbId}" target="_blank" style="display: inline-flex; align-items: center; background-color: #96ADD6; color: #ffffff; padding: 8px 16px; border-radius: 4px; text-decoration: none; font-size: 14px; margin: 0 8px;">
            🎬 Where to Watch
          </a>
        ` : ''}
      </div>
    </div>
  `;
  };

  const separator = `
    <div style="margin: 40px 0; text-align: center; color: #666666;">
      • • •
    </div>
  `;

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <link href="https://fonts.googleapis.com/css2?family=Italiana&display=swap" rel="stylesheet">
        <style>
          @media only screen and (max-width: 480px) {
            .templateContainer {
              width: 100% !important;
              min-width: 100% !important;
            }
            .content {
              padding: 16px !important;
            }
            img {
              max-width: 100% !important;
              height: auto !important;
            }
          }
        </style>
      </head>
      <body style="background-color: #ffffff; font-family: Helvetica, Arial, sans-serif; margin: 0; padding: 0;">
        <div class="templateContainer" style="max-width: 800px; margin: 0 auto;">
          <!-- Hero Section -->
          <div style="background-color: #EBE2DB;">
            <div style="padding: 60px 40px; text-align: center;">
              <!-- Top line -->
              <div style="width: 100%; height: 1px; background-color: #000000; margin-bottom: 40px;"></div>
              
              <!-- Title -->
              <h1 style="font-family: 'Italiana', Georgia, serif; font-size: 48px; line-height: 1.2; font-weight: 400; color: #000000; margin: 0;">
                CineSolve
              </h1>
              
              <!-- Subtitle -->
              <h2 style="font-family: Helvetica, Arial, sans-serif; font-size: 24px; line-height: 1.4; font-weight: 300; color: #000000; margin: 20px 0 40px 0; letter-spacing: 0.5px;">
                Your Movie Newsletter
              </h2>
              
              <!-- Bottom line -->
              <div style="width: 100%; height: 1px; background-color: #000000;"></div>
            </div>
          </div>

          <div class="content" style="padding: 40px;">
            <!-- Introduction text -->
            <div style="font-family: Helvetica, Arial, sans-serif; font-size: 16px; line-height: 1.6; color: #000000; margin-bottom: 40px; padding: 0 16px;">
              ${introduction.split('\n').map(paragraph => `
                <p style="margin: 0 0 16px 0; font-size: 16px !important; line-height: 1.6 !important;">
                  ${paragraph}
                </p>
              `).join('')}
            </div>

            <!-- Separator after introduction -->
            <div style="margin: 0 0 40px 0; text-align: center; color: #CCCCCC;">
              • • •
            </div>

            ${cinemaMovies.length > 0 ? `
              <div style="margin-bottom: 40px;">
                <h2 style="font-family: 'Italiana', Georgia, serif; font-size: 36px; line-height: 1.3; font-weight: normal; color: #2c3e50; margin: 0 0 24px 0;">
                  Seen in the Cinema 🎬
                </h2>
                ${cinemaMovies.map((movie, index) => renderMovie(movie, index)).join('')}
              </div>
              ${(otherMovies.length > 0 || seriesList.length > 0) ? separator : ''}
            ` : ''}

            ${otherMovies.length > 0 ? `
              <div style="margin-bottom: 40px;">
                <h2 style="font-family: 'Italiana', Georgia, serif; font-size: 36px; line-height: 1.3; font-weight: normal; color: #2c3e50; margin: 0 0 24px 0;">
                  Movies
                </h2>
                ${otherMovies.map((movie, index) => renderMovie(movie, index + cinemaMovies.length)).join('')}
              </div>
              ${seriesList.length > 0 ? separator : ''}
            ` : ''}

            ${seriesList.length > 0 ? `
              <div style="margin-bottom: 40px;">
                <h2 style="font-family: 'Italiana', Georgia, serif; font-size: 36px; line-height: 1.3; font-weight: normal; color: #2c3e50; margin: 0 0 24px 0;">
                  TV Series
                </h2>
                ${seriesList.map((movie, index) => renderMovie(movie, index + cinemaMovies.length + otherMovies.length)).join('')}
              </div>
            ` : ''}
          </div>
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
    
    // If preview mode, return success without the HTML content
    if (req.headers['preview-only'] === 'true') {
      logger.info('Preview generated successfully');
      return res.status(200).json({ html: htmlContent });
    }

    // Send the newsletter
    logger.info('Sending newsletter to Listmonk');
    const result = await sendNewsletter(htmlContent);
    logger.info('Newsletter sent successfully', { campaignId: result.id });
    
    return res.status(200).json({ success: true, campaignId: result.id });
  } catch (error) {
    logger.error('Failed to process newsletter', { error });
    return res.status(500).json({ error: 'Failed to process newsletter' });
  }
} 