import { Client, isFullPage } from '@notionhq/client';
import { CONFIG } from '@/config/constants';
import { logger } from '@/lib/logger';
import type {
  GetDatabaseResponse,
  PageObjectResponse,
  QueryDataSourceParameters,
} from '@notionhq/client/build/src/api-endpoints';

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

function getConfiguredDataSourceId(): string | null {
  const raw = process.env.NOTION_DATA_SOURCE_ID;
  if (!raw) return null;
  const trimmed = raw.trim();
  return trimmed || null;
}

function getConfiguredDatabaseId(): string {
  return CONFIG.NOTION.DATABASE_ID;
}

async function resolveDataSourceId(notion: Client): Promise<string> {
  const explicitDataSourceId = getConfiguredDataSourceId();
  if (explicitDataSourceId) {
    return explicitDataSourceId;
  }

  const configuredId = getConfiguredDatabaseId();
  if (!configuredId) {
    throw new Error('NOTION_DATABASE_ID is not configured');
  }

  try {
    const database = (await notion.databases.retrieve({
      database_id: configuredId,
    })) as GetDatabaseResponse;
    if (
      'object' in database &&
      database.object === 'database' &&
      'data_sources' in database &&
      Array.isArray(database.data_sources) &&
      database.data_sources.length > 0
    ) {
      return database.data_sources[0].id;
    }
  } catch (error) {
    logger.warn('Failed to resolve data source from database id; falling back to configured id', { error });
  }

  // Compatibility fallback if existing config already stores a data_source_id.
  return configuredId;
}

export async function getDatabaseProperties(fromDate?: string, toDate?: string) {
  try {
    const notion = getNotionClient();
    const dataSourceId = await resolveDataSourceId(notion);
    const startedAt = Date.now();
    logger.info('Notion fetch started', { fromDate: fromDate || null, toDate: toDate || null });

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

    const filterPayload = { and: dateFilters } as unknown as QueryDataSourceParameters['filter'];

    while (hasMore) {
      const queryArgs: Parameters<typeof notion.dataSources.query>[0] = {
        data_source_id: dataSourceId,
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

      const response = await notion.dataSources.query(queryArgs);

      const pageResults = response.results;
      
      // Avoid per-page `pages.retrieve` calls for public_url (major performance win).
      // We rely on fallback URLs in the template where needed.
      const pagesWithUrls = pageResults
        .filter(isFullPage)
        .map((page) => ({ ...page, publicUrl: null })) as NotionPageWithUrl[];

      allResults = [...allResults, ...pagesWithUrls];
      logger.debug('Notion batch fetched', { batchSize: pageResults.length, totalSoFar: allResults.length });

      hasMore = response.has_more;
      startCursor = response.next_cursor ?? undefined;
    }

    logger.info('Notion fetch completed', {
      totalEntries: allResults.length,
      durationMs: Date.now() - startedAt,
    });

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
