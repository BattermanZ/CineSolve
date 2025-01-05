import { Client } from '@notionhq/client';
import { CONFIG } from '@/config/constants';
import fs from 'fs';
import path from 'path';
import { PageObjectResponse } from '@notionhq/client/build/src/api-endpoints';
import { log } from './logger';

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

export async function getDatabaseProperties() {
  try {
    log.info('Starting to fetch database entries...');
    let allResults: PageObjectResponse[] = [];
    let hasMore = true;
    let startCursor: string | undefined = undefined;

    // Fetch all pages using pagination
    while (hasMore) {
      const response = await notion.databases.query({
        database_id: CONFIG.NOTION.DATABASE_ID,
        page_size: 100,
        start_cursor: startCursor,
      });

      const pageResults = response.results.filter((page): page is PageObjectResponse => 
        page.object === 'page'
      );
      allResults = [...allResults, ...pageResults];
      
      hasMore = response.has_more;
      startCursor = response.next_cursor || undefined;
      
      log.info(`Fetched batch of ${pageResults.length} entries...`);
    }

    log.info(`Processing ${allResults.length} total entries...`);
    const extractedData = allResults
      .map((page: PageObjectResponse) => {
        const props = page.properties;
        const data = {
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

    const totalRatedMovies = extractedData.length;
    log.info(`Found ${totalRatedMovies} movies with ratings`);

    // Write to file only on server side
    writeToFile('notion-extracted-data.json', {
      total: totalRatedMovies,
      movies: extractedData
    });

    return {
      total: totalRatedMovies,
      movies: extractedData
    };
  } catch (error) {
    log.error('Error fetching database properties', error);
    throw error;
  }
} 