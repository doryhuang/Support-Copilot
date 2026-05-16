declare const ZAFClient: any;

export interface ZendeskTicketData {
  id: number;
  description: string;
  subject: string;
  type: string;
  via: {
    channel: string;
  };
}

export class ZendeskService {
  private client: any;

  constructor() {
    if (typeof ZAFClient !== 'undefined') {
      this.client = ZAFClient.init();
    }
  }

  public isAvailable(): boolean {
    return !!this.client;
  }

  public async getTicketData(): Promise<ZendeskTicketData | null> {
    if (!this.client) return null;
    try {
      const data = await this.client.get('ticket');
      return data.ticket;
    } catch (error) {
      console.error('Error fetching Zendesk ticket data:', error);
      return null;
    }
  }

  public async getChannel(): Promise<string | null> {
    const data = await this.getTicketData();
    return data?.via?.channel || null;
  }

  public async getLatestComment(): Promise<string | null> {
    if (!this.client) return null;
    try {
      const data = await this.client.get('ticket.comments');
      const comments = data['ticket.comments'];
      if (comments && comments.length > 0) {
        // Return the latest comment from the customer (not agent)
        const latestComment = comments[comments.length - 1];
        return latestComment.value;
      }
      return null;
    } catch (error) {
      console.error('Error fetching latest comment:', error);
      return null;
    }
  }

  public onCommentAdded(callback: (comment: string) => void) {
    if (!this.client) return;
    this.client.on('ticket.comments.changed', async () => {
      const comment = await this.getLatestComment();
      if (comment) callback(comment);
    });
  }

  public async setComment(text: string) {
    if (!this.client) return;
    await this.client.set('ticket.comment.text', text);
  }

  public resize(height: string) {
    if (!this.client) return;
    this.client.invoke('resize', { width: '100%', height });
  }
}

export const zendesk = new ZendeskService();
