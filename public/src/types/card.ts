export type CardTemplate = 'cosmic' | 'retro' | 'minimal';

export interface Card {
  id: string;
  ownerId: string;
  title: string;
  subtitle?: string;
  template: CardTemplate;
  createdAt: string;
}

export interface GenerateCardPayload {
  title: string;
  subtitle?: string;
  template: CardTemplate;
}