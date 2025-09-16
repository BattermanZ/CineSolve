export interface NotionMovie {
  id: string;
  url: string | null;
  title: string | null;
  director: string | null;
  engName: string | null;
  synopsis: string | null;
  cast: string | null;
  aurelReview: string | null;
  nadineInsight: string | null;
  imdbId: string | null;
  trailer: string | null;
  imageUrl: string | null;
  type: string | null;
  year: string | null;
  createdTime: string;
  lastEdited: string;
  watchDate: string | null;
  watchedInCinema: boolean;
  nadineRating: string | null;
  aurelRating: string | null;
  top: string | null;
  hiddenGem: string | null;
  genre: string[];
  season: string | null;
}

export interface NewsletterData {
  introduction: string;
  movies: NotionMovie[];
  lastUpdated: string;
} 
