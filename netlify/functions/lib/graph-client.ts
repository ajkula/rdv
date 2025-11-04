import { Client } from '@microsoft/microsoft-graph-client';
import { ClientSecretCredential } from '@azure/identity';
import { OutlookEvent, BookingRequest } from './types';

const TENANT_ID = process.env.AZURE_TENANT_ID || 'PLACEHOLDER_TENANT_ID';
const CLIENT_ID = process.env.AZURE_CLIENT_ID || 'PLACEHOLDER_CLIENT_ID';
const CLIENT_SECRET = process.env.AZURE_CLIENT_SECRET || 'PLACEHOLDER_CLIENT_SECRET';
const SANIA_USER_ID = process.env.SANIA_USER_ID || 'PLACEHOLDER_USER_ID';

class GraphClientWrapper {
  private client: Client | null = null;

  private async getClient(): Promise<Client> {
    if (this.client) {
      return this.client;
    }

    const credential = new ClientSecretCredential(
      TENANT_ID,
      CLIENT_ID,
      CLIENT_SECRET
    );

    this.client = Client.initWithMiddleware({
      authProvider: {
        getAccessToken: async () => {
          const token = await credential.getToken([
            'https://graph.microsoft.com/.default',
          ]);
          return token.token;
        },
      },
    });

    return this.client;
  }

  async getCalendarEvents(
    startDateTime: string,
    endDateTime: string
  ): Promise<OutlookEvent[]> {
    const client = await this.getClient();

    try {
      const response = await client
        .api(`/users/${SANIA_USER_ID}/calendar/calendarView`)
        .query({
          startDateTime,
          endDateTime,
        })
        .select(
          'id,subject,start,end,location,onlineMeeting,attendees,categories'
        )
        .top(100)
        .get();

      return response.value || [];
    } catch (error) {
      throw this.handleGraphError(error);
    }
  }

  async getCodevSessions(startDateTime: string): Promise<OutlookEvent[]> {
    const client = await this.getClient();

    try {
      const response = await client
        .api(`/users/${SANIA_USER_ID}/calendar/events`)
        .query({
          $filter: `start/dateTime ge '${startDateTime}'`,
        })
        .select(
          'id,subject,start,end,location,onlineMeeting,attendees,categories'
        )
        .top(50)
        .get();

      const events = response.value || [];

      return events.filter((event: OutlookEvent) => {
        const isCodev =
          event.subject?.toUpperCase().includes('CODEV') ||
          event.categories?.some((cat) =>
            cat.toUpperCase().includes('CODEV')
          );
        return isCodev;
      });
    } catch (error) {
      throw this.handleGraphError(error);
    }
  }

  async createEvent(booking: BookingRequest): Promise<{
    id: string;
    teamsLink?: string;
  }> {
    const client = await this.getClient();

    const eventBody = this.buildEventBody(booking);

    try {
      const event = await client
        .api(`/users/${SANIA_USER_ID}/calendar/events`)
        .post(eventBody);

      return {
        id: event.id,
        teamsLink: event.onlineMeeting?.joinUrl,
      };
    } catch (error) {
      throw this.handleGraphError(error);
    }
  }

  async sendConfirmationEmail(
    booking: BookingRequest,
    eventDetails: { id: string; teamsLink?: string }
  ): Promise<void> {
    const client = await this.getClient();

    const emailBody = this.buildEmailBody(booking, eventDetails);

    try {
      await client
        .api(`/users/${SANIA_USER_ID}/sendMail`)
        .post({ message: emailBody });
    } catch (error) {
      throw this.handleGraphError(error);
    }
  }

  private buildEventBody(booking: BookingRequest): unknown {
    const startDateTime = `${booking.date}T${booking.startTime}:00`;
    const endDateTime = `${booking.date}T${booking.endTime}:00`;

    const isCodev = booking.type === 'codev';
    const subject = isCodev
      ? `CODEV - ${booking.participantName}`
      : `Consultation - ${booking.participantName}`;

    const category = isCodev ? 'CODEV' : 'Consultation';

    const eventBody: {
      subject: string;
      start: { dateTime: string; timeZone: string };
      end: { dateTime: string; timeZone: string };
      attendees: Array<{ emailAddress: { address: string; name: string }; type: string }>;
      categories: string[];
      showAs: string;
      isOnlineMeeting?: boolean;
      onlineMeetingProvider?: string;
      body?: { contentType: string; content: string };
      location?: { displayName: string };
    } = {
      subject,
      start: {
        dateTime: startDateTime,
        timeZone: 'Europe/Paris',
      },
      end: {
        dateTime: endDateTime,
        timeZone: 'Europe/Paris',
      },
      attendees: [
        {
          emailAddress: {
            address: booking.participantEmail,
            name: booking.participantName,
          },
          type: 'required',
        },
      ],
      categories: [category],
      showAs: 'busy',
    };

    if (booking.wantsTeams) {
      eventBody.isOnlineMeeting = true;
      eventBody.onlineMeetingProvider = 'teamsForBusiness';
    }

    const bodyParts = [
      `<strong>Participant:</strong> ${booking.participantName}`,
      `<strong>Collectivité:</strong> ${booking.collectivite}`,
      `<strong>Email:</strong> ${booking.participantEmail}`,
    ];

    if (!isCodev && booking.siteId) {
      bodyParts.push(`<strong>Site ID:</strong> ${booking.siteId}`);
    }

    eventBody.body = {
      contentType: 'html',
      content: bodyParts.join('<br>'),
    };

    return eventBody;
  }

  private buildEmailBody(
    booking: BookingRequest,
    eventDetails: { id: string; teamsLink?: string }
  ): unknown {
    const isCodev = booking.type === 'codev';
    const type = isCodev ? 'co-développement' : 'consultation';

    let content = `
      <p>Bonjour ${booking.participantName},</p>
      <p>Votre réservation de ${type} est confirmée :</p>
      <ul>
        <li><strong>Date:</strong> ${new Date(booking.date).toLocaleDateString('fr-FR')}</li>
        <li><strong>Horaire:</strong> ${booking.startTime} - ${booking.endTime}</li>
    `;

    if (!isCodev && booking.siteId) {
      content += `<li><strong>Lieu:</strong> Site ${booking.siteId}</li>`;
    }

    if (eventDetails.teamsLink) {
      content += `<li><strong>Lien Teams:</strong> <a href="${eventDetails.teamsLink}">Rejoindre la réunion</a></li>`;
    }

    content += `
      </ul>
      <p>Un événement a été ajouté à votre calendrier.</p>
      <p>Cordialement,<br>Sania Jeftic</p>
    `;

    return {
      subject: `Confirmation de votre ${type}`,
      body: {
        contentType: 'html',
        content,
      },
      toRecipients: [
        {
          emailAddress: {
            address: booking.participantEmail,
            name: booking.participantName,
          },
        },
      ],
    };
  }

  private handleGraphError(error: unknown): Error {
    if (typeof error === 'object' && error !== null) {
      const graphError = error as { statusCode?: number; message?: string };
      const statusCode = graphError.statusCode || 500;
      const message = graphError.message || 'Unknown Graph API error';
      return new Error(`Graph API Error (${statusCode}): ${message}`);
    }
    return new Error('Unknown error occurred');
  }
}

export const graphClient = new GraphClientWrapper();
