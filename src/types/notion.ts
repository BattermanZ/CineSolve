export interface NotionMovie {
  title: string | null;
  director: string | null;
  engName: string | null;
  synopsis: string | null;
  cast: string | null;
  aurelReview: string | null;
  nadineInsight: string | null;
  imdbId: string | null;
  trailer: string | null;
  createdTime: string;
  lastEdited: string;
  watchedInCinema: boolean;
  nadineRating: string | null;
  aurelRating: string | null;
  top: string | null;
  hiddenGem: string | null;
  genre: string[];
}

export interface NewsletterData {
  introduction: string;
  movies: NotionMovie[];
  lastUpdated: string;
} 