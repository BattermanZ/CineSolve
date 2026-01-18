import { Client, isFullPage } from '@notionhq/client';
import { CONFIG } from '@/config/constants';
import { logger } from '@/lib/logger';
import { PageObjectResponse } from '@notionhq/client/build/src/api-endpoints';
import type { QueryDatabaseParameters } from '@notionhq/client/build/src/api-endpoints';

// Create a function to get a fresh Notion client instance
function getNotionClient() {
  return new Client({ auth: CONFIG.NOTION.API_KEY });
}

type NotionProperty = PageObjectResponse['properties'][string];

interface NotionMultiSelectOption {
  id: string;
  name: string;
  color: string;
}

interface NotionPageInfo extends Omit<PageObjectResponse, 'public_url'> {
  public_url: string | null;
}

function getRichTextContent(property: NotionProperty): string | null {
  if (property?.type !== 'rich_text' || !property.rich_text?.length) {
    return null;
  }
  return property.rich_text.map((text) => text.plain_text).join('');
}

function getTitleContent(property: NotionProperty): string | null {
  if (property?.type !== 'title' || !property.title?.length) {
    return null;
  }
  return property.title.map((text) => text.plain_text).join('');
}

function getSelectContent(property: NotionProperty): string | null {
  if (property?.type !== 'select' || !property.select) {
    return null;
  }
  return property.select.name;
}

function getMultiSelectContent(property: NotionProperty): string[] {
  if (property?.type !== 'multi_select' || !property.multi_select) {
    return [];
  }
  return property.multi_select.map((option: NotionMultiSelectOption) => option.name);
}

function getUrlContent(property: NotionProperty): string | null {
  if (property?.type !== 'url' || !property.url) {
    return null;
  }
  return property.url;
}

function getImageUrl(property: NotionProperty): string | null {
  if (property?.type !== 'files' || !property.files?.length) {
    return null;
  }
  const file = property.files[0];
  if ('external' in file && file.external) {
    return file.external.url;
  }
  if ('file' in file && file.file) {
    return file.file.url;
  }
  return null;
}

function extractImdbIdFromImdbUrl(input: string | null): string | null {
  if (!input) return null;
  const match = input.match(/\/title\/(tt\d{7,8})/i);
  return match?.[1] ?? null;
}

type NotionPageWithUrl = PageObjectResponse & { publicUrl?: string | null };

export async function getDatabaseProperties(fromDate?: string, toDate?: string) {
  try {
    const notion = getNotionClient();
    logger.info('Starting to fetch database entries...', { fromDate, toDate });

    let allResults: NotionPageWithUrl[] = [];
    let hasMore = true;
    let startCursor: string | undefined = undefined;

    // Build date filter conditions
    const dateFilters: Array<{ property: string; date: Record<string, unknown> }> = [
      {
        property: 'Watch date',
        date: {
          is_not_empty: true
        }
      }
    ];

    if (fromDate) {
      dateFilters.push({
        property: 'Watch date',
        date: {
          on_or_after: fromDate
        }
      });
    }

    if (toDate) {
      dateFilters.push({
        property: 'Watch date',
        date: {
          on_or_before: toDate
        }
      });
    }

    const filterPayload = { and: dateFilters } as unknown as QueryDatabaseParameters['filter'];

    while (hasMore) {
      const queryArgs: Parameters<typeof notion.databases.query>[0] = {
        database_id: CONFIG.NOTION.DATABASE_ID,
        start_cursor: startCursor,
        page_size: 100,
        sorts: [
          {
            property: 'Watch date',
            direction: 'descending'
          }
        ],
        filter: filterPayload
      };

      const response = await notion.databases.query(queryArgs);

      const pageResults = response.results;
      
      // Fetch public URL for each page
      const pagesWithUrls = await Promise.all(pageResults.filter(isFullPage).map(async (page) => {
        try {
          const pageInfo = await notion.pages.retrieve({ page_id: page.id }) as NotionPageInfo;
          return {
            ...page,
            publicUrl: pageInfo.public_url
          };
        } catch (error) {
          logger.error('Failed to fetch page info', { pageId: page.id, error });
          return page;
        }
      })) as NotionPageWithUrl[];

      allResults = [...allResults, ...pagesWithUrls];
      logger.info(`Fetched batch of ${pageResults.length} entries...`);

      hasMore = response.has_more;
      startCursor = response.next_cursor ?? undefined;
    }

    logger.info(`Processing ${allResults.length} total entries...`);

    const extractedData = allResults
      .map((page) => {
        const props = page.properties;
        const data = {
          id: page.id,
          url: page.publicUrl ?? null,
          title: getTitleContent(props['Name']),
          director: getRichTextContent(props['Director']),
          engName: getRichTextContent(props['Eng Name']),
          synopsis: getRichTextContent(props['Synopsis']),
          cast: getRichTextContent(props['Cast']),
          aurelReview: getRichTextContent(props["Aurel's review"]),
          nadineInsight: getRichTextContent(props["Nadine's insight"]),
          imdbId:
            extractImdbIdFromImdbUrl(getUrlContent(props['IMDb Page'])) ||
            getRichTextContent(props['IMDb ID']),
          trailer: props['Trailer']?.type === 'url' ? props['Trailer'].url : null,
          imageUrl: getImageUrl(props['IMG']),
          type: getSelectContent(props['Type']),
          year: getRichTextContent(props['Year']),
          createdTime: page.created_time,
          lastEdited: page.last_edited_time,
          watchDate: props['Watch date']?.type === 'date' ? props['Watch date'].date?.start ?? null : null,
          watchedInCinema: props['Watched in the cinema']?.type === 'checkbox' ? 
            props['Watched in the cinema'].checkbox : false,
          nadineRating: getSelectContent(props["Nadine's rating"]),
          aurelRating: getSelectContent(props["Aurel's rating"]),
          top: getSelectContent(props['Top']),
          hiddenGem: getSelectContent(props['Hidden Gem']),
          genre: getMultiSelectContent(props['Genre']),
          season: getSelectContent(props['Season']),
        };
        
        return data;
      })
      .filter(movie => movie.aurelRating !== null || movie.nadineRating !== null);

    // Sort by watch date
    const sortedData = extractedData.sort((a, b) => {
      if (!a.watchDate) return 1;
      if (!b.watchDate) return -1;
      return new Date(b.watchDate).getTime() - new Date(a.watchDate).getTime();
    });

    // Get movies by category
    const cinemaMovies = sortedData.filter(item => item.type === 'Movie' && item.watchedInCinema);
    const otherMovies = sortedData.filter(item => item.type === 'Movie' && !item.watchedInCinema);
    const tvShows = sortedData.filter(item => item.type === 'TV Series').reverse();

    return {
      movies: [...cinemaMovies, ...otherMovies, ...tvShows],
      categories: {
        cinema: cinemaMovies,
        movies: otherMovies,
        tvShows: tvShows
      }
    };
  } catch (error) {
    logger.error('Failed to fetch database properties', { error });
    throw error;
  }
}

export async function generateNewsletterData() {
  const data = await getDatabaseProperties();
  return {
    movies: data.movies
  };
} 
