import { logger } from './logger';

const LISTMONK_API_URL = process.env.LISTMONK_API_URL;
const LISTMONK_API_USER = process.env.LISTMONK_API_USER;
const LISTMONK_API_KEY = process.env.LISTMONK_API_KEY;
const LISTMONK_LIST_ID = process.env.LISTMONK_LIST_ID;
const LISTMONK_FROM_EMAIL = process.env.LISTMONK_FROM_EMAIL;

interface ListmonkCampaign {
  name: string;
  subject: string;
  lists: number[];
  content_type: 'html';
  body: string;
  from_email: string;
  type: 'regular';
}

function getStableDate() {
  const date = new Date();
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${day}/${month}/${year}`;
}

export async function sendNewsletter(subject: string, html: string) {
  try {
    const auth = Buffer.from(`${LISTMONK_API_USER}:${LISTMONK_API_KEY}`).toString('base64');

    // Log configuration status (without sensitive data)
    logger.info('Checking Listmonk configuration', {
      apiUrl: LISTMONK_API_URL,
      listId: LISTMONK_LIST_ID,
      fromEmail: LISTMONK_FROM_EMAIL
    });

    if (!LISTMONK_API_URL || !LISTMONK_API_USER || !LISTMONK_API_KEY || !LISTMONK_LIST_ID || !LISTMONK_FROM_EMAIL) {
      const error = new Error('Listmonk configuration missing');
      logger.error('Listmonk configuration missing', {
        url: LISTMONK_API_URL ? 'set' : 'missing',
        user: LISTMONK_API_USER ? 'set' : 'missing',
        key: LISTMONK_API_KEY ? 'set' : 'missing',
        listId: LISTMONK_LIST_ID ? 'set' : 'missing',
        fromEmail: LISTMONK_FROM_EMAIL ? 'set' : 'missing'
      });
      throw error;
    }

    const campaign: ListmonkCampaign = {
      name: `CineSolve Newsletter ${getStableDate()}`,
      subject,
      lists: [parseInt(LISTMONK_LIST_ID)],
      content_type: 'html',
      body: html,
      from_email: LISTMONK_FROM_EMAIL,
      type: 'regular'
    };

    // Create the campaign
    logger.info('Creating campaign', { subject });
    const createResponse = await fetch(`${LISTMONK_API_URL}/campaigns`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${auth}`
      },
      body: JSON.stringify(campaign)
    }).catch(error => {
      logger.error('Network error while creating campaign', {
        error: error.message,
        code: error.code,
        cause: error.cause
      });
      throw new Error(`Network error: ${error.message}`);
    });

    if (!createResponse.ok) {
      const error = await createResponse.text();
      logger.error('Failed to create campaign', {
        status: createResponse.status,
        statusText: createResponse.statusText,
        error
      });
      throw new Error(`Failed to create campaign: ${error}`);
    }

    const { data: createdCampaign } = await createResponse.json();
    logger.info('Campaign created', { campaignId: createdCampaign.id });

    // Start the campaign
    logger.info('Starting campaign', { campaignId: createdCampaign.id });
    const startResponse = await fetch(`${LISTMONK_API_URL}/campaigns/${createdCampaign.id}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${auth}`
      },
      body: JSON.stringify({ status: 'running' })
    }).catch(error => {
      logger.error('Network error while starting campaign', {
        error: error.message,
        code: error.code,
        cause: error.cause
      });
      throw new Error(`Network error: ${error.message}`);
    });

    if (!startResponse.ok) {
      const error = await startResponse.text();
      logger.error('Failed to start campaign', {
        status: startResponse.status,
        statusText: startResponse.statusText,
        error
      });
      throw new Error(`Failed to start campaign: ${error}`);
    }

    const result = await startResponse.json();
    logger.info('Campaign started successfully', { campaignId: createdCampaign.id });
    return result.data;
  } catch (error) {
    logger.error('Failed to send newsletter', {
      error: error instanceof Error ? error.message : error,
      stack: error instanceof Error ? error.stack : undefined
    });
    throw error;
  }
} 