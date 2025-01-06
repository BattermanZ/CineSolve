import { CONFIG } from '@/config/constants';
import { logger } from './logger';

interface ListmonkCampaign {
  name: string;
  subject: string;
  lists: number[];
  content_type: 'html';
  body: string;
  from_email: string;
  type: 'regular';
}

export async function sendNewsletter(htmlContent: string) {
  try {
    const auth = Buffer.from(`${CONFIG.LISTMONK.API_USER}:${CONFIG.LISTMONK.API_KEY}`).toString('base64');
    
    const campaign: ListmonkCampaign = {
      name: `CineSolve Newsletter ${new Date().toISOString().split('T')[0]}`,
      subject: 'CineSolve Newsletter',
      lists: [CONFIG.LISTMONK.LIST_ID],
      content_type: 'html',
      body: htmlContent,
      from_email: CONFIG.LISTMONK.FROM_EMAIL,
      type: 'regular',
    };

    // Log configuration (without sensitive data)
    logger.info('Listmonk configuration', {
      apiUrl: CONFIG.LISTMONK.API_URL,
      listId: CONFIG.LISTMONK.LIST_ID,
      fromEmail: CONFIG.LISTMONK.FROM_EMAIL
    });

    // Create the campaign
    logger.info('Creating campaign');
    const createResponse = await fetch(`${CONFIG.LISTMONK.API_URL}/campaigns`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${auth}`,
      },
      body: JSON.stringify(campaign),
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

    const createResponseData = await createResponse.json();
    const { data: createdCampaign } = createResponseData;
    logger.info('Campaign created', { campaignId: createdCampaign.id });

    // Start the campaign
    logger.info('Starting campaign', { campaignId: createdCampaign.id });
    const startResponse = await fetch(`${CONFIG.LISTMONK.API_URL}/campaigns/${createdCampaign.id}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${auth}`,
      },
      body: JSON.stringify({ status: 'running' }),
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