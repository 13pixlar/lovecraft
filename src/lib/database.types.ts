export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.15'
  }
  public: {
    Tables: {
      lovecraft_tracks: {
        Row: {
          filename: string
          id: number
          sort_order: number
          title_sv: string
          work_slug: string
        }
        Insert: {
          filename: string
          id?: never
          sort_order: number
          title_sv: string
          work_slug: string
        }
        Update: {
          filename?: string
          id?: never
          sort_order?: number
          title_sv?: string
          work_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: 'lovecraft_tracks_work_slug_fkey'
            columns: ['work_slug']
            isOneToOne: false
            referencedRelation: 'lovecraft_works'
            referencedColumns: ['slug']
          },
        ]
      }
      lovecraft_work_comments: {
        Row: {
          author_display_name: string
          body: string
          client_id: string
          created_at: string
          id: string
          work_slug: string
        }
        Insert: {
          author_display_name: string
          body: string
          client_id: string
          created_at?: string
          id?: string
          work_slug: string
        }
        Update: {
          author_display_name?: string
          body?: string
          client_id?: string
          created_at?: string
          id?: string
          work_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: 'lovecraft_work_comments_work_slug_fkey'
            columns: ['work_slug']
            isOneToOne: false
            referencedRelation: 'lovecraft_works'
            referencedColumns: ['slug']
          },
        ]
      }
      lovecraft_work_ratings: {
        Row: {
          client_id: string
          created_at: string
          id: number
          rating: number
          updated_at: string
          work_slug: string
        }
        Insert: {
          client_id: string
          created_at?: string
          id?: never
          rating: number
          updated_at?: string
          work_slug: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: never
          rating?: number
          updated_at?: string
          work_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: 'lovecraft_work_ratings_work_slug_fkey'
            columns: ['work_slug']
            isOneToOne: false
            referencedRelation: 'lovecraft_works'
            referencedColumns: ['slug']
          },
        ]
      }
      lovecraft_works: {
        Row: {
          cover_filename: string | null
          created_at: string
          description_sv: string
          original_title_en: string | null
          slug: string
          sort_order: number
          title_sv: string
        }
        Insert: {
          cover_filename?: string | null
          created_at?: string
          description_sv: string
          original_title_en?: string | null
          slug: string
          sort_order: number
          title_sv: string
        }
        Update: {
          cover_filename?: string | null
          created_at?: string
          description_sv?: string
          original_title_en?: string | null
          slug?: string
          sort_order?: number
          title_sv?: string
        }
        Relationships: []
      }
    }
    Views: {
      lovecraft_work_rating_stats: {
        Row: {
          avg_rating: number | null
          rating_count: number | null
          work_slug: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'lovecraft_work_ratings_work_slug_fkey'
            columns: ['work_slug']
            isOneToOne: false
            referencedRelation: 'lovecraft_works'
            referencedColumns: ['slug']
          },
        ]
      }
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
