export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      attempts: {
        Row: {
          attempted_on: string
          created_at: string
          fts: unknown
          id: string
          problem_id: string
          redo_on: string | null
          reflection: string | null
          review_on: string | null
          solved: Database["public"]["Enums"]["solve_status"] | null
          time_taken_min: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          attempted_on?: string
          created_at?: string
          fts?: unknown
          id?: string
          problem_id: string
          redo_on?: string | null
          reflection?: string | null
          review_on?: string | null
          solved?: Database["public"]["Enums"]["solve_status"] | null
          time_taken_min?: number | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          attempted_on?: string
          created_at?: string
          fts?: unknown
          id?: string
          problem_id?: string
          redo_on?: string | null
          reflection?: string | null
          review_on?: string | null
          solved?: Database["public"]["Enums"]["solve_status"] | null
          time_taken_min?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attempts_problem_id_fkey"
            columns: ["problem_id"]
            isOneToOne: false
            referencedRelation: "problems"
            referencedColumns: ["id"]
          },
        ]
      }
      code_examples: {
        Row: {
          code: string
          created_at: string
          fts: unknown
          id: string
          language: string
          position: number
          template_id: string
          title: string
          user_id: string
        }
        Insert: {
          code: string
          created_at?: string
          fts?: unknown
          id?: string
          language?: string
          position?: number
          template_id: string
          title: string
          user_id?: string
        }
        Update: {
          code?: string
          created_at?: string
          fts?: unknown
          id?: string
          language?: string
          position?: number
          template_id?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "code_examples_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "templates"
            referencedColumns: ["id"]
          },
        ]
      }
      links: {
        Row: {
          a_id: string
          a_kind: Database["public"]["Enums"]["entity_kind"]
          b_id: string
          b_kind: Database["public"]["Enums"]["entity_kind"]
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          a_id: string
          a_kind: Database["public"]["Enums"]["entity_kind"]
          b_id: string
          b_kind: Database["public"]["Enums"]["entity_kind"]
          created_at?: string
          id?: string
          user_id?: string
        }
        Update: {
          a_id?: string
          a_kind?: Database["public"]["Enums"]["entity_kind"]
          b_id?: string
          b_kind?: Database["public"]["Enums"]["entity_kind"]
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      patterns: {
        Row: {
          created_at: string
          example: string | null
          fts: unknown
          id: string
          rule: string
          section: string | null
          title: string
          trap: string | null
          updated_at: string
          user_id: string
          why: string | null
        }
        Insert: {
          created_at?: string
          example?: string | null
          fts?: unknown
          id?: string
          rule: string
          section?: string | null
          title: string
          trap?: string | null
          updated_at?: string
          user_id?: string
          why?: string | null
        }
        Update: {
          created_at?: string
          example?: string | null
          fts?: unknown
          id?: string
          rule?: string
          section?: string | null
          title?: string
          trap?: string | null
          updated_at?: string
          user_id?: string
          why?: string | null
        }
        Relationships: []
      }
      problems: {
        Row: {
          catalog_position: number | null
          created_at: string
          difficulty: Database["public"]["Enums"]["difficulty"] | null
          fts: unknown
          id: string
          leetcode_number: number | null
          name: string
          solved_before: boolean | null
          topic_id: string | null
          updated_at: string
          url: string | null
          user_id: string
        }
        Insert: {
          catalog_position?: number | null
          created_at?: string
          difficulty?: Database["public"]["Enums"]["difficulty"] | null
          fts?: unknown
          id?: string
          leetcode_number?: number | null
          name: string
          solved_before?: boolean | null
          topic_id?: string | null
          updated_at?: string
          url?: string | null
          user_id?: string
        }
        Update: {
          catalog_position?: number | null
          created_at?: string
          difficulty?: Database["public"]["Enums"]["difficulty"] | null
          fts?: unknown
          id?: string
          leetcode_number?: number | null
          name?: string
          solved_before?: boolean | null
          topic_id?: string | null
          updated_at?: string
          url?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "problems_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_data: string | null
          avatar_type: string | null
          avatar_updated_at: string | null
          created_at: string
          current_period_end: string | null
          is_demo: boolean
          plan: string
          progress_goal: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
          username: string | null
        }
        Insert: {
          avatar_data?: string | null
          avatar_type?: string | null
          avatar_updated_at?: string | null
          created_at?: string
          current_period_end?: string | null
          is_demo?: boolean
          plan?: string
          progress_goal?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
          username?: string | null
        }
        Update: {
          avatar_data?: string | null
          avatar_type?: string | null
          avatar_updated_at?: string | null
          created_at?: string
          current_period_end?: string | null
          is_demo?: boolean
          plan?: string
          progress_goal?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      stripe_events: {
        Row: {
          id: string
          processed_at: string
          type: string
        }
        Insert: {
          id: string
          processed_at?: string
          type: string
        }
        Update: {
          id?: string
          processed_at?: string
          type?: string
        }
        Relationships: []
      }
      templates: {
        Row: {
          created_at: string
          data_structures: string | null
          fts: unknown
          id: string
          name: string
          pitfalls: string | null
          signals: string | null
          slug: string | null
          space_complexity: string | null
          time_complexity: string | null
          topic_id: string | null
          updated_at: string
          user_id: string
          variations: string | null
        }
        Insert: {
          created_at?: string
          data_structures?: string | null
          fts?: unknown
          id?: string
          name: string
          pitfalls?: string | null
          signals?: string | null
          slug?: string | null
          space_complexity?: string | null
          time_complexity?: string | null
          topic_id?: string | null
          updated_at?: string
          user_id?: string
          variations?: string | null
        }
        Update: {
          created_at?: string
          data_structures?: string | null
          fts?: unknown
          id?: string
          name?: string
          pitfalls?: string | null
          signals?: string | null
          slug?: string | null
          space_complexity?: string | null
          time_complexity?: string | null
          topic_id?: string | null
          updated_at?: string
          user_id?: string
          variations?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "templates_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      topics: {
        Row: {
          created_at: string
          hue: number | null
          id: string
          name: string
          position: number
          user_id: string
        }
        Insert: {
          created_at?: string
          hue?: number | null
          id?: string
          name: string
          position?: number
          user_id?: string
        }
        Update: {
          created_at?: string
          hue?: number | null
          id?: string
          name?: string
          position?: number
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      dashboard_stats: { Args: never; Returns: Json }
      due_items: {
        Args: { today?: string }
        Returns: {
          difficulty: Database["public"]["Enums"]["difficulty"]
          due_on: string
          id: string
          kind: string
          leetcode_number: number
          problem_id: string
          reason: string
          title: string
          topic_id: string
        }[]
      }
      headline_text: { Args: { value: string }; Returns: string }
      is_demo: { Args: never; Returns: boolean }
      reset_demo: { Args: never; Returns: undefined }
      search: {
        Args: { max_results?: number; q: string }
        Returns: {
          id: string
          kind: string
          parent_id: string
          rank: number
          snippet: string
          title: string
        }[]
      }
      search_text: { Args: { value: string }; Returns: string }
      seed_topics_for_user: {
        Args: { target_user: string }
        Returns: undefined
      }
      to_prefix_query: { Args: { q: string }; Returns: unknown }
    }
    Enums: {
      difficulty: "Easy" | "Medium" | "Hard"
      entity_kind: "problem" | "template" | "pattern" | "topic"
      solve_status: "Yes" | "With hints" | "With solutions" | "No"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      difficulty: ["Easy", "Medium", "Hard"],
      entity_kind: ["problem", "template", "pattern", "topic"],
      solve_status: ["Yes", "With hints", "With solutions", "No"],
    },
  },
} as const

