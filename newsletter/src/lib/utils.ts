export function convertRatingToMoons(rating: string | null): string {
  if (!rating) return '';

  // If the rating already contains moon emojis
  if (rating.includes('🌕') || rating.includes('🌗')) {
    const fullMoons = (rating.match(/🌕/g) || []).length;
    const hasHalfMoon = rating.includes('🌗');
    const emptyMoons = 5 - (fullMoons + (hasHalfMoon ? 1 : 0));
    return '🌕'.repeat(fullMoons) + 
           (hasHalfMoon ? '🌗' : '') + 
           '🌑'.repeat(emptyMoons);
  }

  // For numeric ratings
  const numericRating = parseFloat(rating);
  if (isNaN(numericRating)) return rating;

  // Calculate full and partial moons
  const fullMoons = Math.floor(numericRating);
  const hasHalfMoon = numericRating % 1 >= 0.5;
  const emptyMoons = 5 - Math.ceil(numericRating);

  // Build the moon string
  return '🌕'.repeat(fullMoons) + 
         (hasHalfMoon ? '🌗' : '') + 
         '🌑'.repeat(emptyMoons);
} 