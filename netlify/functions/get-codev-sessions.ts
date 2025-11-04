import { Handler, HandlerEvent, HandlerContext } from '@netlify/functions';
import { graphClient } from './lib/graph-client';
import {
  calculateCodevAvailableSpots,
  parseMaxParticipantsFromTitle,
} from './lib/availability';
import { CodevSession, OutlookEvent } from './lib/types';

const handler: Handler = async (
  event: HandlerEvent,
  _context: HandlerContext
) => {
  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  try {
    const now = new Date();
    const startDateTime = now.toISOString();

    const codevEvents = await graphClient.getCodevSessions(startDateTime);

    const sessions: CodevSession[] = codevEvents.map((event: OutlookEvent) => {
      const maxParticipants = parseMaxParticipantsFromTitle(event.subject);
      const availableSpots = calculateCodevAvailableSpots(event, maxParticipants);

      return {
        id: event.id,
        title: event.subject,
        start: event.start.dateTime,
        end: event.end.dateTime,
        maxParticipants,
        currentParticipants: event.attendees?.length || 0,
        availableSpots,
        location: event.location?.displayName,
        onlineUrl: event.onlineMeeting?.joinUrl,
      };
    });

    const availableSessions = sessions.filter((s) => s.availableSpots > 0);

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
      },
      body: JSON.stringify({
        sessions: availableSessions,
        total: availableSessions.length,
      }),
    };
  } catch (error) {
    console.error('Error fetching codev sessions:', error);

    return {
      statusCode: 500,
      body: JSON.stringify({
        error: 'Failed to fetch codev sessions',
        message: error instanceof Error ? error.message : 'Unknown error',
      }),
    };
  }
};

export { handler };
