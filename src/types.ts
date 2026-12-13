export type Page = 'donate' | 'daily' | 'home' | 'guide' | 'blog' | 'recommended' | 'agencies' | 'forum' | 'forumDetail' | 'chatbot' | 'profile' | 'admin';

export interface Post {
  id: string;
  author: string;
  avatar: string;
  time: string;
  category: string;
  title: string;
  excerpt: string;
  comments: number;
  views: string;
}

export interface ChatMessage {
  role: 'user' | 'bot';
  content: string;
  timestamp: string;
  imageUrls?: string[];
}
