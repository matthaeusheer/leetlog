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
      assessment_users: {
        Row: {
          created_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      assessments: {
        Row: {
          error: string | null
          finished_at: string | null
          goal: string | null
          id: string
          model: string | null
          report: Json | null
          requested_at: string
          started_at: string | null
          status: string
          user_id: string
        }
        Insert: {
          error?: string | null
          finished_at?: string | null
          goal?: string | null
          id?: string
          model?: string | null
          report?: Json | null
          requested_at?: string
          started_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          error?: string | null
          finished_at?: string | null
          goal?: string | null
          id?: string
          model?: string | null
          report?: Json | null
          requested_at?: string
          started_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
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
      feedback: {
        Row: {
          created_at: string
          id: string
          issue_number: number
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          issue_number: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          issue_number?: number
          user_id?: string
        }
        Relationships: []
      }
      library_adoptions: {
        Row: {
          created_at: string
          entity_id: string
          entity_kind: Database["public"]["Enums"]["entity_kind"]
          id: string
          library_item_id: string
          library_version: number
          recall_text: string | null
          unlock_via: string
          user_id: string
          why_note: string | null
        }
        Insert: {
          created_at?: string
          entity_id: string
          entity_kind: Database["public"]["Enums"]["entity_kind"]
          id?: string
          library_item_id: string
          library_version: number
          recall_text?: string | null
          unlock_via: string
          user_id?: string
          why_note?: string | null
        }
        Update: {
          created_at?: string
          entity_id?: string
          entity_kind?: Database["public"]["Enums"]["entity_kind"]
          id?: string
          library_item_id?: string
          library_version?: number
          recall_text?: string | null
          unlock_via?: string
          user_id?: string
          why_note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "library_adoptions_library_item_id_fkey"
            columns: ["library_item_id"]
            isOneToOne: false
            referencedRelation: "library_items"
            referencedColumns: ["id"]
          },
        ]
      }
      library_items: {
        Row: {
          body: Json
          code: Json
          created_at: string
          id: string
          is_default: boolean
          kind: string
          published: boolean
          related_leetcode: number[]
          slug: string
          summary: string
          title: string
          topic: string
          updated_at: string
          version: number
        }
        Insert: {
          body: Json
          code?: Json
          created_at?: string
          id?: string
          is_default?: boolean
          kind: string
          published?: boolean
          related_leetcode?: number[]
          slug: string
          summary: string
          title: string
          topic: string
          updated_at?: string
          version: number
        }
        Update: {
          body?: Json
          code?: Json
          created_at?: string
          id?: string
          is_default?: boolean
          kind?: string
          published?: boolean
          related_leetcode?: number[]
          slug?: string
          summary?: string
          title?: string
          topic?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      library_recalls: {
        Row: {
          created_at: string
          library_item_id: string
          recall_text: string
          user_id: string
        }
        Insert: {
          created_at?: string
          library_item_id: string
          recall_text: string
          user_id?: string
        }
        Update: {
          created_at?: string
          library_item_id?: string
          recall_text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_recalls_library_item_id_fkey"
            columns: ["library_item_id"]
            isOneToOne: false
            referencedRelation: "library_items"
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
          library_item_id: string | null
          library_version: number | null
          rule: string
          section: string | null
          title: string
          touched_at: string | null
          trap: string | null
          updated_at: string
          user_id: string
          why: string | null
          why_note: string | null
        }
        Insert: {
          created_at?: string
          example?: string | null
          fts?: unknown
          id?: string
          library_item_id?: string | null
          library_version?: number | null
          rule: string
          section?: string | null
          title: string
          touched_at?: string | null
          trap?: string | null
          updated_at?: string
          user_id?: string
          why?: string | null
          why_note?: string | null
        }
        Update: {
          created_at?: string
          example?: string | null
          fts?: unknown
          id?: string
          library_item_id?: string | null
          library_version?: number | null
          rule?: string
          section?: string | null
          title?: string
          touched_at?: string | null
          trap?: string | null
          updated_at?: string
          user_id?: string
          why?: string | null
          why_note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patterns_library_item_id_fkey"
            columns: ["library_item_id"]
            isOneToOne: false
            referencedRelation: "library_items"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: number
          kind: string
          paid_at: string
          plan: string
          seeded: boolean
          stripe_object_id: string
          user_id: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          currency: string
          id?: never
          kind: string
          paid_at: string
          plan: string
          seeded?: boolean
          stripe_object_id: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: never
          kind?: string
          paid_at?: string
          plan?: string
          seeded?: boolean
          stripe_object_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      price_feedback: {
        Row: {
          created_at: string
          id: number
          note: string | null
          plan: string
          price_cents: number
          viewer: string
        }
        Insert: {
          created_at?: string
          id?: never
          note?: string | null
          plan: string
          price_cents: number
          viewer: string
        }
        Update: {
          created_at?: string
          id?: never
          note?: string | null
          plan?: string
          price_cents?: number
          viewer?: string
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
          interview_goal: string | null
          annotations: Json
          last_imports: Json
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
          interview_goal?: string | null
          annotations?: Json
          last_imports?: Json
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
          interview_goal?: string | null
          annotations?: Json
          last_imports?: Json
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
      submissions: {
        Row: {
          actual_output: string | null
          attempt_id: string
          code: string | null
          created_at: string
          error_message: string | null
          expected_output: string | null
          external_id: string | null
          failed_input: string | null
          id: string
          language: string | null
          memory_kb: number | null
          memory_percentile: number | null
          passed_tests: number | null
          runtime_ms: number | null
          runtime_percentile: number | null
          site: string
          status: string
          submitted_at: string
          total_tests: number | null
          user_id: string
        }
        Insert: {
          actual_output?: string | null
          attempt_id: string
          code?: string | null
          created_at?: string
          error_message?: string | null
          expected_output?: string | null
          external_id?: string | null
          failed_input?: string | null
          id?: string
          language?: string | null
          memory_kb?: number | null
          memory_percentile?: number | null
          passed_tests?: number | null
          runtime_ms?: number | null
          runtime_percentile?: number | null
          site: string
          status: string
          submitted_at: string
          total_tests?: number | null
          user_id?: string
        }
        Update: {
          actual_output?: string | null
          attempt_id?: string
          code?: string | null
          created_at?: string
          error_message?: string | null
          expected_output?: string | null
          external_id?: string | null
          failed_input?: string | null
          id?: string
          language?: string | null
          memory_kb?: number | null
          memory_percentile?: number | null
          passed_tests?: number | null
          runtime_ms?: number | null
          runtime_percentile?: number | null
          site?: string
          status?: string
          submitted_at?: string
          total_tests?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "submissions_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      telemetry_events: {
        Row: {
          created_at: string
          digest: string | null
          id: number
          kind: string
          message: string | null
          name: string
          props: Json | null
          route: string | null
          source: string | null
        }
        Insert: {
          created_at?: string
          digest?: string | null
          id?: never
          kind: string
          message?: string | null
          name: string
          props?: Json | null
          route?: string | null
          source?: string | null
        }
        Update: {
          created_at?: string
          digest?: string | null
          id?: never
          kind?: string
          message?: string | null
          name?: string
          props?: Json | null
          route?: string | null
          source?: string | null
        }
        Relationships: []
      }
      templates: {
        Row: {
          created_at: string
          data_structures: string | null
          fts: unknown
          id: string
          library_item_id: string | null
          library_version: number | null
          name: string
          pitfalls: string | null
          signals: string | null
          slug: string | null
          space_complexity: string | null
          time_complexity: string | null
          topic_id: string | null
          touched_at: string | null
          updated_at: string
          user_id: string
          variations: string | null
          why_note: string | null
        }
        Insert: {
          created_at?: string
          data_structures?: string | null
          fts?: unknown
          id?: string
          library_item_id?: string | null
          library_version?: number | null
          name: string
          pitfalls?: string | null
          signals?: string | null
          slug?: string | null
          space_complexity?: string | null
          time_complexity?: string | null
          topic_id?: string | null
          touched_at?: string | null
          updated_at?: string
          user_id?: string
          variations?: string | null
          why_note?: string | null
        }
        Update: {
          created_at?: string
          data_structures?: string | null
          fts?: unknown
          id?: string
          library_item_id?: string | null
          library_version?: number | null
          name?: string
          pitfalls?: string | null
          signals?: string | null
          slug?: string | null
          space_complexity?: string | null
          time_complexity?: string | null
          topic_id?: string | null
          touched_at?: string | null
          updated_at?: string
          user_id?: string
          variations?: string | null
          why_note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "templates_library_item_id_fkey"
            columns: ["library_item_id"]
            isOneToOne: false
            referencedRelation: "library_items"
            referencedColumns: ["id"]
          },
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
      user_activity_days: {
        Row: {
          active_minutes: number
          day: string
          first_seen_at: string
          last_seen_at: string
          user_id: string
          visits: number
        }
        Insert: {
          active_minutes?: number
          day: string
          first_seen_at?: string
          last_seen_at?: string
          user_id: string
          visits?: number
        }
        Update: {
          active_minutes?: number
          day?: string
          first_seen_at?: string
          last_seen_at?: string
          user_id?: string
          visits?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      adopt_library_item: {
        Args: { p_problem_ids?: string[]; p_slug: string; p_why: string }
        Returns: Json
      }
      dashboard_stats: { Args: never; Returns: Json }
      derive_username: {
        Args: { email: string; exclude_user?: string }
        Returns: string
      }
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
      feedback_allowed: { Args: { p_user: string }; Returns: boolean }
      headline_text: { Args: { value: string }; Returns: string }
      is_assessment_user: { Args: never; Returns: boolean }
      import_history: {
        Args: {
          p_attempts: Json
          p_problems: Json
          p_sites: string[]
          p_submissions: Json
          p_user: string
        }
        Returns: undefined
      }
      is_demo: { Args: never; Returns: boolean }
      library_copy_item: {
        Args: { item_id: string; p_why: string; target_user: string }
        Returns: string
      }
      library_item_body: { Args: { p_slug: string }; Returns: Json }
      library_record_recall: {
        Args: { p_slug: string; p_text: string }
        Returns: undefined
      }
      library_unlock_via: { Args: { item: string }; Returns: string }
      neetcode150_numbers: { Args: never; Returns: number[] }
      record_activity: { Args: { p_tz?: string }; Returns: undefined }
      request_assessment: { Args: never; Returns: string }
      reset_demo: { Args: { demo_user?: string }; Returns: undefined }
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
      seed_default_knowledge_for_user: {
        Args: { target_user: string }
        Returns: undefined
      }
      seed_sample_problem_for_user: {
        Args: { target_user: string }
        Returns: undefined
      }
      seed_topics_for_user: {
        Args: { target_user: string }
        Returns: undefined
      }
      to_prefix_query: { Args: { q: string }; Returns: unknown }
    }
    Enums: {
      difficulty: "Easy" | "Medium" | "Hard"
      entity_kind: "problem" | "template" | "pattern" | "topic"
      solve_status: "Yes" | "With hints" | "With solutions" | "Imported" | "No"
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
      solve_status: ["Yes", "With hints", "With solutions", "Imported", "No"],
    },
  },
} as const

