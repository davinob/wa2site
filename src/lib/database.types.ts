export interface Database {
  public: {
    Tables: {
      categories: {
        Row: {
          id: string;
          name: string;
          slug: string;
          display_order: number;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          display_order?: number;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          display_order?: number;
        };
        Relationships: [];
      };
      questions: {
        Row: {
          id: string;
          category_id: string | null;
          question_text: string;
          answer_text: string;
          asker_name: string | null;
          asked_at: string | null;
          answered_at: string | null;
          whatsapp_msg_id: string | null;
          source: string;
          hidden: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          category_id?: string | null;
          question_text: string;
          answer_text: string;
          asker_name?: string | null;
          asked_at?: string | null;
          answered_at?: string | null;
          whatsapp_msg_id?: string | null;
          source?: string;
          hidden?: boolean;
        };
        Update: {
          id?: string;
          category_id?: string | null;
          question_text?: string;
          answer_text?: string;
          asker_name?: string | null;
          asked_at?: string | null;
          answered_at?: string | null;
          whatsapp_msg_id?: string | null;
          source?: string;
          hidden?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "questions_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      reports: {
        Row: {
          id: string;
          question_id: string;
          reason: string;
          resolved: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          question_id: string;
          reason: string;
          resolved?: boolean;
        };
        Update: {
          id?: string;
          question_id?: string;
          reason?: string;
          resolved?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "reports_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      semantic_search: {
        Args: { query_embedding: string; match_count?: number };
        Returns: {
          id: string;
          question_text: string;
          answer_text: string;
          category_name: string | null;
          source: string | null;
          similarity: number | null;
        }[];
      };
      keyword_search: {
        Args: { query_text: string; match_count?: number };
        Returns: {
          id: string;
          question_text: string;
          answer_text: string;
          category_name: string | null;
          source: string | null;
          rank: number | null;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
