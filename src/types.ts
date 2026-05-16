export type Tone = 'professional' | 'empathetic' | 'concise';

export interface TicketAnalysis {
  summary: string;
  sentiment: 'positive' | 'neutral' | 'frustrated' | 'angry';
  keyIssues: string[];
  missingInfo: string[];
}

export interface SuggestedReply {
  tone: Tone;
  content: string;
}

export interface AppState {
  analysis: TicketAnalysis | null;
  replies: SuggestedReply[];
  isLoading: boolean;
  error: string | null;
}
