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

    // Create the campaign
    logger.info('Creating campaign');
    const createResponse = await fetch(`${CONFIG.LISTMONK.API_URL}/campaigns`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${auth}`,
      },
      body: JSON.stringify(campaign),
    });

    if (!createResponse.ok) {
      const error = await createResponse.json();
      throw new Error(`Failed to create campaign: ${JSON.stringify(error)}`);
    }

    const { data: createdCampaign } = await createResponse.json();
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
    });

    if (!startResponse.ok) {
      const error = await startResponse.json();
      throw new Error(`Failed to start campaign: ${JSON.stringify(error)}`);
    }

    const result = await startResponse.json();
    logger.info('Campaign started successfully', { campaignId: createdCampaign.id });
    return result.data;

  } catch (error) {
    logger.error('Failed to send newsletter', { error });
    throw error;
  }
} 