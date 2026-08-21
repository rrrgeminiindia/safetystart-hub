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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      admin_allowlist: {
        Row: {
          created_at: string
          email: string
        }
        Insert: {
          created_at?: string
          email: string
        }
        Update: {
          created_at?: string
          email?: string
        }
        Relationships: []
      }
      announcements: {
        Row: {
          created_at: string
          id: string
          message: string
          title: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          title?: string
        }
        Relationships: []
      }
      course_completion: {
        Row: {
          completed: boolean
          completed_at: string | null
          employee_id: string
          final_status: string
          id: string
        }
        Insert: {
          completed?: boolean
          completed_at?: string | null
          employee_id: string
          final_status?: string
          id?: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          employee_id?: string
          final_status?: string
          id?: string
        }
        Relationships: []
      }
      course_settings: {
        Row: {
          course_title: string
          created_at: string
          description: string
          id: string
          pass_score: number
          training_deadline_date: string | null
        }
        Insert: {
          course_title?: string
          created_at?: string
          description?: string
          id?: string
          pass_score?: number
          training_deadline_date?: string | null
        }
        Update: {
          course_title?: string
          created_at?: string
          description?: string
          id?: string
          pass_score?: number
          training_deadline_date?: string | null
        }
        Relationships: []
      }
      lesson_progress: {
        Row: {
          completed: boolean
          completed_at: string
          employee_id: string
          id: string
          lesson_id: string
        }
        Insert: {
          completed?: boolean
          completed_at?: string
          employee_id: string
          id?: string
          lesson_id: string
        }
        Update: {
          completed?: boolean
          completed_at?: string
          employee_id?: string
          id?: string
          lesson_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_resources: {
        Row: {
          created_at: string
          file_path: string
          id: string
          lesson_id: string
          mime_type: string
          size_bytes: number
          title: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          file_path: string
          id?: string
          lesson_id: string
          mime_type?: string
          size_bytes?: number
          title: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          file_path?: string
          id?: string
          lesson_id?: string
          mime_type?: string
          size_bytes?: number
          title?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lesson_resources_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          created_at: string
          id: string
          is_published: boolean
          module_id: string
          notes: string
          order_number: number
          pdf_url: string | null
          title: string
          video_embed_url: string | null
          video_provider: Database["public"]["Enums"]["video_provider"]
          video_url: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_published?: boolean
          module_id: string
          notes?: string
          order_number?: number
          pdf_url?: string | null
          title: string
          video_embed_url?: string | null
          video_provider?: Database["public"]["Enums"]["video_provider"]
          video_url?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_published?: boolean
          module_id?: string
          notes?: string
          order_number?: number
          pdf_url?: string | null
          title?: string
          video_embed_url?: string | null
          video_provider?: Database["public"]["Enums"]["video_provider"]
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lessons_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      module_progress: {
        Row: {
          employee_id: string
          id: string
          is_passed: boolean
          module_id: string
          passed_at: string | null
        }
        Insert: {
          employee_id: string
          id?: string
          is_passed?: boolean
          module_id: string
          passed_at?: string | null
        }
        Update: {
          employee_id?: string
          id?: string
          is_passed?: boolean
          module_id?: string
          passed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "module_progress_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      module_questions: {
        Row: {
          created_at: string
          employee_id: string
          id: string
          is_resolved: boolean
          module_id: string
          question: string
        }
        Insert: {
          created_at?: string
          employee_id: string
          id?: string
          is_resolved?: boolean
          module_id: string
          question: string
        }
        Update: {
          created_at?: string
          employee_id?: string
          id?: string
          is_resolved?: boolean
          module_id?: string
          question?: string
        }
        Relationships: [
          {
            foreignKeyName: "module_questions_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      modules: {
        Row: {
          created_at: string
          description: string
          id: string
          is_published: boolean
          order_number: number
          title: string
        }
        Insert: {
          created_at?: string
          description?: string
          id?: string
          is_published?: boolean
          order_number?: number
          title: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_published?: boolean
          order_number?: number
          title?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          failed_login_attempts: number
          full_name: string
          id: string
          last_active_at: string | null
          locked_until: string | null
          status: Database["public"]["Enums"]["account_status"]
        }
        Insert: {
          created_at?: string
          email: string
          failed_login_attempts?: number
          full_name?: string
          id: string
          last_active_at?: string | null
          locked_until?: string | null
          status?: Database["public"]["Enums"]["account_status"]
        }
        Update: {
          created_at?: string
          email?: string
          failed_login_attempts?: number
          full_name?: string
          id?: string
          last_active_at?: string | null
          locked_until?: string | null
          status?: Database["public"]["Enums"]["account_status"]
        }
        Relationships: []
      }
      question_replies: {
        Row: {
          created_at: string
          id: string
          question_id: string
          reply: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          question_id: string
          reply: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          question_id?: string
          reply?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_replies_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "module_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      test_attempts: {
        Row: {
          attempt_number: number
          attempted_at: string
          employee_id: string
          id: string
          passed: boolean
          score: number
          test_id: string
        }
        Insert: {
          attempt_number?: number
          attempted_at?: string
          employee_id: string
          id?: string
          passed?: boolean
          score?: number
          test_id: string
        }
        Update: {
          attempt_number?: number
          attempted_at?: string
          employee_id?: string
          id?: string
          passed?: boolean
          score?: number
          test_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_attempts_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "tests"
            referencedColumns: ["id"]
          },
        ]
      }
      test_questions: {
        Row: {
          correct_answer: string
          created_at: string
          id: string
          option_a: string
          option_b: string
          option_c: string
          option_d: string
          question: string
          test_id: string
        }
        Insert: {
          correct_answer: string
          created_at?: string
          id?: string
          option_a: string
          option_b: string
          option_c: string
          option_d: string
          question: string
          test_id: string
        }
        Update: {
          correct_answer?: string
          created_at?: string
          id?: string
          option_a?: string
          option_b?: string
          option_c?: string
          option_d?: string
          question?: string
          test_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_questions_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "tests"
            referencedColumns: ["id"]
          },
        ]
      }
      test_retake_permissions: {
        Row: {
          allowed_at: string
          allowed_by_admin: string | null
          employee_id: string
          id: string
          test_id: string
          used_at: string | null
        }
        Insert: {
          allowed_at?: string
          allowed_by_admin?: string | null
          employee_id: string
          id?: string
          test_id: string
          used_at?: string | null
        }
        Update: {
          allowed_at?: string
          allowed_by_admin?: string | null
          employee_id?: string
          id?: string
          test_id?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "test_retake_permissions_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "tests"
            referencedColumns: ["id"]
          },
        ]
      }
      tests: {
        Row: {
          created_at: string
          id: string
          is_published: boolean
          module_id: string
          pass_score: number
          randomize_questions: boolean
          show_correct_answers: boolean
          title: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_published?: boolean
          module_id: string
          pass_score?: number
          randomize_questions?: boolean
          show_correct_answers?: boolean
          title?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_published?: boolean
          module_id?: string
          pass_score?: number
          randomize_questions?: boolean
          show_correct_answers?: boolean
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "tests_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: true
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_active_employee: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      account_status: "pending" | "active" | "blocked"
      app_role: "admin" | "employee"
      video_provider: "youtube" | "vimeo" | "mp4" | "embed" | "other"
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
  public: {
    Enums: {
      account_status: ["pending", "active", "blocked"],
      app_role: ["admin", "employee"],
      video_provider: ["youtube", "vimeo", "mp4", "embed", "other"],
    },
  },
} as const
