/** Prefixed table/view names for the shared Supabase `audio` project. */
export const TABLES = {
  works: 'lovecraft_works',
  tracks: 'lovecraft_tracks',
  workRatings: 'lovecraft_work_ratings',
  workComments: 'lovecraft_work_comments',
  workRatingStats: 'lovecraft_work_rating_stats',
} as const

export type LovecraftTable = (typeof TABLES)[keyof typeof TABLES]
