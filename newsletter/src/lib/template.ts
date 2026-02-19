import { NotionMovie } from '@/types/notion';
import { convertRatingToMoons } from './utils';

const STREAMING_BASE_URL = process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL || 'http://localhost:2356';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function looksLikeHtml(input: string): boolean {
  // We treat the introduction as HTML only if it contains common rich-text tags.
  // This avoids misclassifying plain text like "<not-a-tag>" as HTML.
  return /<(p|br|h[1-6]|ul|ol|li|blockquote|a|strong|em|code|pre|span|div)\b/i.test(input);
}

function styleIntroductionHtml(html: string): string {
  // We treat introductions as "line break driven" rather than paragraph driven.
  // TipTap uses <p> blocks by default, but the newsletter intro should not add extra spacing per <p>.
  const basePStyle = 'margin: 0; font-size: 16px !important; line-height: 1.6 !important;';

  // Drop empty paragraphs created by editors (<p></p> or <p><br></p>).
  const withoutEmptyParagraphs = html.replace(/<p\b[^>]*>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, '');

  // If there is already a style attribute, prepend our base style (so later rules can still override).
  return withoutEmptyParagraphs.replace(/<p\b([^>]*)>/gi, (match, attrs: string) => {
    const hasStyle = /\sstyle\s*=/.test(attrs);
    if (!hasStyle) {
      return `<p style="${basePStyle}"${attrs}>`;
    }

    return match.replace(/style\s*=\s*(['"])([\s\S]*?)\1/i, (_m, q: string, existing: string) => {
      const combined = `${basePStyle} ${existing}`.trim();
      return `style=${q}${combined}${q}`;
    });
  });
}

function renderIntroduction(introduction: string): string {
  const trimmed = introduction.trim();
  if (!trimmed) return '';

  if (looksLikeHtml(trimmed)) {
    return styleIntroductionHtml(trimmed);
  }

  return trimmed
    .split('\n')
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map(
      (paragraph) => `
                <p style="margin: 0 0 16px 0; font-size: 16px !important; line-height: 1.6 !important;">
                  ${escapeHtml(paragraph)}
                </p>
              `
    )
    .join('');
}

export function generateHtml(introduction: string, movies: NotionMovie[]) {
  const cinemaMovies = movies.filter((movie) => movie.type === 'Movie' && movie.watchedInCinema);
  const otherMovies = movies.filter((movie) => movie.type === 'Movie' && !movie.watchedInCinema);
  const seriesList = movies.filter((movie) => movie.type === 'TV Series');

  const renderMovie = (movie: NotionMovie, index: number) => {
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
                  ${convertRatingToMoons(movie.aurelRating)}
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
                  ${convertRatingToMoons(movie.nadineRating)}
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
          <a href="${movie.trailer}" target="_blank" style="display: inline-flex; align-items: center; background-color: #E25439; color: #ffffff; padding: 8px 16px; border-radius: 4px; text-decoration: none; font-size: 14px; margin: 0 8px 16px 8px;">
            <span style="font-size: 16px; margin-right: 6px;">🎬</span> Watch Trailer
          </a>
        ` : ''}
        ${movie.imdbId ? `
          <a href="${STREAMING_BASE_URL}/watch/${movie.imdbId}" target="_blank" style="display: inline-flex; align-items: center; background-color: #96ADD6; color: #ffffff; padding: 8px 16px; border-radius: 4px; text-decoration: none; font-size: 14px; margin: 0 8px 16px 8px;">
            <span style="font-size: 16px; margin-right: 6px;">🍿</span> Where to Watch
          </a>
        ` : ''}
        ${movie.watchedInCinema ? `
          <a href="https://www.google.com/search?q=${encodeURIComponent(movie.title + ' showtimes')}" target="_blank" style="display: inline-flex; align-items: center; background-color: #ADD596; color: #ffffff; padding: 8px 16px; border-radius: 4px; text-decoration: none; font-size: 14px; margin: 0 8px 16px 8px;">
            <span style="font-size: 16px; margin-right: 6px;">📽️</span> Cinema Showtimes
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
              ${renderIntroduction(introduction)}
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

            <!-- Share section -->
            <div style="margin-top: 60px; text-align: center;">
              <p style="font-family: Helvetica, Arial, sans-serif; font-size: 16px; color: #666666; margin-bottom: 16px;">
                Enjoyed this newsletter? Share it with your friends!
              </p>
              <p style="font-family: Helvetica, Arial, sans-serif; font-size: 16px; color: #666666;">
                They can subscribe at: <a href="${process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL}/subscribe" style="color: #1976d2; text-decoration: underline;">${process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL}/subscribe</a>
              </p>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;
}

export function prependOnlineBanner(html: string, canonicalUrl?: string) {
  if (!html.includes('<body')) {
    return html;
  }

  if (html.includes('data-online-banner="true"')) {
    return html;
  }

  const title = 'View this newsletter online';
  const cta = canonicalUrl
    ? `
        <a
          href="${canonicalUrl}"
          target="_blank"
          rel="noopener noreferrer"
          style="display: inline-block; background-color: #c2542d; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 16px; line-height: 1; padding: 12px 18px; border-radius: 999px;"
        >
          🌐 ${title} →
        </a>
      `
    : `
        <span style="display: inline-block; background-color: #e8ded7; color: #6b5a52; font-weight: 700; font-size: 16px; line-height: 1; padding: 12px 18px; border-radius: 999px;">
          🌐 ${title}
        </span>
        <div style="margin-top: 8px; font-size: 13px; color: #6b5a52;">
          Link will be included when sent
        </div>
      `;

  const banner = `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #F6EFE9; border-bottom: 1px solid #E0D5CC;" data-online-banner="true">
          <tr>
            <td align="center" style="padding: 18px 16px; font-family: Helvetica, Arial, sans-serif;">
              ${cta}
            </td>
          </tr>
        </table>
  `;

  const bodyIndex = html.indexOf('<body');
  const bodyTagEnd = html.indexOf('>', bodyIndex);

  if (bodyIndex === -1 || bodyTagEnd === -1) {
    return html;
  }

  return `${html.slice(0, bodyTagEnd + 1)}${banner}${html.slice(bodyTagEnd + 1)}`;
}
