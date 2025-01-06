import { Client } from '@notionhq/client';
import { CONFIG } from '@/config/constants';
import { logger } from '@/lib/logger';
import { NotionMovie } from '@/types/notion';
import fs from 'fs';
import path from 'path';
import { PageObjectResponse } from '@notionhq/client/build/src/api-endpoints';

const notion = new Client({
  auth: CONFIG.NOTION.API_KEY,
});

// Only use fs in server-side code
const writeToFile = (filename: string, data: any) => {
  if (typeof window === 'undefined') {
    const filePath = path.join(process.cwd(), filename);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  }
};

interface NotionRichText {
  type: 'text';
  text: {
    content: string;
    link: null | { url: string };
  };
  annotations: {
    bold: boolean;
    italic: boolean;
    strikethrough: boolean;
    underline: boolean;
    code: boolean;
    color: string;
  };
  plain_text: string;
  href: null | string;
}

interface NotionProperty {
  id: string;
  type: string;
  [key: string]: any;
}

interface NotionMultiSelectOption {
  id: string;
  name: string;
  color: string;
}

function getRichTextContent(property: NotionProperty): string | null {
  if (property?.type !== 'rich_text' || !property.rich_text?.length) {
    return null;
  }
  return property.rich_text.map((text: NotionRichText) => text.plain_text).join('');
}

function getTitleContent(property: NotionProperty): string | null {
  if (property?.type !== 'title' || !property.title?.length) {
    return null;
  }
  return property.title.map((text: NotionRichText) => text.plain_text).join('');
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

function getImageUrl(property: NotionProperty): string | null {
  if (property?.type !== 'files' || !property.files?.length) {
    return null;
  }
  const file = property.files[0];
  return file.type === 'external' ? file.external.url : file.file.url;
}

export async function getDatabaseProperties() {
  try {
    const notion = new Client({ auth: CONFIG.NOTION.API_KEY });
    logger.info('Starting to fetch database entries...');

    let allResults: any[] = [];
    let hasMore = true;
    let startCursor: string | undefined = undefined;

    while (hasMore) {
      const response = await notion.databases.query({
        database_id: CONFIG.NOTION.DATABASE_ID,
        start_cursor: startCursor,
        page_size: 100,
      });

      const pageResults = response.results;
      
      // Fetch public URL for each page
      const pagesWithUrls = await Promise.all(pageResults.map(async (page: PageObjectResponse) => {
        try {
          const pageInfo = await notion.pages.retrieve({ page_id: page.id });
          return {
            ...page,
            public_url: pageInfo.public_url
          };
        } catch (error) {
          logger.error('Failed to fetch page info', { pageId: page.id, error });
          return page;
        }
      }));

      allResults = [...allResults, ...pagesWithUrls];
      logger.info(`Fetched batch of ${pageResults.length} entries...`);

      hasMore = response.has_more;
      startCursor = response.next_cursor ?? undefined;
    }

    logger.info(`Processing ${allResults.length} total entries...`);

    const extractedData = allResults
      .map((page: PageObjectResponse & { public_url?: string }) => {
        const props = page.properties;
        const data = {
          id: page.id,
          url: page.public_url,
          // Title Field
          title: getTitleContent(props['Name']),

          // Text Fields (rich_text)
          director: getRichTextContent(props['Director']),
          engName: getRichTextContent(props['Eng Name']),
          synopsis: getRichTextContent(props['Synopsis']),
          cast: getRichTextContent(props['Cast']),
          aurelReview: getRichTextContent(props["Aurel's review"]),
          nadineInsight: getRichTextContent(props["Nadine's insight"]),

          // Text
          imdbId: getRichTextContent(props['IMDb ID']),

          // URLs
          trailer: props['Trailer']?.type === 'url' ? props['Trailer'].url : null,
          imageUrl: getImageUrl(props['IMG']),

          // Type
          type: getSelectContent(props['Type']),

          // Timestamps
          createdTime: page.created_time,
          lastEdited: page.last_edited_time,

          // Checkbox
          watchedInCinema: props['Watched in the cinema']?.type === 'checkbox' ? 
            props['Watched in the cinema'].checkbox : false,

          // Select Fields
          nadineRating: getSelectContent(props["Nadine's rating"]),
          aurelRating: getSelectContent(props["Aurel's rating"]),
          top: getSelectContent(props['Top']),
          hiddenGem: getSelectContent(props['Hidden Gem']),

          // Multi-select Fields
          genre: getMultiSelectContent(props['Genre']),
        };
        
        return data;
      })
      // Filter only movies that have either Aurel's or Nadine's rating
      .filter(movie => movie.aurelRating !== null || movie.nadineRating !== null);

    // Separate movies and TV series
    const movies = extractedData.filter(item => item.type === 'Movie').slice(0, 5);
    const series = extractedData.filter(item => item.type === 'TV Series').slice(0, 5);

    // Combine and sort by last edited
    const combinedResults = [...movies, ...series].sort(
      (a, b) => new Date(b.lastEdited).getTime() - new Date(a.lastEdited).getTime()
    );

    const totalRatedItems = extractedData.length;
    logger.info(`Found ${movies.length} movies and ${series.length} TV series with ratings`);

    // Write to file only on server side
    writeToFile('notion-extracted-data.json', {
      total: totalRatedItems,
      movies: combinedResults
    });

    return {
      total: totalRatedItems,
      movies: combinedResults
    };
  } catch (error) {
    logger.error('Failed to fetch database properties', { error });
    throw error;
  }
} 