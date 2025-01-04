export interface NotionMovie {
  id: string;
  title: string;
  rating: number;
  review: string;
  imageUrl?: string;
  releaseYear?: number;
  genre?: string[];
  reviewDate: string;
}

export interface NewsletterData {
  introduction: string;
  movies: NotionMovie[];
  lastUpdated: string;
} 