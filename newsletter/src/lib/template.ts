import { NotionData } from '@/types/notion';

export function generateHtml(data: NotionData): string {
  const { introduction, movies } = data;
  
  // Group movies by category
  const cinemaMovies = movies.filter(m => m.category === 'cinema');
  const otherMovies = movies.filter(m => m.category === 'movie');

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="color-scheme" content="light" />
        <link href="https://fonts.googleapis.com/css2?family=Italiana&display=swap" rel="stylesheet" />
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
      <body style="background-color: #ffffff !important; font-family: -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Ubuntu,sans-serif; margin: 0; padding: 0;">
        <div class="templateContainer" style="max-width: 800px; margin: 0 auto;">
          <div class="content" style="padding: 40px;">
            <div style="background-color: #EBE2DB; padding: 40px 20px; margin-bottom: 40px; text-align: center;">
              <div style="border-top: 1px solid black; margin: 0 auto 20px; width: 80%;"></div>
              <h1 style="font-family: 'Italiana', serif; font-size: 32px; line-height: 1.3; margin: 0;">
                CineSolve
              </h1>
              <h2 style="font-family: Helvetica, Arial, sans-serif; font-size: 20px; margin: 4px 0 0;">
                Your Movie Newsletter
              </h2>
              <div style="border-bottom: 1px solid black; margin: 20px auto 0; width: 80%;"></div>
            </div>

            ${introduction ? `
              <div style="margin-bottom: 40px;">
                <p style="font-size: 16px; line-height: 1.6; color: #2c3e50; margin: 0;">${introduction}</p>
              </div>
              <div style="margin: 40px 0; text-align: center; color: #666666;">
                • • •
              </div>
            ` : ''}

            ${cinemaMovies.length > 0 ? `
              <div style="margin-bottom: 40px;">
                <h2 style="font-family: 'Italiana', serif; font-size: 28px; line-height: 1.3; color: #2c3e50; margin: 0 0 24px 0;">
                  Seen in the Cinema 🎬
                </h2>
                ${cinemaMovies.map((movie, index) => renderMovie(movie, index)).join('\n')}
              </div>
            ` : ''}

            ${otherMovies.length > 0 ? `
              <div style="margin-bottom: 40px;">
                <h2 style="font-family: 'Italiana', serif; font-size: 28px; line-height: 1.3; color: #2c3e50; margin: 0 0 24px 0;">
                  Latest Movies
                </h2>
                ${otherMovies.map((movie, index) => renderMovie(movie, index)).join('\n')}
              </div>
            ` : ''}
          </div>
        </div>
      </body>
    </html>
  `;
}

function renderMovie(movie: NotionData['movies'][0], index: number): string {
  const isEven = index % 2 === 0;
  const spacerWidth = '20px';

  return `
    <div style="margin-bottom: 32px; border-bottom: 1px solid #e0e0e0; padding-bottom: 32px;">
      <div style="display: flex; flex-direction: ${isEven ? 'row' : 'row-reverse'}; align-items: flex-start;">
        <div style="flex: 0 0 200px;">
          ${movie.posterUrl ? `
            <div style="margin-bottom: 24px;">
              <img 
                src="${movie.posterUrl}" 
                alt="${movie.title}" 
                style="max-width: 100%; height: auto; border-radius: 8px;"
              />
            </div>
          ` : ''}
        </div>

        <div style="display: block; width: ${spacerWidth};"></div>

        <div style="flex: 1; text-align: ${isEven ? 'left' : 'right'};">
          <div style="margin-bottom: 16px;">
            ${movie.isTopPick || movie.isHiddenGem ? `
              <div style="margin-bottom: 12px;">
                ${movie.isTopPick ? `
                  <span style="font-size: 14px; background-color: #BF9550; color: #FFFFFF; padding: 4px 12px; border-radius: 4px; font-weight: 600; display: inline-block; margin: 0 4px;">
                    🏆 TOP PICK
                  </span>
                ` : ''}
                ${movie.isHiddenGem ? `
                  <span style="font-size: 14px; background-color: #9B8AA6; color: #FFFFFF; padding: 4px 12px; border-radius: 4px; font-weight: 600; display: inline-block; margin: 0 4px;">
                    💎 HIDDEN GEM
                  </span>
                ` : ''}
              </div>
            ` : ''}
            <h3 style="font-size: 24px; line-height: 1.4; font-weight: 600; color: #2c3e50; margin: 0;">
              <a href="${movie.notionUrl}" style="color: #2c3e50; text-decoration: none; border-bottom: 2px solid #1976d2;">
                ${movie.title}
              </a>
              ${movie.originalTitle ? `
                <span style="font-size: 20px; font-style: italic; color: #666666; margin-left: 8px;">
                  (${movie.originalTitle})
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
            <p style="font-size: 16px; color: #34495e; margin: 12px 0;">
              <strong>Directed by</strong> ${movie.director}
            </p>
          ` : ''}

          ${movie.cast ? `
            <p style="font-size: 16px; color: #34495e; margin: 12px 0;">
              <strong>Starring:</strong> ${movie.cast}
            </p>
          ` : ''}

          <div style="margin: 24px 0;">
            ${movie.aurelRating ? `
              <div style="margin-bottom: 16px;">
                <div style="font-size: 16px; color: #1565c0; margin-bottom: 8px;">
                  <strong>Aurel:</strong> 
                  <span style="background-color: #C7C2D0; padding: 4px 8px; border-radius: 4px; margin-left: 4px; display: inline-flex; align-items: center;">
                    ${movie.aurelRating}
                  </span>
                </div>
                ${movie.aurelReview ? `
                  <p style="font-size: 16px; color: #1565c0; margin: 0; font-style: italic; text-align: justify;">
                    "${movie.aurelReview}"
                  </p>
                ` : ''}
              </div>
            ` : ''}
            ${movie.nadineRating ? `
              <div style="margin-bottom: 16px;">
                <div style="font-size: 16px; color: #c2185b; margin-bottom: 8px;">
                  <strong>Nadine:</strong>
                  <span style="background-color: #DAA38F; padding: 4px 8px; border-radius: 4px; margin-left: 4px; display: inline-flex; align-items: center;">
                    ${movie.nadineRating}
                  </span>
                </div>
                ${movie.nadineReview ? `
                  <p style="font-size: 16px; color: #c2185b; margin: 0; font-style: italic; text-align: justify;">
                    "${movie.nadineReview}"
                  </p>
                ` : ''}
              </div>
            ` : ''}
          </div>

          <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; justify-content: ${isEven ? 'flex-start' : 'flex-end'};">
            ${movie.genres?.map(genre => `
              <span style="font-size: 14px; background-color: rgba(0,0,0,0.04); color: #666666; padding: 4px 12px; border-radius: 4px; display: inline-flex; align-items: center; justify-content: center; height: 24px;">
                ${genre}
              </span>
            `).join('\n') || ''}
          </div>

          <div style="text-align: ${isEven ? 'left' : 'right'};">
            ${movie.trailerUrl ? `
              <a href="${movie.trailerUrl}" target="_blank" style="display: inline-flex; align-items: center; background-color: #E25439; color: #ffffff; padding: 8px 16px; border-radius: 4px; text-decoration: none; font-size: 14px; margin: 0 8px;">
                🎬 Watch Trailer
              </a>
            ` : ''}
            ${movie.imdbId ? `
              <a href="http://localhost:2356/watch/${movie.imdbId}" target="_blank" style="display: inline-flex; align-items: center; background-color: #96ADD6; color: #ffffff; padding: 8px 16px; border-radius: 4px; text-decoration: none; font-size: 14px; margin: 0 8px;">
                🍿 Where to Watch
              </a>
            ` : ''}
          </div>
        </div>
      </div>
    </div>
  `;
} 