import { Handler, HandlerEvent, HandlerContext } from '@netlify/functions';
import { format, startOfDay, endOfDay } from 'date-fns';
import { graphClient } from './lib/graph-client';
import {
  getScheduleForDay,
  generateTimeSlots,
  getConsultationConfig,
} from './lib/availability';

interface GetAvailabilityParams {
  date?: string;
  duration?: string;
}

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
    const params = event.queryStringParameters as GetAvailabilityParams;
    const requestedDate = params.date || format(new Date(), 'yyyy-MM-dd');
    const duration = parseInt(params.duration || '60', 10);

    if (![30, 45, 60].includes(duration)) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Invalid duration. Must be 30, 45, or 60 minutes' }),
      };
    }

    const date = new Date(requestedDate);
    const dayName = format(date, 'EEEE').toLowerCase();

    if (['saturday', 'sunday'].includes(dayName)) {
      return {
        statusCode: 200,
        body: JSON.stringify({
          date: requestedDate,
          duration,
          slots: [],
          message: 'No consultations available on weekends',
        }),
      };
    }

    const scheduleSlots = getScheduleForDay(dayName);

    if (scheduleSlots.length === 0) {
      return {
        statusCode: 200,
        body: JSON.stringify({
          date: requestedDate,
          duration,
          slots: [],
          message: 'No schedule configured for this day',
        }),
      };
    }

    const startDateTime = startOfDay(date).toISOString();
    const endDateTime = endOfDay(date).toISOString();

    const busyEvents = await graphClient.getCalendarEvents(
      startDateTime,
      endDateTime
    );

    const availableSlots = generateTimeSlots(
      requestedDate,
      scheduleSlots,
      duration,
      busyEvents
    );

    const config = getConsultationConfig();

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
      },
      body: JSON.stringify({
        date: requestedDate,
        duration,
        slots: availableSlots,
        sites: config.sites,
      }),
    };
  } catch (error) {
    console.error('Error fetching availability:', error);

    return {
      statusCode: 500,
      body: JSON.stringify({
        error: 'Failed to fetch availability',
        message: error instanceof Error ? error.message : 'Unknown error',
      }),
    };
  }
};

export { handler };
